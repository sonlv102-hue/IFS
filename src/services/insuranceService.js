import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

/**
 * Phân hệ BHXH và Công đoàn (IFRS.docx ch.21 — lõi Phase C).
 * - Mức đóng đọc từ ins_rule_versions theo ngày hiệu lực (21.3: "chỉ là dữ liệu cấu hình khởi tạo").
 * - Đoàn phí (DPCD) chỉ trích của đoàn viên, quản lý riêng kinh phí công đoàn (21.4).
 * - Nghỉ không lương >= 14 ngày trong tháng: không đóng BHXH tháng đó (21.10) — ghi rõ vào skipped.
 * - Hạch toán 21.21 qua Posting Engine: phần DN Nợ chi phí / Có 338x; phần NLĐ Nợ 334 / Có 338x.
 */

function validPeriod(p) {
  return /^\d{6}$/.test(p) && +p.slice(4, 6) >= 1 && +p.slice(4, 6) <= 12;
}
function periodEnd(period) {
  const y = parseInt(period.slice(0, 4), 10);
  const m = parseInt(period.slice(4, 6), 10);
  return new Date(Date.UTC(y, m, 0));
}
const r0 = (x) => Math.round(x);

export class InsuranceService {

  static async getRules(period) {
    const pool = await poolPromise;
    const rs = await pool.request().input('pe', sql.Date, periodEnd(period || '202601'))
      .query(`SELECT * FROM ins_rule_versions WHERE status = '1'
              AND effective_from <= @pe AND (effective_to IS NULL OR effective_to >= @pe)
              ORDER BY ins_code`);
    return rs.recordset;
  }

