/**
 * salesDiscountService.js — SALE-DISC-T01: Giảm giá hàng bán sau khi ghi sổ
 *
 * Quyết định nghiệp vụ: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 4
 *
 * Chỉ áp dụng cho hóa đơn ĐÃ ghi sổ (sales_invoices.status = 'posted'). Hóa đơn chưa ghi sổ sửa
 * trực tiếp qua salesInvoiceService.updateInvoice() có sẵn (chỉ cho phép khi status='draft'),
 * không cần chứng từ riêng — đúng quyết định, không làm lại việc đã có.
 *
 * Đọc:  sales_invoices, sales_discounts, sales_discount_lines, dmkh, posting_rules, accounting_periods
 * Ghi:  sales_discounts, sales_discount_lines; ct00 + acc_events (qua Posting Engine). KHÔNG BAO
 *       GIỜ sửa/xóa bút toán của hóa đơn gốc — mỗi chứng từ giảm giá là 1 acc_event ĐỘC LẬP.
 *
 * "Giá trị còn có thể giảm" của 1 hóa đơn = tien_hang/tien_thue gốc TRỪ tổng đã giảm từ các
 * sales_discount_lines thuộc sales_discounts đã POSTED (tính ĐỘNG mỗi lần kiểm tra — không có
 * cột lũy kế trên sales_invoices, giữ đúng "tuyệt đối không sửa trực tiếp hóa đơn gốc").
 *
 * thue_suat lưu trên từng dòng là thuế suất GIAO DỊCH GỐC do kế toán xác nhận khi lập chứng từ
 * (sales_invoices không có cột thue_suat — không tự suy đoán ngược từ tien_hang/tien_thue).
 *
 * Vòng đời: draft → confirmed (tự động hạch toán ngay nếu hợp lệ, cùng mẫu SALES-INV-T01) →
 *           posted (mã ct GGHB1, sự kiện SALES_DISCOUNT_POST) → reversed (TERMINAL — không quay
 *           lại confirmed, "không sửa bút toán ban đầu" áp dụng cho cả chính bút toán điều
 *           chỉnh — sửa sau ghi sổ phải lập chứng từ giảm giá mới). + cancelled (draft/confirmed).
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { checkDateLocked } from './periodService.js';

export const DISCOUNT_STATUS_LABELS = {
  draft: 'Nháp', confirmed: 'Đã xác nhận', posted: 'Đã hạch toán',
  cancelled: 'Đã hủy', reversed: 'Đã hủy ghi sổ',
};
const round2 = (x) => Math.round((parseFloat(x) || 0) * 100) / 100;

function assertLinesShapeValid(lines) {
  const errors = [];
  if (!Array.isArray(lines) || !lines.length) {
    errors.push('Chứng từ giảm giá phải có ít nhất 1 dòng.');
    return errors;
  }
  lines.forEach((l, i) => {
    const n = i + 1;
    if (!l.sales_invoice_id) errors.push(`Dòng ${n}: thiếu hóa đơn gốc.`);
    if (!(parseFloat(l.thue_suat) >= 0)) errors.push(`Dòng ${n}: thuế suất không hợp lệ.`);
    if (!(parseFloat(l.tien_giam_chua_thue) > 0)) errors.push(`Dòng ${n}: tiền giảm (chưa thuế) phải lớn hơn 0.`);
    const tienGiamThue = parseFloat(l.tien_giam_thue || 0);
    if (tienGiamThue < 0) errors.push(`Dòng ${n}: tiền giảm thuế không được âm.`);
    if (!l.tk_no_dt || !String(l.tk_no_dt).trim()) errors.push(`Dòng ${n}: thiếu tài khoản Nợ doanh thu (511x).`);
    if (tienGiamThue > 0 && (!l.tk_no_thue || !String(l.tk_no_thue).trim())) errors.push(`Dòng ${n}: có giảm thuế thì phải chọn tài khoản thuế GTGT (3331x).`);
  });
  return errors;
}

/** Giá trị đã giảm lũy kế (chỉ tính chứng từ đã POSTED) cho 1 hóa đơn — tính động, không cache. */
async function getCumulativeDiscounted(pool, salesInvoiceId, excludeDiscountId = null) {
  const rs = await pool.request()
    .input('invId', sql.Int, salesInvoiceId)
    .input('excludeId', sql.Int, excludeDiscountId)
    .query(`
      SELECT ISNULL(SUM(l.tien_giam_chua_thue), 0) AS chua_thue, ISNULL(SUM(l.tien_giam_thue), 0) AS thue
      FROM sales_discount_lines l
      JOIN sales_discounts d ON d.id = l.discount_id
      WHERE l.sales_invoice_id = @invId AND d.status = 'posted'
        AND (@excludeId IS NULL OR d.id <> @excludeId)`);
  return { chuaThue: round2(rs.recordset[0].chua_thue), thue: round2(rs.recordset[0].thue) };
}

