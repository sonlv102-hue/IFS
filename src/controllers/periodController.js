/**
 * periodController.js — Controller quản lý kỳ kế toán
 *
 * Routes:
 *  GET  /api/v1/periods                — Danh sách kỳ (có filter year, type)
 *  POST /api/v1/periods/:id/lock       — Khóa kỳ          [admin.manage]
 *  POST /api/v1/periods/:id/unlock     — Mở lại kỳ        [admin.manage]
 *  GET  /api/v1/periods/check?date=... — Kiểm tra ngày     [mọi user đã login]
 */
import { poolPromise } from '../config/db.js';
import * as PeriodService from '../services/periodService.js';
import { logAudit } from '../utils/logger.js';

export async function listPeriods(req, res) {
  try {
    const pool = await poolPromise;
    const periods = await PeriodService.getPeriods(pool, {
      year: req.query.year,
      type: req.query.type || 'monthly'
    });
    return res.json({ success: true, data: periods });
  } catch (err) {
    console.error('Error in listPeriods:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
}

export async function lockPeriod(req, res) {
  try {
    const pool   = await poolPromise;
    const { note } = req.body;
    const updated = await PeriodService.lockPeriod(pool, parseInt(req.params.id), req.user.username, note);
    await logAudit(req.user.username, 'LOCK_PERIOD', 'accounting_periods', req.params.id, null, { note }, req.ip);
    return res.json({ success: true, data: updated, message: 'Kỳ kế toán đã được khóa.' });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, error: { code: 'PERIOD_ERROR', message: err.message } });
  }
}

export async function unlockPeriod(req, res) {
  try {
    const pool    = await poolPromise;
    const { reason } = req.body;
    const updated = await PeriodService.unlockPeriod(pool, parseInt(req.params.id), req.user.username, reason);
    await logAudit(req.user.username, 'UNLOCK_PERIOD', 'accounting_periods', req.params.id, null, { reason }, req.ip);
    return res.json({ success: true, data: updated, message: 'Kỳ kế toán đã được mở lại.' });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, error: { code: 'PERIOD_ERROR', message: err.message } });
  }
}

export async function checkPeriodDate(req, res) {
  const { date } = req.query;
  if (!date) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cần tham số date.' } });
  try {
    const pool   = await poolPromise;
    const result = await PeriodService.checkDateLocked(pool, date);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
}
