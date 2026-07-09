/**
 * payrollReportService.js — PAY-REPORT-T01: Báo cáo lương/BHXH tháng
 *
 * Tổng hợp theo bộ phận (dept_code) từ dữ liệu đã có sẵn (pr_run_lines/pr_runs,
 * ins_run_lines/ins_runs) — không tạo bảng mới, không tính toán song song với
 * PayrollService/InsuranceService (chỉ đọc, GROUP BY thêm theo bộ phận, cùng
 * công thức với PayrollService.listSlips).
 */
import { sql, poolPromise } from '../config/db.js';

export async function getMonthlyReport({ period, branch = null }) {
  if (!period || !/^\d{6}$/.test(period)) throw new Error('Thiếu hoặc sai định dạng kỳ báo cáo (period, dạng YYYYMM).');
  const pool = await poolPromise;

  const payrollByDept = await pool.request()
    .input('period', sql.Char(6), period)
    .input('branch', sql.VarChar, branch)
    .query(`
      SELECT
        ISNULL(NULLIF(CAST(RTRIM(e.dept_code) AS NVARCHAR(50)), ''), N'(Chưa phân bộ phận)') AS dept_code,
        COUNT(DISTINCT e.id) AS emp_count,
        SUM(CASE WHEN l.comp_type = 'EARNING'   THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS total_earning,
        SUM(CASE WHEN l.comp_type = 'DEDUCTION' THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS total_deduction
      FROM pr_run_lines l
      JOIN pr_runs r ON r.id = l.run_id
      JOIN hr_employees e ON e.id = l.emp_id
      WHERE r.period = @period AND (@branch IS NULL OR r.ma_dvcs = @branch)
      GROUP BY ISNULL(NULLIF(CAST(RTRIM(e.dept_code) AS NVARCHAR(50)), ''), N'(Chưa phân bộ phận)')
      ORDER BY dept_code`);

  const insuranceByDept = await pool.request()
    .input('period', sql.Char(6), period)
    .input('branch', sql.VarChar, branch)
    .query(`
      SELECT
        ISNULL(NULLIF(CAST(RTRIM(e.dept_code) AS NVARCHAR(50)), ''), N'(Chưa phân bộ phận)') AS dept_code,
        COUNT(DISTINCT e.id) AS emp_count,
        SUM(l.employee_amount) AS total_employee,
        SUM(l.employer_amount) AS total_employer
      FROM ins_run_lines l
      JOIN ins_runs r ON r.id = l.run_id
      JOIN hr_employees e ON e.id = l.emp_id
      WHERE r.period = @period AND l.ins_code <> 'SKIP' AND (@branch IS NULL OR r.ma_dvcs = @branch)
      GROUP BY ISNULL(NULLIF(CAST(RTRIM(e.dept_code) AS NVARCHAR(50)), ''), N'(Chưa phân bộ phận)')
      ORDER BY dept_code`);

  const insuranceByType = await pool.request()
    .input('period', sql.Char(6), period)
    .input('branch', sql.VarChar, branch)
    .query(`
      SELECT l.ins_code,
        SUM(l.employee_amount) AS total_employee,
        SUM(l.employer_amount) AS total_employer
      FROM ins_run_lines l
      JOIN ins_runs r ON r.id = l.run_id
      WHERE r.period = @period AND l.ins_code <> 'SKIP' AND (@branch IS NULL OR r.ma_dvcs = @branch)
      GROUP BY l.ins_code
      ORDER BY l.ins_code`);

  const runStatus = await pool.request()
    .input('period', sql.Char(6), period)
    .input('branch', sql.VarChar, branch)
    .query(`
      SELECT
        (SELECT COUNT(*) FROM pr_runs WHERE period = @period AND (@branch IS NULL OR ma_dvcs = @branch)) AS payroll_runs,
        (SELECT COUNT(*) FROM pr_runs WHERE period = @period AND status = '2' AND (@branch IS NULL OR ma_dvcs = @branch)) AS payroll_runs_posted,
        (SELECT COUNT(*) FROM ins_runs WHERE period = @period AND (@branch IS NULL OR ma_dvcs = @branch)) AS insurance_runs,
        (SELECT COUNT(*) FROM ins_runs WHERE period = @period AND status = '2' AND (@branch IS NULL OR ma_dvcs = @branch)) AS insurance_runs_posted`);

  const totalEarning = payrollByDept.recordset.reduce((s, r) => s + parseFloat(r.total_earning || 0), 0);
  const totalDeduction = payrollByDept.recordset.reduce((s, r) => s + parseFloat(r.total_deduction || 0), 0);
  const totalInsEmployee = insuranceByDept.recordset.reduce((s, r) => s + parseFloat(r.total_employee || 0), 0);
  const totalInsEmployer = insuranceByDept.recordset.reduce((s, r) => s + parseFloat(r.total_employer || 0), 0);

  return {
    period,
    branch,
    status: runStatus.recordset[0],
    payrollByDept: payrollByDept.recordset,
    insuranceByDept: insuranceByDept.recordset,
    insuranceByType: insuranceByType.recordset,
    totals: {
      total_earning: totalEarning,
      total_deduction: totalDeduction,
      net_pay: totalEarning - totalDeduction,
      insurance_employee: totalInsEmployee,
      insurance_employer: totalInsEmployer,
      insurance_total: totalInsEmployee + totalInsEmployer,
    },
  };
}
