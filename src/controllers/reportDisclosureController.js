/**
 * reportDisclosureController.js — API Thuyết minh BCTC (RPT-B05-T01)
 *
 * GET /api/v1/report-disclosures                      — danh sách 9 phần + nội dung theo kỳ (reports.view)
 * GET /api/v1/report-disclosures/:id                   — chi tiết 1 phần (reports.view)
 * PUT /api/v1/report-disclosures/:id                   — lưu nội dung (reports.manage)
 * GET /api/v1/report-disclosures/fa-movement-summary   — bảng phụ tăng giảm TSCĐ tự động (reports.view)
 */
import {
  listDisclosures, getDisclosureSection, saveDisclosureEntry, getFaMovementSummary,
} from '../services/reportDisclosureService.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, err) => res.status(400).json({ success: false, error: { message: err.message } });

export async function getDisclosureList(req, res) {
  try {
    const data = await listDisclosures({
      frameworkCode: req.query.framework || 'TT99',
      periodYear: parseInt(req.query.periodYear, 10),
      periodType: req.query.periodType || 'annual',
    });
    return ok(res, data);
  } catch (err) { return bad(res, err); }
}

export async function getDisclosureDetail(req, res) {
  try {
    const data = await getDisclosureSection(parseInt(req.params.id, 10), {
      periodYear: parseInt(req.query.periodYear, 10),
      periodType: req.query.periodType || 'annual',
    });
    return ok(res, data);
  } catch (err) { return bad(res, err); }
}

export async function putDisclosureEntry(req, res) {
  try {
    const result = await saveDisclosureEntry(parseInt(req.params.id, 10), {
      periodYear: parseInt(req.body.periodYear, 10),
      periodType: req.body.periodType || 'annual',
      content: req.body.content,
    }, req.user.username);
    await logAudit(req.user.username, 'SAVE_DISCLOSURE', 'report_disclosure_entries', String(result.id), null, { sectionId: req.params.id }, req.ip);
    return ok(res, { ...result, message: 'Đã lưu nội dung thuyết minh.' });
  } catch (err) { return bad(res, err); }
}

export async function getFaMovementSummaryHandler(req, res) {
  try {
    const data = await getFaMovementSummary({ periodYear: parseInt(req.query.periodYear, 10) });
    return ok(res, data);
  } catch (err) { return bad(res, err); }
}
