/**
 * purchaseInvoiceController.js — API Hóa đơn mua hàng tối thiểu (PUR-INV-MIN-T01)
 *
 * GET    /api/v1/purchase-invoices                 — danh sách (lọc status/needsPosting/date/kh/search, phân trang)
 * GET    /api/v1/purchase-invoices/:id             — chi tiết (header + dòng)
 * POST   /api/v1/purchase-invoices                 — tạo nháp (purchase_invoice.manage)
 * PUT    /api/v1/purchase-invoices/:id             — sửa nháp (purchase_invoice.manage)
 * DELETE /api/v1/purchase-invoices/:id             — xóa nháp (purchase_invoice.manage)
 * POST   /api/v1/purchase-invoices/:id/confirm     — xác nhận (purchase_invoice.manage)
 * POST   /api/v1/purchase-invoices/:id/cancel      — hủy (purchase_invoice.manage)
 * GET    /api/v1/purchase-invoices/:id/validate    — kiểm tra dữ liệu trước khi hạch toán
 * POST   /api/v1/purchase-invoices/:id/post        — ghi sổ qua Posting Engine (purchase_invoice.manage)
 * POST   /api/v1/purchase-invoices/:id/unpost      — hủy ghi sổ (posted → reversed, terminal)
 * GET    /api/v1/warehouses                        — danh mục kho (purchase_invoice.view)
 */
import {
  listInvoices, getInvoiceById, createInvoice, updateInvoice, deleteInvoice,
  confirmInvoice, cancelInvoice, validateForPosting, postInvoice, unpostInvoice,
  listWarehouses,
} from '../services/purchaseInvoiceService.js';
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
    console.error('getInvoiceList (purchase) error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách hóa đơn mua hàng.' } });
  }
}

export async function getInvoiceDetail(req, res) {
  try { return ok(res, await getInvoiceById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateInvoice(req, res) {
  try {
    const result = await createInvoice(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'purchase_invoices', String(result.id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã tạo hóa đơn mua ${result.so_hd_ncc} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateInvoice(req, res) {
  try {
    const result = await updateInvoice(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'purchase_invoices', req.params.id, null, req.body, req.ip);
    return ok(res, { ...result, message: 'Đã cập nhật hóa đơn mua hàng.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteInvoiceHandler(req, res) {
  try {
    const result = await deleteInvoice(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'purchase_invoices', req.params.id, null, null, req.ip);
    return ok(res, { ...result, message: `Đã xóa hóa đơn mua ${result.so_hd_ncc}.` });
  } catch (err) { return bad(res, err); }
}

export async function confirmInvoiceHandler(req, res) {
  try {
    const result = await confirmInvoice(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CONFIRM', 'purchase_invoices', req.params.id, null, result, req.ip);
    const message = result.autoPosted
      ? `Hóa đơn ${result.so_hd_ncc} đã xác nhận và TỰ ĐỘNG hạch toán (stt_rec ${result.stt_rec}).`
      : `Hóa đơn ${result.so_hd_ncc} đã xác nhận nhưng CHƯA tự động hạch toán được: ${result.postError} — xem Hàng chờ ngoại lệ.`;
    return ok(res, { ...result, message });
  } catch (err) { return bad(res, err); }
}

export async function cancelInvoiceHandler(req, res) {
  try {
    const result = await cancelInvoice(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CANCEL', 'purchase_invoices', req.params.id, null, { status: result.status }, req.ip);
    return ok(res, { ...result, message: `Đã hủy hóa đơn mua ${result.so_hd_ncc}.` });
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
    await logAudit(req.user.username, 'POST', 'purchase_invoices', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hạch toán hóa đơn mua ${result.so_hd_ncc} (stt_rec ${result.stt_rec}).` });
  } catch (err) { return bad(res, err); }
}

export async function unpostInvoiceHandler(req, res) {
  try {
    const result = await unpostInvoice(parseInt(req.params.id, 10), req.user.username, req.body?.reason);
    await logAudit(req.user.username, 'UNPOST', 'purchase_invoices', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hủy ghi sổ hóa đơn mua ${result.so_hd_ncc} (không thể phục hồi — lập chứng từ mới nếu cần sửa).` });
  } catch (err) { return bad(res, err); }
}

export async function getWarehouseList(req, res) {
  try { return ok(res, await listWarehouses(req.query.search || null)); }
  catch (err) {
    console.error('getWarehouseList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh mục kho.' } });
  }
}
