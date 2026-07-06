import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

/**
 * Phân hệ Công cụ dụng cụ (IFRS.docx ch.18 — lõi Phase A).
 * - Phân bổ một lần (once) hoặc theo số tháng (per_month) vào chi phí từ TK 242.
 * - Số dư chuyển đổi: opening_allocated chốt tại opening_period (18.11).
 * - CCDC phân bổ hết vẫn theo dõi hiện vật đến khi thanh lý (18.17).
 */

const TOOL_TK_RULES = {
  tk_cc: ['153'],
  tk_tt: ['242'],
  tk_cp: ['627', '641', '642', '622', '154']
};

function periodEnd(period) {
  const y = parseInt(period.slice(0, 4), 10);
  const m = parseInt(period.slice(4, 6), 10);
  return new Date(Date.UTC(y, m, 0));
}
function validPeriod(p) {
  return /^\d{6}$/.test(p) && +p.slice(4, 6) >= 1 && +p.slice(4, 6) <= 12;
}
const r2 = (x) => Math.round(x * 100) / 100;

async function checkTk(pool, tk, prefixes, label) {
  const rs = await pool.request().input('tk', sql.VarChar, tk)
    .query(`SELECT
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) = @tk) AS found,
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) <> @tk AND RTRIM(tk) LIKE @tk + '%') AS children`);
  if (!rs.recordset[0].found) throw new Error(`${label} ${tk} không có trong hệ thống tài khoản`);
  if (rs.recordset[0].children > 0) throw new Error(`${label} ${tk} là TK tổng hợp (có TK con), cần TK chi tiết`);
  if (!prefixes.some((p) => tk.startsWith(p))) {
    throw new Error(`${label} ${tk} sai loại (cho phép: ${prefixes.join(', ')})`);
  }
}

export class ToolService {

