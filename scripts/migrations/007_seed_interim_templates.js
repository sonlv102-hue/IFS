/**
 * Migration 007 — Seed 6 mẫu báo cáo giữa niên độ TT99/2025
 * Chạy: node scripts/migrations/007_seed_interim_templates.js
 *
 * Tạo 6 mẫu dựa trên 3 mẫu năm đầy đủ (B01/B02/B03) đã có:
 *   B01a-DN: Báo cáo tình hình tài chính giữa niên độ (đầy đủ)
 *   B01b-DN: Báo cáo tình hình tài chính giữa niên độ (tóm lược)
 *   B02a-DN: Báo cáo KQKD giữa niên độ (đầy đủ)
 *   B02b-DN: Báo cáo KQKD giữa niên độ (tóm lược)
 *   B03a-DN: Báo cáo LCTT giữa niên độ (đầy đủ)
 *   B03b-DN: Báo cáo LCTT giữa niên độ (tóm lược)
 *
 * Strategy: Copy toàn bộ report_lines từ mẫu annual tương ứng.
 * Mẫu "tóm lược" (b) chỉ giữ các dòng is_bold=1 (tiêu đề nhóm + tổng).
 * Idempotent: DELETE + re-insert theo template_code.
 */
import { sql, poolPromise } from '../../src/config/db.js';

// Dòng B01 tóm lược: chỉ giữ các chỉ tiêu tổng hợp cấp 1
const B01B_SUMMARY_CODES = new Set([
  '100','110','120','130','140','150','160',
  '200','210','220','230','240','250','260','270',
  '270','300','310','320','330','340','350','360','370',
  '400','410','420','430','440',
  'TOTAL_ASSET','TOTAL_EQUITY'
]);

// Dòng B02 tóm lược
const B02B_SUMMARY_CODES = new Set([
  '01','10','20','30','40','50','60','70'
]);

// Dòng B03 tóm lược
const B03B_SUMMARY_CODES = new Set([
  'I','II','III','20','30','40','50','60','70'
]);

async function upsertTemplate(tx, frameworkId, code, name, kind, periodType) {
  // Delete existing
  await new sql.Request(tx)
    .input('code', sql.VarChar, code)
    .query('DELETE report_lines FROM report_lines rl JOIN report_templates rt ON rl.template_id=rt.id WHERE rt.template_code=@code');
  await new sql.Request(tx)
    .input('code', sql.VarChar, code)
    .query('DELETE FROM report_templates WHERE template_code=@code');

  // Insert template
  const res = await new sql.Request(tx)
    .input('fid',  sql.Int,     frameworkId)
    .input('code', sql.VarChar, code)
    .input('name', sql.NVarChar, name)
    .input('kind', sql.VarChar, kind)
    .input('pt',   sql.VarChar, periodType)
    .query(`
      INSERT INTO report_templates (framework_id, template_code, template_name, report_kind, period_type, status)
      OUTPUT inserted.id
      VALUES (@fid, @code, @name, @kind, @pt, 'active')
    `);
  return res.recordset[0].id;
}

async function copyLines(tx, srcTemplateCode, destTemplateId, summaryCodesFilter) {
  // Load source lines
  const src = await new sql.Request(tx)
    .input('code', sql.VarChar, srcTemplateCode)
    .query(`
      SELECT rl.* FROM report_lines rl
      JOIN report_templates rt ON rl.template_id = rt.id
      WHERE rt.template_code = @code
      ORDER BY rl.display_order
    `);

  let inserted = 0;
  for (const row of src.recordset) {
    // Filter for "b" (summary) templates
    if (summaryCodesFilter && !summaryCodesFilter.has(row.line_code)) continue;

    await new sql.Request(tx)
      .input('tid',   sql.Int,      destTemplateId)
      .input('lc',    sql.VarChar,  row.line_code)
      .input('ln',    sql.NVarChar, row.line_name)
      .input('dord',  sql.Int,      row.display_order)
      .input('bold',  sql.Bit,      row.is_bold)
      .input('det',   sql.Bit,      row.is_detail)
      .input('ct',    sql.VarChar,  row.calc_type)
      .input('form',  sql.NVarChar, row.formula)
      .input('side',  sql.VarChar,  row.side)
      .input('tkp',   sql.NVarChar, row.tk_prefixes)
      .input('pp',    sql.Bit,      row.per_partner)
      .input('clp',   sql.Bit,      row.clamp_positive)
      .input('prov',  sql.Bit,      row.is_provisional)
      .input('pnote', sql.NVarChar, row.provisional_note)
      .input('note',  sql.NVarChar, row.note_reference)
      .query(`
        INSERT INTO report_lines
          (template_id, line_code, line_name, display_order, is_bold, is_detail,
           calc_type, formula, side, tk_prefixes, per_partner, clamp_positive,
           is_provisional, provisional_note, note_reference)
        VALUES
          (@tid, @lc, @ln, @dord, @bold, @det,
           @ct, @form, @side, @tkp, @pp, @clp,
           @prov, @pnote, @note)
      `);
    inserted++;
  }
  return inserted;
}