  /** Tính (hoặc tính lại) phiên bảo hiểm tháng. */
  static async computeRun(period, branch, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const dvcs = (branch || 'CTY').trim();
    const pool = await poolPromise;

    const exist = await pool.request().input('p', sql.Char(6), period).input('d', sql.VarChar, dvcs)
      .query('SELECT id, status FROM ins_runs WHERE period = @p AND ma_dvcs = @d');
    if (exist.recordset.length && exist.recordset[0].status !== '0') {
      throw new Error('Phiên bảo hiểm đã ghi sổ — hoàn tác trước khi tính lại');
    }

    const rules = await this.getRules(period);
    if (!rules.length) throw new Error('Không có phiên bản mức đóng hiệu lực cho kỳ này');
    const expMap = (await pool.request().query('SELECT * FROM ins_expense_map')).recordset;
    const expKey = new Map(expMap.map((m) => [`${m.labor_type}|${m.ins_code}`, m.tk_cp.trim()]));

    const emps = (await pool.request().input('d', sql.VarChar, dvcs)
      .query(`SELECT * FROM hr_employees WHERE status = '1' AND ma_dvcs = @d AND insurance_participate = 1
              ORDER BY emp_code`)).recordset;
    if (!emps.length) throw new Error(`Không có nhân viên thuộc diện tham gia BH của đơn vị ${dvcs}`);

    // Ngày nghỉ không lương trong kỳ (21.10)
    const kl = (await pool.request().input('p', sql.Char(6), period)
      .query(`SELECT a.emp_id, SUM(a.qty) AS days
              FROM hr_attendance a JOIN hr_attendance_codes c ON c.code = a.code
              WHERE a.period = @p AND c.is_unpaid = 1 GROUP BY a.emp_id`)).recordset;
    const klByEmp = new Map(kl.map((x) => [x.emp_id, parseFloat(x.days)]));

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      let runId;
      if (exist.recordset.length) {
        runId = exist.recordset[0].id;
        await new sql.Request(tx).input('id', sql.Int, runId).query('DELETE FROM ins_run_lines WHERE run_id = @id');
      } else {
        const ins = await new sql.Request(tx)
          .input('p', sql.Char(6), period).input('d', sql.VarChar, dvcs).input('u', sql.VarChar, username)
          .query('INSERT INTO ins_runs (period, ma_dvcs, created_by) OUTPUT INSERTED.id VALUES (@p, @d, @u)');
        runId = ins.recordset[0].id;
      }

      let totalEmp = 0, totalEr = 0, empCount = 0, skipped = 0;
      for (const emp of emps) {
        const klDays = klByEmp.get(emp.id) || 0;
        if (klDays >= 14) {
          skipped += 1;
          await new sql.Request(tx)
            .input('run_id', sql.Int, runId).input('emp_id', sql.Int, emp.id)
            .input('note', sql.NVarChar, `Nghỉ không lương ${klDays} ngày (>=14) — không đóng BH tháng này (21.10)`)
            .query(`INSERT INTO ins_run_lines (run_id, emp_id, ins_code, base_amount, employee_rate,
                      employee_amount, employer_rate, employer_amount, tk_payable, note)
                    VALUES (@run_id, @emp_id, 'SKIP', 0, 0, 0, 0, 0, '', @note)`);
          continue;
        }
        empCount += 1;
        for (const rule of rules) {
          if (rule.applies_to === 'UNION_MEMBER' && !emp.union_member) continue;
          let base = parseFloat(emp.insurance_salary);
          if (rule.floor_amount && base < parseFloat(rule.floor_amount)) base = parseFloat(rule.floor_amount);
          if (rule.cap_amount && base > parseFloat(rule.cap_amount)) base = parseFloat(rule.cap_amount);
          let empAmt = r0(base * parseFloat(rule.employee_rate));
          if (rule.cap_employee_amount && empAmt > parseFloat(rule.cap_employee_amount)) {
            empAmt = r0(parseFloat(rule.cap_employee_amount));
          }
          const erAmt = r0(base * parseFloat(rule.employer_rate));
          if (empAmt === 0 && erAmt === 0) continue;

          const tkCp = erAmt > 0 ? (expKey.get(`${emp.labor_type}|${rule.ins_code}`) || null) : null;
          if (erAmt > 0 && !tkCp) {
            throw new Error(`Chưa cấu hình TK chi phí cho ${emp.labor_type}/${rule.ins_code} trong ins_expense_map`);
          }
          await new sql.Request(tx)
            .input('run_id', sql.Int, runId)
            .input('emp_id', sql.Int, emp.id)
            .input('ins_code', sql.VarChar, rule.ins_code)
            .input('base', sql.Numeric(19, 4), base)
            .input('emp_rate', sql.Numeric(9, 6), rule.employee_rate)
            .input('emp_amt', sql.Numeric(19, 4), empAmt)
            .input('er_rate', sql.Numeric(9, 6), rule.employer_rate)
            .input('er_amt', sql.Numeric(19, 4), erAmt)
            .input('tk_payable', sql.VarChar, rule.tk_payable.trim())
            .input('tk_cp', sql.VarChar, tkCp)
            .query(`INSERT INTO ins_run_lines (run_id, emp_id, ins_code, base_amount, employee_rate,
                      employee_amount, employer_rate, employer_amount, tk_payable, tk_cp)
                    VALUES (@run_id, @emp_id, @ins_code, @base, @emp_rate, @emp_amt, @er_rate, @er_amt,
                      @tk_payable, @tk_cp)`);
          totalEmp += empAmt;
          totalEr += erAmt;
        }
      }

      await new sql.Request(tx)
        .input('id', sql.Int, runId).input('ec', sql.Int, empCount).input('sk', sql.Int, skipped)
        .input('te', sql.Numeric(19, 4), totalEmp).input('tr', sql.Numeric(19, 4), totalEr)
        .input('u', sql.VarChar, username)
        .query(`UPDATE ins_runs SET emp_count = @ec, skipped_count = @sk, total_employee = @te,
                total_employer = @tr, created_by = @u, created_at = GETDATE() WHERE id = @id`);
      await tx.commit();
      return { runId, period, ma_dvcs: dvcs, emp_count: empCount, skipped_count: skipped,
        total_employee: totalEmp, total_employer: totalEr };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  static async listRuns(branch) {
    const pool = await poolPromise;
    return (await pool.request().input('b', sql.VarChar, branch || null)
      .query(`SELECT * FROM ins_runs WHERE (@b IS NULL OR ma_dvcs = @b) ORDER BY period DESC`)).recordset;
  }

  static async getRunDetail(runId) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM ins_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy phiên bảo hiểm');
    const lines = (await pool.request().input('id', sql.Int, runId)
      .query(`SELECT l.*, e.emp_code, e.full_name, e.dept_code, e.labor_type, e.union_member, e.tk_334
              FROM ins_run_lines l JOIN hr_employees e ON e.id = l.emp_id
              WHERE l.run_id = @id ORDER BY e.emp_code, l.ins_code`)).recordset;
    return { run, lines };
  }

