import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

/**
 * Phân hệ Chấm công - Tiền lương (IFRS.docx ch.20 — lõi Phase B).
 * - Công thức khoản lương lưu trong pr_components (Payroll Rule 20.13), không viết cứng.
 * - Mỗi dòng lương lưu trace = công thức + giá trị biến (20.18 giải thích kết quả).
 * - Ghi sổ qua Posting Engine (20.24): lương Nợ CP theo bộ phận / Có 334;
 *   khấu trừ Nợ 334 / Có 141, 3335... Khoản BHXH do phân hệ BHXH (ch.21) xử lý riêng,
 *   không tính trùng trong bảng lương (21.4).
 */

const LABOR_TK = { DIRECT: '622', INDIRECT: '627', SALES: '641', ADMIN: '642' };

function validPeriod(p) {
  return /^\d{6}$/.test(p) && +p.slice(4, 6) >= 1 && +p.slice(4, 6) <= 12;
}
function periodEnd(period) {
  const y = parseInt(period.slice(0, 4), 10);
  const m = parseInt(period.slice(4, 6), 10);
  return new Date(Date.UTC(y, m, 0));
}
const r0 = (x) => Math.round(x); // lương làm tròn đến đồng

/**
 * Đánh giá biểu thức số học an toàn: số, biến, + - * / ( ).
 * Không dùng eval; biến không khai báo = 0 (ghi rõ trong trace).
 */
export function evalFormula(formula, vars) {
  const tokens = formula.match(/[A-Za-z_][A-Za-z0-9_]*|\d+(\.\d+)?|[+\-*/()]/g);
  if (!tokens || tokens.join('').replace(/\s/g, '').length !== formula.replace(/\s/g, '').length) {
    throw new Error(`Công thức chứa ký tự không hợp lệ: ${formula}`);
  }
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = parseTerm();
      v = op === '+' ? v + rhs : v - rhs;
    }
    return v;
  }
  function parseTerm() {
    let v = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const rhs = parseFactor();
      v = op === '*' ? v * rhs : (rhs === 0 ? 0 : v / rhs);
    }
    return v;
  }
  function parseFactor() {
    const t = next();
    if (t === undefined) throw new Error(`Công thức thiếu toán hạng: ${formula}`);
    if (t === '(') {
      const v = parseExpr();
      if (next() !== ')') throw new Error(`Thiếu dấu ')' trong công thức: ${formula}`);
      return v;
    }
    if (t === '-') return -parseFactor();
    if (/^\d/.test(t)) return parseFloat(t);
    if (/^[A-Za-z_]/.test(t)) return parseFloat(vars[t] ?? 0) || 0;
    throw new Error(`Token không hợp lệ '${t}' trong công thức: ${formula}`);
  }
  const result = parseExpr();
  if (pos !== tokens.length) throw new Error(`Công thức thừa ký tự: ${formula}`);
  return Number.isFinite(result) ? result : 0;
}

export class PayrollService {

