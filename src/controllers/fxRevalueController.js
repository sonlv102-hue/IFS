/**
 * fxRevalueController.js — API đánh giá lại ngoại tệ
 *
 * GET /api/v1/reports/fx-revalue?toDate=YYYY-MM-DD[&fromDate=...][&branch=...][&ma_nt=...]
 *   → Tính chênh lệch tỷ giá cuối kỳ, đề xuất định khoản (chưa ghi sổ)
 *
 * POST /api/v1/reports/fx-revalue/post
 *   → Ghi bút toán đánh giá lại vào ct00 / ph11 (CHƯA IMPLEMENT — Phase 2)
 */
import { poolPromise } from '../config/db.js';
import { computeFxPositions } from '../services/fxRevalueService.js';

export async function getFxRevaluePreview(req, res) {
  const { toDate, fromDate, branch, ma_nt } = req.query;
  if (!toDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Cần tham số toDate (ngày đánh giá lại).' }
    });
  }
  try {
    const pool   = await poolPromise;
    const result = await computeFxPositions(pool, toDate, fromDate || null, branch || null, ma_nt || null);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error in getFxRevaluePreview:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
}
