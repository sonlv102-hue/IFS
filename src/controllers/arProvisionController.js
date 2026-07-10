/**
 * arProvisionController.js — API Dự phòng phải thu khó đòi (TK 2293, theo TT48/2019)
 *
 * GET  /api/v1/reports/ar-provision-preview?asOfDate=YYYY-MM-DD[&branch=...]
 *   → Tính số dự phòng cần có theo tuổi nợ TK 131, so với số dư 2293 hiện tại (chưa ghi sổ)
 *
 * POST /api/v1/ar-provision/post    { asOfDate, branch? }
 *   → Ghi sổ chênh lệch qua Posting Engine (event AR_PROVISION, ma_ct CL1)
 * POST /api/v1/ar-provision/unpost  { asOfDate, branch? }
 *   → Hủy ghi sổ
 */
import { previewProvision, postProvisionAdjustment, unpostProvisionAdjustment } from '../services/arProvisionService.js';
import { logAudit } from '../utils/logger.js';

export async function getProvisionPreview(req, res) {
  const { asOfDate, branch } = req.query;
  if (!asOfDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Cần tham số asOfDate (ngày tính dự phòng).' }
    });
  }
  try {
    const result = await previewProvision(asOfDate, branch || null);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error in getProvisionPreview:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
}

export async function postProvisionHandler(req, res) {
  const { asOfDate, branch } = req.body;
  if (!asOfDate) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cần tham số asOfDate.' } });
  }
  try {
    const result = await postProvisionAdjustment(asOfDate, branch || null, req.user.username);
    await logAudit(req.user.username, 'POST', 'acc_events', String(result.eventId), null, result, req.ip);
    return res.json({ success: true, data: { ...result, message: `Đã ghi sổ điều chỉnh dự phòng phải thu khó đòi (stt_rec ${result.sttRec}).` } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { code: 'POSTING_FAILED', message: err.message } });
  }
}

export async function unpostProvisionHandler(req, res) {
  const { asOfDate, branch } = req.body;
  if (!asOfDate) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cần tham số asOfDate.' } });
  }
  try {
    const result = await unpostProvisionAdjustment(asOfDate, branch || null, req.user.username);
    await logAudit(req.user.username, 'UNPOST', 'acc_events', String(result.eventId), null, result, req.ip);
    return res.json({ success: true, data: { ...result, message: 'Đã hủy ghi sổ điều chỉnh dự phòng.' } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { code: 'UNPOSTING_FAILED', message: err.message } });
  }
}
