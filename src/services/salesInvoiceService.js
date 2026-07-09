/**
 * salesInvoiceService.js — SALES-INV-T01: Hóa đơn bán hàng cần hạch toán
 *
 * Phạm vi tối thiểu đã duyệt: docs/decisions/2026-07-07_sales-invoice-minimal-scope.md
 * (header-only, KHÔNG SO/giao hàng/tồn kho/giá vốn — chờ Blueprint Bán hàng)
 *
 * Đọc:  sales_invoices, dmkh, dmtk, posting_rules, accounting_periods, ct00 (qua PostingEngine)
 * Ghi:  sales_invoices; ct00 + acc_events (qua Posting Engine, không tự ghi ct00)
 *
 * Vòng đời: draft → confirmed → posted (hạch toán qua SALES_INV_POST, mã ct HD1)
 *           cancel: từ draft/confirmed. Đã posted phải unpost (posted → confirmed) trước khi hủy.
 * TK không hard-code: kế toán chọn tk_no/tk_co_dt/tk_co_thue theo từng hóa đơn, Posting Engine
 * kiểm theo posting_rules + validateDetailAccount (không tự suy đoán TK con cụ thể).
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { checkDateLocked } from './periodService.js';

export const INVOICE_STATUS_LABELS = {
  draft: 'Nháp', confirmed: 'Đã xác nhận', posted: 'Đã hạch toán', cancelled: 'Đã hủy',
};

async function assertValidPayload(pool, data) {
  const errors = [];
  if (!data.so_hd || !String(data.so_hd).trim()) errors.push('Thiếu số hóa đơn.');
  if (!data.ngay_hd) errors.push('Thiếu ngày hóa đơn.');
  if (!data.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!data.ma_kh || !String(data.ma_kh).trim()) errors.push('Thiếu khách hàng.');
  if (!(parseFloat(data.tien_hang) > 0)) errors.push('Tiền hàng phải lớn hơn 0.');
  if (data.tien_thue !== undefined && data.tien_thue !== null && parseFloat(data.tien_thue) < 0) {
    errors.push('Tiền thuế không được âm.');
  }
  if (!data.tk_no || !String(data.tk_no).trim()) errors.push('Thiếu tài khoản Nợ (phải thu khách hàng).');
  if (!data.tk_co_dt || !String(data.tk_co_dt).trim()) errors.push('Thiếu tài khoản Có (doanh thu).');
  const tienThue = parseFloat(data.tien_thue || 0);
  if (tienThue > 0 && (!data.tk_co_thue || !String(data.tk_co_thue).trim())) {
    errors.push('Có tiền thuế thì phải chọn tài khoản Có thuế GTGT.');
  }
  if (errors.length) throw new Error(errors.join(' '));

  const khRs = await pool.request().input('kh', sql.VarChar, String(data.ma_kh).trim())
    .query('SELECT COUNT(*) AS n FROM dmkh WHERE RTRIM(ma_kh) = @kh');
  if (!khRs.recordset[0].n) throw new Error(`Khách hàng ${data.ma_kh} không tồn tại trong danh mục.`);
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
    FROM sales_invoices i
    LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE (@status IS NULL OR i.status = @status)
      AND (@needsPosting = 0 OR (i.status = 'confirmed' AND i.acc_event_id IS NULL))
      AND (@fromDate IS NULL OR i.ngay_hd >= @fromDate)
      AND (@toDate IS NULL OR i.ngay_hd <= @toDate)
      AND (@maKh IS NULL OR RTRIM(i.ma_kh) = @maKh)
      AND (@search IS NULL OR i.so_hd LIKE @search OR i.dien_giai LIKE @search OR k.ten_kh LIKE @search)
    ORDER BY i.id DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getInvoiceById(id) {
  const pool = await poolPromise;
  const rs = await pool.request().input('id', sql.Int, id).query(`
    SELECT i.*, k.ten_kh
    FROM sales_invoices i LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE i.id = @id`);
  if (!rs.recordset.length) throw new Error(`Không tìm thấy hóa đơn #${id}.`);
  return rs.recordset[0];
}

/**
 * externalTx (tùy chọn): khi truyền vào (vd. SALE-QUOTE-T01 chuyển đổi báo giá), câu INSERT
 * chạy trong transaction của caller để atomic với thao tác khác (không tạo state nửa vời).
 * Các bước đọc/kiểm tra trước đó vẫn dùng pool riêng — nhất quán cách làm đã có của
 * salesDiscountService (kiểm tra trước qua pool, ghi trong transaction).
 */
