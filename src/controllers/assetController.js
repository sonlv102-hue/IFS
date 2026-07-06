import { FixedAssetService } from '../services/fixedAssetService.js';
import { ToolService } from '../services/toolService.js';
import { logAudit } from '../utils/logger.js';

/**
 * API phân hệ TSCĐ (fa/*) và CCDC (tools/*).
 * Controller mỏng: validate input tối thiểu, gọi service, audit log — logic nằm ở service.
 */

const ok = (res, data) => res.json({ success: true, data });
const fail = (res, code, message, status = 400) =>
  res.status(status).json({ success: false, error: { code, message } });

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    console.error('Asset/Tool API error:', e.message);
    fail(res, 'ASSET_ERROR', e.message);
  }
};

// ============ TSCĐ ============

export const listAssets = handle(async (req, res) => {
  ok(res, await FixedAssetService.listAssets({
    branch: req.query.branch, status: req.query.status, search: req.query.search
  }));
});

export const importAssets = handle(async (req, res) => {
  const rows = req.body.rows;
  if (!Array.isArray(rows) || !rows.length) return fail(res, 'VALIDATION', 'rows phải là mảng có dữ liệu');
  if (rows.length > 2000) return fail(res, 'VALIDATION', 'Tối đa 2000 dòng mỗi lần nhập');
  const results = await FixedAssetService.importAssets(rows, req.user.username);
  const success = results.filter((r) => r.success).length;
  await logAudit(req.user.username, 'IMPORT', 'fa_assets', `batch:${rows.length}`,
    null, { total: rows.length, success }, req.ip);
  ok(res, { total: rows.length, success, failed: rows.length - success, results });
});

export const computeDep = handle(async (req, res) => {
  const result = await FixedAssetService.computePeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'COMPUTE', 'fa_dep_schedules', req.body.period, null,
    { count: result.count, total: result.total }, req.ip);
  ok(res, result);
});

export const previewDep = handle(async (req, res) => {
  ok(res, await FixedAssetService.previewPeriod(req.query.period, req.query.branch || null));
});

export const postDep = handle(async (req, res) => {
  const events = await FixedAssetService.postPeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'POST', 'fa_dep_schedules', req.body.period, null, { events }, req.ip);
  ok(res, events);
});

export const unpostDep = handle(async (req, res) => {
  const result = await FixedAssetService.unpostPeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'UNPOST', 'fa_dep_schedules', req.body.period, null, result, req.ip);
  ok(res, result);
});

export const depSchedule = handle(async (req, res) => {
  ok(res, await FixedAssetService.depSchedule(req.query.period, req.query.branch || null));
});

export const assetMovement = handle(async (req, res) => {
  const result = await FixedAssetService.createMovement(parseInt(req.params.id, 10), req.body, req.user.username);
  await logAudit(req.user.username, req.body.mv_type || 'MOVEMENT', 'fa_movements',
    req.params.id, null, req.body, req.ip);
  ok(res, result);
});

export const faReconcile = handle(async (req, res) => {
  ok(res, await FixedAssetService.reconcile(req.query.period, req.query.branch || null));
});

// NAV-T04 decision (docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md) — chỉ đọc.
export const assetMovementHistory = handle(async (req, res) => {
  ok(res, await FixedAssetService.listMovements(parseInt(req.params.id, 10)));
});

export const assetImportHistory = handle(async (req, res) => {
  ok(res, await FixedAssetService.importHistory());
});

// ============ CCDC ============

export const listTools = handle(async (req, res) => {
  ok(res, await ToolService.listTools({
    branch: req.query.branch, status: req.query.status, search: req.query.search
  }));
});

export const importTools = handle(async (req, res) => {
  const rows = req.body.rows;
  if (!Array.isArray(rows) || !rows.length) return fail(res, 'VALIDATION', 'rows phải là mảng có dữ liệu');
  if (rows.length > 2000) return fail(res, 'VALIDATION', 'Tối đa 2000 dòng mỗi lần nhập');
  const results = await ToolService.importTools(rows, req.user.username);
  const success = results.filter((r) => r.success).length;
  await logAudit(req.user.username, 'IMPORT', 'tool_items', `batch:${rows.length}`,
    null, { total: rows.length, success }, req.ip);
  ok(res, { total: rows.length, success, failed: rows.length - success, results });
});

export const computeAlloc = handle(async (req, res) => {
  const result = await ToolService.computePeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'COMPUTE', 'tool_alloc_schedules', req.body.period, null,
    { count: result.count, total: result.total }, req.ip);
  ok(res, result);
});

export const previewAlloc = handle(async (req, res) => {
  ok(res, await ToolService.previewPeriod(req.query.period, req.query.branch || null));
});

export const postAlloc = handle(async (req, res) => {
  const events = await ToolService.postPeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'POST', 'tool_alloc_schedules', req.body.period, null, { events }, req.ip);
  ok(res, events);
});

export const unpostAlloc = handle(async (req, res) => {
  const result = await ToolService.unpostPeriod(req.body.period, req.body.branch || null, req.user.username);
  await logAudit(req.user.username, 'UNPOST', 'tool_alloc_schedules', req.body.period, null, result, req.ip);
  ok(res, result);
});

export const allocSchedule = handle(async (req, res) => {
  ok(res, await ToolService.allocSchedule(req.query.period, req.query.branch || null));
});

export const toolMovement = handle(async (req, res) => {
  const result = await ToolService.createMovement(parseInt(req.params.id, 10), req.body, req.user.username);
  await logAudit(req.user.username, req.body.mv_type || 'MOVEMENT', 'tool_movements',
    req.params.id, null, req.body, req.ip);
  ok(res, result);
});

export const toolReconcile = handle(async (req, res) => {
  ok(res, await ToolService.reconcile(req.query.period, req.query.branch || null));
});

// NAV-T04 decision (docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md) — chỉ đọc.
export const toolMovementHistory = handle(async (req, res) => {
  ok(res, await ToolService.listMovements(parseInt(req.params.id, 10)));
});

export const toolImportHistory = handle(async (req, res) => {
  ok(res, await ToolService.importHistory());
});
