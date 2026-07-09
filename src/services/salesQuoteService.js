/**
 * salesQuoteService.js — SALE-QUOTE-T01: Báo giá bán hàng
 *
 * Quyết định nghiệp vụ: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 3
 *
 * KHÔNG hạch toán — không phát sinh bút toán, không đổi tồn kho, không ghi doanh thu/công nợ,
 * không giữ hàng trong kho ở phiên bản đầu. KHÔNG dùng PostingEngine/posting_rules/dmct — bảng
 * độc lập hoàn toàn (đúng "Ảnh hưởng kỹ thuật" của quyết định mục 3).
 *
 * Đọc:  sales_quotes, sales_quote_lines, dmkh, sales_invoices (khi chuyển đổi)
 * Ghi:  sales_quotes, sales_quote_lines; sales_invoices (khi chuyển đổi, qua
 *       salesInvoiceService.createInvoice() có sẵn — KHÔNG tự viết lại logic tạo hóa đơn).
 *
 * Vòng đời: draft → sent → accepted/rejected/expired → converted.
 *   - Chỉ sửa/xóa được khi còn draft (chứng từ đã gửi khách coi như đã "phát hành" — nhất
 *     quán tinh thần "không sửa chứng từ đã phát hành" áp dụng xuyên suốt dự án, dù quyết
 *     định không hạch toán).
 *   - accepted/rejected/expired là TERMINAL CHÉO NHAU (không tự chuyển qua lại — quyết định
 *     sai thì lập báo giá mới, không "sửa lại" lịch sử quyết định của khách hàng).
 *   - converted CHỈ đi từ accepted, và CHỈ MỘT LẦN (converted_invoice_id khóa chuyển đổi
 *     trùng — quyết định mục 3: "không cho chuyển đổi trùng nhiều lần ngoài chủ ý người dùng").
 *
 * Chuyển đổi tạo sales_invoices MỚI ở trạng thái draft (snapshot, không liên kết động — sửa
 * báo giá sau này, nếu có, không ảnh hưởng hóa đơn đã tạo và ngược lại). Kế toán vẫn phải tự
 * nhập số hóa đơn + chọn TK Nợ/Có khi chuyển đổi — KHÔNG suy đoán TK (báo giá không có khái
 * niệm tài khoản kế toán).
 *
 * thanh_tien mỗi dòng và tong_tien header đều TÍNH SERVER-SIDE, không tin số client gửi.
 */
import { sql, poolPromise } from '../config/db.js';
import { createInvoice } from './salesInvoiceService.js';

export const QUOTE_STATUS_LABELS = {
  draft: 'Nháp', sent: 'Đã gửi', accepted: 'Đã chấp nhận', rejected: 'Đã từ chối',
  expired: 'Hết hạn', converted: 'Đã chuyển đổi',
};
const round2 = (x) => Math.round((parseFloat(x) || 0) * 100) / 100;

function computeLineAmounts(lines) {
  return lines.map((l) => {
    const soLuong = round2(l.so_luong ?? 1);
    const donGia = round2(l.don_gia ?? 0);
    const chietKhau = round2(l.chiet_khau ?? 0);
    const thanhTien = round2(soLuong * donGia - chietKhau);
    return {
      ma_hang: l.ma_hang ? String(l.ma_hang).trim() : null,
      ten_hang: l.ten_hang ? String(l.ten_hang).trim() : '',
      dvt: l.dvt ? String(l.dvt).trim() : null,
      so_luong: soLuong,
      don_gia: donGia,
      chiet_khau: chietKhau,
      thue_suat_tk: (l.thue_suat_tk === '' || l.thue_suat_tk === undefined || l.thue_suat_tk === null) ? null : round2(l.thue_suat_tk),
      thanh_tien: thanhTien,
      ghi_chu: l.ghi_chu ? String(l.ghi_chu).trim() : null,
    };
  });
}

