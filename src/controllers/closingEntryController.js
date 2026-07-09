/**
 * closingEntryController.js — API endpoints cho bút toán kết chuyển cuối kỳ
 *
 * GET  /api/v1/closing/:periodId/preview  — Preview bút toán trước khi ghi sổ
 * POST /api/v1/closing/:periodId/execute  — Thực hiện kết chuyển (ghi ct00)
 * POST /api/v1/closing/:periodId/reverse  — Hoàn tác kết chuyển
 */
import { poolPromise } from '../config/db.js';
import {
  previewClosingEntries,
  executeClosingEntries,
  reverseClosingEntries,
} from '../services/closingEntryService.js';
import { logAudit } from '../utils/logger.js';

export async function getClosingPreview(req, res) {
  try {
    const pool   = await poolPromise;
    const periodId = parseInt(req.params.periodId);

    if (isNaN(periodId)) {
      return res.status(400).json({ success: false, error: { message: 'periodId không hợp lệ.' } });
    }

    const data = await previewClosingEntries(pool, periodId);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('getClosingPreview error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'CLOSING_PREVIEW_ERROR', message: err.message }
    });
  }
}

export async function postClosingEntries(req, res) {
  try {
    const pool     = await poolPromise;
    const periodId = parseInt(req.params.periodId);
    const username = req.user?.username || 'system';

    if (isNaN(periodId)) {
      return res.status(400).json({ success: false, error: { message: 'periodId không hợp lệ.' } });
    }

    const result = await executeClosingEntries(pool, periodId, username);
    await logAudit(username, 'CLOSE_PERIOD', 'accounting_periods', String(periodId), null, result, req.ip);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('postClosingEntries error:', err);
    const status = err.message.includes('đã bị khóa') || err.message.includes('đã có bút toán') ? 409 : 500;
    return res.status(status).json({
      success: false,
      error: { code: 'CLOSING_EXECUTE_ERROR', message: err.message }
    });
  }
}

export async function postReverseClosing(req, res) {
  try {
    const pool     = await poolPromise;
    const periodId = parseInt(req.params.periodId);
    const username = req.user?.username || 'system';

    if (isNaN(periodId)) {
      return res.status(400).json({ success: false, error: { message: 'periodId không hợp lệ.' } });
    }

    const result = await reverseClosingEntries(pool, periodId, username);
    await logAudit(username, 'REVERSE_CLOSE_PERIOD', 'accounting_periods', String(periodId), null, result, req.ip);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('postReverseClosing error:', err);
    const status = err.message.includes('đã bị khóa') || err.message.includes('chưa có') ? 409 : 500;
    return res.status(status).json({
      success: false,
      error: { code: 'CLOSING_REVERSE_ERROR', message: err.message }
    });
  }
}