  /** Nhập đầu kỳ / ghi tăng CCDC. */
  static async importTools(rows, username) {
    const pool = await poolPromise;
    const results = [];
    for (const row of rows) {
      try {
        const required = ['tool_code', 'tool_name', 'alloc_start_period', 'original_cost',
          'alloc_periods', 'tk_tt', 'tk_cp'];
        for (const f of required) {
          if (row[f] === undefined || row[f] === null || String(row[f]).trim() === '') {
            throw new Error(`Thiếu trường bắt buộc: ${f}`);
          }
        }
        const cost = parseFloat(row.original_cost);
        const allocated = parseFloat(row.opening_allocated || 0);
        const periods = parseInt(row.alloc_periods, 10);
        const method = (row.alloc_method || 'per_month').toLowerCase();
        if (!(cost > 0)) throw new Error('Giá trị CCDC phải > 0');
        if (!['once', 'per_month'].includes(method)) throw new Error('alloc_method chỉ nhận once | per_month');
        if (method === 'per_month' && !(periods > 0)) throw new Error('Số kỳ phân bổ phải > 0');
        if (!validPeriod(String(row.alloc_start_period))) throw new Error('alloc_start_period sai định dạng YYYYMM');
        // 18.11: số dư bất thường (âm/vượt) bắt buộc giải trình
        if ((allocated < 0 || allocated > cost) && !(row.adj_note && String(row.adj_note).trim())) {
          throw new Error('Giá trị đã phân bổ âm hoặc vượt nguyên giá: bắt buộc nhập adj_note giải trình');
        }
        if (allocated > 0 && !row.opening_period) {
          throw new Error('Có giá trị đã phân bổ đầu kỳ thì phải khai opening_period (YYYYMM đã chốt)');
        }

        if (row.tk_cc) await checkTk(pool, String(row.tk_cc).trim(), TOOL_TK_RULES.tk_cc, 'TK kho CCDC');
        await checkTk(pool, String(row.tk_tt).trim(), TOOL_TK_RULES.tk_tt, 'TK chi phí trả trước');
        await checkTk(pool, String(row.tk_cp).trim(), TOOL_TK_RULES.tk_cp, 'TK chi phí');

        const dup = await pool.request().input('c', sql.VarChar, String(row.tool_code).trim())
          .query('SELECT id FROM tool_items WHERE tool_code = @c');
        if (dup.recordset.length) throw new Error(`Mã CCDC ${row.tool_code} đã tồn tại`);

        const ins = await pool.request()
          .input('tool_code', sql.VarChar, String(row.tool_code).trim())
          .input('tool_name', sql.NVarChar, String(row.tool_name).trim())
          .input('nh_cc', sql.VarChar, row.nh_cc || null)
          .input('ma_dvcs', sql.VarChar, (row.ma_dvcs || 'CTY').trim())
          .input('dept_code', sql.VarChar, row.dept_code || null)
          .input('custodian', sql.NVarChar, row.custodian || null)
          .input('quantity', sql.Numeric(15, 4), row.quantity || 1)
          .input('uom', sql.NVarChar, row.uom || null)
          .input('in_service_date', sql.Date, row.in_service_date || null)
          .input('alloc_start_period', sql.Char(6), String(row.alloc_start_period))
          .input('original_cost', sql.Numeric(19, 4), cost)
          .input('opening_allocated', sql.Numeric(19, 4), allocated)
          .input('opening_period', sql.Char(6), row.opening_period ? String(row.opening_period) : null)
          .input('alloc_method', sql.VarChar, method)
          .input('alloc_periods', sql.Int, method === 'once' ? 1 : periods)
          .input('tk_cc', sql.VarChar, row.tk_cc || null)
          .input('tk_tt', sql.VarChar, String(row.tk_tt).trim())
          .input('tk_cp', sql.VarChar, String(row.tk_cp).trim())
          .input('alloc_status', sql.VarChar, allocated >= cost - 0.005 ? 'DONE' : 'ALLOCATING')
          .input('adj_note', sql.NVarChar, row.adj_note || null)
          .input('created_by', sql.VarChar, username)
          .query(`INSERT INTO tool_items (tool_code, tool_name, nh_cc, ma_dvcs, dept_code, custodian,
                    quantity, uom, in_service_date, alloc_start_period, original_cost, opening_allocated,
                    opening_period, alloc_method, alloc_periods, tk_cc, tk_tt, tk_cp,
                    alloc_status, adj_note, created_by)
                  OUTPUT INSERTED.id
                  VALUES (@tool_code, @tool_name, @nh_cc, @ma_dvcs, @dept_code, @custodian,
                    @quantity, @uom, @in_service_date, @alloc_start_period, @original_cost, @opening_allocated,
                    @opening_period, @alloc_method, @alloc_periods, @tk_cc, @tk_tt, @tk_cp,
                    @alloc_status, @adj_note, @created_by)`);
        results.push({ tool_code: row.tool_code, success: true, id: ins.recordset[0].id });
      } catch (e) {
        results.push({ tool_code: row.tool_code || '?', success: false, error: e.message });
      }
    }
    return results;
  }

