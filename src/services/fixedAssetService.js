import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

/**
 * Phân hệ Tài sản cố định (IFRS.docx ch.19 — lõi Phase A).
 * Khấu hao đường thẳng, tháng lẻ tính theo ngày (TT45): mức tháng = giá trị phải KH / số tháng;
 * tháng đưa vào sử dụng giữa kỳ: mức tháng / số ngày trong tháng * số ngày sử dụng.
 * Số dư chuyển đổi: opening_accum_dep chốt tại opening_period, hệ thống tự tính từ kỳ sau đó.
 */

const FA_TK_RULES = {
  tk_ts: ['211', '213', '217'],
  tk_kh: ['214'],
  tk_cp: ['627', '641', '642', '622', '154', '811']
};

function periodEnd(period) {
  const y = parseInt(period.slice(0, 4), 10);
  const m = parseInt(period.slice(4, 6), 10);
  return new Date(Date.UTC(y, m, 0)); // ngày cuối tháng
}
function daysInPeriod(period) {
  return periodEnd(period).getUTCDate();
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

export class FixedAssetService {

  /** Nhập đầu kỳ / ghi tăng danh sách tài sản. rows: mảng object. Trả về kết quả từng dòng. */
  static async importAssets(rows, username) {
    const pool = await poolPromise;
    const results = [];
    for (const row of rows) {
      try {
        const required = ['asset_code', 'asset_name', 'dep_start_date', 'original_cost',
          'useful_life_months', 'tk_ts', 'tk_kh', 'tk_cp'];
        for (const f of required) {
          if (row[f] === undefined || row[f] === null || String(row[f]).trim() === '') {
            throw new Error(`Thiếu trường bắt buộc: ${f}`);
          }
        }
        const cost = parseFloat(row.original_cost);
        const accum = parseFloat(row.opening_accum_dep || 0);
        const residual = parseFloat(row.residual_value || 0);
        const life = parseInt(row.useful_life_months, 10);
        if (!(cost > 0)) throw new Error('Nguyên giá phải > 0');
        if (!(life > 0)) throw new Error('Thời gian sử dụng (tháng) phải > 0');
        if (residual < 0 || residual >= cost) throw new Error('Giá trị thu hồi không hợp lệ');

        // 19.23: Nguyên giá - KH lũy kế = GTCL; nhập lệch/âm bắt buộc giải trình
        const carrying = row.carrying_amount !== undefined && row.carrying_amount !== ''
          ? parseFloat(row.carrying_amount) : cost - accum;
        const mismatch = Math.abs(cost - accum - carrying) > 0.01;
        if ((mismatch || accum < 0 || accum > cost) && !(row.adj_note && String(row.adj_note).trim())) {
          throw new Error('Số dư bất thường (NG - KH lũy kế ≠ GTCL hoặc lũy kế âm/vượt NG): bắt buộc nhập adj_note giải trình');
        }
        if (accum > 0 && !row.opening_period) {
          throw new Error('Có KH lũy kế đầu kỳ thì phải khai opening_period (YYYYMM đã chốt)');
        }
        if (row.opening_period && !validPeriod(String(row.opening_period))) throw new Error('opening_period sai định dạng YYYYMM');

        await checkTk(pool, String(row.tk_ts).trim(), FA_TK_RULES.tk_ts, 'TK nguyên giá');
        await checkTk(pool, String(row.tk_kh).trim(), FA_TK_RULES.tk_kh, 'TK hao mòn');
        await checkTk(pool, String(row.tk_cp).trim(), FA_TK_RULES.tk_cp, 'TK chi phí');

        const dup = await pool.request().input('c', sql.VarChar, String(row.asset_code).trim())
          .query('SELECT id FROM fa_assets WHERE asset_code = @c');
        if (dup.recordset.length) throw new Error(`Mã tài sản ${row.asset_code} đã tồn tại`);

        const ins = await pool.request()
          .input('asset_code', sql.VarChar, String(row.asset_code).trim())
          .input('asset_name', sql.NVarChar, String(row.asset_name).trim())
          .input('nh_ts', sql.VarChar, row.nh_ts || null)
          .input('ma_dvcs', sql.VarChar, (row.ma_dvcs || 'CTY').trim())
          .input('dept_code', sql.VarChar, row.dept_code || null)
          .input('custodian', sql.NVarChar, row.custodian || null)
          .input('serial_number', sql.NVarChar, row.serial_number || null)
          .input('acquisition_date', sql.Date, row.acquisition_date || null)
          .input('in_service_date', sql.Date, row.in_service_date || row.dep_start_date)
          .input('dep_start_date', sql.Date, row.dep_start_date)
          .input('original_cost', sql.Numeric(19, 4), cost)
          .input('residual_value', sql.Numeric(19, 4), residual)
          .input('opening_accum_dep', sql.Numeric(19, 4), accum)
          .input('opening_period', sql.Char(6), row.opening_period ? String(row.opening_period) : null)
          .input('useful_life_months', sql.Int, life)
          .input('tk_ts', sql.VarChar, String(row.tk_ts).trim())
          .input('tk_kh', sql.VarChar, String(row.tk_kh).trim())
          .input('tk_cp', sql.VarChar, String(row.tk_cp).trim())
          .input('source', sql.VarChar, accum > 0 || row.opening_period ? 'OPENING' : 'PURCHASE')
          .input('adj_note', sql.NVarChar, row.adj_note || null)
          .input('created_by', sql.VarChar, username)
          .query(`INSERT INTO fa_assets (asset_code, asset_name, nh_ts, ma_dvcs, dept_code, custodian,
                    serial_number, acquisition_date, in_service_date, dep_start_date, original_cost,
                    residual_value, opening_accum_dep, opening_period, useful_life_months,
                    tk_ts, tk_kh, tk_cp, source, adj_note, created_by)
                  OUTPUT INSERTED.id
                  VALUES (@asset_code, @asset_name, @nh_ts, @ma_dvcs, @dept_code, @custodian,
                    @serial_number, @acquisition_date, @in_service_date, @dep_start_date, @original_cost,
                    @residual_value, @opening_accum_dep, @opening_period, @useful_life_months,
                    @tk_ts, @tk_kh, @tk_cp, @source, @adj_note, @created_by)`);
        const assetId = ins.recordset[0].id;

        // Sổ khấu hao (19.10): ACCOUNTING ghi sổ; TAX khởi tạo giống, kế toán chỉnh sau nếu khác
        for (const book of ['ACCOUNTING', 'TAX']) {
          await pool.request()
            .input('asset_id', sql.Int, assetId)
            .input('book_type', sql.VarChar, book)
            .input('life', sql.Int, life)
            .input('amt', sql.Numeric(19, 4), cost - residual)
            .input('sd', sql.Date, row.dep_start_date)
            .query(`INSERT INTO fa_books (asset_id, book_type, useful_life_months, depreciable_amount, start_date)
                    VALUES (@asset_id, @book_type, @life, @amt, @sd)`);
        }
        results.push({ asset_code: row.asset_code, success: true, id: assetId });
      } catch (e) {
        results.push({ asset_code: row.asset_code || '?', success: false, error: e.message });
      }
    }
    return results;
  }

  static async listAssets({ branch, status, search }) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('branch', sql.VarChar, branch || null)
      .input('status', sql.VarChar, status || null)
      .input('search', sql.NVarChar, search ? `%${search}%` : null)
      .query(`SELECT a.*,
                a.opening_accum_dep + ISNULL(s.posted, 0) AS accum_dep,
                a.original_cost - a.opening_accum_dep - ISNULL(s.posted, 0) AS carrying_amount
              FROM fa_assets a
              OUTER APPLY (SELECT SUM(actual_amount) AS posted FROM fa_dep_schedules
                           WHERE asset_id = a.id AND book_type = 'ACCOUNTING' AND status = '2') s
              WHERE (@branch IS NULL OR a.ma_dvcs = @branch)
                AND (@status IS NULL OR a.accounting_status = @status)
                AND (@search IS NULL OR a.asset_code LIKE @search OR a.asset_name LIKE @search)
              ORDER BY a.asset_code`);
    return rs.recordset;
  }

  /** Lũy kế KH đã ghi sổ của một tài sản (không tính nháp). */
  static async postedAccum(assetId, transaction) {
    const req = transaction ? new sql.Request(transaction) : (await poolPromise).request();
    const rs = await req.input('id', sql.Int, assetId)
      .query(`SELECT a.opening_accum_dep + ISNULL(SUM(s.actual_amount), 0) AS accum
              FROM fa_assets a
              LEFT JOIN fa_dep_schedules s ON s.asset_id = a.id AND s.book_type = 'ACCOUNTING' AND s.status = '2'
              WHERE a.id = @id GROUP BY a.opening_accum_dep`);
    return rs.recordset.length ? parseFloat(rs.recordset[0].accum) : 0;
  }

  /**
   * Tính bảng khấu hao nháp cho một kỳ (YYYYMM). Ghi đè nháp cũ của kỳ; không đụng dòng đã ghi sổ.
   */
  static async computePeriod(period, branch, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const pool = await poolPromise;
    const pEnd = periodEnd(period);
    const dim = daysInPeriod(period);

    const assets = await pool.request()
      .input('branch', sql.VarChar, branch || null)
      .input('pend', sql.Date, pEnd)
      .input('period', sql.Char(6), period)
      .query(`SELECT a.*,
                a.opening_accum_dep + ISNULL(s.posted, 0) AS accum_posted,
                ISNULL(sp.cnt, 0) AS posted_this_period
              FROM fa_assets a
              OUTER APPLY (SELECT SUM(actual_amount) AS posted FROM fa_dep_schedules
                           WHERE asset_id = a.id AND book_type = 'ACCOUNTING' AND status = '2' AND period < @period) s
              OUTER APPLY (SELECT COUNT(*) AS cnt FROM fa_dep_schedules
                           WHERE asset_id = a.id AND book_type = 'ACCOUNTING' AND status = '2' AND period = @period) sp
              WHERE a.accounting_status IN ('ACTIVE')
                AND a.dep_start_date <= @pend
                AND (@branch IS NULL OR a.ma_dvcs = @branch)
                AND (a.opening_period IS NULL OR a.opening_period < @period)`);

    // Xóa nháp cũ của kỳ (chỉ nháp)
    await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`DELETE s FROM fa_dep_schedules s JOIN fa_assets a ON a.id = s.asset_id
              WHERE s.period = @period AND s.status = '0' AND (@branch IS NULL OR a.ma_dvcs = @branch)`);

    const lines = [];
    for (const a of assets.recordset) {
      if (a.posted_this_period > 0) continue; // kỳ này đã ghi sổ cho tài sản này
      const depreciable = parseFloat(a.original_cost) - parseFloat(a.residual_value);
      const accum = parseFloat(a.accum_posted);
      const remaining = r2(depreciable - accum);
      if (remaining <= 0.005) continue;

      const monthly = depreciable / a.useful_life_months;
      let scheduled = monthly;
      // Tháng bắt đầu khấu hao giữa kỳ: tính theo ngày
      const sd = new Date(a.dep_start_date);
      if (sd.getUTCFullYear() === pEnd.getUTCFullYear() && sd.getUTCMonth() === pEnd.getUTCMonth()) {
        const usedDays = dim - sd.getUTCDate() + 1;
        scheduled = (monthly / dim) * usedDays;
      }
      scheduled = r2(Math.min(scheduled, remaining));
      if (scheduled <= 0) continue;

      const ins = await pool.request()
        .input('asset_id', sql.Int, a.id)
        .input('period', sql.Char(6), period)
        .input('opening_accum', sql.Numeric(19, 4), accum)
        .input('scheduled', sql.Numeric(19, 4), scheduled)
        .input('actual', sql.Numeric(19, 4), scheduled)
        .input('closing', sql.Numeric(19, 4), r2(accum + scheduled))
        .input('carrying', sql.Numeric(19, 4), r2(parseFloat(a.original_cost) - accum - scheduled))
        .input('tk_cp', sql.VarChar, a.tk_cp)
        .input('dept_code', sql.VarChar, a.dept_code)
        .input('ma_dvcs', sql.VarChar, a.ma_dvcs)
        .query(`INSERT INTO fa_dep_schedules (asset_id, book_type, period, opening_accum, scheduled_amount,
                  actual_amount, closing_accum, carrying_amount, tk_cp, dept_code, ma_dvcs, status)
                OUTPUT INSERTED.id
                VALUES (@asset_id, 'ACCOUNTING', @period, @opening_accum, @scheduled,
                  @actual, @closing, @carrying, @tk_cp, @dept_code, @ma_dvcs, '0')`);
      lines.push({
        schedule_id: ins.recordset[0].id, asset_id: a.id, asset_code: a.asset_code,
        asset_name: a.asset_name, tk_cp: a.tk_cp, tk_kh: a.tk_kh, ma_dvcs: a.ma_dvcs,
        opening_accum: accum, amount: scheduled
      });
    }
    return { period, count: lines.length, total: r2(lines.reduce((s, l) => s + l.amount, 0)), lines };
  }

  /** Xem trước bút toán của các dòng nháp trong kỳ (gộp theo TK chi phí + TK hao mòn + chi nhánh). */
  static async previewPeriod(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT s.tk_cp, a.tk_kh, s.ma_dvcs, SUM(s.actual_amount) AS amount, COUNT(*) AS asset_count
              FROM fa_dep_schedules s JOIN fa_assets a ON a.id = s.asset_id
              WHERE s.period = @period AND s.status = '0' AND s.book_type = 'ACCOUNTING'
                AND (@branch IS NULL OR s.ma_dvcs = @branch)
              GROUP BY s.tk_cp, a.tk_kh, s.ma_dvcs ORDER BY s.ma_dvcs, s.tk_cp`);
    return rs.recordset;
  }

  /** Ghi sổ khấu hao kỳ: 1 sự kiện / chi nhánh, dòng gộp theo (tk_cp, tk_kh). */
  static async postPeriod(period, branch, username) {
    if (!validPeriod(period)) throw new Error('Kỳ sai định dạng YYYYMM');
    const pool = await poolPromise;
    await assertPeriodOpen(pool, periodEnd(period));
    const groups = await this.previewPeriod(period, branch);
    if (!groups.length) throw new Error('Không có dòng khấu hao nháp nào trong kỳ để ghi sổ');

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
          // sourceRef nhúng ma_dvcs — mỗi chi nhánh là 1 khóa acc_events riêng (UX_acc_events_active_source
          // chỉ có (source_module, source_ref), không có ma_dvcs; nếu không nhúng, chi nhánh thứ 2 ghi sổ
          // trong cùng kỳ sẽ bị chặn trùng khóa với chi nhánh đầu, rollback toàn bộ — xem acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md mục D).
          eventCode: 'FA_DEP_POST', sourceModule: 'FA', sourceRef: `DEP:${period}:${dvcs}`,
          maCt: 'KH1', ngayCt: periodEnd(period), dienGiai: `Trích khấu hao TSCĐ kỳ ${period.slice(4)}/${period.slice(0, 4)}`,
          maDvcs: dvcs, username,
          lines: lines.map((l) => ({ tk_no: l.tk_cp.trim(), tk_co: l.tk_kh.trim(), amount: parseFloat(l.amount) }))
        }, tx);

        await new sql.Request(tx)
          .input('period', sql.Char(6), period)
          .input('dvcs', sql.VarChar, dvcs)
          .input('eid', sql.Int, eventId)
          .query(`UPDATE fa_dep_schedules SET status = '2', acc_event_id = @eid
                  WHERE period = @period AND status = '0' AND book_type = 'ACCOUNTING' AND ma_dvcs = @dvcs`);

        // Tài sản khấu hao đủ -> FULLY_DEP
        await new sql.Request(tx)
          .input('period', sql.Char(6), period)
          .query(`UPDATE a SET a.accounting_status = 'FULLY_DEP', a.updated_at = GETDATE()
                  FROM fa_assets a
                  WHERE a.accounting_status = 'ACTIVE'
                    AND a.original_cost - a.residual_value - a.opening_accum_dep -
                        (SELECT ISNULL(SUM(actual_amount), 0) FROM fa_dep_schedules
                         WHERE asset_id = a.id AND book_type = 'ACCOUNTING' AND status = '2') <= 0.005`);

        events.push({ ma_dvcs: dvcs, sttRec, eventId, totalAmount });
      }
      await tx.commit();
      return events;
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Hoàn tác khấu hao kỳ (18.9/19.12 "Hoàn tác"): đảo sự kiện, trả schedules về nháp. */
  static async unpostPeriod(period, branch, username) {
    const pool = await poolPromise;
    await assertPeriodOpen(pool, periodEnd(period));
    const evs = await pool.request()
      .input('refExact', sql.VarChar, `DEP:${period}`)
      .input('refPrefix', sql.VarChar, `DEP:${period}:%`)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT id FROM acc_events WHERE source_module = 'FA'
              AND (source_ref = @refExact OR source_ref LIKE @refPrefix)
              AND status = '2' AND (@branch IS NULL OR ma_dvcs = @branch)`);
    if (!evs.recordset.length) throw new Error('Không có bút toán khấu hao đã ghi sổ của kỳ này');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      for (const ev of evs.recordset) {
        await PostingEngine.reverseEvent(ev.id, username, tx);
        await new sql.Request(tx).input('eid', sql.Int, ev.id)
          .query(`UPDATE fa_dep_schedules SET status = '0', acc_event_id = NULL WHERE acc_event_id = @eid`);
      }
      // Mở lại tài sản đã đánh dấu khấu hao đủ nếu còn giá trị
      await new sql.Request(tx).query(
        `UPDATE a SET a.accounting_status = 'ACTIVE', a.updated_at = GETDATE()
         FROM fa_assets a
         WHERE a.accounting_status = 'FULLY_DEP'
           AND a.original_cost - a.residual_value - a.opening_accum_dep -
               (SELECT ISNULL(SUM(actual_amount), 0) FROM fa_dep_schedules
                WHERE asset_id = a.id AND book_type = 'ACCOUNTING' AND status = '2') > 0.005`);
      await tx.commit();
      return { reversed: evs.recordset.length };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Bảng khấu hao kỳ (19.12). */
  static async depSchedule(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT s.*, a.asset_code, a.asset_name, a.original_cost, a.useful_life_months,
                a.dep_start_date, a.tk_kh, a.dept_code AS asset_dept
              FROM fa_dep_schedules s JOIN fa_assets a ON a.id = s.asset_id
              WHERE s.period = @period AND s.book_type = 'ACCOUNTING'
                AND (@branch IS NULL OR s.ma_dvcs = @branch)
              ORDER BY a.asset_code`);
    return rs.recordset;
  }

  /** Điều chuyển / tạm dừng / tiếp tục (19.13, 19.14). */
  static async createMovement(assetId, mv, username) {
    const pool = await poolPromise;
    const ars = await pool.request().input('id', sql.Int, assetId)
      .query('SELECT * FROM fa_assets WHERE id = @id');
    if (!ars.recordset.length) throw new Error('Không tìm thấy tài sản');
    const asset = ars.recordset[0];
    if (!mv.reason || !String(mv.reason).trim()) throw new Error('Bắt buộc nhập lý do (reason)');
    const type = String(mv.mv_type || '').toUpperCase();

    if (type === 'TRANSFER') {
      if (!mv.to_dept && !mv.to_dvcs) throw new Error('Điều chuyển cần bộ phận hoặc chi nhánh đích');
    } else if (type === 'SUSPEND') {
      if (asset.accounting_status !== 'ACTIVE') throw new Error('Chỉ tạm dừng tài sản đang ACTIVE');
    } else if (type === 'RESUME') {
      if (asset.accounting_status !== 'SUSPENDED') throw new Error('Chỉ tiếp tục tài sản đang SUSPENDED');
    } else if (type === 'DISPOSAL') {
      return this.dispose(asset, mv, username); // xử lý riêng có bút toán
    } else {
      throw new Error(`Loại nghiệp vụ ${type} không hỗ trợ (TRANSFER/SUSPEND/RESUME/DISPOSAL)`);
    }

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx)
        .input('asset_id', sql.Int, assetId)
        .input('mv_type', sql.VarChar, type)
        .input('mv_date', sql.Date, mv.mv_date || new Date())
        .input('from_dept', sql.VarChar, asset.dept_code)
        .input('to_dept', sql.VarChar, mv.to_dept || null)
        .input('from_dvcs', sql.VarChar, asset.ma_dvcs)
        .input('to_dvcs', sql.VarChar, mv.to_dvcs || null)
        .input('reason', sql.NVarChar, String(mv.reason).trim())
        .input('extend', sql.Bit, mv.extend_schedule === false ? 0 : 1)
        .input('uid', sql.VarChar, username)
        .query(`INSERT INTO fa_movements (asset_id, mv_type, mv_date, from_dept, to_dept, from_dvcs, to_dvcs,
                  reason, extend_schedule, requested_by, approved_by, approved_at)
                VALUES (@asset_id, @mv_type, @mv_date, @from_dept, @to_dept, @from_dvcs, @to_dvcs,
                  @reason, @extend, @uid, @uid, GETDATE())`);

      if (type === 'TRANSFER') {
        await new sql.Request(tx)
          .input('id', sql.Int, assetId)
          .input('dept', sql.VarChar, mv.to_dept || asset.dept_code)
          .input('dvcs', sql.VarChar, mv.to_dvcs || asset.ma_dvcs)
          .query(`UPDATE fa_assets SET dept_code = @dept, ma_dvcs = @dvcs, updated_at = GETDATE() WHERE id = @id`);
      } else if (type === 'SUSPEND' || type === 'RESUME') {
        await new sql.Request(tx)
          .input('id', sql.Int, assetId)
          .input('st', sql.VarChar, type === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE')
          .query(`UPDATE fa_assets SET accounting_status = @st,
                    physical_status = CASE WHEN @st = 'SUSPENDED' THEN 'SUSPENDED' ELSE 'IN_USE' END,
                    updated_at = GETDATE() WHERE id = @id`);
      }
      await tx.commit();
      return { asset_id: assetId, mv_type: type };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Lịch sử điều chuyển/tạm dừng/thanh lý của 1 tài sản (NAV-T04 decision — đọc, không đổi dữ liệu). */
  static async listMovements(assetId) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('id', sql.Int, assetId)
      .query(`SELECT * FROM fa_movements WHERE asset_id = @id ORDER BY mv_date DESC, id DESC`);
    return rs.recordset;
  }

  /** Lịch sử nhập đầu kỳ/ghi tăng TSCĐ (đọc từ audit_logs — đã ghi sẵn qua logAudit khi import). */
  static async importHistory() {
    const pool = await poolPromise;
    const rs = await pool.request()
      .query(`SELECT TOP (100) id, user_id, record_id, new_values, created_at
              FROM audit_logs
              WHERE table_name = 'fa_assets' AND action = 'IMPORT'
              ORDER BY created_at DESC`);
    return rs.recordset;
  }

  /** Thanh lý (19.19): ghi giảm NG + KH lũy kế, GTCL vào 811, qua Posting Engine. */
  static async dispose(asset, mv, username) {
    const pool = await poolPromise;
    if (asset.accounting_status === 'DISPOSED') throw new Error('Tài sản đã thanh lý');

    const draft = await pool.request().input('id', sql.Int, asset.id)
      .query(`SELECT COUNT(*) AS c FROM fa_dep_schedules WHERE asset_id = @id AND status = '0'`);
    if (draft.recordset[0].c > 0) throw new Error('Còn dòng khấu hao nháp của tài sản — ghi sổ hoặc xóa nháp trước khi thanh lý');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const accum = await this.postedAccum(asset.id, tx);
      const cost = parseFloat(asset.original_cost);
      const carrying = r2(cost - accum);
      const lines = [];
      if (accum > 0.005) lines.push({ tk_no: asset.tk_kh.trim(), tk_co: asset.tk_ts.trim(), amount: accum,
        dien_giai: `Ghi giảm hao mòn ${asset.asset_code}` });
      // 8111 = Chi về nhượng bán, thanh lý TSCĐ (TK chi tiết đang dùng trong sổ cái)
      if (carrying > 0.005) lines.push({ tk_no: '8111', tk_co: asset.tk_ts.trim(), amount: carrying,
        dien_giai: `Giá trị còn lại thanh lý ${asset.asset_code}` });
      if (!lines.length) throw new Error('Không có giá trị để ghi giảm');

      const { sttRec, eventId } = await PostingEngine.postEvent({
        eventCode: 'FA_DISPOSAL', sourceModule: 'FA', sourceRef: `DISP:${asset.id}`,
        maCt: 'TL1', ngayCt: mv.mv_date || new Date(),
        dienGiai: `Thanh lý TSCĐ ${asset.asset_code} - ${String(mv.reason).trim()}`,
        maDvcs: asset.ma_dvcs, username, lines
      }, tx);

      await new sql.Request(tx)
        .input('asset_id', sql.Int, asset.id)
        .input('mv_date', sql.Date, mv.mv_date || new Date())
        .input('reason', sql.NVarChar, String(mv.reason).trim())
        .input('proceeds', sql.Numeric(19, 4), mv.disposal_proceeds || null)
        .input('dcost', sql.Numeric(19, 4), mv.disposal_cost || null)
        .input('uid', sql.VarChar, username)
        .input('eid', sql.Int, eventId)
        .query(`INSERT INTO fa_movements (asset_id, mv_type, mv_date, reason, disposal_proceeds,
                  disposal_cost, requested_by, approved_by, approved_at, acc_event_id)
                VALUES (@asset_id, 'DISPOSAL', @mv_date, @reason, @proceeds, @dcost, @uid, @uid, GETDATE(), @eid)`);
      await new sql.Request(tx).input('id', sql.Int, asset.id)
        .query(`UPDATE fa_assets SET accounting_status = 'DISPOSED', physical_status = 'DISPOSED',
                updated_at = GETDATE() WHERE id = @id`);
      await tx.commit();
      return { asset_id: asset.id, sttRec, accum, carrying,
        note: 'Thu nhập/chi phí thanh lý (711/811 tiền) lập bằng phiếu thu/chi để theo dòng tiền' };
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }

  /** Đối chiếu sổ phụ với sổ cái (19.26): KH đã ghi sổ theo TK 214 vs phát sinh ct00 KH1. */
  static async reconcile(period, branch) {
    const pool = await poolPromise;
    const rs = await pool.request()
      .input('period', sql.Char(6), period)
      .input('branch', sql.VarChar, branch || null)
      .query(`SELECT sub.tk_kh AS tk, sub.sub_amount, ISNULL(gl.gl_amount, 0) AS gl_amount,
                sub.sub_amount - ISNULL(gl.gl_amount, 0) AS diff
              FROM (
                SELECT RTRIM(a.tk_kh) AS tk_kh, SUM(s.actual_amount) AS sub_amount
                FROM fa_dep_schedules s JOIN fa_assets a ON a.id = s.asset_id
                WHERE s.period = @period AND s.status = '2' AND s.book_type = 'ACCOUNTING'
                  AND (@branch IS NULL OR s.ma_dvcs = @branch)
                GROUP BY RTRIM(a.tk_kh)
              ) sub
              LEFT JOIN (
                SELECT RTRIM(tk) AS tk, SUM(ps_co) AS gl_amount
                FROM ct00
                WHERE ma_ct = 'KH1'
                  AND YEAR(ngay_ct) = CAST(SUBSTRING(@period,1,4) AS INT)
                  AND MONTH(ngay_ct) = CAST(SUBSTRING(@period,5,2) AS INT)
                  AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
                GROUP BY RTRIM(tk)
              ) gl ON gl.tk = sub.tk_kh`);
    return rs.recordset;
  }
}
