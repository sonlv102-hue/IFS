/**
 * fxRevalueController.js — API đánh giá lại ngoại tệ
 *
 * GET  /api/v1/reports/fx-revalue?toDate=YYYY-MM-DD[&fromDate=...][&branch=...][&ma_nt=...]
 *   → Tính chênh lệch tỷ giá cuối kỳ, đề xuất định khoản (chưa ghi sổ)
 *
 * POST /api/v1/reports/fx-revalue/post    { toDate, fromDate?, branch? }
 *   → Ghi sổ tự động qua Posting Engine (event FX_REVALUE, ma_ct CL1)
 * POST /api/v1/reports/fx-revalue/unpost  { toDate, branch? }
 *   → Hủy ghi sổ
 */
import { poolPromise } from '../config/db.js';
import { computeFxPositions, postFxRevalue, unpostFxRevalue } from '../services/fxRevalueService.js';
import { logAudit } from '../utils/logger.js';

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

export async function postFxRevalueHandler(req, res) {
  const { toDate, fromDate, branch } = req.body;
  if (!toDate) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cần tham số toDate.' } });
  }
  try {
    const result = await postFxRevalue(toDate, fromDate || null, branch || null, req.user.username);
    await logAudit(req.user.username, 'POST', 'acc_events', String(result.eventId), null, result, req.ip);
    return res.json({ success: true, data: { ...result, message: `Đã ghi sổ đánh giá lại ngoại tệ (${result.lineCount} dòng, stt_rec ${result.sttRec}).` } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { code: 'POSTING_FAILED', message: err.message } });
  }
}

export async function unpostFxRevalueHandler(req, res) {
  const { toDate, branch } = req.body;
  if (!toDate) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cần tham số toDate.' } });
  }
  try {
    const result = await unpostFxRevalue(toDate, branch || null, req.user.username);
    await logAudit(req.user.username, 'UNPOST', 'acc_events', String(result.eventId), null, result, req.ip);
    return res.json({ success: true, data: { ...result, message: 'Đã hủy ghi sổ đánh giá lại ngoại tệ.' } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { code: 'UNPOSTING_FAILED', message: err.message } });
  }
}