/**
 * Kiểm tra toàn bộ dòng: hóa đơn gốc phải posted, không vượt giá trị còn có thể giảm (tính theo
 * tổng các dòng trong CHÍNH chứng từ này cộng dồn với các chứng từ đã posted khác).
 */
async function assertLinesAgainstInvoices(pool, lines, discountId = null) {
  const errors = [];
  const byInvoice = new Map();
  for (const l of lines) {
    const key = l.sales_invoice_id;
    if (!byInvoice.has(key)) byInvoice.set(key, { chuaThue: 0, thue: 0 });
    const agg = byInvoice.get(key);
    agg.chuaThue = round2(agg.chuaThue + parseFloat(l.tien_giam_chua_thue));
    agg.thue = round2(agg.thue + parseFloat(l.tien_giam_thue || 0));
  }
  for (const [invId, wanted] of byInvoice.entries()) {
    const invRs = await pool.request().input('id', sql.Int, invId).query(
      'SELECT id, so_hd, status, tien_hang, tien_thue, ma_kh FROM sales_invoices WHERE id = @id');
    if (!invRs.recordset.length) { errors.push(`Hóa đơn #${invId} không tồn tại.`); continue; }
    const inv = invRs.recordset[0];
    if (inv.status !== 'posted') {
      errors.push(`Hóa đơn ${inv.so_hd} đang ở trạng thái "${inv.status}" — chỉ giảm giá được hóa đơn đã ghi sổ (hóa đơn chưa ghi sổ sửa trực tiếp).`);
      continue;
    }
    const already = await getCumulativeDiscounted(pool, invId, discountId);
    const remainChuaThue = round2(parseFloat(inv.tien_hang) - already.chuaThue);
    const remainThue = round2(parseFloat(inv.tien_thue) - already.thue);
    if (wanted.chuaThue > remainChuaThue + 0.01) {
      errors.push(`Hóa đơn ${inv.so_hd}: giảm ${wanted.chuaThue} vượt giá trị doanh thu còn có thể giảm (còn lại ${remainChuaThue}, đã giảm lũy kế ${already.chuaThue}/${inv.tien_hang}).`);
    }
    if (wanted.thue > remainThue + 0.01) {
      errors.push(`Hóa đơn ${inv.so_hd}: giảm thuế ${wanted.thue} vượt giá trị thuế còn có thể giảm (còn lại ${remainThue}, đã giảm lũy kế ${already.thue}/${inv.tien_thue}).`);
    }
  }
  return errors;
}

export async function listDiscounts({ status = null, needsPosting = false, search = null, page = 1, limit = 20 } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rs = await pool.request()
    .input('status', sql.VarChar, status)
    .input('needsPosting', sql.Bit, needsPosting ? 1 : 0)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit)
    .query(`
      SELECT d.*, COUNT(*) OVER() AS total_rows
      FROM sales_discounts d
      WHERE (@status IS NULL OR d.status = @status)
        AND (@needsPosting = 0 OR (d.status = 'confirmed' AND d.acc_event_id IS NULL))
        AND (@search IS NULL OR d.so_ct LIKE @search OR d.ly_do LIKE @search)
      ORDER BY d.id DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getDiscountById(id) {
  const pool = await poolPromise;
  const headRs = await pool.request().input('id', sql.Int, id).query('SELECT * FROM sales_discounts WHERE id = @id');
  if (!headRs.recordset.length) throw new Error(`Không tìm thấy chứng từ giảm giá #${id}.`);
  const linesRs = await pool.request().input('id', sql.Int, id).query(`
    SELECT l.*, si.so_hd, si.ma_kh, k.ten_kh, si.tien_hang AS invoice_tien_hang, si.tien_thue AS invoice_tien_thue
    FROM sales_discount_lines l
    JOIN sales_invoices si ON si.id = l.sales_invoice_id
    LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(si.ma_kh)
    WHERE l.discount_id = @id ORDER BY l.id`);
  return { ...headRs.recordset[0], lines: linesRs.recordset };
}