  static async listTools({ branch, status, search }) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('branch', sql.VarChar, branch || null)
      .input('status', sql.VarChar, status || null)
      .input('search', sql.NVarChar, search ? `%${search}%` : null)
      .query(`SELECT t.*,
                t.opening_allocated + ISNULL(s.posted, 0) AS allocated_amount,
                t.original_cost - t.opening_allocated - ISNULL(s.posted, 0) AS remaining_amount
              FROM tool_items t
              OUTER APPLY (SELECT SUM(actual_amount) AS posted FROM tool_alloc_schedules
                           WHERE tool_id = t.id AND status = '2') s
              WHERE (@branch IS NULL OR t.ma_dvcs = @branch)
                AND (@status IS NULL OR t.alloc_status = @status)
                AND (@search IS NULL OR t.tool_code LIKE @search OR t.tool_name LIKE @search)
              ORDER BY t.tool_code`);
    return rs.recordset;
  }

  /** Tính bảng phân bổ nháp cho kỳ (ghi đè nháp cũ, bỏ qua CCDC đã ghi sổ kỳ này). */
  static async computePeriod(period, branch, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const pool = await poolPromise;

    const tools = await pool.request()
      .input('branch', sql.VarChar, branch || null)
      .input('period', sql.Char(6), period)
      .query(`SELECT t.*,
                t.opening_allocated + ISNULL(s.posted, 0) AS allocated_before,
                ISNULL(sp.cnt, 0) AS posted_this_period
              FROM tool_items t
              OUTER APPLY (SELECT SUM(actual_amount) AS posted FROM tool_alloc_schedules
                           WHERE tool_id = t.id AND status = '2' AND period < @period) s
              OUTER APPLY (SELECT COUNT(*) AS cnt FROM tool_alloc_schedules
                           WHERE tool_id = t.id AND status = '2' AND period = @period) sp
              WHERE t.alloc_status = 'ALLOCATING'
                AND t.alloc_start_period <= @period
                AND (@branch IS NULL OR t.ma_dvcs = @branch)
                AND (t.opening_period IS NULL OR t.opening_period < @period)`);

    await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`DELETE s FROM tool_alloc_schedules s JOIN tool_items t ON t.id = s.tool_id
              WHERE s.period = @period AND s.status = '0' AND (@branch IS NULL OR t.ma_dvcs = @branch)`);

    const lines = [];
    for (const t of tools.recordset) {
      if (t.posted_this_period > 0) continue;
      const cost = parseFloat(t.original_cost);
      const before = parseFloat(t.allocated_before);
      const remaining = r2(cost - before);
      if (remaining <= 0.005) continue;

      let scheduled;
      if (t.alloc_method === 'once') {
        scheduled = remaining;
      } else {
        scheduled = r2(Math.min(cost / t.alloc_periods, remaining));
      }
      if (scheduled <= 0) continue;

      const ins = await pool.request()
        .input('tool_id', sql.Int, t.id)
        .input('period', sql.Char(6), period)
        .input('opening', sql.Numeric(19, 4), before)
        .input('scheduled', sql.Numeric(19, 4), scheduled)
        .input('actual', sql.Numeric(19, 4), scheduled)
        .input('closing', sql.Numeric(19, 4), r2(before + scheduled))
        .input('remaining', sql.Numeric(19, 4), r2(remaining - scheduled))
        .input('tk_cp', sql.VarChar, t.tk_cp)
        .input('dept_code', sql.VarChar, t.dept_code)
        .input('ma_dvcs', sql.VarChar, t.ma_dvcs)
        .query(`INSERT INTO tool_alloc_schedules (tool_id, period, opening_allocated, scheduled_amount,
                  actual_amount, closing_allocated, remaining_amount, tk_cp, dept_code, ma_dvcs, status)
                OUTPUT INSERTED.id
                VALUES (@tool_id, @period, @opening, @scheduled, @actual, @closing, @remaining,
                  @tk_cp, @dept_code, @ma_dvcs, '0')`);
      lines.push({
        schedule_id: ins.recordset[0].id, tool_id: t.id, tool_code: t.tool_code,
        tool_name: t.tool_name, tk_cp: t.tk_cp, tk_tt: t.tk_tt, ma_dvcs: t.ma_dvcs, amount: scheduled
      });
    }
    return { period, count: lines.length, total: r2(lines.reduce((s, l) => s + l.amount, 0)), lines };
  }

  static async previewPeriod(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT s.tk_cp, t.tk_tt, s.ma_dvcs, SUM(s.actual_amount) AS amount, COUNT(*) AS tool_count
              FROM tool_alloc_schedules s JOIN tool_items t ON t.id = s.tool_id
              WHERE s.period = @period AND s.status = '0'
                AND (@branch IS NULL OR s.ma_dvcs = @branch)
              GROUP BY s.tk_cp, t.tk_tt, s.ma_dvcs ORDER BY s.ma_dvcs, s.tk_cp`);
    return rs.recordset;
  }

  /** Ghi sổ phân bổ kỳ: Nợ chi phí / Có 242, 1 sự kiện / chi nhánh. */
  static async postPeriod(period, branch, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const pool = await poolPromise;
    await assertPeriodOpen(pool, periodEnd(period));
    const groups = await this.previewPeriod(period, branch);
    if (!groups.length) throw new Error('Không có dòng phân bổ nháp nào trong kỳ để ghi sổ');

    const byDvcs = new Map();
    for (const g of groups) {
      if (!byDvcs.has(g.ma_dvcs)) byDvcs.set(g.ma_dvcs, []);
      byDvcs.get(g.ma_dvcs).push(g);
    }

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const events = [];
      for (const [dvcs, lines] of byDvcs) {
        const { sttRec, eventId, totalAmount } = await PostingEngine.postEvent({
          // sourceRef nhúng ma_dvcs — xem giải thích trong fixedAssetService.js (cùng lỗi UX_acc_events_active_source
          // thiếu ma_dvcs, xem acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md mục D).
          eventCode: 'TOOL_ALLOC_POST', sourceModule: 'TOOL', sourceRef: `ALLOC:${period}:${dvcs}`,
          maCt: 'PB1', ngayCt: periodEnd(period),
          dienGiai: `Phân bổ CCDC kỳ ${period.slice(4)}/${period.slice(0, 4)}`,
          maDvcs: dvcs, username,
          lines: lines.map((l) => ({ tk_no: l.tk_cp.trim(), tk_co: l.tk_tt.trim(), amount: parseFloat(l.amount) }))
        }, tx);

        await new sql.Request(tx)
          .input('period', sql.Char(6), period)
          .input('dvcs', sql.VarChar, dvcs)
          .input('eid', sql.Int, eventId)
          .query(`UPDATE tool_alloc_schedules SET status = '2', acc_event_id = @eid
                  WHERE period = @period AND status = '0' AND ma_dvcs = @dvcs`);

        // CCDC phân bổ hết -> DONE (vẫn theo dõi hiện vật, 18.17)
        await new sql.Request(tx).query(
          `UPDATE t SET t.alloc_status = 'DONE', t.updated_at = GETDATE()
           FROM tool_items t
           WHERE t.alloc_status = 'ALLOCATING'
             AND t.original_cost - t.opening_allocated -
                 (SELECT ISNULL(SUM(actual_amount), 0) FROM tool_alloc_schedules
                  WHERE tool_id = t.id AND status = '2') <= 0.005`);
        events.push({ ma_dvcs: dvcs, sttRec, eventId, totalAmount });
      }
      await tx.commit();
      return events;
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  static async unpostPeriod(period, branch, username) {
    const pool = await poolPromise;
    await assertPeriodOpen(pool, periodEnd(period));
    const evs = await pool.request()
      .input('refExact', sql.VarChar, `ALLOC:${period}`)
      .input('refPrefix', sql.VarChar, `ALLOC:${period}:%`)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT id FROM acc_events WHERE source_module = 'TOOL'
              AND (source_ref = @refExact OR source_ref LIKE @refPrefix)
              AND status = '2' AND (@branch IS NULL OR ma_dvcs = @branch)`);
    if (!evs.recordset.length) throw new Error('Không có bút toán phân bổ đã ghi sổ của kỳ này');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      for (const ev of evs.recordset) {
        await PostingEngine.reverseEvent(ev.id, username, tx);
        await new sql.Request(tx).input('eid', sql.Int, ev.id)
          .query(`UPDATE tool_alloc_schedules SET status = '0', acc_event_id = NULL WHERE acc_event_id = @eid`);
      }
      await new sql.Request(tx).query(
        `UPDATE t SET t.alloc_status = 'ALLOCATING', t.updated_at = GETDATE()
         FROM tool_items t
         WHERE t.alloc_status = 'DONE'
           AND t.original_cost - t.opening_allocated -
               (SELECT ISNULL(SUM(actual_amount), 0) FROM tool_alloc_schedules
                WHERE tool_id = t.id AND status = '2') > 0.005`);
      await tx.commit();
      return { reversed: evs.recordset.length };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Bảng phân bổ CCDC (18.9). */
  static async allocSchedule(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT s.*, t.tool_code, t.tool_name, t.original_cost, t.alloc_periods,
                t.alloc_method, t.in_service_date, t.tk_tt, t.dept_code AS tool_dept
              FROM tool_alloc_schedules s JOIN tool_items t ON t.id = s.tool_id
              WHERE s.period = @period AND (@branch IS NULL OR s.ma_dvcs = @branch)
              ORDER BY t.tool_code`);
    return rs.recordset;
  }

  /** Điều chuyển / tạm dừng / tiếp tục / báo mất / thanh lý (18.7, 18.10, 18.16). */
  static async createMovement(toolId, mv, username) {
    const pool = await poolPromise;
    const trs = await pool.request().input('id', sql.Int, toolId)
      .query('SELECT * FROM tool_items WHERE id = @id');
    if (!trs.recordset.length) throw new Error('Không tìm thấy CCDC');
    const tool = trs.recordset[0];
    if (!mv.reason || !String(mv.reason).trim()) throw new Error('Bắt buộc nhập lý do (reason)');
    const type = String(mv.mv_type || '').toUpperCase();

    if (type === 'LOST' || type === 'DISPOSAL') {
      return this.writeOff(tool, mv, type, username);
    }
    if (!['TRANSFER', 'SUSPEND', 'RESUME'].includes(type)) {
      throw new Error(`Loại nghiệp vụ ${type} không hỗ trợ (TRANSFER/SUSPEND/RESUME/LOST/DISPOSAL)`);
    }
    if (type === 'SUSPEND' && tool.alloc_status !== 'ALLOCATING') throw new Error('Chỉ tạm dừng CCDC đang phân bổ');
    if (type === 'RESUME' && tool.alloc_status !== 'SUSPENDED') throw new Error('Chỉ tiếp tục CCDC đang tạm dừng');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx)
        .input('tool_id', sql.Int, toolId)
        .input('mv_type', sql.VarChar, type)
        .input('mv_date', sql.Date, mv.mv_date || new Date())
        .input('from_dept', sql.VarChar, tool.dept_code)
        .input('to_dept', sql.VarChar, mv.to_dept || null)
        .input('to_custodian', sql.NVarChar, mv.to_custodian || null)
        .input('reason', sql.NVarChar, String(mv.reason).trim())
        .input('extend', sql.Bit, mv.extend_schedule === false ? 0 : 1)
        .input('uid', sql.VarChar, username)
        .query(`INSERT INTO tool_movements (tool_id, mv_type, mv_date, from_dept, to_dept, to_custodian,
                  reason, extend_schedule, requested_by, approved_by, approved_at)
                VALUES (@tool_id, @mv_type, @mv_date, @from_dept, @to_dept, @to_custodian,
                  @reason, @extend, @uid, @uid, GETDATE())`);
      if (type === 'TRANSFER') {
        await new sql.Request(tx)
          .input('id', sql.Int, toolId)
          .input('dept', sql.VarChar, mv.to_dept || tool.dept_code)
          .input('cust', sql.NVarChar, mv.to_custodian || tool.custodian)
          .query(`UPDATE tool_items SET dept_code = @dept, custodian = @cust, updated_at = GETDATE() WHERE id = @id`);
      } else {
        await new sql.Request(tx)
          .input('id', sql.Int, toolId)
          .input('st', sql.VarChar, type === 'SUSPEND' ? 'SUSPENDED' : 'ALLOCATING')
          .query(`UPDATE tool_items SET alloc_status = @st,
                    physical_status = CASE WHEN @st = 'SUSPENDED' THEN 'SUSPENDED' ELSE 'IN_USE' END,
                    updated_at = GETDATE() WHERE id = @id`);
      }
      await tx.commit();
      return { tool_id: toolId, mv_type: type };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Lịch sử điều chuyển/tạm dừng/báo hỏng/thanh lý của 1 CCDC (NAV-T04 decision — đọc, không đổi dữ liệu). */
  static async listMovements(toolId) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('id', sql.Int, toolId)
      .query(`SELECT * FROM tool_movements WHERE tool_id = @id ORDER BY mv_date DESC, id DESC`);
    return rs.recordset;
  }

  /** Lịch sử nhập đầu kỳ/ghi tăng CCDC (đọc từ audit_logs — đã ghi sẵn qua logAudit khi import). */
  static async importHistory() {
    const pool = await poolPromise;
    const rs = await pool.request()
      .query(`SELECT TOP (100) id, user_id, record_id, new_values, created_at
              FROM audit_logs
              WHERE table_name = 'tool_items' AND action = 'IMPORT'
              ORDER BY created_at DESC`);
    return rs.recordset;
  }

  /** Báo mất / thanh lý: ghi giảm giá trị còn lại qua Posting Engine (18.12, 18.16). */
  static async writeOff(tool, mv, type, username) {
    const pool = await poolPromise;
    if (['DISPOSED', 'LOST'].includes(tool.physical_status)) throw new Error('CCDC đã thanh lý/báo mất');

    const draft = await pool.request().input('id', sql.Int, tool.id)
      .query(`SELECT COUNT(*) AS c FROM tool_alloc_schedules WHERE tool_id = @id AND status = '0'`);
    if (draft.recordset[0].c > 0) throw new Error('Còn dòng phân bổ nháp của CCDC — ghi sổ hoặc xóa nháp trước');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const rs = await new sql.Request(tx).input('id', sql.Int, tool.id)
        .query(`SELECT t.original_cost - t.opening_allocated - ISNULL(SUM(s.actual_amount), 0) AS remaining
                FROM tool_items t
                LEFT JOIN tool_alloc_schedules s ON s.tool_id = t.id AND s.status = '2'
                WHERE t.id = @id GROUP BY t.original_cost, t.opening_allocated`);
      const remaining = r2(parseFloat(rs.recordset[0].remaining));

      let eventId = null, sttRec = null;
      if (remaining > 0.005) {
        // Mất: Nợ phải thu cá nhân (nếu quy trách nhiệm) hoặc chi phí khác; Thanh lý: 8111
        const tkNo = type === 'LOST'
          ? (mv.loss_receivable_tk ? String(mv.loss_receivable_tk).trim() : '1381')
          : '8111';
        const posted = await PostingEngine.postEvent({
          eventCode: type === 'LOST' ? 'TOOL_LOSS' : 'TOOL_DISPOSAL',
          sourceModule: 'TOOL', sourceRef: `${type}:${tool.id}`,
          maCt: 'TL1', ngayCt: mv.mv_date || new Date(),
          dienGiai: `${type === 'LOST' ? 'Báo mất' : 'Thanh lý'} CCDC ${tool.tool_code} - ${String(mv.reason).trim()}`,
          maDvcs: tool.ma_dvcs, username,
          lines: [{ tk_no: tkNo, tk_co: tool.tk_tt.trim(), amount: remaining }]
        }, tx);
        eventId = posted.eventId;
        sttRec = posted.sttRec;
      }

      await new sql.Request(tx)
        .input('tool_id', sql.Int, tool.id)
        .input('mv_type', sql.VarChar, type)
        .input('mv_date', sql.Date, mv.mv_date || new Date())
        .input('reason', sql.NVarChar, String(mv.reason).trim())
        .input('loss_tk', sql.VarChar, mv.loss_receivable_tk || null)
        .input('uid', sql.VarChar, username)
        .input('eid', sql.Int, eventId)
        .query(`INSERT INTO tool_movements (tool_id, mv_type, mv_date, reason, loss_receivable_tk,
                  requested_by, approved_by, approved_at, acc_event_id)
                VALUES (@tool_id, @mv_type, @mv_date, @reason, @loss_tk, @uid, @uid, GETDATE(), @eid)`);
      await new sql.Request(tx)
        .input('id', sql.Int, tool.id)
        .input('ps', sql.VarChar, type === 'LOST' ? 'LOST' : 'DISPOSED')
        .query(`UPDATE tool_items SET physical_status = @ps, alloc_status = 'DISPOSED',
                updated_at = GETDATE() WHERE id = @id`);
      await tx.commit();
      return { tool_id: tool.id, written_off: remaining, sttRec };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Đối chiếu bảng phân bổ đã ghi sổ với sổ cái (18.18): theo TK 242 vs ct00 PB1. */
  static async reconcile(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT sub.tk_tt AS tk, sub.sub_amount, ISNULL(gl.gl_amount, 0) AS gl_amount,
                sub.sub_amount - ISNULL(gl.gl_amount, 0) AS diff
              FROM (
                SELECT RTRIM(t.tk_tt) AS tk_tt, SUM(s.actual_amount) AS sub_amount
                FROM tool_alloc_schedules s JOIN tool_items t ON t.id = s.tool_id
                WHERE s.period = @period AND s.status = '2'
                  AND (@branch IS NULL OR s.ma_dvcs = @branch)
                GROUP BY RTRIM(t.tk_tt)
              ) sub
              LEFT JOIN (
                SELECT RTRIM(tk) AS tk, SUM(ps_co) AS gl_amount
                FROM ct00
                WHERE ma_ct = 'PB1'
                  AND YEAR(ngay_ct) = CAST(SUBSTRING(@period,1,4) AS INT)
                  AND MONTH(ngay_ct) = CAST(SUBSTRING(@period,5,2) AS INT)
                  AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
                GROUP BY RTRIM(tk)
              ) gl ON gl.tk = sub.tk_tt`);
    return rs.recordset;
  }
}
