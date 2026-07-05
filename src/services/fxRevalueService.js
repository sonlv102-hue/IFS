/**
 * fxRevalueService.js — Đánh giá lại số dư ngoại tệ cuối kỳ (TT99/TT200)
 *
 * Thuật toán:
 *  1. Lấy tỷ giá chuyển khoản (ty_gia_ck) tại ngày đánh giá (ngày cuối kỳ)
 *  2. Tính số dư ngoại tệ (NT) từng tài khoản: Σ ps_no_nt - Σ ps_co_nt + số_dư_đầu_kỳ_nt
 *  3. Tính số dư VND hiện tại: Σ ps_no - Σ ps_co + số_dư_đầu_kỳ_vnd
 *  4. Số dư VND theo tỷ giá mới = số_dư_NT × ty_gia_ck_mới
 *  5. Chênh lệch = (4) - (3)
 *     > 0: Lãi tỷ giá → Có TK 515 (thu nhập tài chính)
 *     < 0: Lỗ tỷ giá → Nợ TK 635 (chi phí tài chính)
 *
 * Áp dụng cho: TK nhóm 1 (tiền mặt/gửi NH ngoại tệ), TK 131, TK 331 có số dư NT ≠ 0
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

// Nhóm TK thường có số dư ngoại tệ
const FX_ACCOUNT_PREFIXES = ['1112','1122','1132','131','331','136','138','141','211','242'];

/**
 * Lấy tỷ giá ck tại ngày (lấy ngày gần nhất không vượt quá revalueDate)
 */
export async function getRateAtDate(pool, maNt, date) {
  const res = await new sql.Request(pool)
    .input('ma_nt', sql.VarChar, maNt)
    .input('date',  sql.Date,    new Date(date))
    .query(`
      SELECT TOP 1 ty_gia_ck, ty_gia_mua, ty_gia_ban, ngay_hl
      FROM exchange_rates
      WHERE ma_nt = @ma_nt AND ngay_hl <= @date
      ORDER BY ngay_hl DESC
    `);
  return res.recordset[0] || null;
}

/**
 * Tính số dư ngoại tệ từng TK tại ngày đánh giá.
 * Trả về mảng: { tk, ma_nt, sodu_vnd, sodu_nt, ty_gia_goc, chenh_lech_vnd_neu_danh_gia, … }
 *
 * @param {*} pool
 * @param {string} toDate  — ngày cuối kỳ (ISO string YYYY-MM-DD)
 * @param {string|null} fromDate — đầu kỳ (nếu null, lấy từ đầu năm của toDate)
 * @param {string|null} branch
 * @param {string|null} maNtFilter — lọc theo loại tiền (null = tất cả)
 */
