/**
 * exportController.js — API endpoints xuất báo cáo ra Excel
 *
 * GET /api/v1/export/fs     — Xuất BCTC TT99 (B01/B02/B03) ra .xlsx
 * GET /api/v1/export/tb     — Xuất Bảng cân đối phát sinh ra .xlsx
 */
import { poolPromise } from '../config/db.js';
import {
  computeBalanceSheetV2,
  computeIncomeStatementV2,
  computeCashFlowV2,
  getFrameworkForDate,
} from '../services/financialReportService.js';
import {
  exportReportToExcel,
  exportTrialBalanceToExcel,
} from '../services/reportExportService.js';
import { sql } from '../config/db.js';

/**
 * GET /api/v1/export/fs?report=B01&date=2026-12-31&period_type=annual
 * GET /api/v1/export/fs?report=B02&fromDate=2026-01-01&toDate=2026-12-31
 */
export async function exportFinancialStatement(req, res) {
  const {
    report, date, fromDate, toDate, branch,
    period_type = 'annual', compareFrom, compareTo
  } = req.query;

  if (!['B01', 'B02', 'B03'].includes(report)) {
    return res.status(400).json({
      success: false,
      error: { message: 'Tham số report phải là B01, B02 hoặc B03.' }
    });
  }

  const anchorDate = report === 'B01' ? date : toDate;
  if (!anchorDate || (report !== 'B01' && !fromDate)) {
    return res.status(400).json({
      success: false,
      error: { message: 'Thiếu tham số kỳ báo cáo (date hoặc fromDate/toDate).' }
    });
  }

  try {
    const pool = await poolPromise;
    const framework = await getFrameworkForDate(pool, anchorDate);
    if (!framework) {
      return res.status(400).json({
        success: false,
        error: { message: 'Không xác định được chế độ kế toán cho kỳ này.' }
      });
    }

    let result;
    if (report === 'B01') {
      result = await computeBalanceSheetV2(pool, framework, date, branch, period_type);
    } else if (report === 'B02') {
      result = await computeIncomeStatementV2(pool, framework, fromDate, toDate, branch,
        period_type, compareFrom || null, compareTo || null);
    } else {
      result = await computeCashFlowV2(pool, framework, fromDate, toDate, branch,
        period_type, compareFrom || null, compareTo || null);
    }

    const wb = await exportReportToExcel(result, report, {
      date, fromDate, toDate, period_type,
    });

    // Generate filename
    const reportNames = { B01: 'BCTHTC', B02: 'BCKQKD', B03: 'BCLCTT' };
    const dateSuffix = (date || toDate || '').replace(/-/g, '');
    const fileName = `${reportNames[report]}_TT99_${dateSuffix}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportFinancialStatement error:', err);
    return res.status(500).json({
      success: false,
      error: { message: `Xuất Excel thất bại: ${err.message}` }
    });
  }
}

/**
 * GET /api/v1/export/tb?fromDate=2026-01-01&toDate=2026-12-31
 */
export async function exportTrialBalance(req, res) {
  const { fromDate, toDate, year } = req.query;

  try {
    const pool = await poolPromise;

    // Reuse the same proven query as getTrialBalance in reportController
    const result = await new sql.Request(pool)
      .input('fromDate', sql.DateTime, new Date(fromDate || `${year || new Date().getFullYear()}-01-01`))
      .input('toDate',   sql.DateTime, new Date(toDate   || `${year || new Date().getFullYear()}-12-31`))
      .input('branch', sql.VarChar, null)
      .query(`
        WITH OpeningYear AS (
            SELECT tk, SUM(du_no00) AS year_no, SUM(du_co00) AS year_co
            FROM cdtk
            WHERE nam = YEAR(@fromDate)
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        ),
        OpeningMove AS (
            SELECT tk, SUM(ps_no) AS mv_no, SUM(ps_co) AS mv_co
            FROM ct00
            WHERE ngay_ct >= DATEFROMPARTS(YEAR(@fromDate), 1, 1)
              AND ngay_ct < @fromDate AND status = '2'
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        ),
        PeriodBalance AS (
            SELECT tk, SUM(ps_no) AS period_no, SUM(ps_co) AS period_co
            FROM ct00
            WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        )
        SELECT t.tk, t.ten_tk, t.loai_tk,
               COALESCE(y.year_no, 0) + COALESCE(m.mv_no, 0) AS open_no,
               COALESCE(y.year_co, 0) + COALESCE(m.mv_co, 0) AS open_co,
               COALESCE(p.period_no, 0) AS period_no,
               COALESCE(p.period_co, 0) AS period_co
        FROM dmtk t
        LEFT JOIN OpeningYear y ON t.tk = y.tk
        LEFT JOIN OpeningMove m ON t.tk = m.tk
        LEFT JOIN PeriodBalance p ON t.tk = p.tk
        WHERE y.tk IS NOT NULL OR m.tk IS NOT NULL OR p.tk IS NOT NULL
        ORDER BY t.tk
      `);

    // Netting logic — same as reportController
    const rows = result.recordset.map(row => {
      const openNo = parseFloat(row.open_no);
      const openCo = parseFloat(row.open_co);
      const periodNo = parseFloat(row.period_no);
      const periodCo = parseFloat(row.period_co);
      const openNet = openNo - openCo;
      const closeNet = openNet + periodNo - periodCo;

      return {
        tk: row.tk.trim(),
        ten_tk: row.ten_tk,
        du_dau_no: openNet > 0 ? openNet : 0,
        du_dau_co: openNet < 0 ? -openNet : 0,
        ps_no: periodNo,
        ps_co: periodCo,
        du_cuoi_no: closeNet > 0 ? closeNet : 0,
        du_cuoi_co: closeNet < 0 ? -closeNet : 0,
      };
    }).filter(r =>
      r.du_dau_no || r.du_dau_co || r.ps_no || r.ps_co || r.du_cuoi_no || r.du_cuoi_co
    );

    const wb = await exportTrialBalanceToExcel({ rows }, {
      fromDate: fromDate || `01/01/${year || new Date().getFullYear()}`,
      toDate:   toDate || `31/12/${year || new Date().getFullYear()}`,
      year: year || new Date().getFullYear(),
    });

    const fileName = `CDPS_${fromDate || year || 'all'}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportTrialBalance error:', err);
    return res.status(500).json({
      success: false,
      error: { message: `Xuất Excel CDPS thất bại: ${err.message}` }
    });
  }
}