/** Tra cứu nhanh "giá trị còn có thể giảm" của 1 hóa đơn — phục vụ UI trước khi lập dòng. */
export async function getInvoiceDiscountRemaining(salesInvoiceId) {
  const pool = await poolPromise;
  const invRs = await pool.request().input('id', sql.Int, salesInvoiceId).query(
    'SELECT id, so_hd, status, ma_kh, tien_hang, tien_thue FROM sales_invoices WHERE id = @id');
  if (!invRs.recordset.length) throw new Error(`Hóa đơn #${salesInvoiceId} không tồn tại.`);
  const inv = invRs.recordset[0];
  if (inv.status !== 'posted') {
    return { ...inv, already_chua_thue: 0, already_thue: 0, remain_chua_thue: 0, remain_thue: 0, eligible: false };
  }
  const already = await getCumulativeDiscounted(pool, salesInvoiceId);
  return {
    ...inv,
    already_chua_thue: already.chuaThue,
    already_thue: already.thue,
    remain_chua_thue: round2(parseFloat(inv.tien_hang) - already.chuaThue),
    remain_thue: round2(parseFloat(inv.tien_thue) - already.thue),
    eligible: true,
  };
}

async function assertHeaderValid(data) {
  const errors = [];
  if (!data.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!data.ly_do || !String(data.ly_do).trim()) errors.push('Thiếu lý do giảm giá.');
  if (!data.tk_co || !String(data.tk_co).trim()) errors.push('Thiếu tài khoản Có (đối ứng — 131/111/112).');
  if (errors.length) throw new Error(errors.join(' '));
}

async function insertLines(tx, discountId, lines) {
  for (const l of lines) {
    await new sql.Request(tx)
      .input('discId', sql.Int, discountId)
      .input('invId', sql.Int, parseInt(l.sales_invoice_id, 10))
      .input('dg', sql.NVarChar, l.dien_giai || null)
      .input('thueSuat', sql.Numeric(5, 2), round2(l.thue_suat))
      .input('giamChuaThue', sql.Numeric(19, 4), round2(l.tien_giam_chua_thue))
      .input('giamThue', sql.Numeric(19, 4), round2(l.tien_giam_thue || 0))
      .input('tkNoDt', sql.VarChar, String(l.tk_no_dt).trim())
      .input('tkNoThue', sql.VarChar, l.tk_no_thue ? String(l.tk_no_thue).trim() : null)
      .query(`INSERT INTO sales_discount_lines
                (discount_id, sales_invoice_id, dien_giai, thue_suat, tien_giam_chua_thue, tien_giam_thue, tk_no_dt, tk_no_thue)
              VALUES (@discId, @invId, @dg, @thueSuat, @giamChuaThue, @giamThue, @tkNoDt, @tkNoThue)`);
  }
}

