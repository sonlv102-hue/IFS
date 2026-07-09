/**
 * purchaseAllocationController.js — API Phân bổ chi phí mua hàng (PUR-ALLOC-T01)
 *
 * GET    /api/v1/purchase-allocations                  — danh sách (lọc status/search, phân trang)
 * GET    /api/v1/purchase-allocations/allocatable-lines — dòng nhập có thể chọn để phân bổ (tìm kiếm/phân trang)
 * GET    /api/v1/purchase-allocations/:id              — chi tiết (header + dòng đã tính)
 * POST   /api/v1/purchase-allocations                  — tạo nháp (purchase_allocation.manage)
 * PUT    /api/v1/purchase-allocations/:id              — sửa header (purchase_allocation.manage)
 * DELETE /api/v1/purchase-allocations/:id               — xóa nháp (purchase_allocation.manage)
 * POST   /api/v1/purchase-allocations/:id/calculate     — tính toán (có thể chạy lại)
 * POST   /api/v1/purchase-allocations/:id/cancel        — hủy
 * GET    /api/v1/purchase-allocations/:id/validate      — kiểm tra trước khi hạch toán
 * POST   /api/v1/purchase-allocations/:id/post          — ghi sổ qua Posting Engine
 * POST   /api/v1/purchase-allocations/:id/unpost        — hủy ghi sổ (posted → reversed, terminal)
 * GET    /api/v1/purchase-allocations/ledger/:goodsReceiptLineId  — ledger chi tiết 1 dòng nhập
 * POST   /api/v1/purchase-allocations/ledger                       — ghi 1 chuyển động tiêu thụ/đảo/
 *        điều chuyển vào ledger (cơ chế tối thiểu hỗ trợ truy vết — KHÔNG PHẢI chứng từ Xuất kho)
 */
import {
  listAllocations, listAllocatableLines, getAllocationById, createAllocation, updateAllocationHeader,
  deleteAllocation, calculateAllocation, cancelAllocation, validateForPosting, postAllocation, unpostAllocation,
  recordInventoryIssueAllocation, getInventoryLedger,
} from '../services/purchaseAllocationService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, err) => res.status(400).json({ success: false, error: { message: err.message } });

export async function getAllocationList(req, res) {
  try {
    const data = await listAllocations({
      status: req.query.status || null,
      search: req.query.search || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
    });
    return ok(res, data);
  } catch (err) {
    console.error('getAllocationList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách phân bổ chi phí mua hàng.' } });
  }
}

export async function getAllocatableLinesHandler(req, res) {
  try {
    const data = await listAllocatableLines({
      search: req.query.search || null,
      maKho: req.query.maKho || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
    });
    return ok(res, data);
  } catch (err) {
    console.error('getAllocatableLinesHandler error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách dòng nhập có thể phân bổ.' } });
  }
}

export async function getAllocationDetail(req, res) {
  try { return ok(res, await getAllocationById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateAllocation(req, res) {
  try {
    const result = await createAllocation(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'purchase_cost_allocations', String(result.id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã tạo chứng từ phân bổ #${result.id} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateAllocation(req, res) {
  try {
    const result = await updateAllocationHeader(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'purchase_cost_allocations', req.params.id, null, req.body, req.ip);
    return ok(res, { ...result, message: 'Đã cập nhật chứng từ phân bổ.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteAllocationHandler(req, res) {
  try {
    const result = await deleteAllocation(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'purchase_cost_allocations', req.params.id, null, null, req.ip);
    return ok(res, { ...result, message: 'Đã xóa chứng từ phân bổ.' });
  } catch (err) { return bad(res, err); }
}

export async function calculateAllocationHandler(req, res) {
  try {
    const result = await calculateAllocation(parseInt(req.params.id, 10), req.body?.lines || [], req.user.username);
    await logAudit(req.user.username, 'CALCULATE', 'purchase_cost_allocations', req.params.id, null, { lineCount: result.lines?.length }, req.ip);
    return ok(res, { ...result, message: `Đã tính toán phân bổ cho ${result.lines?.length || 0} dòng nhập.` });
  } catch (err) { return bad(res, err); }
}

export async function cancelAllocationHandler(req, res) {
  try {
    const result = await cancelAllocation(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'CANCEL', 'purchase_cost_allocations', req.params.id, null, { status: result.status }, req.ip);
    return ok(res, { ...result, message: 'Đã hủy chứng từ phân bổ.' });
  } catch (err) { return bad(res, err); }
}

export async function validateAllocationHandler(req, res) {
  try {
    const result = await validateForPosting(parseInt(req.params.id, 10));
    return ok(res, result);
  } catch (err) { return bad(res, err); }
}

export async function postAllocationHandler(req, res) {
  try {
    const result = await postAllocation(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'POST', 'purchase_cost_allocations', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: `Đã hạch toán phân bổ chi phí (stt_rec ${result.stt_rec}).` });
  } catch (err) { return bad(res, err); }
}

export async function unpostAllocationHandler(req, res) {
  try {
    const result = await unpostAllocation(parseInt(req.params.id, 10), req.user.username, req.body?.reason);
    await logAudit(req.user.username, 'UNPOST', 'purchase_cost_allocations', req.params.id, null, result, req.ip);
    return ok(res, { ...result, message: 'Đã hủy ghi sổ phân bổ chi phí (không thể phục hồi — lập chứng từ mới nếu cần sửa).' });
  } catch (err) { return bad(res, err); }
}

export async function getLedgerHandler(req, res) {
  try { return ok(res, await getInventoryLedger(parseInt(req.params.goodsReceiptLineId, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postLedgerHandler(req, res) {
  try {
    const result = await recordInventoryIssueAllocation(req.body, req.user.username);
    await logAudit(req.user.username, 'RECORD_MOVEMENT', 'inventory_issue_allocations', String(result.goods_receipt_line_id), null, req.body, req.ip);
    return ok(res, { ...result, message: `Đã ghi chuyển động kho — dòng nhập #${result.goods_receipt_line_id} còn tồn cập nhật.` }, 201);
  } catch (err) { return bad(res, err); }
}
