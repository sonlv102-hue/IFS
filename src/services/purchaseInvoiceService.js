/**
 * purchaseInvoiceService.js — PUR-INV-MIN-T01: Hóa đơn mua hàng (phạm vi tối thiểu)
 *
 * Quyết định nghiệp vụ: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 2
 *
 * Đọc:  purchase_invoices, purchase_invoice_lines, dmkh, dmkho, dmtk, posting_rules,
 *       accounting_periods, ct00 (qua PostingEngine)
 * Ghi:  purchase_invoices, purchase_invoice_lines, goods_receipts, goods_receipt_lines,
 *       inventory_balances; ct00 + acc_events (qua Posting Engine, không tự ghi ct00)
 *
 * Vòng đời: draft → confirmed → posted → reversed (mã ct HDM1, sự kiện PURCHASE_INV_POST)
 *           cancelled: chỉ từ draft/confirmed. KHÁC sales_invoices — sau khi posted rồi
 *           reversed thì KHÔNG quay lại confirmed (không repost); sửa sau ghi sổ phải lập
 *           chứng từ mới, theo đúng quyết định mục 2 (nguyên tắc ghi sổ).
 *
 * Dòng STOCK sinh đúng 1 phiếu nhập (goods_receipts/goods_receipt_lines) + cộng dồn
 * inventory_balances khi POSTED; hủy ghi sổ (reversed) trừ lại đúng số lượng đã cộng —
 * để không làm sai lệch tồn kho (Mục tiêu, quyết định 2026-07-08). Phiếu nhập KHÔNG bị xóa
 * khi reversed (giữ làm bằng chứng lịch sử, cùng nguyên tắc ct00/ct00history).
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { checkDateLocked } from './periodService.js';

export const INVOICE_STATUS_LABELS = {
  draft: 'Nháp', confirmed: 'Đã xác nhận', posted: 'Đã hạch toán',
  cancelled: 'Đã hủy', reversed: 'Đã hủy ghi sổ',
};

const LINE_TYPES = ['STOCK', 'EXPENSE_SERVICE'];
const round2 = (x) => Math.round((parseFloat(x) || 0) * 100) / 100;
const round4 = (x) => Math.round((parseFloat(x) || 0) * 10000) / 10000;

function assertValidLines(lines) {
  const errors = [];
  if (!Array.isArray(lines) || !lines.length) {
    errors.push('Hóa đơn phải có ít nhất 1 dòng hàng hóa/dịch vụ.');
    return errors;
  }
  lines.forEach((l, i) => {
    const n = i + 1;
    if (!LINE_TYPES.includes(l.line_type)) errors.push(`Dòng ${n}: loại dòng không hợp lệ (phải là STOCK hoặc EXPENSE_SERVICE).`);
    if (!l.ten_hang || !String(l.ten_hang).trim()) errors.push(`Dòng ${n}: thiếu tên hàng/dịch vụ.`);
    if (l.line_type === 'STOCK' && (!l.ma_hang || !String(l.ma_hang).trim())) errors.push(`Dòng ${n}: dòng nhập kho (STOCK) phải có mã hàng.`);
    if (!(parseFloat(l.so_luong) > 0)) errors.push(`Dòng ${n}: số lượng phải lớn hơn 0.`);
    if (!(parseFloat(l.don_gia) >= 0)) errors.push(`Dòng ${n}: đơn giá không được âm.`);
    if (!l.tk_no || !String(l.tk_no).trim()) errors.push(`Dòng ${n}: thiếu tài khoản Nợ (hàng/chi phí).`);
    if (!l.tk_co || !String(l.tk_co).trim()) errors.push(`Dòng ${n}: thiếu tài khoản Có (công nợ phải trả).`);
    const tienThue = parseFloat(l.tien_thue || 0);
    if (tienThue < 0) errors.push(`Dòng ${n}: tiền thuế không được âm.`);
    if (tienThue > 0 && (!l.tk_thue || !String(l.tk_thue).trim())) errors.push(`Dòng ${n}: có tiền thuế thì phải chọn tài khoản thuế GTGT đầu vào.`);
  });
  return errors;
}

async function assertValidPayload(pool, data) {
  const errors = [];
  if (!data.so_hd_ncc || !String(data.so_hd_ncc).trim()) errors.push('Thiếu số hóa đơn nhà cung cấp.');
  if (!data.ngay_hd) errors.push('Thiếu ngày hóa đơn.');
  if (!data.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!data.ma_kh || !String(data.ma_kh).trim()) errors.push('Thiếu nhà cung cấp.');

  const lines = data.lines || [];
  errors.push(...assertValidLines(lines));
  const hasStock = lines.some((l) => l.line_type === 'STOCK');
  if (hasStock && (!data.ma_kho || !String(data.ma_kho).trim())) {
    errors.push('Có dòng nhập kho (STOCK) thì phải chọn kho nhận hàng.');
  }
  if (errors.length) throw new Error(errors.join(' '));

  if (data.ma_kh) {
    const khRs = await pool.request().input('kh', sql.VarChar, String(data.ma_kh).trim())
      .query('SELECT COUNT(*) AS n FROM dmkh WHERE RTRIM(ma_kh) = @kh');
    if (!khRs.recordset[0].n) throw new Error(`Nhà cung cấp ${data.ma_kh} không tồn tại trong danh mục.`);
  }
  if (hasStock && data.ma_kho) {
    const khoRs = await pool.request().input('kho', sql.VarChar, String(data.ma_kho).trim())
      .query('SELECT COUNT(*) AS n FROM dmkho WHERE RTRIM(ma_kho) = @kho');
    if (!khoRs.recordset[0].n) throw new Error(`Kho ${data.ma_kho} không tồn tại trong danh mục.`);
  }
}

function computeTotals(lines) {
  let tienHang = 0;
  let tienThue = 0;
  const normalized = lines.map((l, i) => {
    const soLuong = round4(l.so_luong);
    const donGia = round2(l.don_gia);
    const thanhTien = round2(soLuong * donGia);
    const tienThueLine = round2(l.tien_thue || 0);
    tienHang += thanhTien;
    tienThue += tienThueLine;
    return {
      line_no: i + 1,
      line_type: l.line_type,
      ma_hang: l.ma_hang ? String(l.ma_hang).trim() : null,
      ten_hang: String(l.ten_hang).trim(),
      dvt: l.dvt || null,
      so_luong: soLuong,
      don_gia: donGia,
      thanh_tien: thanhTien,
      thue_suat: round2(l.thue_suat || 0),
      tien_thue: tienThueLine,
      tk_no: String(l.tk_no).trim(),
      tk_thue: l.tk_thue ? String(l.tk_thue).trim() : null,
      tk_co: String(l.tk_co).trim(),
    };
  });
  return { normalized, tienHang: round2(tienHang), tienThue: round2(tienThue) };
}

export async function listInvoices({ status = null, needsPosting = false, fromDate = null, toDate = null,
  maKh = null, search = null, page = 1, limit = 20 } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rq = pool.request()
    .input('status', sql.VarChar, status)
    .input('needsPosting', sql.Bit, needsPosting ? 1 : 0)
    .input('fromDate', sql.Date, fromDate)
    .input('toDate', sql.Date, toDate)
    .input('maKh', sql.VarChar, maKh)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit);
  const rs = await rq.query(`
    SELECT i.*, k.ten_kh, COUNT(*) OVER() AS total_rows
    FROM purchase_invoices i
    LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE (@status IS NULL OR i.status = @status)
      AND (@needsPosting = 0 OR (i.status = 'confirmed' AND i.acc_event_id IS NULL))
      AND (@fromDate IS NULL OR i.ngay_hd >= @fromDate)
      AND (@toDate IS NULL OR i.ngay_hd <= @toDate)
      AND (@maKh IS NULL OR RTRIM(i.ma_kh) = @maKh)
      AND (@search IS NULL OR i.so_hd_ncc LIKE @search OR i.dien_giai LIKE @search OR k.ten_kh LIKE @search)
    ORDER BY i.id DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getInvoiceById(id) {
  const pool = await poolPromise;
  const headRs = await pool.request().input('id', sql.Int, id).query(`
    SELECT i.*, k.ten_kh
    FROM purchase_invoices i LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE i.id = @id`);
  if (!headRs.recordset.length) throw new Error(`Không tìm thấy hóa đơn mua hàng #${id}.`);
  const linesRs = await pool.request().input('id', sql.Int, id)
    .query('SELECT * FROM purchase_invoice_lines WHERE invoice_id = @id ORDER BY line_no');
  return { ...headRs.recordset[0], lines: linesRs.recordset };
}

async function insertLines(tx, invoiceId, normalizedLines) {
  for (const l of normalizedLines) {
    await new sql.Request(tx)
      .input('invId', sql.Int, invoiceId)
      .input('lineNo', sql.Int, l.line_no)
      .input('lineType', sql.VarChar, l.line_type)
      .input('maHang', sql.VarChar, l.ma_hang)
      .input('tenHang', sql.NVarChar, l.ten_hang)
      .input('dvt', sql.NVarChar, l.dvt)
      .input('soLuong', sql.Numeric(19, 4), l.so_luong)
      .input('donGia', sql.Numeric(19, 4), l.don_gia)
      .input('thanhTien', sql.Numeric(19, 4), l.thanh_tien)
      .input('thueSuat', sql.Numeric(5, 2), l.thue_suat)
      .input('tienThue', sql.Numeric(19, 4), l.tien_thue)
      .input('tkNo', sql.VarChar, l.tk_no)
      .input('tkThue', sql.VarChar, l.tk_thue)
      .input('tkCo', sql.VarChar, l.tk_co)
      .query(`INSERT INTO purchase_invoice_lines
                (invoice_id, line_no, line_type, ma_hang, ten_hang, dvt, so_luong, don_gia,
                 thanh_tien, thue_suat, tien_thue, tk_no, tk_thue, tk_co)
              VALUES
                (@invId, @lineNo, @lineType, @maHang, @tenHang, @dvt, @soLuong, @donGia,
                 @thanhTien, @thueSuat, @tienThue, @tkNo, @tkThue, @tkCo)`);
  }
}

export async function createInvoice(data, username) {
  const pool = await poolPromise;
  await assertValidPayload(pool, data);

  const dup = await pool.request()
    .input('kh', sql.VarChar, String(data.ma_kh).trim())
    .input('so', sql.VarChar, String(data.so_hd_ncc).trim())
    .query('SELECT COUNT(*) AS n FROM purchase_invoices WHERE ma_kh = @kh AND so_hd_ncc = @so');
  if (dup.recordset[0].n) throw new Error(`Nhà cung cấp ${data.ma_kh} đã có hóa đơn số ${data.so_hd_ncc}.`);

  const { normalized, tienHang, tienThue } = computeTotals(data.lines);
  const tongTien = round2(tienHang + tienThue);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const rs = await new sql.Request(tx)
      .input('so', sql.VarChar, String(data.so_hd_ncc).trim())
      .input('ngayHd', sql.Date, data.ngay_hd)
      .input('ngayCt', sql.Date, data.ngay_ct)
      .input('hanTt', sql.Date, data.han_tt || null)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('kh', sql.VarChar, String(data.ma_kh).trim())
      .input('nt', sql.VarChar, (data.ma_nt || 'VND').trim())
      .input('tyGia', sql.Numeric(19, 6), parseFloat(data.ty_gia) || 1)
      .input('kho', sql.VarChar, data.ma_kho ? String(data.ma_kho).trim() : null)
      .input('dt', sql.VarChar, data.ma_dt ? String(data.ma_dt).trim() : null)
      .input('dg', sql.NVarChar, data.dien_giai || null)
      .input('tienHang', sql.Numeric(19, 4), tienHang)
      .input('tienThue', sql.Numeric(19, 4), tienThue)
      .input('tongTien', sql.Numeric(19, 4), tongTien)
      .input('user', sql.VarChar, username)
      .query(`INSERT INTO purchase_invoices
                (so_hd_ncc, ngay_hd, ngay_ct, han_tt, ma_dvcs, ma_kh, ma_nt, ty_gia, ma_kho, ma_dt,
                 dien_giai, tien_hang, tien_thue, tong_tien, status, created_by)
              OUTPUT INSERTED.id
              VALUES (@so, @ngayHd, @ngayCt, @hanTt, @dvcs, @kh, @nt, @tyGia, @kho, @dt,
                 @dg, @tienHang, @tienThue, @tongTien, 'draft', @user)`);
    const invoiceId = rs.recordset[0].id;
    await insertLines(tx, invoiceId, normalized);
    await tx.commit();
    return { id: invoiceId, so_hd_ncc: String(data.so_hd_ncc).trim() };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateInvoice(id, data, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Hóa đơn ${inv.so_hd_ncc} đang ở trạng thái "${INVOICE_STATUS_LABELS[inv.status]}" — chỉ sửa được khi còn Nháp.`);
  }
  await assertValidPayload(pool, data);

  if (String(data.so_hd_ncc).trim() !== inv.so_hd_ncc || String(data.ma_kh).trim() !== inv.ma_kh.trim()) {
    const dup = await pool.request()
      .input('kh', sql.VarChar, String(data.ma_kh).trim())
      .input('so', sql.VarChar, String(data.so_hd_ncc).trim())
      .input('id', sql.Int, id)
      .query('SELECT COUNT(*) AS n FROM purchase_invoices WHERE ma_kh = @kh AND so_hd_ncc = @so AND id <> @id');
    if (dup.recordset[0].n) throw new Error(`Nhà cung cấp ${data.ma_kh} đã có hóa đơn số ${data.so_hd_ncc}.`);
  }

  const { normalized, tienHang, tienThue } = computeTotals(data.lines);
  const tongTien = round2(tienHang + tienThue);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('so', sql.VarChar, String(data.so_hd_ncc).trim())
      .input('ngayHd', sql.Date, data.ngay_hd)
      .input('ngayCt', sql.Date, data.ngay_ct)
      .input('hanTt', sql.Date, data.han_tt || null)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('kh', sql.VarChar, String(data.ma_kh).trim())
      .input('nt', sql.VarChar, (data.ma_nt || 'VND').trim())
      .input('tyGia', sql.Numeric(19, 6), parseFloat(data.ty_gia) || 1)
      .input('kho', sql.VarChar, data.ma_kho ? String(data.ma_kho).trim() : null)
      .input('dt', sql.VarChar, data.ma_dt ? String(data.ma_dt).trim() : null)
      .input('dg', sql.NVarChar, data.dien_giai || null)
      .input('tienHang', sql.Numeric(19, 4), tienHang)
      .input('tienThue', sql.Numeric(19, 4), tienThue)
      .input('tongTien', sql.Numeric(19, 4), tongTien)
      .input('user', sql.VarChar, username)
      .query(`UPDATE purchase_invoices SET
                so_hd_ncc = @so, ngay_hd = @ngayHd, ngay_ct = @ngayCt, han_tt = @hanTt,
                ma_dvcs = @dvcs, ma_kh = @kh, ma_nt = @nt, ty_gia = @tyGia, ma_kho = @kho, ma_dt = @dt,
                dien_giai = @dg, tien_hang = @tienHang, tien_thue = @tienThue, tong_tien = @tongTien,
                updated_at = GETDATE(), updated_by = @user
              WHERE id = @id`);
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_invoice_lines WHERE invoice_id = @id');
    await insertLines(tx, id, normalized);
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function deleteInvoice(id) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Chỉ xóa được hóa đơn ở trạng thái Nháp. Hóa đơn ${inv.so_hd_ncc} đang "${INVOICE_STATUS_LABELS[inv.status]}" — hãy dùng Hủy.`);
  }
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_invoice_lines WHERE invoice_id = @id');
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_invoices WHERE id = @id');
    await tx.commit();
    return { id, so_hd_ncc: inv.so_hd_ncc };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/**
 * Xác nhận hóa đơn. Tự động hạch toán ngay nếu đủ điều kiện (đúng mẫu SALES-INV-T01 —
 * docs/decisions/2026-07-07_automation-strategy.md mục 4/6). Có vấn đề thì dừng ở
 * "confirmed" kèm last_post_error, vào Exception Center — không tự đoán số liệu.
 */