export async function createDiscount(data, username) {
  await assertHeaderValid(data);
  const lineErrors = assertLinesShapeValid(data.lines);
  if (lineErrors.length) throw new Error(lineErrors.join(' '));
  const pool = await poolPromise;
  const invoiceErrors = await assertLinesAgainstInvoices(pool, data.lines);
  if (invoiceErrors.length) throw new Error(invoiceErrors.join(' '));

  const tongGiam = round2(data.lines.reduce((s, l) => s + parseFloat(l.tien_giam_chua_thue) + parseFloat(l.tien_giam_thue || 0), 0));

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const rs = await new sql.Request(tx)
      .input('soCt', sql.VarChar, data.so_ct ? String(data.so_ct).trim() : null)
      .input('ngayCt', sql.Date, data.ngay_ct)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('lyDo', sql.NVarChar, String(data.ly_do).trim())
      .input('tkCo', sql.VarChar, String(data.tk_co).trim())
      .input('tongGiam', sql.Numeric(19, 4), tongGiam)
      .input('user', sql.VarChar, username)
      .query(`INSERT INTO sales_discounts (so_ct, ngay_ct, ma_dvcs, ly_do, tk_co, tong_giam, status, created_by)
              OUTPUT INSERTED.id
              VALUES (@soCt, @ngayCt, @dvcs, @lyDo, @tkCo, @tongGiam, 'draft', @user)`);
    const discountId = rs.recordset[0].id;
    await insertLines(tx, discountId, data.lines);
    await tx.commit();
    return { id: discountId };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateDiscount(id, data, username) {
  const disc = await getDiscountById(id);
  if (disc.status !== 'draft') {
    throw new Error(`Chứng từ đang ở trạng thái "${DISCOUNT_STATUS_LABELS[disc.status]}" — chỉ sửa được khi còn Nháp.`);
  }
  await assertHeaderValid(data);
  const lineErrors = assertLinesShapeValid(data.lines);
  if (lineErrors.length) throw new Error(lineErrors.join(' '));
  const pool = await poolPromise;
  const invoiceErrors = await assertLinesAgainstInvoices(pool, data.lines, id);
  if (invoiceErrors.length) throw new Error(invoiceErrors.join(' '));

  const tongGiam = round2(data.lines.reduce((s, l) => s + parseFloat(l.tien_giam_chua_thue) + parseFloat(l.tien_giam_thue || 0), 0));

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('soCt', sql.VarChar, data.so_ct ? String(data.so_ct).trim() : null)
      .input('ngayCt', sql.Date, data.ngay_ct)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('lyDo', sql.NVarChar, String(data.ly_do).trim())
      .input('tkCo', sql.VarChar, String(data.tk_co).trim())
      .input('tongGiam', sql.Numeric(19, 4), tongGiam)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_discounts SET so_ct=@soCt, ngay_ct=@ngayCt, ma_dvcs=@dvcs, ly_do=@lyDo,
                tk_co=@tkCo, tong_giam=@tongGiam, updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_discount_lines WHERE discount_id = @id');
    await insertLines(tx, id, data.lines);
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function deleteDiscount(id) {
  const disc = await getDiscountById(id);
  if (disc.status !== 'draft') {
    throw new Error(`Chỉ xóa được chứng từ ở trạng thái Nháp. Chứng từ đang "${DISCOUNT_STATUS_LABELS[disc.status]}" — hãy dùng Hủy.`);
  }
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_discount_lines WHERE discount_id = @id');
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM sales_discounts WHERE id = @id');
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Xác nhận. Tự động hạch toán ngay nếu hợp lệ (cùng mẫu SALES-INV-T01/PUR-INV-MIN-T01). */
export async function confirmDiscount(id, username) {
  const pool = await poolPromise;
  const disc = await getDiscountById(id);
  if (disc.status !== 'draft') {
    throw new Error(`Chỉ xác nhận được chứng từ ở trạng thái Nháp. Chứng từ đang "${DISCOUNT_STATUS_LABELS[disc.status]}".`);
  }
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE sales_discounts SET status='confirmed', confirmed_by=@user, confirmed_at=GETDATE(),
              updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
  try {
    const posted = await postDiscount(id, username);
    return { id, status: 'posted', autoPosted: true, stt_rec: posted.stt_rec, total: posted.total };
  } catch (err) {
    return { id, status: 'confirmed', autoPosted: false, postError: err.message };
  }
}

export async function cancelDiscount(id, username) {
  const disc = await getDiscountById(id);
  if (!['draft', 'confirmed'].includes(disc.status)) {
    throw new Error(`Không thể hủy chứng từ đang "${DISCOUNT_STATUS_LABELS[disc.status]}". Chứng từ đã hạch toán phải hủy ghi sổ trước (không thể quay lại — phải lập chứng từ mới).`);
  }
  const pool = await poolPromise;
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE sales_discounts SET status='cancelled', cancelled_by=@user, cancelled_at=GETDATE(),
              updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
  return { id, status: 'cancelled' };
}

export async function validateForPosting(id) {
  const pool = await poolPromise;
  const disc = await getDiscountById(id);
  const errors = [];
  if (disc.status !== 'confirmed') {
    errors.push(`Chứng từ phải ở trạng thái "Đã xác nhận" mới hạch toán được (hiện: "${DISCOUNT_STATUS_LABELS[disc.status]}").`);
  }
  if (disc.acc_event_id) errors.push('Chứng từ đã có bút toán — không hạch toán trùng.');
  if (!disc.lines || !disc.lines.length) errors.push('Chứng từ không có dòng giảm giá.');
  if (errors.length === 0) {
    const invoiceErrors = await assertLinesAgainstInvoices(pool, disc.lines, id);
    errors.push(...invoiceErrors);
  }
  const lock = await checkDateLocked(pool, disc.ngay_ct);
  if (lock.locked) errors.push(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hạch toán.`);
  return { valid: errors.length === 0, errors, discount: disc };
}

export async function postDiscount(id, username) {
  const pool = await poolPromise;
  const chk = await validateForPosting(id);
  if (!chk.valid) {
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, chk.errors.join(' '))
      .query('UPDATE sales_discounts SET last_post_error=@err WHERE id=@id');
    throw new Error(chk.errors.join(' '));
  }
  const disc = chk.discount;

  const lines = [];
  for (const l of disc.lines) {
    lines.push({
      tk_no: String(l.tk_no_dt).trim(), tk_co: String(disc.tk_co).trim(),
      amount: parseFloat(l.tien_giam_chua_thue), ma_kh: l.ma_kh,
      dien_giai: `Giảm giá hàng bán — HĐ gốc ${l.so_hd} — giảm doanh thu`,
    });
    if (parseFloat(l.tien_giam_thue) > 0) {
      lines.push({
        tk_no: String(l.tk_no_thue).trim(), tk_co: String(disc.tk_co).trim(),
        amount: parseFloat(l.tien_giam_thue), ma_kh: l.ma_kh,
        dien_giai: `Giảm giá hàng bán — HĐ gốc ${l.so_hd} — giảm thuế GTGT đầu ra`,
      });
    }
  }

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'SALES_DISCOUNT_POST',
      sourceModule: 'SALES_DISCOUNT',
      sourceRef: id,
      maCt: 'GGHB1',
      ngayCt: disc.ngay_ct,
      soCt: disc.so_ct || `GG${id}`,
      dienGiai: disc.ly_do,
      maDvcs: disc.ma_dvcs,
      username,
      lines,
    }, tx);

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ev', sql.Int, result.eventId)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_discounts SET status='posted', acc_event_id=@ev, last_post_error=NULL,
                updated_at=GETDATE(), updated_by=@user WHERE id=@id`);

    await tx.commit();
    return { id, status: 'posted', stt_rec: result.sttRec, total: result.totalAmount };
  } catch (err) {
    await tx.rollback();
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, String(err.message).slice(0, 1000))
      .query('UPDATE sales_discounts SET last_post_error=@err WHERE id=@id');
    throw err;
  }
}

/** Hủy ghi sổ: posted → reversed (TERMINAL — không quay lại confirmed). Không đụng hóa đơn gốc. */
export async function unpostDiscount(id, username, reason) {
  const pool = await poolPromise;
  const disc = await getDiscountById(id);
  if (disc.status !== 'posted') {
    throw new Error('Chứng từ chưa hạch toán hoặc đã hủy ghi sổ trước đó — không thể hủy ghi sổ.');
  }
  const lock = await checkDateLocked(pool, disc.ngay_ct);
  if (lock.locked) throw new Error(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hủy ghi sổ.`);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(disc.acc_event_id, username, tx, reason);
    await new sql.Request(tx).input('id', sql.Int, id).input('user', sql.VarChar, username)
      .query(`UPDATE sales_discounts SET status='reversed', reversed_by=@user, reversed_at=GETDATE(),
                updated_at=GETDATE(), updated_by=@user WHERE id=@id`);
    await tx.commit();
    return { id, status: 'reversed' };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
