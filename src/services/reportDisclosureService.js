/**
 * reportDisclosureService.js — RPT-B05-T01: Thuyết minh BCTC (B05/B09-DN)
 *
 * Khác B01/B02/B03: nội dung chủ yếu là VĂN BẢN kế toán tự soạn (chính sách kế
 * toán, giải trình), không phải công thức tính từ số dư TK — nên KHÔNG tái dùng
 * report_templates/report_lines (chỉ hỗ trợ tính toán số học). Thiết kế 2 bảng:
 *   report_disclosure_sections — cấu trúc 9 phần chuẩn theo mẫu B09-DN (TT99/2025),
 *     seed 1 lần, dùng chung mọi kỳ (không đổi theo kỳ).
 *   report_disclosure_entries  — nội dung kế toán nhập cho một kỳ cụ thể.
 *
 * Đọc:  report_disclosure_sections, report_disclosure_entries
 * Ghi:  report_disclosure_entries (không đụng tới sổ cái/bút toán — đây là văn
 *       bản thuyết minh, không phải nghiệp vụ kế toán phát sinh bút toán)
 */
import { sql, poolPromise } from '../config/db.js';

/** Danh sách 9 phần + nội dung đã nhập (nếu có) cho một kỳ. */
export async function listDisclosures({ frameworkCode = 'TT99', periodYear, periodType = 'annual' } = {}) {
  if (!periodYear) throw new Error('Thiếu năm báo cáo (periodYear).');
  const pool = await poolPromise;
  const rs = await pool.request()
    .input('fw', sql.VarChar, frameworkCode)
    .input('year', sql.Int, periodYear)
    .input('ptype', sql.VarChar, periodType)
    .query(`
      SELECT s.id AS section_id, s.section_code, s.section_title, s.guidance_text, s.display_order,
             e.id AS entry_id, e.content, e.updated_by, e.updated_at
      FROM report_disclosure_sections s
      LEFT JOIN report_disclosure_entries e
        ON e.section_id = s.id AND e.period_year = @year AND e.period_type = @ptype
      WHERE s.framework_code = @fw
      ORDER BY s.display_order`);
  return rs.recordset;
}

export async function getDisclosureSection(sectionId, { periodYear, periodType = 'annual' } = {}) {
  if (!periodYear) throw new Error('Thiếu năm báo cáo (periodYear).');
  const pool = await poolPromise;
  const rs = await pool.request()
    .input('id', sql.Int, sectionId)
    .input('year', sql.Int, periodYear)
    .input('ptype', sql.VarChar, periodType)
    .query(`
      SELECT s.id AS section_id, s.section_code, s.section_title, s.guidance_text,
             e.id AS entry_id, e.content, e.updated_by, e.updated_at
      FROM report_disclosure_sections s
      LEFT JOIN report_disclosure_entries e
        ON e.section_id = s.id AND e.period_year = @year AND e.period_type = @ptype
      WHERE s.id = @id`);
  if (!rs.recordset.length) throw new Error(`Không tìm thấy phần thuyết minh #${sectionId}.`);
  return rs.recordset[0];
}

/** Lưu (tạo mới hoặc cập nhật) nội dung một phần cho một kỳ cụ thể — upsert theo UNIQUE (section_id, period_year, period_type). */
export async function saveDisclosureEntry(sectionId, { periodYear, periodType = 'annual', content }, username) {
  if (!periodYear) throw new Error('Thiếu năm báo cáo (periodYear).');
  const pool = await poolPromise;
  const section = await pool.request().input('id', sql.Int, sectionId)
    .query('SELECT id FROM report_disclosure_sections WHERE id = @id');
  if (!section.recordset.length) throw new Error(`Không tìm thấy phần thuyết minh #${sectionId}.`);

  const existing = await pool.request()
    .input('sid', sql.Int, sectionId).input('year', sql.Int, periodYear).input('ptype', sql.VarChar, periodType)
    .query('SELECT id FROM report_disclosure_entries WHERE section_id = @sid AND period_year = @year AND period_type = @ptype');

  if (existing.recordset.length) {
    await pool.request()
      .input('id', sql.Int, existing.recordset[0].id)
      .input('content', sql.NVarChar, content || null)
      .input('user', sql.VarChar, username)
      .query(`UPDATE report_disclosure_entries SET content = @content, updated_by = @user, updated_at = GETDATE() WHERE id = @id`);
    return { id: existing.recordset[0].id, created: false };
  }
  const rs = await pool.request()
    .input('sid', sql.Int, sectionId).input('year', sql.Int, periodYear).input('ptype', sql.VarChar, periodType)
    .input('content', sql.NVarChar, content || null).input('user', sql.VarChar, username)
    .query(`INSERT INTO report_disclosure_entries (section_id, period_year, period_type, content, updated_by, updated_at)
            OUTPUT INSERTED.id
            VALUES (@sid, @year, @ptype, @content, @user, GETDATE())`);
  return { id: rs.recordset[0].id, created: true };
}

/**
 * Bảng phụ tự động — Tăng giảm TSCĐ hữu hình (mục V.9 của B09-DN), tính từ dữ
 * liệu TSCĐ đã có sẵn (fa_assets/fa_movements), KHÔNG yêu cầu kế toán nhập tay.
 * Chỉ đọc, không lưu — tính lại mỗi lần xem, giống cách B01-B03 tính động.
 */
export async function getFaMovementSummary({ periodYear }) {
  if (!periodYear) throw new Error('Thiếu năm báo cáo (periodYear).');
  const pool = await poolPromise;
  const fromDate = `${periodYear}-01-01`;
  const toDate = `${periodYear}-12-31`;
  const rs = await pool.request()
    .input('from', sql.Date, fromDate)
    .input('to', sql.Date, toDate)
    .query(`
      SELECT
        (SELECT COALESCE(SUM(original_cost), 0) FROM fa_assets WHERE dep_start_date < @from) AS opening_cost,
        (SELECT COALESCE(SUM(original_cost), 0) FROM fa_assets WHERE dep_start_date BETWEEN @from AND @to) AS additions,
        (SELECT COALESCE(SUM(a.original_cost), 0) FROM fa_movements m JOIN fa_assets a ON a.id = m.asset_id
           WHERE m.mv_type = 'DISPOSAL' AND m.mv_date BETWEEN @from AND @to) AS disposals_cost,
        (SELECT COALESCE(SUM(disposal_proceeds), 0) FROM fa_movements WHERE mv_type = 'DISPOSAL' AND mv_date BETWEEN @from AND @to) AS disposal_proceeds,
        (SELECT COALESCE(SUM(disposal_cost), 0) FROM fa_movements WHERE mv_type = 'DISPOSAL' AND mv_date BETWEEN @from AND @to) AS disposal_cost_total`);
  return rs.recordset[0];
}