export async function createInvoice(data, username, externalTx = null) {
  const pool = await poolPromise;
  await assertValidPayload(pool, data);

  const tienHang = Math.round(parseFloat(data.tien_hang) * 100) / 100;
  const tienThue = Math.round(parseFloat(data.tien_thue || 0) * 100) / 100;
  const tongTien = Math.round((tienHang + tienThue) * 100) / 100;

  const dup = await pool.request().input('so', sql.VarChar, String(data.so_hd).trim())
    .query('SELECT COUNT(*) AS n FROM sales_invoices WHERE so_hd = @so');
  if (dup.recordset[0].n) throw new Error(`Số hóa đơn ${data.so_hd} đã tồn tại.`);

  const rs = await (externalTx ? new sql.Request(externalTx) : pool.request())
    .input('so', sql.VarChar, String(data.so_hd).trim())
    .input('ngayHd', sql.Date, data.ngay_hd)
    .input('ngayCt', sql.Date, data.ngay_ct)
    .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
    .input('kh', sql.VarChar, String(data.ma_kh).trim())
    .input('dg', sql.NVarChar, data.dien_giai || null)
    .input('tienHang', sql.Numeric(19, 4), tienHang)
    .input('tienThue', sql.Numeric(19, 4), tienThue)
    .input('tongTien', sql.Numeric(19, 4), tongTien)
    .input('tkNo', sql.VarChar, String(data.tk_no).trim())
    .input('tkCoDt', sql.VarChar, String(data.tk_co_dt).trim())
    .input('tkCoThue', sql.VarChar, data.tk_co_thue ? String(data.tk_co_thue).trim() : null)
    .input('user', sql.VarChar, username)
    .query(`INSERT INTO sales_invoices
              (so_hd, ngay_hd, ngay_ct, ma_dvcs, ma_kh, dien_giai, tien_hang, tien_thue, tong_tien,
               tk_no, tk_co_dt, tk_co_thue, status, created_by)
            OUTPUT INSERTED.id
            VALUES (@so, @ngayHd, @ngayCt, @dvcs, @kh, @dg, @tienHang, @tienThue, @tongTien,
               @tkNo, @tkCoDt, @tkCoThue, 'draft', @user)`);
  return { id: rs.recordset[0].id, so_hd: String(data.so_hd).trim() };
}

export async function updateInvoice(id, data, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Hóa đơn ${inv.so_hd} đang ở trạng thái "${INVOICE_STATUS_LABELS[inv.status]}" — chỉ sửa được khi còn Nháp.`);
  }
  await assertValidPayload(pool, data);

  if (String(data.so_hd).trim() !== inv.so_hd) {
    const dup = await pool.request().input('so', sql.VarChar, String(data.so_hd).trim()).input('id', sql.Int, id)
      .query('SELECT COUNT(*) AS n FROM sales_invoices WHERE so_hd = @so AND id <> @id');
    if (dup.recordset[0].n) throw new Error(`Số hóa đơn ${data.so_hd} đã tồn tại.`);
  }

  const tienHang = Math.round(parseFloat(data.tien_hang) * 100) / 100;
  const tienThue = Math.round(parseFloat(data.tien_thue || 0) * 100) / 100;
  const tongTien = Math.round((tienHang + tienThue) * 100) / 100;

  await pool.request()
    .input('id', sql.Int, id)
    .input('so', sql.VarChar, String(data.so_hd).trim())
    .input('ngayHd', sql.Date, data.ngay_hd)
    .input('ngayCt', sql.Date, data.ngay_ct)
    .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
    .input('kh', sql.VarChar, String(data.ma_kh).trim())
    .input('dg', sql.NVarChar, data.dien_giai || null)
    .input('tienHang', sql.Numeric(19, 4), tienHang)
    .input('tienThue', sql.Numeric(19, 4), tienThue)
    .input('tongTien', sql.Numeric(19, 4), tongTien)
    .input('tkNo', sql.VarChar, String(data.tk_no).trim())
    .input('tkCoDt', sql.VarChar, String(data.tk_co_dt).trim())
    .input('tkCoThue', sql.VarChar, data.tk_co_thue ? String(data.tk_co_thue).trim() : null)
    .input('user', sql.VarChar, username)
    .query(`UPDATE sales_invoices SET
              so_hd = @so, ngay_hd = @ngayHd, ngay_ct = @ngayCt, ma_dvcs = @dvcs, ma_kh = @kh,
              dien_giai = @dg, tien_hang = @tienHang, tien_thue = @tienThue, tong_tien = @tongTien,
              tk_no = @tkNo, tk_co_dt = @tkCoDt, tk_co_thue = @tkCoThue,
              updated_at = GETDATE(), updated_by = @user
            WHERE id = @id`);
  return { id };
}

export async function deleteInvoice(id) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Chỉ xóa được hóa đơn ở trạng thái Nháp. Hóa đơn ${inv.so_hd} đang "${INVOICE_STATUS_LABELS[inv.status]}" — hãy dùng Hủy.`);
  }
  await pool.request().input('id', sql.Int, id).query('DELETE FROM sales_invoices WHERE id = @id');
  return { id, so_hd: inv.so_hd };
}

/**
 * Xác nhận hóa đơn. Nghiệp vụ đủ điều kiện (KH tồn tại, TK hợp lệ, kỳ mở, không
 * trùng) được TỰ ĐỘNG hạch toán ngay — kế toán không cần thao tác "Hạch toán"
 * riêng. Nếu có bất kỳ vấn đề gì (thiếu mapping, kỳ khóa, lỗi...), hóa đơn dừng
 * ở "confirmed" kèm `last_post_error` — xuất hiện ở hàng chờ ngoại lệ (Exception
 * Center) để kế toán xử lý, không tự đoán số liệu. Xem
 * docs/decisions/2026-07-07_automation-strategy.md mục 4/6.
 */