export async function confirmInvoice(id, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Chỉ xác nhận được hóa đơn ở trạng thái Nháp. Hóa đơn ${inv.so_hd_ncc} đang "${INVOICE_STATUS_LABELS[inv.status]}".`);
  }
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE purchase_invoices SET status = 'confirmed', confirmed_by = @user, confirmed_at = GETDATE(),
              updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

  try {
    const posted = await postInvoice(id, username);
    return { id, so_hd_ncc: inv.so_hd_ncc, status: 'posted', autoPosted: true, stt_rec: posted.stt_rec, total: posted.total };
  } catch (err) {
    return { id, so_hd_ncc: inv.so_hd_ncc, status: 'confirmed', autoPosted: false, postError: err.message };
  }
}

export async function cancelInvoice(id, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (!['draft', 'confirmed'].includes(inv.status)) {
    throw new Error(`Không thể hủy hóa đơn ${inv.so_hd_ncc} đang ở trạng thái "${INVOICE_STATUS_LABELS[inv.status]}". Hóa đơn đã hạch toán phải hủy ghi sổ (không thể quay lại — phải lập chứng từ mới).`);
  }
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE purchase_invoices SET status = 'cancelled', cancelled_by = @user, cancelled_at = GETDATE(),
              updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
  return { id, so_hd_ncc: inv.so_hd_ncc, status: 'cancelled' };
}

/** Kiểm tra dữ liệu trước khi hạch toán — không ghi gì, chỉ trả lỗi nếu có. */
export async function validateForPosting(id) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  const errors = [];
  if (inv.status !== 'confirmed') {
    errors.push(`Hóa đơn phải ở trạng thái "Đã xác nhận" mới hạch toán được (hiện: "${INVOICE_STATUS_LABELS[inv.status]}").`);
  }
  if (inv.acc_event_id) errors.push('Hóa đơn đã có bút toán — không hạch toán trùng.');
  if (!inv.lines || !inv.lines.length) errors.push('Hóa đơn không có dòng hàng hóa/dịch vụ.');
  const lock = await checkDateLocked(pool, inv.ngay_ct);
  if (lock.locked) {
    errors.push(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hạch toán.`);
  }
  return { valid: errors.length === 0, errors, invoice: inv };
}