function assertLinesShapeValid(lines) {
  const errors = [];
  if (!Array.isArray(lines) || !lines.length) {
    errors.push('Báo giá phải có ít nhất 1 dòng.');
    return errors;
  }
  lines.forEach((l, i) => {
    const n = i + 1;
    if (!l.ten_hang || !String(l.ten_hang).trim()) errors.push(`Dòng ${n}: thiếu tên hàng/nội dung dịch vụ.`);
    if (!(round2(l.so_luong ?? 1) > 0)) errors.push(`Dòng ${n}: số lượng phải lớn hơn 0.`);
    if (round2(l.don_gia ?? 0) < 0) errors.push(`Dòng ${n}: đơn giá không được âm.`);
    if (round2(l.chiet_khau ?? 0) < 0) errors.push(`Dòng ${n}: chiết khấu không được âm.`);
    const soLuong = round2(l.so_luong ?? 1), donGia = round2(l.don_gia ?? 0), chietKhau = round2(l.chiet_khau ?? 0);
    if (chietKhau > round2(soLuong * donGia) + 0.01) errors.push(`Dòng ${n}: chiết khấu không được vượt giá trị dòng (SL × đơn giá).`);
    if (l.thue_suat_tk !== undefined && l.thue_suat_tk !== null && l.thue_suat_tk !== '' && parseFloat(l.thue_suat_tk) < 0) {
      errors.push(`Dòng ${n}: thuế suất tham khảo không được âm.`);
    }
  });
  return errors;
}

async function assertHeaderValid(pool, data) {
  const errors = [];
  if (!data.ngay_bg) errors.push('Thiếu ngày báo giá.');
  if (!data.ma_kh || !String(data.ma_kh).trim()) errors.push('Thiếu khách hàng.');
  if (data.ngay_het_han && data.ngay_bg && new Date(data.ngay_het_han) < new Date(data.ngay_bg)) {
    errors.push('Ngày hết hạn không được trước ngày báo giá.');
  }
  if (errors.length) throw new Error(errors.join(' '));

  const khRs = await pool.request().input('kh', sql.VarChar, String(data.ma_kh).trim())
    .query('SELECT COUNT(*) AS n FROM dmkh WHERE RTRIM(ma_kh) = @kh');
  if (!khRs.recordset[0].n) throw new Error(`Khách hàng ${data.ma_kh} không tồn tại trong danh mục.`);
}

async function insertLines(tx, quoteId, lines) {
  for (const l of lines) {
    await new sql.Request(tx)
      .input('quoteId', sql.Int, quoteId)
      .input('maHang', sql.VarChar, l.ma_hang)
      .input('tenHang', sql.NVarChar, l.ten_hang)
      .input('dvt', sql.VarChar, l.dvt)
      .input('soLuong', sql.Numeric(19, 4), l.so_luong)
      .input('donGia', sql.Numeric(19, 4), l.don_gia)
      .input('chietKhau', sql.Numeric(19, 4), l.chiet_khau)
      .input('thueSuat', sql.Numeric(5, 2), l.thue_suat_tk)
      .input('thanhTien', sql.Numeric(19, 4), l.thanh_tien)
      .input('ghiChu', sql.NVarChar, l.ghi_chu)
      .query(`INSERT INTO sales_quote_lines
                (quote_id, ma_hang, ten_hang, dvt, so_luong, don_gia, chiet_khau, thue_suat_tk, thanh_tien, ghi_chu)
              VALUES (@quoteId, @maHang, @tenHang, @dvt, @soLuong, @donGia, @chietKhau, @thueSuat, @thanhTien, @ghiChu)`);
  }
}

export async function listQuotes({ status = null, onlyOverdue = false, search = null, page = 1, limit = 20 } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rs = await pool.request()
    .input('status', sql.VarChar, status)
    .input('onlyOverdue', sql.Bit, onlyOverdue ? 1 : 0)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit)
    .query(`
      SELECT q.*, k.ten_kh,
        CAST(CASE WHEN q.status = 'sent' AND q.ngay_het_han IS NOT NULL AND q.ngay_het_han < CAST(GETDATE() AS DATE)
             THEN 1 ELSE 0 END AS BIT) AS is_overdue,
        COUNT(*) OVER() AS total_rows
      FROM sales_quotes q
      LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(q.ma_kh)
      WHERE (@status IS NULL OR q.status = @status)
        AND (@onlyOverdue = 0 OR (q.status = 'sent' AND q.ngay_het_han IS NOT NULL AND q.ngay_het_han < CAST(GETDATE() AS DATE)))
        AND (@search IS NULL OR q.so_bg LIKE @search OR q.dien_giai LIKE @search OR k.ten_kh LIKE @search)
      ORDER BY q.id DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getQuoteById(id) {
  const pool = await poolPromise;
  const headRs = await pool.request().input('id', sql.Int, id).query(`
    SELECT q.*, k.ten_kh, inv.so_hd AS converted_invoice_so_hd,
      CAST(CASE WHEN q.status = 'sent' AND q.ngay_het_han IS NOT NULL AND q.ngay_het_han < CAST(GETDATE() AS DATE)
           THEN 1 ELSE 0 END AS BIT) AS is_overdue
    FROM sales_quotes q
    LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(q.ma_kh)
    LEFT JOIN sales_invoices inv ON inv.id = q.converted_invoice_id
    WHERE q.id = @id`);
  if (!headRs.recordset.length) throw new Error(`Không tìm thấy báo giá #${id}.`);
  const linesRs = await pool.request().input('id', sql.Int, id)
    .query('SELECT * FROM sales_quote_lines WHERE quote_id = @id ORDER BY id');
  return { ...headRs.recordset[0], lines: linesRs.recordset };
}