export async function confirmInvoice(id, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'draft') {
    throw new Error(`Chỉ xác nhận được hóa đơn ở trạng thái Nháp. Hóa đơn ${inv.so_hd} đang "${INVOICE_STATUS_LABELS[inv.status]}".`);
  }
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE sales_invoices SET status = 'confirmed', confirmed_by = @user, confirmed_at = GETDATE(),
              updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

  try {
    const posted = await postInvoice(id, username);
    return { id, so_hd: inv.so_hd, status: 'posted', autoPosted: true, stt_rec: posted.stt_rec, total: posted.total };
  } catch (err) {
    // Không tự đoán số liệu để "sửa" lỗi — dừng lại đúng ở "confirmed", ghi lý do
    // (đã được postInvoice/validateForPosting ghi vào last_post_error) và để hóa
    // đơn hiện ở Exception Center. Không ném lỗi ra ngoài vì việc XÁC NHẬN đã
    // thành công — chỉ việc TỰ ĐỘNG HẠCH TOÁN thất bại.
    return { id, so_hd: inv.so_hd, status: 'confirmed', autoPosted: false, postError: err.message };
  }
}

export async function cancelInvoice(id, username) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (!['draft', 'confirmed'].includes(inv.status)) {
    throw new Error(`Không thể hủy hóa đơn ${inv.so_hd} đang ở trạng thái "${INVOICE_STATUS_LABELS[inv.status]}". Hóa đơn đã hạch toán phải hủy ghi sổ trước.`);
  }
  await pool.request().input('id', sql.Int, id).input('user', sql.VarChar, username)
    .query(`UPDATE sales_invoices SET status = 'cancelled', cancelled_by = @user, cancelled_at = GETDATE(),
              updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
  return { id, so_hd: inv.so_hd, status: 'cancelled' };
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
  const lock = await checkDateLocked(pool, inv.ngay_ct);
  if (lock.locked) {
    errors.push(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hạch toán.`);
  }
  return { valid: errors.length === 0, errors, invoice: inv };
}

/** Ghi sổ: confirmed → posted. Bút toán qua Posting Engine (SALES_INV_POST, mã ct HD1). */
export async function postInvoice(id, username) {
  const pool = await poolPromise;
  const chk = await validateForPosting(id);
  if (!chk.valid) {
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, chk.errors.join(' '))
      .query('UPDATE sales_invoices SET last_post_error = @err WHERE id = @id');
    throw new Error(chk.errors.join(' '));
  }
  const inv = chk.invoice;

  const lines = [{
    tk_no: String(inv.tk_no).trim(),
    tk_co: String(inv.tk_co_dt).trim(),
    amount: parseFloat(inv.tien_hang),
    ma_kh: inv.ma_kh,
    dien_giai: `Hóa đơn ${inv.so_hd} — doanh thu`,
  }];
  if (parseFloat(inv.tien_thue) > 0) {
    lines.push({
      tk_no: String(inv.tk_no).trim(),
      tk_co: String(inv.tk_co_thue).trim(),
      amount: parseFloat(inv.tien_thue),
      ma_kh: inv.ma_kh,
      dien_giai: `Hóa đơn ${inv.so_hd} — thuế GTGT đầu ra`,
    });
  }

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'SALES_INV_POST',
      sourceModule: 'SALES_INVOICE',
      sourceRef: id,
      maCt: 'HD1',
      ngayCt: inv.ngay_ct,
      soCt: inv.so_hd,
      dienGiai: inv.dien_giai || `Hóa đơn bán hàng ${inv.so_hd}`,
      maDvcs: inv.ma_dvcs,
      username,
      lines,
    }, tx);

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ev', sql.Int, result.eventId)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_invoices SET status = 'posted', acc_event_id = @ev, last_post_error = NULL,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

    await tx.commit();
    return { id, so_hd: inv.so_hd, status: 'posted', stt_rec: result.sttRec, total: result.totalAmount };
  } catch (err) {
    await tx.rollback();
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, String(err.message).slice(0, 1000))
      .query('UPDATE sales_invoices SET last_post_error = @err WHERE id = @id');
    throw err;
  }
}

/** Hủy ghi sổ: posted → confirmed. Đảo bút toán qua Posting Engine, kiểm tra khóa kỳ. */
export async function unpostInvoice(id, username, reason) {
  const pool = await poolPromise;
  const inv = await getInvoiceById(id);
  if (inv.status !== 'posted') {
    throw new Error(`Hóa đơn ${inv.so_hd} chưa hạch toán — không thể hủy ghi sổ.`);
  }
  const lock = await checkDateLocked(pool, inv.ngay_ct);
  if (lock.locked) {
    throw new Error(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hủy ghi sổ.`);
  }

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(inv.acc_event_id, username, tx, reason);
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('user', sql.VarChar, username)
      .query(`UPDATE sales_invoices SET status = 'confirmed', acc_event_id = NULL,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
    return { id, so_hd: inv.so_hd, status: 'confirmed' };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