/**
 * Ghi sổ: confirmed → posted. Bút toán qua Posting Engine (PURCHASE_INV_POST, mã ct HDM1).
 * Dòng STOCK sinh đúng 1 phiếu nhập (goods_receipts + goods_receipt_lines) và cộng dồn
 * inventory_balances — trong cùng transaction với bút toán kế toán.
 */
export async function postInvoice(id, username) {
  const pool = await poolPromise;
  const chk = await validateForPosting(id);
  if (!chk.valid) {
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, chk.errors.join(' '))
      .query('UPDATE purchase_invoices SET last_post_error = @err WHERE id = @id');
    throw new Error(chk.errors.join(' '));
  }
  const inv = chk.invoice;

  const lines = [];
  for (const l of inv.lines) {
    lines.push({
      tk_no: String(l.tk_no).trim(),
      tk_co: String(l.tk_co).trim(),
      amount: parseFloat(l.thanh_tien),
      ma_kh: inv.ma_kh,
      dien_giai: `Hóa đơn mua ${inv.so_hd_ncc} — ${l.ten_hang}`,
    });
    if (parseFloat(l.tien_thue) > 0) {
      lines.push({
        tk_no: String(l.tk_thue).trim(),
        tk_co: String(l.tk_co).trim(),
        amount: parseFloat(l.tien_thue),
        ma_kh: inv.ma_kh,
        dien_giai: `Hóa đơn mua ${inv.so_hd_ncc} — thuế GTGT đầu vào ${l.ten_hang}`,
      });
    }
  }

  const stockLines = inv.lines.filter((l) => l.line_type === 'STOCK');

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'PURCHASE_INV_POST',
      sourceModule: 'PURCHASE_INVOICE',
      sourceRef: id,
      maCt: 'HDM1',
      ngayCt: inv.ngay_ct,
      soCt: inv.so_hd_ncc,
      dienGiai: inv.dien_giai || `Hóa đơn mua hàng ${inv.so_hd_ncc}`,
      maDvcs: inv.ma_dvcs,
      username,
      lines,
    }, tx);

    if (stockLines.length) {
      const grRs = await new sql.Request(tx)
        .input('sourceId', sql.Int, id)
        .input('ngayNhap', sql.Date, inv.ngay_ct)
        .input('kho', sql.VarChar, String(inv.ma_kho).trim())
        .input('dvcs', sql.VarChar, inv.ma_dvcs)
        .input('user', sql.VarChar, username)
        .query(`INSERT INTO goods_receipts (source_type, source_id, ngay_nhap, ma_kho, ma_dvcs, created_by)
                OUTPUT INSERTED.id
                VALUES ('purchase_invoice', @sourceId, @ngayNhap, @kho, @dvcs, @user)`);
      const receiptId = grRs.recordset[0].id;

      for (const l of stockLines) {
        const glRs = await new sql.Request(tx)
          .input('receiptId', sql.Int, receiptId)
          .input('invLineId', sql.Int, l.id)
          .input('maHang', sql.VarChar, l.ma_hang)
          .input('tenHang', sql.NVarChar, l.ten_hang)
          .input('dvt', sql.NVarChar, l.dvt)
          .input('soLuong', sql.Numeric(19, 4), l.so_luong)
          .input('donGia', sql.Numeric(19, 4), l.don_gia)
          .query(`INSERT INTO goods_receipt_lines (receipt_id, invoice_line_id, ma_hang, ten_hang, dvt, so_luong, don_gia_goc)
                  OUTPUT INSERTED.id
                  VALUES (@receiptId, @invLineId, @maHang, @tenHang, @dvt, @soLuong, @donGia)`);
        const receiptLineId = glRs.recordset[0].id;

        await new sql.Request(tx).input('id', sql.Int, l.id).input('grlId', sql.Int, receiptLineId)
          .query('UPDATE purchase_invoice_lines SET goods_receipt_line_id = @grlId WHERE id = @id');

        const upd = await new sql.Request(tx)
          .input('kho', sql.VarChar, String(inv.ma_kho).trim())
          .input('maHang', sql.VarChar, l.ma_hang)
          .input('soLuong', sql.Numeric(19, 4), l.so_luong)
          .input('tenHang', sql.NVarChar, l.ten_hang)
          .query(`UPDATE inventory_balances SET so_luong_ton = so_luong_ton + @soLuong, ten_hang = @tenHang, updated_at = GETDATE()
                  WHERE ma_kho = @kho AND ma_hang = @maHang`);
        if (upd.rowsAffected[0] === 0) {
          await new sql.Request(tx)
            .input('kho', sql.VarChar, String(inv.ma_kho).trim())
            .input('maHang', sql.VarChar, l.ma_hang)
            .input('tenHang', sql.NVarChar, l.ten_hang)
            .input('soLuong', sql.Numeric(19, 4), l.so_luong)
            .query(`INSERT INTO inventory_balances (ma_kho, ma_hang, ten_hang, so_luong_ton)
                    VALUES (@kho, @maHang, @tenHang, @soLuong)`);
        }
      }
    }

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ev', sql.Int, result.eventId)
      .input('user', sql.VarChar, username)
      .query(`UPDATE purchase_invoices SET status = 'posted', acc_event_id = @ev, last_post_error = NULL,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

    await tx.commit();
    return { id, so_hd_ncc: inv.so_hd_ncc, status: 'posted', stt_rec: result.sttRec, total: result.totalAmount };
  } catch (err) {
    await tx.rollback();
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, String(err.message).slice(0, 1000))
      .query('UPDATE purchase_invoices SET last_post_error = @err WHERE id = @id');
    throw err;
  }
}

/**
 * Hủy ghi sổ: posted → reversed (TERMINAL — khác sales_invoice, không quay lại confirmed).
 * Đảo bút toán qua Posting Engine + trừ lại đúng số lượng đã cộng vào inventory_balances.
 * Phiếu nhập (goods_receipts/goods_receipt_lines) giữ nguyên làm bằng chứng lịch sử.
 */
export async function unpostInvoice(id, username, reason) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'posted') {
    throw new Error(`Hóa đơn ${inv.so_hd_ncc} chưa hạch toán hoặc đã hủy ghi sổ trước đó — không thể hủy ghi sổ.`);
  }
  const lock = await checkDateLocked(pool, inv.ngay_ct);
  if (lock.locked) {
    throw new Error(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hủy ghi sổ.`);
  }

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(inv.acc_event_id, username, tx, reason);

    const stockLines = inv.lines.filter((l) => l.line_type === 'STOCK' && l.goods_receipt_line_id);
    for (const l of stockLines) {
      await new sql.Request(tx)
        .input('kho', sql.VarChar, String(inv.ma_kho).trim())
        .input('maHang', sql.VarChar, l.ma_hang)
        .input('soLuong', sql.Numeric(19, 4), l.so_luong)
        .query(`UPDATE inventory_balances SET so_luong_ton = so_luong_ton - @soLuong, updated_at = GETDATE()
                WHERE ma_kho = @kho AND ma_hang = @maHang`);
    }

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('user', sql.VarChar, username)
      .query(`UPDATE purchase_invoices SET status = 'reversed', reversed_by = @user, reversed_at = GETDATE(),
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
    return { id, so_hd_ncc: inv.so_hd_ncc, status: 'reversed' };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function listWarehouses(search = null) {
  const pool = await poolPromise;
  const rs = await pool.request()
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .query(`SELECT RTRIM(ma_kho) AS ma_kho, ten_kho FROM dmkho
            WHERE (status = '1' OR status IS NULL)
              AND (@search IS NULL OR ma_kho LIKE @search OR ten_kho LIKE @search)
            ORDER BY ma_kho`);
  return rs.recordset;
}
