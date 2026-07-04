import { sql } from '../config/db.js';

/**
 * Engine Báo cáo tài chính theo Thông tư 200/2014/TT-BTC.
 *
 * Không hard-code chỉ tiêu: đọc bộ định nghĩa mẫu báo cáo có sẵn của doanh nghiệp
 * trong bảng dmmaubcct (khảo sát 2026-07-04):
 *  - GLTCB2004: Bảng cân đối kế toán B01-DN (218 chỉ tiêu)
 *      + Dòng lá: tk = tiền tố tài khoản; ts_nv 1 = Tài sản (dư Nợ ròng), 2 = Nguồn vốn (dư Có ròng)
 *      + cong_no = 1: tách số dư theo từng đối tác (cdkh + ct00), không bù trừ Nợ/Có
 *      + khong_am = 1: chỉ lấy phần dư đúng bên (không cho âm)
 *      + Dòng tổng: cach_tinh = công thức cộng/trừ các ma_so khác
 *  - GLTCC2004: Báo cáo kết quả kinh doanh B02-DN (28 chỉ tiêu)
 *      + Dòng lá: giá trị = SUM(ps_no) trong ct00 với tk khớp tiền tố tk_no
 *        và tài khoản đối ứng khớp danh sách tiền tố tk_co (logic bút toán kết chuyển 911)
 *
 * Số dư đầu năm lấy từ cdtk/cdkh (đã kiểm chứng khớp ct00 đến từng đồng).
 */

export const TT200_TEMPLATES = {
  BALANCE_SHEET: 'GLTCB2004',
  INCOME_STATEMENT: 'GLTCC2004'
};

async function loadTemplate(pool, mauBc) {
  const result = await new sql.Request(pool)
    .input('mauBc', sql.VarChar, mauBc)
    .query(`
      SELECT stt,
             RTRIM(ma_so) AS ma_so,
             chi_tieu,
             RTRIM(ISNULL(tk, '')) AS tk,
             RTRIM(ISNULL(cach_tinh, '')) AS cach_tinh,
             RTRIM(ISNULL(tk_no, '')) AS tk_no,
             RTRIM(ISNULL(tk_co, '')) AS tk_co,
             ts_nv, cong_no, khong_am, bold
      FROM dmmaubcct
      WHERE RTRIM(mau_bc) = @mauBc
      ORDER BY stt
    `);
  return result.recordset;
}

// Đánh giá lặp các dòng công thức (cach_tinh: "110+120-130...") đến khi hội tụ
function evaluateFormulas(lines, values) {
  let guard = 0;
  let changed = true;
  while (changed && guard++ < 25) {
    changed = false;
    for (const line of lines) {
      if (!line.cach_tinh) continue;
      const tokens = line.cach_tinh.split(/([+-])/).map(t => t.trim()).filter(t => t !== '');
      let total = 0;
      let sign = 1;
      let resolvable = true;
      for (const t of tokens) {
        if (t === '+') { sign = 1; continue; }
        if (t === '-') { sign = -1; continue; }
        if (!(t in values)) { resolvable = false; break; }
        total += sign * values[t];
      }
      if (resolvable && values[line.ma_so] !== total) {
        values[line.ma_so] = total;
        changed = true;
      }
    }
  }
}

function sumByPrefix(map, prefix) {
  let total = 0;
  for (const [tk, v] of map) {
    if (tk.startsWith(prefix)) total += v;
  }
  return total;
}

/**
 * Bảng cân đối kế toán B01-DN tại một ngày (2 cột: Số đầu năm & Số cuối kỳ)
 */
