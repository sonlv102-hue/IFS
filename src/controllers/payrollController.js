import { PayrollService } from '../services/payrollService.js';
import { getMonthlyReport } from '../services/payrollReportService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data) => res.json({ success: true, data });
const fail = (res, code, message, status = 400) =>
  res.status(status).json({ success: false, error: { code, message } });
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    console.error('Payroll API error:', e.message);
    fail(res, 'PAYROLL_ERROR', e.message);
  }
};

// ===== Nhân viên =====
export const listEmployees = handle(async (req, res) => {
  ok(res, await PayrollService.listEmployees({
    branch: req.query.branch, status: req.query.status, search: req.query.search
  }));
});

export const importEmployees = handle(async (req, res) => {
  const rows = req.body.rows;
  if (!Array.isArray(rows) || !rows.length) return fail(res, 'VALIDATION', 'rows phải là mảng có dữ liệu');
  if (rows.length > 5000) return fail(res, 'VALIDATION', 'Tối đa 5000 dòng mỗi lần nhập');
  const results = await PayrollService.importEmployees(rows, req.user.username);
  const success = results.filter((r) => r.success).length;
  await logAudit(req.user.username, 'IMPORT', 'hr_employees', `batch:${rows.length}`, null,
    { total: rows.length, success }, req.ip);
  ok(res, { total: rows.length, success, failed: rows.length - success, results });
});

export const setEmployeeStatus = handle(async (req, res) => {
  const result = await PayrollService.setEmployeeStatus(
    parseInt(req.params.id, 10), req.body.status, req.user.username);
  await logAudit(req.user.username, 'UPDATE', 'hr_employees', req.params.id, null,
    { status: req.body.status }, req.ip);
  ok(res, result);
});

// ===== Bảng công =====
export const importAttendance = handle(async (req, res) => {
  const { period, rows } = req.body;
  if (!Array.isArray(rows) || !rows.length) return fail(res, 'VALIDATION', 'rows phải là mảng có dữ liệu');
  if (rows.length > 20000) return fail(res, 'VALIDATION', 'Tối đa 20000 dòng mỗi lần nhập');
  const results = await PayrollService.importAttendance(period, rows, req.user.username);
  const success = results.filter((r) => r.success).length;
  await logAudit(req.user.username, 'IMPORT', 'hr_attendance', period, null,
    { total: rows.length, success }, req.ip);
  ok(res, { total: rows.length, success, failed: rows.length - success, results });
});

export const getAttendance = handle(async (req, res) => {
  ok(res, await PayrollService.getAttendance(req.query.period, req.query.branch || null));
});

// ===== Kỳ lương =====
export const computeRun = handle(async (req, res) => {
  const result = await PayrollService.computeRun(
    req.body.period, req.body.branch, req.body.std_workdays, req.user.username);
  await logAudit(req.user.username, 'COMPUTE', 'pr_runs', `${req.body.period}:${req.body.branch || 'CTY'}`,
    null, result, req.ip);
  ok(res, result);
});

export const listRuns = handle(async (req, res) => {
  ok(res, await PayrollService.listRuns(req.query.branch || null));
});

export const getRunDetail = handle(async (req, res) => {
  ok(res, await PayrollService.getRunDetail(parseInt(req.params.id, 10)));
});

export const approveRun = handle(async (req, res) => {
  const result = await PayrollService.approveRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'APPROVE', 'pr_runs', req.params.id, null, result, req.ip);
  ok(res, result);
});

export const postRun = handle(async (req, res) => {
  const result = await PayrollService.postRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'POST', 'pr_runs', req.params.id, null, {
    salary: result.salary?.sttRec, deduct: result.deduct?.sttRec
  }, req.ip);
  ok(res, result);
});

export const unpostRun = handle(async (req, res) => {
  const result = await PayrollService.unpostRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'UNPOST', 'pr_runs', req.params.id, null, result, req.ip);
  ok(res, result);
});

// ===== PAY-PAYMENT-T01: Thanh toán lương =====
export const payRun = handle(async (req, res) => {
  const result = await PayrollService.payRun(parseInt(req.params.id, 10), {
    paymentDate: req.body.paymentDate,
    paymentTk: req.body.paymentTk,
  }, req.user.username);
  await logAudit(req.user.username, 'PAY', 'pr_runs', req.params.id, null, result, req.ip);
  ok(res, result);
});

export const unpayRun = handle(async (req, res) => {
  const result = await PayrollService.unpayRun(parseInt(req.params.id, 10), req.user.username);
  await logAudit(req.user.username, 'UNPAY', 'pr_runs', req.params.id, null, result, req.ip);
  ok(res, result);
});

export const getPayslip = handle(async (req, res) => {
  ok(res, await PayrollService.getPayslip(
    parseInt(req.params.id, 10), parseInt(req.params.empId, 10)));
});

// ===== Điều chỉnh công =====
export const listAdjustments = handle(async (req, res) => {
  ok(res, await PayrollService.listAdjustments({
    period:   req.query.period   || null,
    emp_code: req.query.employee_id || null,   // UI gửi mã NV, không phải ID
  }));
});

export const createAdjustment = handle(async (req, res) => {
  const result = await PayrollService.createAdjustment(req.body, req.user.username);
  await logAudit(req.user.username, 'CREATE', 'hr_attendance_adjustments', String(result.id), null, req.body, req.ip);
  ok(res, result);
});

export const updateAdjustment = handle(async (req, res) => {
  const result = await PayrollService.updateAdjustment(parseInt(req.params.id, 10), req.body, req.user.username);
  await logAudit(req.user.username, 'UPDATE', 'hr_attendance_adjustments', req.params.id, null, req.body, req.ip);
  ok(res, result);
});

export const deleteAdjustment = handle(async (req, res) => {
  const result = await PayrollService.deleteAdjustment(parseInt(req.params.id, 10));
  await logAudit(req.user.username, 'DELETE', 'hr_attendance_adjustments', req.params.id, null, {}, req.ip);
  ok(res, result);
});

// ===== Phiếu lương =====
export const listSlips = handle(async (req, res) => {
  ok(res, await PayrollService.listSlips({
    period:   req.query.period   || null,
    emp_code: req.query.employee_id || null,   // UI gửi mã NV
  }));
});

export const getSlipDetail = handle(async (req, res) => {
  ok(res, await PayrollService.getSlipDetail(
    parseInt(req.params.runId, 10), parseInt(req.params.empId, 10)));
});

// ===== PAY-REPORT-T01: Báo cáo lương/BHXH tháng =====
export const getMonthlyReportHandler = handle(async (req, res) => {
  ok(res, await getMonthlyReport({
    period: req.query.period,
    branch: req.query.branch || null,
  }));
});
