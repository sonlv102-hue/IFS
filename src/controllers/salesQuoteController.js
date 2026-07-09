/**
 * salesQuoteController.js — API Báo giá bán hàng (SALE-QUOTE-T01)
 *
 * GET    /api/v1/sales-quotes                 — danh sách (lọc status/onlyOverdue/search, phân trang)
 * GET    /api/v1/sales-quotes/:id             — chi tiết (header + dòng)
 * POST   /api/v1/sales-quotes                 — tạo nháp (sales_quote.manage)
 * PUT    /api/v1/sales-quotes/:id             — sửa nháp (sales_quote.manage)
 * DELETE /api/v1/sales-quotes/:id             — xóa nháp (sales_quote.manage)
 * POST   /api/v1/sales-quotes/:id/send        — draft -> sent
 * POST   /api/v1/sales-quotes/:id/accept      — sent -> accepted
 * POST   /api/v1/sales-quotes/:id/reject      — sent -> rejected
 * POST   /api/v1/sales-quotes/:id/expire      — sent -> expired
 * POST   /api/v1/sales-quotes/:id/convert     — accepted -> converted (tạo sales_invoices draft mới)
 */
import {
  listQuotes, getQuoteById, createQuote, updateQuote, deleteQuote,
  markSent, markAccepted, markRejected, markExpired, convertToInvoice,
} from '../services/salesQuoteService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, err) => res.status(400).json({ success: false, error: { message: err.message } });

export async function getQuoteList(req, res) {
  try {
    const data = await listQuotes({
      status: req.query.status || null,
      onlyOverdue: req.query.onlyOverdue === '1' || req.query.onlyOverdue === 'true',
      search: req.query.search || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
    });
    return ok(res, data);
  } catch (err) {
    console.error('getQuoteList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách báo giá.' } });
  }
}

export async function getQuoteDetail(req, res) {
  try { return ok(res, await getQuoteById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateQuote(req, res) {
  try {
    const result = await createQuote(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'sales_quotes', String(result.id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã tạo báo giá #${result.id} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateQuote(req, res) {
  try {
    const result = await updateQuote(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'sales_quotes', req.params.id, null, req.body, req.ip);
    return ok(res, { ...result, message: 'Đã cập nhật báo giá.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteQuoteHandler(req, res) {
  try {
    const result = await deleteQuote(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'sales_quotes', req.params.id, null, null, req.ip);
    return ok(res, { ...result, message: 'Đã xóa báo giá.' });
  } catch (err) { return bad(res, err); }
}

export async function sendQuoteHandler(req, res) {
  try {
    const result = await markSent(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'SEND', 'sales_quotes', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã đánh dấu báo giá là Đã gửi.' });
  } catch (err) { return bad(res, err); }
}

export async function acceptQuoteHandler(req, res) {
  try {
    const result = await markAccepted(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'ACCEPT', 'sales_quotes', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã đánh dấu báo giá là Đã chấp nhận.' });
  } catch (err) { return bad(res, err); }
}

export async function rejectQuoteHandler(req, res) {
  try {
    const result = await markRejected(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'REJECT', 'sales_quotes', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã đánh dấu báo giá là Đã từ chối.' });
  } catch (err) { return bad(res, err); }
}

export async function expireQuoteHandler(req, res) {
  try {
    const result = await markExpired(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'EXPIRE', 'sales_quotes', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã đánh dấu báo giá là Hết hạn.' });
  } catch (err) { return bad(res, err); }
}

export async function convertQuoteHandler(req, res) {
  try {
    const result = await convertToInvoice(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'CONVERT', 'sales_quotes', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã chuyển đổi báo giá thành hóa đơn ${result.so_hd} (Nháp) — vào "Hóa đơn bán hàng cần hạch toán" để hoàn tất.` });
  } catch (err) { return bad(res, err); }
}
