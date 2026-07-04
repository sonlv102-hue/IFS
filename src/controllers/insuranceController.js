import { InsuranceService } from '../services/insuranceService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data) => res.json({ success: true, data });
const fail = (res, code, message, status = 400) =>
  res.status(status).json({ success: false, error: { code, message } });
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    console.error('Insurance API error:', e.message);
    fail(res, 'INSURANCE_ERROR', e.message);
  }
};

export const getInsRules = handle(async (req, res) => {
  ok(res, await InsuranceService.getRules(req.query.period));
});

export const computeInsRun = handle(async (req, res) => {
  const result = await InsuranceService.computeRun(req.body.period, req.body.branch, req.user.username);
  await logAudit(req.user.username, 'COMPUTE', 'ins_runs', `${req.body.period}:${req.body.branch || 'CTY'}`,
    null, result, req.ip);
  ok(res, result);
});

export const listInsRuns = handle(async (req, res) => {
  ok(res, await InsuranceService.listRuns(req.query.branch || null));
});

export const getInsRunDetail = handle(async (req, res) => {
  ok(res, await InsuranceService.getRunDetail(parseInt(req.params.id, 10)));
});

export const postInsRun = handle(async (req, res) => {
  const result = await InsuranceService.postRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'POST', 'ins_runs', req.params.id, null, {
    employer: result.employer?.sttRec, employee: result.employee?.sttRec
  }, req.ip);
  ok(res, result);
});

export const unpostInsRun = handle(async (req, res) => {
  const result = await InsuranceService.unpostRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'UNPOST', 'ins_runs', req.params.id, null, result, req.ip);
  ok(res, result);
});

export const reconcileInsurance = handle(async (req, res) => {
  ok(res, await InsuranceService.reconcileWithPayroll(req.query.period, req.query.branch || null));
});