export async function computeBalanceSheet(pool, toDate, branch) {
  const lines = await loadTemplate(pool, TT200_TEMPLATES.BALANCE_SHEET);
  const branchParam = branch && branch.trim() !== '' ? branch.trim() : null;
  const to = new Date(toDate);
  const year = to.getFullYear();
  const isYearEnd = to.getMonth() === 11 && to.getDate() === 31;

  const baseReq = () => new sql.Request(pool)
    .input('toDate', sql.DateTime, to)
    .input('branch', sql.VarChar, branchParam);

  const loadCdtk = async (nam) => {
    const res = await new sql.Request(pool)
      .input('nam', sql.Int, nam)
      .input('branch', sql.VarChar, branchParam)
      .query(`
        SELECT RTRIM(tk) AS tk, SUM(du_no00 - du_co00) AS net
        FROM cdtk
        WHERE nam = @nam AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
        GROUP BY tk
      `);
    return new Map(res.recordset.map(r => [r.tk, parseFloat(r.net)]));
  };
  const loadCdkh = async (nam) => {
    const res = await new sql.Request(pool)
      .input('nam', sql.Int, nam)
      .input('branch', sql.VarChar, branchParam)
      .query(`
        SELECT RTRIM(tk) AS tk, RTRIM(ISNULL(ma_kh, '')) AS kh, SUM(du_no00 - du_co00) AS net
        FROM cdkh
        WHERE nam = @nam AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
        GROUP BY tk, ma_kh
      `);
    return new Map(res.recordset.map(r => [`${r.tk}|${r.kh}`, parseFloat(r.net)]));
  };

  // 1. Số đầu năm: số dư chính thức sau khóa sổ (cdtk/cdkh của năm báo cáo)
  const openMap = await loadCdtk(year);
  const khOpenMap = await loadCdkh(year);

  // 2. Số cuối kỳ:
  //    - Ngày 31/12 của năm đã khóa sổ: dùng thẳng số dư đầu năm sau (cdtk năm+1) — chính xác
  //      tuyệt đối vì các bút toán phân bổ/kết chuyển cuối kỳ của phần mềm cũ KHÔNG nằm trong ct00.
  //    - Kỳ giữa năm (chưa khóa sổ): đầu năm + phát sinh ct00 + kết chuyển ảo theo chuẩn TT200.
  let closeMap;
  let khCloseMap;
  let officialClosing = false;

  if (isYearEnd) {
    const nextYear = await loadCdtk(year + 1);
    // cdtk năm sau được coi là hợp lệ nếu tồn tại dữ liệu (đã kiểm chứng luôn cân Nợ = Có)
    if (nextYear.size > 0) {
      closeMap = nextYear;
      khCloseMap = await loadCdkh(year + 1);
      officialClosing = true;
    }
  }

  if (!officialClosing) {
    const moveRes = await baseReq().query(`
      SELECT RTRIM(tk) AS tk, SUM(ps_no - ps_co) AS net
      FROM ct00
      WHERE status = '2' AND tk IS NOT NULL
        AND ngay_ct >= DATEFROMPARTS(YEAR(@toDate), 1, 1) AND ngay_ct <= @toDate
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
      GROUP BY tk
    `);
    closeMap = new Map(openMap);
    for (const r of moveRes.recordset) {
      closeMap.set(r.tk, (closeMap.get(r.tk) || 0) + parseFloat(r.net));
    }

    // "Kết chuyển ảo" cuối kỳ theo TT200 (vì ct00 không chứa bút toán kết chuyển - không có TK lớp 9):
    //  - 621/622/627 (chi phí sản xuất) kết chuyển vào 154 (chi phí SXKD dở dang - tài sản)
    //  - Các tài khoản lớp 5-8 còn lại kết chuyển vào 4212 (LNST chưa phân phối kỳ này)
    let toInventory = 0;
    let toProfit = 0;
    for (const [tk, net] of closeMap) {
      if (/^(621|622|627)/.test(tk)) toInventory += net;
      else if (/^[5-8]/.test(tk)) toProfit += net;
    }
    closeMap.set('154', (closeMap.get('154') || 0) + toInventory);
    closeMap.set('4212', (closeMap.get('4212') || 0) + toProfit);

    const khMoveRes = await baseReq().query(`
      SELECT RTRIM(tk) AS tk, RTRIM(ISNULL(ma_kh, '')) AS kh, SUM(ps_no - ps_co) AS net
      FROM ct00
      WHERE status = '2' AND tk IS NOT NULL
        AND ngay_ct >= DATEFROMPARTS(YEAR(@toDate), 1, 1) AND ngay_ct <= @toDate
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
      GROUP BY tk, ma_kh
    `);
    khCloseMap = new Map(khOpenMap);
    for (const r of khMoveRes.recordset) {
      const key = `${r.tk}|${r.kh}`;
      khCloseMap.set(key, (khCloseMap.get(key) || 0) + parseFloat(r.net));
    }
  }

  // 3. Phát hiện tài khoản có số dư nhưng không được mẫu phủ (tài khoản tự mở
  //    không khớp tiền tố chuẩn) — trả về để kế toán trưởng quyết định bổ sung mapping.
  const leafPrefixes = lines
    .filter(l => !l.cach_tinh && l.tk)
    .map(l => l.tk);
  const unmapped = [];
  for (const [tk, net] of closeMap) {
    if (!/^[1-4]/.test(tk) || Math.abs(net) < 1) continue;
    if (!leafPrefixes.some(p => tk.startsWith(p))) {
      unmapped.push({ tk, so_du_net: net });
    }
  }
  unmapped.sort((a, b) => Math.abs(b.so_du_net) - Math.abs(a.so_du_net));

  // 3. Tính giá trị dòng lá cho một "thời điểm" (map tương ứng)
  function leafValue(line, acctMap, khMap) {
    const isAsset = Number(line.ts_nv) === 1;
    if (Number(line.cong_no) === 1) {
      // Tách theo đối tác: tài sản lấy tổng dư Nợ, nguồn vốn lấy tổng dư Có
      let total = 0;
      for (const [key, net] of khMap) {
        const tk = key.split('|')[0];
        if (!tk.startsWith(line.tk)) continue;
        if (isAsset && net > 0) total += net;
        if (!isAsset && net < 0) total += -net;
      }
      return total;
    }
    let val = sumByPrefix(acctMap, line.tk);
    if (!isAsset) val = -val;
    if (Number(line.khong_am) === 1 && val < 0) val = 0;
    return val;
  }

  const openValues = {};
  const closeValues = {};
  for (const line of lines) {
    if (line.cach_tinh) continue;
    if (line.tk) {
      openValues[line.ma_so] = leafValue(line, openMap, khOpenMap);
      closeValues[line.ma_so] = leafValue(line, closeMap, khCloseMap);
    } else {
      openValues[line.ma_so] = 0;
      closeValues[line.ma_so] = 0;
    }
  }
  evaluateFormulas(lines, openValues);
  evaluateFormulas(lines, closeValues);

  return {
    rows: lines.map(l => ({
      stt: l.stt,
      ma_so: l.ma_so,
      chi_tieu: l.chi_tieu,
      bold: Number(l.bold) === 1,
      is_detail: /[A-Z]$/.test(l.ma_so),
      dau_nam: openValues[l.ma_so] || 0,
      cuoi_ky: closeValues[l.ma_so] || 0
    })),
    meta: {
      official_closing: officialClosing,
      note: officialClosing
        ? 'Số cuối kỳ lấy từ số dư chính thức sau khóa sổ (cdtk năm kế tiếp).'
        : 'Kỳ chưa khóa sổ: số cuối kỳ = đầu năm + phát sinh sổ cái + kết chuyển ảo (621/622/627 vào 154, lớp 5-8 còn lại vào 4212). Các bút toán phân bổ cuối kỳ của kế toán có thể chưa được phản ánh.',
      unmapped_accounts: unmapped
    }
  };
}

