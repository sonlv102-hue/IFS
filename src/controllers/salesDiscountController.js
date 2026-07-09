/**
 * salesDiscountController.js — API Giảm giá hàng bán sau ghi sổ (SALE-DISC-T01)
 *
 * GET    /api/v1/sales-discounts                 — danh sách (lọc status/needsPosting/search, phân trang)
 * GET    /api/v1/sales-discounts/:id             — chi tiết (header + dòng)
 * GET    /api/v1/sales-discounts/invoice-remaining/:invoiceId — giá trị còn có thể giảm của 1 hóa đơn
 * POST   /api/v1/sales-discounts                 — tạo nháp (sales_discount.manage)
 * PUT    /api/v1/sales-discounts/:id             — sửa nháp (sales_discount.manage)
 * DELETE /api/v1/sales-discounts/:id             — xóa nháp (sales_discount.manage)
 * POST   /api/v1/sales-discounts/:id/confirm     — xác nhận (tự động hạch toán nếu hợp lệ)
 * POST   /api/v1/sales-discounts/:id/cancel      — hủy
 * GET    /api/v1/sales-discounts/:id/validate    — kiểm tra trước khi hạch toán
 * POST   /api/v1/sales-discounts/:id/post        — ghi sổ qua Posting Engine
 * POST   /api/v1/sales-discounts/:id/unpost      — hủy ghi sổ (posted → reversed, terminal)
 */
import {
  listDiscounts, getDiscountById, getInvoiceDiscountRemaining, createDiscount, updateDiscount,
  deleteDiscount, confirmDiscount, cancelDiscount, validateForPosting, postDiscount, unpostDiscount,
} from '../services/salesDiscountService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, err) => res.status(400).json({ success: false, error: { message: err.message } });

export async function getDiscountList(req, res) {
  try {
    const data = await listDiscounts({
      status: req.query.status || null,
      needsPosting: req.query.needsPosting === '1' || req.query.needsPosting === 'true',
      search: req.query.search || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
    });
    return ok(res, data);
  } catch (err) {
    console.error('getDiscountList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách giảm giá hàng bán.' } });
  }
}

export async function getDiscountDetail(req, res) {
  try { return ok(res, await getDiscountById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function getInvoiceRemainingHandler(req, res) {
  try { return ok(res, await getInvoiceDiscountRemaining(parseInt(req.params.invoiceId, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateDiscount(req, res) {
  try {
    const result = await createDiscount(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'sales_discounts', String(result.id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã tạo chứng từ giảm giá #${result.id} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateDiscount(req, res) {
  try {
    const result = await updateDiscount(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'sales_discounts', req.params.id, null, req.body, req.ip);
    return ok(res, { ...result, message: 'Đã cập nhật chứng từ giảm giá.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteDiscountHandler(req, res) {
  try {
    const result = await deleteDiscount(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'sales_discounts', req.params.id, null, null, req.ip);
    return ok(res, { ...result, message: 'Đã xóa chứng từ giảm giá.' });
  } catch (err) { return bad(res, err); }
}

export async function confirmDiscountHandler(req, res) {
  try {
    const result = await confirmDiscount(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CONFIRM', 'sales_discounts', req.params.id, null, result, req.ip);
    const message = result.autoPosted
      ? `Chứng từ giảm giá đã xác nhận và TỰ ĐỘNG hạch toán (stt_rec ${result.stt_rec}).`
      : `Chứng từ giảm giá đã xác nhận nhưng CHƯA tự động hạch toán được: ${result.postError} — xem Hàng chờ ngoại lệ.`;
    return ok(res, { ...result, message });
  } catch (err) { return bad(res, err); }
}

export async function cancelDiscountHandler(req, res) {
  try {
    const result = await cancelDiscount(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CANCEL', 'sales_discounts', req.params.id, null, { status: result.status }, req.ip);
    return ok(res, { ...result, message: 'Đã hủy chứng từ giảm giá.' });
  } catch (err) { return bad(res, err); }
}

export async function validateDiscountHandler(req, res) {
  try { return ok(res, await validateForPosting(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postDiscountHandler(req, res) {
  try {
    const result = await postDiscount(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'POST', 'sales_discounts', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hạch toán giảm giá hàng bán (stt_rec ${result.stt_rec}).` });
  } catch (err) { return bad(res, err); }
}

export async function unpostDiscountHandler(req, res) {
  try {
    const result = await unpostDiscount(parseInt(req.params.id, 10), req.user.username, req.body?.reason);
    await logAudit(req.user.username, 'UNPOST', 'sales_discounts', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã hủy ghi sổ giảm giá hàng bán (không thể phục hồi — lập chứng từ mới nếu cần sửa).' });
  } catch (err) { return bad(res, err); }
}