export async function computeFxPositions(pool, toDate, fromDate, branch, maNtFilter) {
  const toD = new Date(toDate);
  const year = toD.getFullYear();
  const fromD = fromDate ? new Date(fromDate) : new Date(year, 0, 1);

  // Lấy danh sách loại tiền ngoại tệ đang hoạt động
  const curRes = await new sql.Request(pool).query(`
    SELECT ma_nt, ten_nt, ky_hieu FROM currencies WHERE is_base = 0 AND status = '1' ORDER BY ma_nt
  `);
  const currencies = maNtFilter
    ? curRes.recordset.filter(c => c.ma_nt === maNtFilter)
    : curRes.recordset;

  const branchClause = branch ? `AND RTRIM(c.ma_dvcs) = '${branch}'` : '';
  // Chỉ đánh giá lại các khoản mục tiền tệ (tiền, phải thu, phải trả có gốc ngoại tệ)
  // theo đúng chuẩn mực — trước đây thiếu điều kiện này nên preview có thể gồm cả TK
  // doanh thu/chi phí phát sinh bằng ngoại tệ (không thuộc đối tượng đánh giá lại).
  const acctPrefixClause = FX_ACCOUNT_PREFIXES.map(p => `RTRIM(c.tk) LIKE '${p}%'`).join(' OR ');

  const results = [];

  for (const cur of currencies) {
    const { ma_nt } = cur;

    // Tính số dư NT và VND trong kỳ từ ct00
    const req = new sql.Request(pool)
      .input('ma_nt',  sql.VarChar, ma_nt)
      .input('fromD',  sql.Date,    fromD)
      .input('toD',    sql.Date,    toD)
      .input('year',   sql.SmallInt, year);

    const posRes = await req.query(`
      SELECT
        RTRIM(c.tk)                    AS tk,
        SUM(c.ps_no_nt)                AS ps_no_nt,
        SUM(c.ps_co_nt)                AS ps_co_nt,
        SUM(c.ps_no)                   AS ps_no_vnd,
        SUM(c.ps_co)                   AS ps_co_vnd,
        -- Số dư đầu kỳ từ cdtk (đầu năm)
        MAX(ISNULL(d.du_no_nt00, 0) - ISNULL(d.du_co_nt00, 0)) AS sodu_nt_dau_nam,
        MAX(ISNULL(d.du_no00, 0)    - ISNULL(d.du_co00, 0))    AS sodu_vnd_dau_nam
      FROM ct00 c
      LEFT JOIN cdtk d ON RTRIM(d.tk) = RTRIM(c.tk) AND d.nam = @year ${branch ? `AND RTRIM(d.ma_dvcs) = '${branch}'` : ''}
      WHERE c.ma_nt = @ma_nt
        AND c.ngay_ct >= @fromD
        AND c.ngay_ct <= @toD
        AND c.status = '2'
        AND (${acctPrefixClause})
        ${branchClause}
      GROUP BY RTRIM(c.tk)
      HAVING ABS(SUM(c.ps_no_nt) - SUM(c.ps_co_nt)) > 0.001
          OR ABS(MAX(ISNULL(d.du_no_nt00, 0) - ISNULL(d.du_co_nt00, 0))) > 0.001
    `);

    if (!posRes.recordset.length) continue;

    // Lấy tỷ giá ck tại ngày đánh giá
    const rate = await getRateAtDate(pool, ma_nt, toDate);
    if (!rate) continue; // bỏ qua nếu không có tỷ giá

    for (const row of posRes.recordset) {
      const sodu_nt = (row.sodu_nt_dau_nam || 0) + (row.ps_no_nt || 0) - (row.ps_co_nt || 0);
      const sodu_vnd_thucte = (row.sodu_vnd_dau_nam || 0) + (row.ps_no_vnd || 0) - (row.ps_co_vnd || 0);
      const sodu_vnd_danh_gia = sodu_nt * rate.ty_gia_ck;
      const chenh_lech = sodu_vnd_danh_gia - sodu_vnd_thucte;

      if (Math.abs(chenh_lech) < 1) continue; // Bỏ qua chênh lệch nhỏ dưới 1 VND

      // Xác định loại TK: phải thu / phải trả / tiền
      const tkTrim = row.tk.trim();
      let nature; // 'asset' hoặc 'liability'
      if (tkTrim.startsWith('1') || tkTrim.startsWith('2')) nature = 'asset';
      else if (tkTrim.startsWith('3')) nature = 'liability';
      else nature = 'asset';

      results.push({
        ma_nt,
        ten_nt: cur.ten_nt,
        ky_hieu: cur.ky_hieu,
        tk: tkTrim,
        sodu_nt:           Math.round(sodu_nt * 1000) / 1000,
        sodu_vnd_so_sach:  Math.round(sodu_vnd_thucte),
        ty_gia_danh_gia:   rate.ty_gia_ck,
        ngay_hl_ty_gia:    rate.ngay_hl,
        sodu_vnd_danh_gia: Math.round(sodu_vnd_danh_gia),
        chenh_lech:        Math.round(chenh_lech),
        loai_chenh_lech:   chenh_lech > 0 ? 'lai' : 'lo',
        nature,
        // Định khoản đề xuất — dùng TK chi tiết chênh lệch tỷ giá chưa thực hiện
        // (5157/6357), không dùng TK tổng hợp 515/635 (có TK con, không ghi sổ được).
        dk_no:  chenh_lech > 0 ? tkTrim : '6357',
        dk_co:  chenh_lech > 0 ? '5157' : tkTrim,
        so_tien_dk: Math.abs(Math.round(chenh_lech)),
      });
    }
  }

  // Tổng hợp
  const tongLai = results.filter(r => r.loai_chenh_lech === 'lai').reduce((s,r) => s + r.chenh_lech, 0);
  const tongLo  = results.filter(r => r.loai_chenh_lech === 'lo') .reduce((s,r) => s + r.chenh_lech, 0);

  return {
    as_of_date:  toDate,
    from_date:   fromD.toISOString().slice(0,10),
    lines:       results,
    summary: {
      so_dong:   results.length,
      tong_lai:  Math.round(tongLai),
      tong_lo:   Math.round(Math.abs(tongLo)),
      chenh_lech_thuan: Math.round(tongLai + tongLo),
    }
  };
}

function sourceRefFor(toDate, branch) {
  return `REVALUE:${branch || 'ALL'}:${toDate}`;
}

/**
 * Ghi sổ tự động bút toán đánh giá lại ngoại tệ qua Posting Engine (Lỗi 8 —
 * trước đây chỉ có preview, kế toán phải lập PK1 thủ công ngoài giao diện).
 * Mỗi dòng chênh lệch tự quyết định Nợ/Có (TK ngoại tệ hay 515/635) — không
 * hard-code tài khoản, Posting Engine kiểm theo posting_rules FX_REVALUE.
 */
export async function postFxRevalue(toDate, fromDate, branch, username) {
  const pool = await poolPromise;
  await assertPeriodOpen(pool, toDate);

  const preview = await computeFxPositions(pool, toDate, fromDate || null, branch || null, null);
  if (!preview.lines.length) throw new Error('Không có chênh lệch tỷ giá nào cần ghi sổ trong kỳ này.');

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'FX_REVALUE',
      sourceModule: 'FX',
      sourceRef: sourceRefFor(toDate, branch),
      maCt: 'CL1',
      ngayCt: toDate,
      dienGiai: `Đánh giá lại số dư ngoại tệ đến ${toDate}`,
      maDvcs: branch || 'CTY',
      username,
      lines: preview.lines.map(l => ({
        tk_no: l.dk_no, tk_co: l.dk_co, amount: l.so_tien_dk,
        dien_giai: `Chênh lệch tỷ giá TK ${l.tk} (${l.ma_nt}) — ${l.loai_chenh_lech === 'lai' ? 'lãi' : 'lỗ'}`,
      })),
    }, tx);
    await tx.commit();
    return { ...result, lineCount: preview.lines.length, summary: preview.summary };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Hủy ghi sổ bút toán đánh giá lại ngoại tệ đã ghi cho (toDate, branch). */
export async function unpostFxRevalue(toDate, branch, username) {
  const pool = await poolPromise;
  const ref = sourceRefFor(toDate, branch);
  const evRes = await pool.request()
    .input('ref', sql.VarChar, ref)
    .query(`SELECT id, ngay_ct FROM acc_events WHERE source_module = 'FX' AND source_ref = @ref AND status = '2'`);
  if (!evRes.recordset.length) throw new Error('Chưa ghi sổ đánh giá lại ngoại tệ cho kỳ này.');
  const ev = evRes.recordset[0];
  await assertPeriodOpen(pool, ev.ngay_ct);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(ev.id, username, tx);
    await tx.commit();
    return { eventId: ev.id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