export async function createQuote(data, username) {
  const pool = await poolPromise;
  await assertHeaderValid(pool, data);
  const lineErrors = assertLinesShapeValid(data.lines);
  if (lineErrors.length) throw new Error(lineErrors.join(' '));
  const lines = computeLineAmounts(data.lines);
  const tongTien = round2(lines.reduce((s, l) => s + l.thanh_tien, 0));

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const rs = await new sql.Request(tx)
      .input('soBg', sql.VarChar, data.so_bg ? String(data.so_bg).trim() : null)
      .input('ngayBg', sql.Date, data.ngay_bg)
      .input('ngayHetHan', sql.Date, data.ngay_het_han || null)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('kh', sql.VarChar, String(data.ma_kh).trim())
      .input('dg', sql.NVarChar, data.dien_giai || null)
      .input('tongTien', sql.Numeric(19, 4), tongTien)
      .input('user', sql.VarChar, username)
      .query(`INSERT INTO sales_quotes (so_bg, ngay_bg, ngay_het_han, ma_dvcs, ma_kh, dien_giai, tong_tien, status, created_by)
              OUTPUT INSERTED.id
              VALUES (@soBg, @ngayBg, @ngayHetHan, @dvcs, @kh, @dg, @tongTien, 'draft', @user)`);
    const quoteId = rs.recordset[0].id;
    await insertLines(tx, quoteId, lines);
    await tx.commit();
    return { id: quoteId };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateQuote(id, data, username) {
  const quote = await getQuoteById(id);
  if (quote.status !== 'draft') {
    throw new Error(`Báo giá đang ở trạng thái "${QUOTE_STATUS_LABELS[quote.status]}" — chỉ sửa được khi còn Nháp.`);
  }
  const pool = await poolPromise;
  await assertHeaderValid(pool, data);
  const lineErrors = assertLinesShapeValid(data.lines);
  if (lineErrors.length) throw new Error(lineErrors.join(' '));
  const lines = computeLineAmounts(data.lines);
  const tongTien = round2(lines.reduce((s, l) => s + l.thanh_tien, 0));

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('soBg', sql.VarChar, data.so_bg ? String(data.so_bg).trim() : null)
      .input('ngayBg', sql.Date, data.ngay_bg)
      .input('ngayHetHan', sql.Date, data.ngay_het_han || null)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('kh', sql.VarChar, String(data.ma_kh).trim())
      .input('dg', sql.NVarChar, data.dien_giai || null)
      .input('tongTien', sql.Numeric(19, 4), tongTien)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_quotes SET so_bg=@soBg, ngay_bg=@ngayBg, ngay_het_han=@ngayHetHan, ma_dvcs=@dvcs,
                ma_kh=@kh, dien_giai=@dg, tong_tien=@tongTien, updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_quote_lines WHERE quote_id = @id');
    await insertLines(tx, id, lines);
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function deleteQuote(id) {
  const quote = await getQuoteById(id);
  if (quote.status !== 'draft') {
    throw new Error(`Chỉ xóa được báo giá ở trạng thái Nháp. Báo giá đang "${QUOTE_STATUS_LABELS[quote.status]}".`);
  }
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_quote_lines WHERE quote_id = @id');
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_quotes WHERE id = @id');
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function markSent(id, username) {
  const quote = await getQuoteById(id);
  if (quote.status !== 'draft') {
    throw new Error(`Chỉ gửi được báo giá ở trạng thái Nháp. Báo giá đang "${QUOTE_STATUS_LABELS[quote.status]}".`);
  }
  const pool = await poolPromise;
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE sales_quotes SET status='sent', sent_by=@user, sent_at=GETDATE(),
              updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
  return { id, status: 'sent' };
}

async function markDecision(id, username, targetStatus, actionLabel) {
  const quote = await getQuoteById(id);
  if (quote.status !== 'sent') {
    throw new Error(`Chỉ đánh dấu "${actionLabel}" được khi báo giá đang ở trạng thái Đã gửi. Báo giá đang "${QUOTE_STATUS_LABELS[quote.status]}".`);
  }
  const pool = await poolPromise;
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username).input('st', sql.VarChar, targetStatus)
    .query(`UPDATE sales_quotes SET status=@st, decided_by=@user, decided_at=GETDATE(),
              updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
  return { id, status: targetStatus };
}

export const markAccepted = (id, username) => markDecision(id, username, 'accepted', 'Đã chấp nhận');
export const markRejected = (id, username) => markDecision(id, username, 'rejected', 'Đã từ chối');
export const markExpired  = (id, username) => markDecision(id, username, 'expired', 'Hết hạn');

/**
 * Chuyển đổi báo giá đã accepted thành hóa đơn bán hàng (sales_invoices) MỚI, trạng thái draft.
 * Snapshot — không liên kết động. Atomic: INSERT hóa đơn + khóa converted_invoice_id trong CÙNG
 * transaction, WHERE status='accepted' AND converted_invoice_id IS NULL chặn chuyển đổi trùng
 * (kể cả khi 2 request gửi gần như đồng thời — rowsAffected=0 thì rollback cả hóa đơn vừa tạo).
 */
export async function convertToInvoice(id, overrides, username) {
  const pool = await poolPromise;
  const quote = await getQuoteById(id);
  if (quote.status !== 'accepted') {
    throw new Error(`Chỉ chuyển đổi được báo giá ở trạng thái Đã chấp nhận. Báo giá đang "${QUOTE_STATUS_LABELS[quote.status]}".`);
  }
  if (quote.converted_invoice_id) {
    throw new Error(`Báo giá đã được chuyển đổi thành hóa đơn #${quote.converted_invoice_id} trước đó — không chuyển đổi trùng.`);
  }
  const errors = [];
  if (!overrides.so_hd || !String(overrides.so_hd).trim()) errors.push('Thiếu số hóa đơn.');
  if (!overrides.ngay_hd) errors.push('Thiếu ngày hóa đơn.');
  if (!overrides.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!overrides.tk_no || !String(overrides.tk_no).trim()) errors.push('Thiếu tài khoản Nợ (phải thu khách hàng).');
  if (!overrides.tk_co_dt || !String(overrides.tk_co_dt).trim()) errors.push('Thiếu tài khoản Có (doanh thu).');
  if (errors.length) throw new Error(errors.join(' '));

  const invoiceData = {
    so_hd: overrides.so_hd,
    ngay_hd: overrides.ngay_hd,
    ngay_ct: overrides.ngay_ct,
    ma_dvcs: quote.ma_dvcs,
    ma_kh: quote.ma_kh,
    dien_giai: overrides.dien_giai || `Chuyển đổi từ báo giá ${quote.so_bg || `#${quote.id}`}`,
    tien_hang: overrides.tien_hang !== undefined && overrides.tien_hang !== '' ? overrides.tien_hang : quote.tong_tien,
    tien_thue: overrides.tien_thue !== undefined && overrides.tien_thue !== '' ? overrides.tien_thue : 0,
    tk_no: overrides.tk_no,
    tk_co_dt: overrides.tk_co_dt,
    tk_co_thue: overrides.tk_co_thue || null,
  };

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const created = await createInvoice(invoiceData, username, tx);
    const upd = await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('invId', sql.Int, created.id)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_quotes SET status='converted', converted_invoice_id=@invId,
                converted_by=@user, converted_at=GETDATE(), updated_at=GETDATE(), updated_by=@user
              WHERE id=@id AND status='accepted' AND converted_invoice_id IS NULL`);
    if (upd.rowsAffected[0] === 0) {
      throw new Error('Báo giá đã được chuyển đổi trước đó hoặc không còn ở trạng thái Đã chấp nhận (có thể do 1 yêu cầu chuyển đổi khác vừa hoàn tất).');
    }
    await tx.commit();
    return { id, invoiceId: created.id, so_hd: created.so_hd };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