  /** Ghi sổ phiên bảo hiểm: 2 sự kiện (phần DN, phần NLĐ). */
  static async postRun(runId, username) {
    const pool = await poolPromise;
    const { run, lines } = await this.getRunDetail(runId);
    if (run.status !== '0') throw new Error('Phiên bảo hiểm đã ghi sổ');

    const erGroups = new Map();  // tk_cp|tk_payable -> amount (phần DN)
    const empGroups = new Map(); // tk_334|tk_payable -> amount (phần NLĐ)
    for (const l of lines) {
      if (l.ins_code === 'SKIP') continue;
      const er = parseFloat(l.employer_amount);
      const ea = parseFloat(l.employee_amount);
      if (er > 0) {
        const key = `${l.tk_cp.trim()}|${l.tk_payable.trim()}`;
        erGroups.set(key, (erGroups.get(key) || 0) + er);
      }
      if (ea > 0) {
        const key = `${l.tk_334.trim()}|${l.tk_payable.trim()}`;
        empGroups.set(key, (empGroups.get(key) || 0) + ea);
      }
    }
    if (!erGroups.size && !empGroups.size) throw new Error('Không có số liệu để ghi sổ');
    await assertPeriodOpen(pool, periodEnd(run.period));

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const ngayCt = periodEnd(run.period);
      const label = `${run.period.slice(4)}/${run.period.slice(0, 4)}`;
      let evEr = null, evEmp = null;
      if (erGroups.size) {
        evEr = await PostingEngine.postEvent({
          eventCode: 'INS_EMPLOYER', sourceModule: 'INS', sourceRef: `RUN:${runId}`,
          maCt: 'BH1', ngayCt, dienGiai: `Trích BHXH, BHYT, BHTN, KPCĐ phần DN kỳ ${label} (${run.ma_dvcs})`,
          maDvcs: run.ma_dvcs, username,
          lines: [...erGroups].map(([key, amount]) => {
            const [tkCp, tkPay] = key.split('|');
            return { tk_no: tkCp, tk_co: tkPay, amount };
          })
        }, tx);
      }
      if (empGroups.size) {
        evEmp = await PostingEngine.postEvent({
          eventCode: 'INS_EMPLOYEE', sourceModule: 'INS', sourceRef: `RUN:${runId}`,
          maCt: 'BH1', ngayCt, dienGiai: `Khấu trừ BH, đoàn phí phần NLĐ kỳ ${label} (${run.ma_dvcs})`,
          maDvcs: run.ma_dvcs, username,
          lines: [...empGroups].map(([key, amount]) => {
            const [tk334, tkPay] = key.split('|');
            return { tk_no: tk334, tk_co: tkPay, amount };
          })
        }, tx);
      }
      await new sql.Request(tx)
        .input('id', sql.Int, runId)
        .input('e1', sql.Int, evEr ? evEr.eventId : null)
        .input('e2', sql.Int, evEmp ? evEmp.eventId : null)
        .query(`UPDATE ins_runs SET status = '2', acc_event_employer = @e1, acc_event_employee = @e2 WHERE id = @id`);
      await tx.commit();
      return { runId, employer: evEr, employee: evEmp };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  static async unpostRun(runId, username) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM ins_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy phiên bảo hiểm');
    if (run.status !== '2') throw new Error('Phiên chưa ghi sổ');
    await assertPeriodOpen(pool, periodEnd(run.period));

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      if (run.acc_event_employer) await PostingEngine.reverseEvent(run.acc_event_employer, username, tx);
      if (run.acc_event_employee) await PostingEngine.reverseEvent(run.acc_event_employee, username, tx);
      await new sql.Request(tx).input('id', sql.Int, runId)
        .query(`UPDATE ins_runs SET status = '0', acc_event_employer = NULL, acc_event_employee = NULL WHERE id = @id`);
      await tx.commit();
      return { runId, status: '0' };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /**
   * Đối chiếu với bảng lương (21.22): so danh sách NLĐ và căn cứ đóng
   * giữa phiên bảo hiểm và kỳ lương cùng kỳ/đơn vị.
   */
  static async reconcileWithPayroll(period, branch) {
    const dvcs = (branch || 'CTY').trim();
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('p', sql.Char(6), period).input('d', sql.VarChar, dvcs)
      .query(`
        DECLARE @ins_run INT = (SELECT TOP 1 id FROM ins_runs WHERE period = @p AND ma_dvcs = @d);
        DECLARE @pr_run INT = (SELECT TOP 1 id FROM pr_runs WHERE period = @p AND ma_dvcs = @d);
        SELECT e.emp_code, e.full_name,
          CASE WHEN ir.emp_id IS NOT NULL THEN 1 ELSE 0 END AS in_insurance,
          CASE WHEN pr.emp_id IS NOT NULL THEN 1 ELSE 0 END AS in_payroll,
          ISNULL(ir.emp_amt, 0) AS insurance_employee_amount
        FROM hr_employees e
        LEFT JOIN (SELECT emp_id, SUM(employee_amount) AS emp_amt FROM ins_run_lines
                   WHERE run_id = @ins_run AND ins_code <> 'SKIP' GROUP BY emp_id) ir ON ir.emp_id = e.id
        LEFT JOIN (SELECT DISTINCT emp_id FROM pr_run_lines WHERE run_id = @pr_run) pr ON pr.emp_id = e.id
        WHERE e.ma_dvcs = @d AND e.status = '1'
          AND (ir.emp_id IS NOT NULL OR pr.emp_id IS NOT NULL)
        ORDER BY e.emp_code`);
    const rows = rs.recordset;
    return {
      rows,
      mismatches: rows.filter((r) => r.in_insurance !== r.in_payroll)
    };
  }
}
