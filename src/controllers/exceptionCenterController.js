/**
 * exceptionCenterController.js — API Accounting Exception Center (v1)
 *
 * GET /api/v1/exceptions — danh sách ngoại lệ tổng hợp (lọc module/severity, phân trang)
 */
import { listExceptions } from '../services/exceptionCenterService.js';

export async function getExceptionList(req, res) {
  try {
    const data = await listExceptions({
      module: req.query.module || null,
      severity: req.query.severity || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '50', 10), 200),
    });
    return res.json({ success: true, data });
  } catch (err) {
    console.error('getExceptionList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được hàng chờ ngoại lệ.' } });
  }
}