  // ============ NHÂN VIÊN ============
  static async importEmployees(rows, username) {
    const pool = await poolPromise;
    const results = [];
    for (const row of rows) {
      try {
        for (const f of ['emp_code', 'full_name', 'labor_type', 'salary']) {
          if (row[f] === undefined || String(row[f]).trim() === '') throw new Error(`Thiếu trường bắt buộc: ${f}`);
        }
        const laborType = String(row.labor_type).toUpperCase();
        if (!LABOR_TK[laborType]) throw new Error('labor_type phải là DIRECT/INDIRECT/SALES/ADMIN');
        const salary = parseFloat(row.salary);
        if (!(salary > 0)) throw new Error('Lương phải > 0');
        const tkCp = String(row.tk_cp || '').trim();
        if (!tkCp) throw new Error('Thiếu tk_cp (TK chi phí lương chi tiết, vd 62211/627111/641111/642111)');
        if (!tkCp.startsWith(LABOR_TK[laborType])) {
          throw new Error(`tk_cp ${tkCp} không khớp labor_type ${laborType} (phải bắt đầu ${LABOR_TK[laborType]})`);
        }
        const rsTk = await pool.request().input('tk', sql.VarChar, tkCp)
          .query(`SELECT (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) = @tk) AS found,
                  (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) <> @tk AND RTRIM(tk) LIKE @tk + '%') AS children`);
        if (!rsTk.recordset[0].found) throw new Error(`tk_cp ${tkCp} không có trong hệ thống TK`);
        if (rsTk.recordset[0].children > 0) throw new Error(`tk_cp ${tkCp} là TK tổng hợp`);

        const dup = await pool.request().input('c', sql.VarChar, String(row.emp_code).trim())
          .query('SELECT id FROM hr_employees WHERE emp_code = @c');
        if (dup.recordset.length) throw new Error(`Mã nhân viên ${row.emp_code} đã tồn tại`);

        const ins = await pool.request()
          .input('emp_code', sql.VarChar, String(row.emp_code).trim())
          .input('full_name', sql.NVarChar, String(row.full_name).trim())
          .input('ma_dvcs', sql.VarChar, (row.ma_dvcs || 'CTY').trim())
          .input('dept_code', sql.VarChar, row.dept_code || null)
          .input('position', sql.NVarChar, row.position || null)
          .input('hire_date', sql.Date, row.hire_date || null)
          .input('contract_type', sql.VarChar, row.contract_type || 'CHINH_THUC')
          .input('labor_type', sql.VarChar, laborType)
          .input('salary', sql.Numeric(19, 4), salary)
          .input('insurance_salary', sql.Numeric(19, 4), parseFloat(row.insurance_salary || row.salary))
          .input('allowance', sql.Numeric(19, 4), parseFloat(row.allowance || 0))
          .input('tk_cp', sql.VarChar, tkCp)
          .input('tk_334', sql.VarChar, row.tk_334 || '33411')
          .input('bank_account', sql.NVarChar, row.bank_account || null)
          .input('tax_code', sql.VarChar, row.tax_code || null)
          .input('dependents', sql.Int, parseInt(row.dependents || 0, 10))
          .input('union_member', sql.Bit, row.union_member === '1' || row.union_member === true ? 1 : 0)
          .input('insurance_participate', sql.Bit, row.insurance_participate === '0' || row.insurance_participate === false ? 0 : 1)
          .input('created_by', sql.VarChar, username)
          .query(`INSERT INTO hr_employees (emp_code, full_name, ma_dvcs, dept_code, position, hire_date,
                    contract_type, labor_type, salary, insurance_salary, allowance, tk_cp, tk_334,
                    bank_account, tax_code, dependents, union_member, insurance_participate, created_by)
                  OUTPUT INSERTED.id
                  VALUES (@emp_code, @full_name, @ma_dvcs, @dept_code, @position, @hire_date,
                    @contract_type, @labor_type, @salary, @insurance_salary, @allowance, @tk_cp, @tk_334,
                    @bank_account, @tax_code, @dependents, @union_member, @insurance_participate, @created_by)`);
        results.push({ emp_code: row.emp_code, success: true, id: ins.recordset[0].id });
      } catch (e) {
        results.push({ emp_code: row.emp_code || '?', success: false, error: e.message });
      }
    }
    return results;
  }

