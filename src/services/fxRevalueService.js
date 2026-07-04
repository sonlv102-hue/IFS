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
import { sql } from '../config/db.js';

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
        // Định khoản đề xuất
        dk_no:  chenh_lech > 0 ? tkTrim : '635',
        dk_co:  chenh_lech > 0 ? '515'  : tkTrim,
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
