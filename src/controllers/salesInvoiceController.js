/**
 * salesInvoiceController.js — API Hóa đơn bán hàng cần hạch toán (SALES-INV-T01)
 *
 * GET    /api/v1/sales-invoices                 — danh sách (lọc status/needsPosting/date/kh/search, phân trang)
 * GET    /api/v1/sales-invoices/:id             — chi tiết
 * POST   /api/v1/sales-invoices                 — tạo nháp (sales_invoice.manage)
 * PUT    /api/v1/sales-invoices/:id             — sửa nháp (sales_invoice.manage)
 * DELETE /api/v1/sales-invoices/:id             — xóa nháp (sales_invoice.manage)
 * POST   /api/v1/sales-invoices/:id/confirm     — xác nhận (sales_invoice.manage)
 * POST   /api/v1/sales-invoices/:id/cancel      — hủy (sales_invoice.manage)
 * GET    /api/v1/sales-invoices/:id/validate    — kiểm tra dữ liệu trước khi hạch toán
 * POST   /api/v1/sales-invoices/:id/post        — ghi sổ qua Posting Engine (sales_invoice.manage)
 * POST   /api/v1/sales-invoices/:id/unpost      — hủy ghi sổ (sales_invoice.manage)
 */
import {
  listInvoices, getInvoiceById, createInvoice, updateInvoice, deleteInvoice,
  confirmInvoice, cancelInvoice, validateForPosting, postInvoice, unpostInvoice,
  INVOICE_STATUS_LABELS,
} from '../services/salesInvoiceService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, err) => res.status(400).json({ success: false, error: { message: err.message } });

export async function getInvoiceList(req, res) {
  try {
    const data = await listInvoices({
      status: req.query.status || null,
      needsPosting: req.query.needsPosting === '1' || req.query.needsPosting === 'true',
      fromDate: req.query.fromDate || null,
      toDate: req.query.toDate || null,
      maKh: req.query.maKh || null,
      search: req.query.search || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
    });
    return ok(res, data);
  } catch (err) {
    console.error('getInvoiceList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách hóa đơn bán hàng.' } });
  }
}

export async function getInvoiceDetail(req, res) {
  try { return ok(res, await getInvoiceById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateInvoice(req, res) {
  try {
    const result = await createInvoice(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'sales_invoices', String(result.id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã tạo hóa đơn ${result.so_hd} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateInvoice(req, res) {
  try {
    const result = await updateInvoice(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'sales_invoices', req.params.id, null, req.body, req.ip);
    return ok(res, { ...result, message: 'Đã cập nhật hóa đơn.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteInvoiceHandler(req, res) {
  try {
    const result = await deleteInvoice(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'sales_invoices', req.params.id, null, null, req.ip);
    return ok(res, { ...result, message: `Đã xóa hóa đơn ${result.so_hd}.` });
  } catch (err) { return bad(res, err); }
}

export async function confirmInvoiceHandler(req, res) {
  try {
    const result = await confirmInvoice(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CONFIRM', 'sales_invoices', req.params.id, null, result, req.ip);
    const message = result.autoPosted
      ? `Hóa đơn ${result.so_hd} đã xác nhận và TỰ ĐỘNG hạch toán (stt_rec ${result.stt_rec}).`
      : `Hóa đơn ${result.so_hd} đã xác nhận nhưng CHƯA tự động hạch toán được: ${result.postError} — xem Hàng chờ ngoại lệ.`;
    return ok(res, { ...result, message });
  } catch (err) { return bad(res, err); }
}

export async function cancelInvoiceHandler(req, res) {
  try {
    const result = await cancelInvoice(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CANCEL', 'sales_invoices', req.params.id, null, { status: result.status }, req.ip);
    return ok(res, { ...result, message: `Đã hủy hóa đơn ${result.so_hd}.` });
  } catch (err) { return bad(res, err); }
}

export async function validateInvoiceHandler(req, res) {
  try {
    const result = await validateForPosting(parseInt(req.params.id, 10));
    return ok(res, result);
  } catch (err) { return bad(res, err); }
}

export async function postInvoiceHandler(req, res) {
  try {
    const result = await postInvoice(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'POST', 'sales_invoices', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hạch toán hóa đơn ${result.so_hd} (stt_rec ${result.stt_rec}).` });
  } catch (err) { return bad(res, err); }
}

export async function unpostInvoiceHandler(req, res) {
  try {
    const result = await unpostInvoice(parseInt(req.params.id, 10), req.user.username, req.body?.reason);
    await logAudit(req.user.username, 'UNPOST', 'sales_invoices', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hủy ghi sổ hóa đơn ${result.so_hd}.` });
  } catch (err) { return bad(res, err); }
}