async function copyCashflowRules(tx, srcTemplateCode, destTemplateId) {
  const src = await new sql.Request(tx)
    .input('code', sql.VarChar, srcTemplateCode)
    .query(`
      SELECT cr.* FROM report_cashflow_rules cr
      JOIN report_templates rt ON cr.template_id = rt.id
      WHERE rt.template_code = @code
      ORDER BY cr.priority
    `);

  for (const row of src.recordset) {
    await new sql.Request(tx)
      .input('tid',  sql.Int,     destTemplateId)
      .input('lc',   sql.VarChar, row.line_code)
      .input('dir',  sql.VarChar, row.direction)
      .input('cp',   sql.NVarChar, row.counterpart_prefixes)
      .input('pri',  sql.Int,     row.priority)
      .query(`
        INSERT INTO report_cashflow_rules (template_id, line_code, direction, counterpart_prefixes, priority)
        VALUES (@tid, @lc, @dir, @cp, @pri)
      `);
  }
}

async function run() {
  console.log('=== Migration 007: Seed interim report templates ===');
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    // Get TT99 framework id
    const fw = await new sql.Request(tx)
      .query("SELECT id FROM report_frameworks WHERE framework_code='TT99' AND status='active'");
    if (!fw.recordset.length) throw new Error('TT99 framework not found. Run migration 002 first.');
    const fwId = fw.recordset[0].id;

    const TEMPLATES = [
      // [code, name, kind, periodType, sourceCode, summaryFilter]
      ['B01a_DN', 'B01a-DN: Báo cáo tình hình tài chính (đầy đủ, giữa niên độ)', 'balance_sheet',    'interim_full',    'B01_DN', null],
      ['B01b_DN', 'B01b-DN: Báo cáo tình hình tài chính (tóm lược, giữa niên độ)', 'balance_sheet',  'interim_summary', 'B01_DN', B01B_SUMMARY_CODES],
      ['B02a_DN', 'B02a-DN: KQKD (đầy đủ, giữa niên độ)',                          'income_statement','interim_full',    'B02_DN', null],
      ['B02b_DN', 'B02b-DN: KQKD (tóm lược, giữa niên độ)',                        'income_statement','interim_summary', 'B02_DN', B02B_SUMMARY_CODES],
      ['B03a_DN', 'B03a-DN: LCTT (đầy đủ, giữa niên độ)',                          'cash_flow',       'interim_full',    'B03_DN_DIRECT', null],
      ['B03b_DN', 'B03b-DN: LCTT (tóm lược, giữa niên độ)',                        'cash_flow',       'interim_summary', 'B03_DN_DIRECT', B03B_SUMMARY_CODES],
    ];

    for (const [code, name, kind, periodType, src, filter] of TEMPLATES) {
      const tid = await upsertTemplate(tx, fwId, code, name, kind, periodType);
      const n = await copyLines(tx, src, tid, filter);
      if (kind === 'cash_flow') await copyCashflowRules(tx, src, tid);
      console.log(`  + ${code}: ${n} lines (${periodType})`);
    }

    await tx.commit();
    console.log('=== Migration 007 hoan tat! ===');
    process.exit(0);
  } catch (err) {
    await tx.rollback();
    console.error('FAILED:', err.message);
    process.exit(1);
  }
}

run();