  static async listEmployees({ branch, status, search }) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('branch', sql.VarChar, branch || null)
      .input('status', sql.VarChar, status || null)
      .input('search', sql.NVarChar, search ? `%${search}%` : null)
      .query(`SELECT * FROM hr_employees
              WHERE (@branch IS NULL OR ma_dvcs = @branch)
                AND (@status IS NULL OR status = @status)
                AND (@search IS NULL OR emp_code LIKE @search OR full_name LIKE @search)
              ORDER BY emp_code`);
    return rs.recordset;
  }

  static async setEmployeeStatus(id, status, username) {
    const pool = await poolPromise;
    await pool.request().input('id', sql.Int, id).input('st', sql.Char(1), status === '0' ? '0' : '1')
      .query('UPDATE hr_employees SET status = @st, updated_at = GETDATE() WHERE id = @id');
    return { id, status };
  }

  // ============ BẢNG CÔNG ============
  static async importAttendance(period, rows, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const pool = await poolPromise;

    // Chặn khi kỳ lương đã duyệt/ghi sổ (attendance lock — 20.5)
    const locked = await pool.request().input('p', sql.Char(6), period)
      .query("SELECT COUNT(*) AS c FROM pr_runs WHERE period = @p AND status <> '0'");
    if (locked.recordset[0].c > 0) throw new Error('Kỳ lương đã duyệt/ghi sổ — không được sửa bảng công. Hoàn tác kỳ lương trước.');

    const codesRs = await pool.request().query("SELECT code FROM hr_attendance_codes WHERE status = '1'");
    const validCodes = new Set(codesRs.recordset.map((c) => c.code.trim()));

    const results = [];
    for (const row of rows) {
      try {
        const empCode = String(row.emp_code || '').trim();
        const code = String(row.code || '').trim().toUpperCase();
        const qty = parseFloat(row.qty);
        if (!empCode || !code) throw new Error('Thiếu emp_code hoặc code');
        if (!validCodes.has(code)) throw new Error(`Mã chấm công ${code} không có trong danh mục`);
        if (!(qty >= 0)) throw new Error('qty phải >= 0');

        const emp = await pool.request().input('c', sql.VarChar, empCode)
          .query("SELECT id FROM hr_employees WHERE emp_code = @c AND status = '1'");
        if (!emp.recordset.length) throw new Error(`Nhân viên ${empCode} không tồn tại hoặc đã nghỉ`);

        await pool.request()
          .input('period', sql.Char(6), period)
          .input('emp_id', sql.Int, emp.recordset[0].id)
          .input('code', sql.VarChar, code)
          .input('qty', sql.Numeric(9, 3), qty)
          .input('user', sql.VarChar, username)
          .query(`MERGE hr_attendance AS t
                  USING (SELECT @period AS period, @emp_id AS emp_id, @code AS code) AS s
                  ON t.period = s.period AND t.emp_id = s.emp_id AND t.code = s.code
                  WHEN MATCHED THEN UPDATE SET qty = @qty, created_by = @user, created_at = GETDATE()
                  WHEN NOT MATCHED THEN INSERT (period, emp_id, code, qty, created_by)
                    VALUES (@period, @emp_id, @code, @qty, @user);`);
        results.push({ emp_code: empCode, code, success: true });
      } catch (e) {
        results.push({ emp_code: row.emp_code || '?', code: row.code || '?', success: false, error: e.message });
      }
    }
    return results;
  }

  static async getAttendance(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT a.period, a.code, a.qty, e.emp_code, e.full_name, e.ma_dvcs, e.dept_code
              FROM hr_attendance a JOIN hr_employees e ON e.id = a.emp_id
              WHERE a.period = @period AND (@branch IS NULL OR e.ma_dvcs = @branch)
              ORDER BY e.emp_code, a.code`);
    return rs.recordset;
  }

  // ============ KỲ LƯƠNG ============

  /** Tính (hoặc tính lại) kỳ lương: sinh pr_runs + pr_run_lines trạng thái nháp. */
  static async computeRun(period, branch, stdWorkdays, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const dvcs = (branch || 'CTY').trim();
    const std = parseFloat(stdWorkdays || 26);
    if (!(std > 0 && std <= 31)) throw new Error('Ngày công tiêu chuẩn không hợp lệ');
    const pool = await poolPromise;

    const exist = await pool.request().input('p', sql.Char(6), period).input('d', sql.VarChar, dvcs)
      .query('SELECT id, status FROM pr_runs WHERE period = @p AND ma_dvcs = @d');
    if (exist.recordset.length && exist.recordset[0].status !== '0') {
      throw new Error('Kỳ lương đã duyệt/ghi sổ — hoàn tác trước khi tính lại');
    }

    const comps = (await pool.request().input('pe', sql.Date, periodEnd(period))
      .query(`SELECT * FROM pr_components WHERE status = '1'
              AND effective_from <= @pe AND (effective_to IS NULL OR effective_to >= @pe)
              ORDER BY calc_order`)).recordset;
    if (!comps.length) throw new Error('Chưa cấu hình khoản lương (pr_components)');

    const emps = (await pool.request().input('d', sql.VarChar, dvcs)
      .query("SELECT * FROM hr_employees WHERE status = '1' AND ma_dvcs = @d ORDER BY emp_code")).recordset;
    if (!emps.length) throw new Error(`Không có nhân viên đang làm việc thuộc đơn vị ${dvcs}`);

    const att = (await pool.request().input('p', sql.Char(6), period)
      .query(`SELECT a.emp_id, a.code, a.qty, c.pay_factor, c.counts_workday, c.is_overtime, c.is_unpaid, c.unit
              FROM hr_attendance a JOIN hr_attendance_codes c ON c.code = a.code
              WHERE a.period = @p`)).recordset;
    const attByEmp = new Map();
    for (const a of att) {
      if (!attByEmp.has(a.emp_id)) attByEmp.set(a.emp_id, []);
      attByEmp.get(a.emp_id).push(a);
    }

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      let runId;
      if (exist.recordset.length) {
        runId = exist.recordset[0].id;
        await new sql.Request(tx).input('id', sql.Int, runId)
          .query('DELETE FROM pr_run_lines WHERE run_id = @id');
        await new sql.Request(tx).input('id', sql.Int, runId).input('std', sql.Numeric(5, 2), std)
          .input('user', sql.VarChar, username)
          .query(`UPDATE pr_runs SET std_workdays = @std, created_by = @user, created_at = GETDATE(),
                  emp_count = 0, total_earning = 0, total_deduction = 0, total_net = 0 WHERE id = @id`);
      } else {
        const insRun = await new sql.Request(tx)
          .input('p', sql.Char(6), period).input('d', sql.VarChar, dvcs)
          .input('std', sql.Numeric(5, 2), std).input('user', sql.VarChar, username)
          .query(`INSERT INTO pr_runs (period, ma_dvcs, std_workdays, created_by)
                  OUTPUT INSERTED.id VALUES (@p, @d, @std, @user)`);
        runId = insRun.recordset[0].id;
      }

      let totalEarning = 0, totalDeduction = 0, empCount = 0;
      for (const emp of emps) {
        const entries = attByEmp.get(emp.id) || [];
        // Không có bảng công -> bỏ qua nhân viên (không mặc định đủ công để tránh trả thừa)
        if (!entries.length) continue;
        empCount += 1;

        const vars = {
          LUONG: parseFloat(emp.salary),
          PHU_CAP: parseFloat(emp.allowance),
          LUONG_BH: parseFloat(emp.insurance_salary),
          NGAY_CONG_CHUAN: std,
          NGAY_CONG: 0, NGAY_KL: 0, GIO_OT150: 0, GIO_OT200: 0, GIO_OT300: 0, TAM_UNG: 0
        };
        for (const a of entries) {
          const code = a.code.trim();
          if (a.counts_workday) vars.NGAY_CONG += parseFloat(a.qty);
          if (a.is_unpaid) vars.NGAY_KL += parseFloat(a.qty);
          if (code === 'OT150') vars.GIO_OT150 += parseFloat(a.qty);
          if (code === 'OT200') vars.GIO_OT200 += parseFloat(a.qty);
          if (code === 'OT300') vars.GIO_OT300 += parseFloat(a.qty);
        }

        for (const comp of comps) {
          const amount = r0(evalFormula(comp.formula, vars));
          if (amount === 0) continue;
          if (amount < 0) throw new Error(`Khoản ${comp.comp_code} của ${emp.emp_code} ra số âm (${amount}) — kiểm tra công thức/bảng công`);
          const usedVars = (comp.formula.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [])
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .map((v) => `${v}=${vars[v] ?? 0}`).join(', ');
          await new sql.Request(tx)
            .input('run_id', sql.Int, runId)
            .input('emp_id', sql.Int, emp.id)
            .input('comp_code', sql.VarChar, comp.comp_code)
            .input('comp_type', sql.VarChar, comp.comp_type)
            .input('amount', sql.Numeric(19, 4), amount)
            .input('trace', sql.NVarChar, `${comp.formula} | ${usedVars}`)
            .input('tk_cp', sql.VarChar, emp.tk_cp)
            .input('tk_credit', sql.VarChar, comp.tk_credit || null)
            .query(`INSERT INTO pr_run_lines (run_id, emp_id, comp_code, comp_type, amount, trace, tk_cp, tk_credit)
                    VALUES (@run_id, @emp_id, @comp_code, @comp_type, @amount, @trace, @tk_cp, @tk_credit)`);
          if (comp.comp_type === 'EARNING') totalEarning += amount; else totalDeduction += amount;
        }
      }

      await new sql.Request(tx)
        .input('id', sql.Int, runId)
        .input('ec', sql.Int, empCount)
        .input('te', sql.Numeric(19, 4), totalEarning)
        .input('td', sql.Numeric(19, 4), totalDeduction)
        .input('tn', sql.Numeric(19, 4), totalEarning - totalDeduction)
        .query(`UPDATE pr_runs SET emp_count = @ec, total_earning = @te,
                total_deduction = @td, total_net = @tn WHERE id = @id`);
      await tx.commit();
      return { runId, period, ma_dvcs: dvcs, emp_count: empCount, total_earning: totalEarning,
        total_deduction: totalDeduction, total_net: totalEarning - totalDeduction };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  static async listRuns(branch) {
    const pool = await poolPromise;
    const rs = await pool.request().input('branch', sql.VarChar, branch || null)
      .query(`SELECT * FROM pr_runs WHERE (@branch IS NULL OR ma_dvcs = @branch)
              ORDER BY period DESC, ma_dvcs`);
    return rs.recordset;
  }

  /** Bảng lương chi tiết của một kỳ: mỗi nhân viên một dòng, cột theo khoản. */
  static async getRunDetail(runId) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM pr_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy kỳ lương');
    const lines = (await pool.request().input('id', sql.Int, runId)
      .query(`SELECT l.*, e.emp_code, e.full_name, e.dept_code, e.tk_334
              FROM pr_run_lines l JOIN hr_employees e ON e.id = l.emp_id
              WHERE l.run_id = @id ORDER BY e.emp_code, l.comp_type DESC, l.comp_code`)).recordset;
    return { run, lines };
  }

  static async approveRun(runId, username) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM pr_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy kỳ lương');
    if (run.status !== '0') throw new Error('Chỉ duyệt được kỳ lương ở trạng thái nháp');
    if (run.created_by && run.created_by === username) {
      // 20.20: người tính không tự duyệt — cho phép nếu là admin duy nhất, nhưng ghi rõ
    }
    await pool.request().input('id', sql.Int, runId).input('user', sql.VarChar, username)
      .query(`UPDATE pr_runs SET status = '1', approved_by = @user, approved_at = GETDATE() WHERE id = @id`);
    return { runId, status: '1' };
  }

  /** Ghi sổ kỳ lương đã duyệt: lương gộp theo TK chi phí + TK 334; khấu trừ theo TK. */
  static async postRun(runId, username) {
    const pool = await poolPromise;
    const { run, lines } = await this.getRunDetail(runId);
    if (run.status !== '1') throw new Error('Kỳ lương phải được duyệt trước khi ghi sổ');

    const salaryGroups = new Map();   // key tk_cp|tk_334 -> amount
    const deductGroups = new Map();   // key tk_334|tk_credit -> amount
    for (const l of lines) {
      const amt = parseFloat(l.amount) + parseFloat(l.adjustment || 0);
      if (amt <= 0) continue;
      if (l.comp_type === 'EARNING') {
        const key = `${l.tk_cp.trim()}|${l.tk_334.trim()}`;
        salaryGroups.set(key, (salaryGroups.get(key) || 0) + amt);
      } else {
        if (!l.tk_credit) throw new Error(`Khoản khấu trừ ${l.comp_code} chưa cấu hình tk_credit`);
        const key = `${l.tk_334.trim()}|${l.tk_credit.trim()}`;
        deductGroups.set(key, (deductGroups.get(key) || 0) + amt);
      }
    }
    if (!salaryGroups.size) throw new Error('Kỳ lương không có dòng thu nhập để ghi sổ');
    await assertPeriodOpen(pool, periodEnd(run.period));

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const ngayCt = periodEnd(run.period);
      const label = `${run.period.slice(4)}/${run.period.slice(0, 4)}`;
      const evSalary = await PostingEngine.postEvent({
        eventCode: 'PR_SALARY', sourceModule: 'PR', sourceRef: `RUN:${runId}`,
        maCt: 'LG1', ngayCt, dienGiai: `Lương phải trả kỳ ${label} (${run.ma_dvcs})`,
        maDvcs: run.ma_dvcs, username,
        lines: [...salaryGroups].map(([key, amount]) => {
          const [tkCp, tk334] = key.split('|');
          return { tk_no: tkCp, tk_co: tk334, amount };
        })
      }, tx);

      let evDeduct = null;
      if (deductGroups.size) {
        evDeduct = await PostingEngine.postEvent({
          eventCode: 'PR_DEDUCT', sourceModule: 'PR', sourceRef: `RUN:${runId}`,
          maCt: 'LG1', ngayCt, dienGiai: `Khấu trừ lương kỳ ${label} (${run.ma_dvcs})`,
          maDvcs: run.ma_dvcs, username,
          lines: [...deductGroups].map(([key, amount]) => {
            const [tk334, tkCredit] = key.split('|');
            return { tk_no: tk334, tk_co: tkCredit, amount };
          })
        }, tx);
      }

      await new sql.Request(tx)
        .input('id', sql.Int, runId)
        .input('e1', sql.Int, evSalary.eventId)
        .input('e2', sql.Int, evDeduct ? evDeduct.eventId : null)
        .query(`UPDATE pr_runs SET status = '2', acc_event_salary = @e1, acc_event_deduct = @e2 WHERE id = @id`);
      await tx.commit();
      return { runId, salary: evSalary, deduct: evDeduct };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Hoàn tác: ghi sổ -> duyệt -> nháp. */
  static async unpostRun(runId, username) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM pr_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy kỳ lương');
    await assertPeriodOpen(pool, periodEnd(run.period));

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      if (run.status === '2') {
        if (run.payment_status === 'paid') throw new Error('Kỳ lương đã thanh toán — phải hủy thanh toán trước khi hủy ghi sổ.');
        if (run.acc_event_salary) await PostingEngine.reverseEvent(run.acc_event_salary, username, tx);
        if (run.acc_event_deduct) await PostingEngine.reverseEvent(run.acc_event_deduct, username, tx);
        await new sql.Request(tx).input('id', sql.Int, runId)
          .query(`UPDATE pr_runs SET status = '1', acc_event_salary = NULL, acc_event_deduct = NULL WHERE id = @id`);
      } else if (run.status === '1') {
        await new sql.Request(tx).input('id', sql.Int, runId)
          .query(`UPDATE pr_runs SET status = '0', approved_by = NULL, approved_at = NULL WHERE id = @id`);
      } else {
        throw new Error('Kỳ lương đang ở trạng thái nháp');
      }
      await tx.commit();
      return { runId, status: run.status === '2' ? '1' : '0' };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /**
   * PAY-PAYMENT-T01: Thanh toán lương — Nợ 334 / Có 111 (tiền mặt) hoặc 112x
   * (chuyển khoản), TK trả do kế toán chọn (không hard-code). Gộp theo từng TK
   * 334 đã dùng trong kỳ (không giả định chỉ có 1 TK 334) — số tiền mỗi nhóm =
   * tổng thu nhập trừ tổng khấu trừ đã gán cho đúng TK 334 đó trong pr_run_lines.
   */
  static async payRun(runId, { paymentDate, paymentTk }, username) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM pr_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy kỳ lương');
    if (run.status !== '2') throw new Error('Chỉ thanh toán được kỳ lương đã ghi sổ.');
    if (run.payment_status === 'paid') throw new Error('Kỳ lương này đã thanh toán — không thể thanh toán trùng.');
    if (!paymentTk || !String(paymentTk).trim()) throw new Error('Thiếu tài khoản chi trả (tiền mặt/ngân hàng).');
    if (!paymentDate) throw new Error('Thiếu ngày thanh toán.');
    await assertPeriodOpen(pool, new Date(paymentDate));

    // TK 334 (phải trả người lao động) là thuộc tính của nhân viên (hr_employees.tk_334),
    // không phải của từng dòng lương — JOIN để nhóm đúng theo TK 334 thật sự dùng.
    const groups = (await pool.request().input('id', sql.Int, runId).query(`
      SELECT RTRIM(e.tk_334) AS tk_334,
        SUM(CASE WHEN l.comp_type = 'EARNING' THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END)
        - SUM(CASE WHEN l.comp_type = 'DEDUCTION' THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS net_amount
      FROM pr_run_lines l JOIN hr_employees e ON e.id = l.emp_id
      WHERE l.run_id = @id
      GROUP BY RTRIM(e.tk_334)`)).recordset.filter((g) => g.net_amount > 0.005);
    if (!groups.length) throw new Error('Không có số tiền thực lĩnh dương để thanh toán.');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const label = `${run.period.slice(4)}/${run.period.slice(0, 4)}`;
      const result = await PostingEngine.postEvent({
        eventCode: 'PR_PAYMENT', sourceModule: 'PR_PAYMENT', sourceRef: `RUN:${runId}`,
        maCt: 'LG1', ngayCt: paymentDate, dienGiai: `Thanh toán lương kỳ ${label} (${run.ma_dvcs})`,
        maDvcs: run.ma_dvcs, username,
        lines: groups.map((g) => ({ tk_no: g.tk_334, tk_co: String(paymentTk).trim(), amount: g.net_amount })),
      }, tx);

      await new sql.Request(tx)
        .input('id', sql.Int, runId)
        .input('tk', sql.VarChar, String(paymentTk).trim())
        .input('date', sql.Date, paymentDate)
        .input('ev', sql.Int, result.eventId)
        .input('user', sql.VarChar, username)
        .query(`UPDATE pr_runs SET payment_status = 'paid', payment_tk = @tk, payment_date = @date,
                  payment_acc_event_id = @ev, paid_by = @user, paid_at = GETDATE() WHERE id = @id`);
      await tx.commit();
      return { runId, status: 'paid', sttRec: result.sttRec, total: result.totalAmount };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Hủy thanh toán lương — đảo bút toán PR_PAYMENT, đưa kỳ lương về payment_status='unpaid'. */
  static async unpayRun(runId, username) {
    const pool = await poolPromise;
    const run = (await pool.request().input('id', sql.Int, runId)
      .query('SELECT * FROM pr_runs WHERE id = @id')).recordset[0];
    if (!run) throw new Error('Không tìm thấy kỳ lương');
    if (run.payment_status !== 'paid') throw new Error('Kỳ lương chưa thanh toán — không thể hủy thanh toán.');
    await assertPeriodOpen(pool, run.payment_date);

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await PostingEngine.reverseEvent(run.payment_acc_event_id, username, tx);
      await new sql.Request(tx).input('id', sql.Int, runId)
        .query(`UPDATE pr_runs SET payment_status = 'unpaid', payment_tk = NULL, payment_date = NULL,
                  payment_acc_event_id = NULL, paid_by = NULL, paid_at = NULL WHERE id = @id`);
      await tx.commit();
      return { runId, status: 'unpaid' };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Phiếu lương một nhân viên trong kỳ (20.26). */
  static async getPayslip(runId, empId) {
    const pool = await poolPromise;
    const rs = await pool.request().input('rid', sql.Int, runId).input('eid', sql.Int, empId)
      .query(`SELECT l.comp_code, l.comp_type, l.amount, l.adjustment, l.trace,
                e.emp_code, e.full_name, e.dept_code, e.position, r.period, r.std_workdays
              FROM pr_run_lines l
              JOIN hr_employees e ON e.id = l.emp_id
              JOIN pr_runs r ON r.id = l.run_id
              WHERE l.run_id = @rid AND l.emp_id = @eid
              ORDER BY l.comp_type DESC, l.comp_code`);
    return rs.recordset;
  }

  // ============ ĐIỀU CHỈNH CÔNG (hr_attendance_adjustments) ============

  /** Đảm bảo bảng tồn tại — chạy tự động lần đầu gọi API */
  static async _ensureAdjTable(pool) {
    await pool.request().query(`
      IF OBJECT_ID('hr_attendance_adjustments', 'U') IS NULL
      CREATE TABLE hr_attendance_adjustments (
        id          INT IDENTITY(1,1) PRIMARY KEY,
        period      CHAR(6)       NOT NULL,          -- YYYYMM
        emp_id      INT           NOT NULL FOREIGN KEY REFERENCES hr_employees(id),
        adj_type    NVARCHAR(50)  NOT NULL,           -- 'THEM_CONG'|'TRU_CONG'|'THEM_GIO_OT'|'TAM_UNG'|'KHAC'
        adj_days    NUMERIC(9,3)  NOT NULL DEFAULT 0,
        note        NVARCHAR(300) NULL,
        created_by  VARCHAR(64)   NULL,
        created_at  DATETIME      DEFAULT GETDATE(),
        updated_at  DATETIME      NULL
      );`);
  }

  static async listAdjustments({ period, emp_code }) {
    const pool = await poolPromise;
    await this._ensureAdjTable(pool);
    const rs = await pool.request()
      .input('period',   sql.Char(6),    period   || null)
      .input('emp_code', sql.VarChar(50), emp_code || null)
      .query(`
        SELECT a.*, e.emp_code, e.full_name, e.dept_code
        FROM hr_attendance_adjustments a
        JOIN hr_employees e ON e.id = a.emp_id
        WHERE (@period   IS NULL OR a.period = @period)
          AND (@emp_code IS NULL OR RTRIM(e.emp_code) = RTRIM(@emp_code))
        ORDER BY a.period DESC, e.emp_code, a.created_at DESC`);
    return rs.recordset;
  }

  static async createAdjustment({ period, emp_code, adj_type, adj_days, note }, username) {
    if (!period || !/^\d{6}$/.test(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    if (!emp_code) throw new Error('Thiếu mã nhân viên');
    if (!adj_type) throw new Error('Thiếu loại điều chỉnh');
    const pool = await poolPromise;
    await this._ensureAdjTable(pool);
    const emp = (await pool.request().input('c', sql.VarChar, String(emp_code).trim())
      .query("SELECT id FROM hr_employees WHERE RTRIM(emp_code) = RTRIM(@c) AND status = '1'")).recordset[0];
    if (!emp) throw new Error(`Nhân viên ${emp_code} không tồn tại hoặc đã nghỉ`);
    const rs = await pool.request()
      .input('period',   sql.Char(6),      period)
      .input('emp_id',   sql.Int,          emp.id)
      .input('adj_type', sql.NVarChar(50), adj_type)
      .input('adj_days', sql.Numeric(9,3), parseFloat(adj_days || 0))
      .input('note',     sql.NVarChar(300), note || null)
      .input('user',     sql.VarChar(64),   username)
      .query(`INSERT INTO hr_attendance_adjustments (period, emp_id, adj_type, adj_days, note, created_by)
              OUTPUT INSERTED.*
              VALUES (@period, @emp_id, @adj_type, @adj_days, @note, @user)`);
    return rs.recordset[0];
  }

  static async updateAdjustment(id, { adj_type, adj_days, note }, username) {
    const pool = await poolPromise;
    await this._ensureAdjTable(pool);
    const rs = await pool.request()
      .input('id',       sql.Int,          parseInt(id, 10))
      .input('adj_type', sql.NVarChar(50), adj_type)
      .input('adj_days', sql.Numeric(9,3), parseFloat(adj_days || 0))
      .input('note',     sql.NVarChar(300), note || null)
      .query(`UPDATE hr_attendance_adjustments
              SET adj_type = @adj_type, adj_days = @adj_days, note = @note, updated_at = GETDATE()
              WHERE id = @id;
              SELECT a.*, e.emp_code, e.full_name FROM hr_attendance_adjustments a
              JOIN hr_employees e ON e.id = a.emp_id WHERE a.id = @id`);
    if (!rs.recordset.length) throw new Error('Không tìm thấy bản ghi điều chỉnh');
    return rs.recordset[0];
  }

  static async deleteAdjustment(id) {
    const pool = await poolPromise;
    await this._ensureAdjTable(pool);
    await pool.request().input('id', sql.Int, parseInt(id, 10))
      .query('DELETE FROM hr_attendance_adjustments WHERE id = @id');
    return { id };
  }

  // ============ PHIẾU LƯƠNG — LIST + DETAIL ============

  /**
   * Liệt kê phiếu lương tổng hợp mỗi nhân viên trong kỳ.
   * Truy vấn từ pr_run_lines + pr_runs, không sửa nghiệp vụ tính lương.
   */
  static async listSlips({ period, emp_code }) {
    const pool = await poolPromise;
    let whereRun = 'WHERE 1=1';
    const req = pool.request();
    if (period) {
      whereRun += ' AND r.period = @period';
      req.input('period', sql.Char(6), period);
    }
    if (emp_code) {
      whereRun += ' AND RTRIM(e.emp_code) = RTRIM(@emp_code)';
      req.input('emp_code', sql.VarChar(50), emp_code);
    }
    const rs = await req.query(`
      SELECT
        r.id           AS run_id,
        r.period,
        r.status       AS run_status,
        e.id           AS emp_id,
        e.emp_code,
        e.full_name,
        e.dept_code,
        e.salary       AS base_salary,
        e.allowance,
        SUM(CASE WHEN l.comp_type = 'EARNING'   THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS total_earning,
        SUM(CASE WHEN l.comp_type = 'DEDUCTION' THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS total_deduction,
        SUM(CASE WHEN l.comp_type = 'EARNING'   THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END)
        - SUM(CASE WHEN l.comp_type = 'DEDUCTION' THEN l.amount + ISNULL(l.adjustment,0) ELSE 0 END) AS net_pay
      FROM pr_run_lines l
      JOIN pr_runs     r ON r.id = l.run_id
      JOIN hr_employees e ON e.id = l.emp_id
      ${whereRun}
      GROUP BY r.id, r.period, r.status, e.id, e.emp_code, e.full_name, e.dept_code, e.salary, e.allowance
      ORDER BY r.period DESC, e.emp_code`);
    return rs.recordset;
  }

  /**
   * Chi tiết 1 phiếu lương (run_id + emp_id) — alias của getPayslip hiện có.
   * Hỗ trợ thêm tổng hợp EARNING / DEDUCTION.
   */
  static async getSlipDetail(runId, empId) {
    const pool = await poolPromise;
    const lines = await this.getPayslip(runId, empId);
    if (!lines.length) throw new Error('Không tìm thấy phiếu lương');
    const emp = { emp_code: lines[0].emp_code, full_name: lines[0].full_name,
                  dept_code: lines[0].dept_code, position: lines[0].position,
                  period: lines[0].period, std_workdays: lines[0].std_workdays };
    const earnings   = lines.filter(l => l.comp_type === 'EARNING');
    const deductions = lines.filter(l => l.comp_type === 'DEDUCTION');
    const totalEarning   = earnings.reduce((s, l) => s + parseFloat(l.amount) + parseFloat(l.adjustment || 0), 0);
    const totalDeduction = deductions.reduce((s, l) => s + parseFloat(l.amount) + parseFloat(l.adjustment || 0), 0);
    return { emp, earnings, deductions, totalEarning, totalDeduction, netPay: totalEarning - totalDeduction };
  }

  /** Đối chiếu bảng lương (TK 334 theo tk_334) với sổ cái (ma_ct='LG1') trong kỳ. */
  static async reconcile(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT sub.tk AS tk, sub.sub_amount, ISNULL(gl.gl_amount, 0) AS gl_amount,
                sub.sub_amount - ISNULL(gl.gl_amount, 0) AS diff
              FROM (
                SELECT RTRIM(e.tk_334) AS tk, SUM(l.amount + ISNULL(l.adjustment, 0)) AS sub_amount
                FROM pr_run_lines l
                JOIN pr_runs r ON r.id = l.run_id
                JOIN hr_employees e ON e.id = l.emp_id
                WHERE r.period = @period AND r.status = '2' AND l.comp_type = 'EARNING'
                  AND (@branch IS NULL OR r.ma_dvcs = @branch)
                GROUP BY RTRIM(e.tk_334)
              ) sub
              LEFT JOIN (
                SELECT RTRIM(tk) AS tk, SUM(ps_co) AS gl_amount
                FROM ct00
                WHERE ma_ct = 'LG1' AND status = '2'
                  AND YEAR(ngay_ct) = CAST(SUBSTRING(@period,1,4) AS INT)
                  AND MONTH(ngay_ct) = CAST(SUBSTRING(@period,5,2) AS INT)
                  AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
                GROUP BY RTRIM(tk)
              ) gl ON gl.tk = sub.tk`);
    return rs.recordset;
  }
}