/**
 * Báo cáo kết quả kinh doanh B02-DN cho một kỳ (kèm cột cùng kỳ năm trước)
 */
export async function computeIncomeStatement(pool, fromDate, toDate, branch) {
  const lines = await loadTemplate(pool, TT200_TEMPLATES.INCOME_STATEMENT);
  const branchParam = branch && branch.trim() !== '' ? branch.trim() : null;

  async function periodPairs(from, to) {
    const res = await new sql.Request(pool)
      .input('fromDate', sql.DateTime, from)
      .input('toDate', sql.DateTime, to)
      .input('branch', sql.VarChar, branchParam)
      .query(`
        SELECT RTRIM(tk) AS tk, RTRIM(ISNULL(tk_du, '')) AS tk_du,
               SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co
        FROM ct00
        WHERE status = '2' AND tk IS NOT NULL
          AND ngay_ct >= @fromDate AND ngay_ct <= @toDate
          AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
        GROUP BY tk, tk_du
      `);
    return res.recordset.map(r => ({
      tk: r.tk, tk_du: r.tk_du,
      ps_no: parseFloat(r.ps_no), ps_co: parseFloat(r.ps_co)
    }));
  }

  /**
   * Doanh nghiệp KHÔNG hạch toán kết chuyển 911 trong ct00 (không tồn tại tài khoản lớp 9),
   * nên các công thức mẫu dựa trên bút toán kết chuyển được diễn giải lại theo phát sinh thuần:
   *  - Dòng cặp với 911 phía Có (VD 515/911, doanh thu): phát sinh Có ròng của tài khoản
   *  - Dòng cặp với 911 phía Nợ (VD 911/632, chi phí): phát sinh Nợ ròng của tài khoản
   *  - Dòng tk_co rỗng (01A - doanh thu gộp 511): phát sinh Có ròng của 511
   *  - Dòng cặp trực tiếp không qua 911 (VD 511/5211 giảm trừ, 511/333x thuế trực tiếp):
   *    giữ nguyên logic tổng phát sinh Nợ theo cặp đối ứng thực tế
   */
  function computeValues(pairs) {
    const netDebit = (prefix) => {
      let t = 0;
      for (const p of pairs) if (p.tk.startsWith(prefix)) t += p.ps_no - p.ps_co;
      return t;
    };
    const pairSum = (noPrefix, coPrefixes) => {
      let t = 0;
      for (const p of pairs) {
        if (!p.tk.startsWith(noPrefix)) continue;
        if (!coPrefixes.some(c => p.tk_du.startsWith(c))) continue;
        t += p.ps_no;
      }
      return t;
    };

    const values = {};
    for (const line of lines) {
      if (line.cach_tinh) continue;
      if (!line.tk_no && !line.tk_co) { values[line.ma_so] = 0; continue; }

      const coPrefixes = line.tk_co
        ? line.tk_co.split(',').map(s => s.trim()).filter(s => s !== '')
        : [];

      let val = 0;
      if (line.tk_no === '911') {
        // Chi phí: phát sinh Nợ ròng của tài khoản phía Có
        val = Math.max(netDebit(coPrefixes[0] || ''), 0);
      } else if (coPrefixes.length === 1 && coPrefixes[0] === '911') {
        // Doanh thu / thu nhập: phát sinh Có ròng của tài khoản phía Nợ
        val = Math.max(-netDebit(line.tk_no), 0);
      } else if (coPrefixes.length === 0) {
        // Doanh thu gộp (01A): phát sinh Có ròng
        val = Math.max(-netDebit(line.tk_no), 0);
      } else {
        // Cặp đối ứng trực tiếp (giảm trừ, thuế trực tiếp)
        val = pairSum(line.tk_no, coPrefixes);
      }
      values[line.ma_so] = val;
    }
    evaluateFormulas(lines, values);
    return values;
  }

  const from = new Date(fromDate);
  const to = new Date(toDate);
  const prevFrom = new Date(from); prevFrom.setFullYear(prevFrom.getFullYear() - 1);
  const prevTo = new Date(to); prevTo.setFullYear(prevTo.getFullYear() - 1);

  const kyNay = computeValues(await periodPairs(from, to));
  const kyTruoc = computeValues(await periodPairs(prevFrom, prevTo));

  return lines.map(l => ({
    stt: l.stt,
    ma_so: l.ma_so,
    chi_tieu: l.chi_tieu,
    bold: Number(l.bold) === 1,
    is_detail: /[A-Z]$/.test(l.ma_so),
    ky_nay: kyNay[l.ma_so] || 0,
    ky_truoc: kyTruoc[l.ma_so] || 0
  }));
}
