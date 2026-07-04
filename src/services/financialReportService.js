import { sql } from '../config/db.js';

/**
 * Engine Báo cáo tài chính đa khung pháp lý (TT99/2025, ...).
 * Toàn bộ chỉ tiêu, công thức, mapping tài khoản đọc từ report_frameworks /
 * report_templates / report_lines / report_cashflow_rules (không viết cứng).
 *
 * Nguồn số liệu (đã kiểm chứng 2026-07-04):
 *  - cdtk / cdkh: số dư đầu năm chính thức sau khóa sổ (theo năm, theo ma_dvcs, theo đối tác)
 *  - ct00: phát sinh trong năm (KHÔNG chứa bút toán kết chuyển - doanh nghiệp không dùng TK lớp 9)
 *  - Kỳ giữa năm: "kết chuyển ảo" chuẩn TT99/TT200: 621/622/627 -> 154; lớp 5-8 còn lại -> 4212
 */

export async function getFrameworkForDate(pool, date) {
  const res = await new sql.Request(pool)
    .input('d', sql.Date, new Date(date))
    .query(`
      SELECT TOP 1 id, framework_code, framework_name, legal_document
      FROM report_frameworks
      WHERE effective_from <= @d AND (effective_to IS NULL OR effective_to >= @d) AND status = 'active'
      ORDER BY effective_from DESC
    `);
  return res.recordset[0] || null;
}

async function loadTemplate(pool, frameworkId, reportKind, periodType) {
  // periodType: 'annual' | 'interim_full' | 'interim_summary'
  // Fallback: nếu không có mẫu interim thì dùng annual
  const preferredTypes = periodType && periodType.startsWith('interim')
    ? [periodType, 'interim_full', 'annual']
    : ['annual'];

  for (const pt of preferredTypes) {
    const tpl = await new sql.Request(pool)
      .input('fw',   sql.Int,     frameworkId)
      .input('kind', sql.VarChar, reportKind)
      .input('pt',   sql.VarChar, pt)
      .query(`
        SELECT TOP 1 id, template_code, template_name, period_type
        FROM report_templates
        WHERE framework_id = @fw AND report_kind = @kind AND period_type = @pt AND status = 'active'
      `);
    if (tpl.recordset.length > 0) {
      const template = tpl.recordset[0];

      const lines = await new sql.Request(pool)
        .input('tpl', sql.Int, template.id)
        .query(`
          SELECT line_code, line_name, display_order, is_bold, is_detail, calc_type,
                 formula, side, tk_prefixes, per_partner, clamp_positive, is_provisional, provisional_note
          FROM report_lines WHERE template_id = @tpl ORDER BY display_order
        `);
      const rules = await new sql.Request(pool)
        .input('tpl', sql.Int, template.id)
        .query(`
          SELECT line_code, direction, counterpart_prefixes, priority
          FROM report_cashflow_rules WHERE template_id = @tpl ORDER BY priority
        `);
      return {
        ...template,
        lines: lines.recordset.map(l => ({
          ...l,
          prefixes: l.tk_prefixes ? l.tk_prefixes.split(',').map(s => s.trim()).filter(Boolean) : []
        })),
        rules: rules.recordset.map(r => ({
          ...r,
          prefixes: r.counterpart_prefixes ? r.counterpart_prefixes.split(',').map(s => s.trim()).filter(Boolean) : []
        }))
      };
    }
  }
  return null;
}

function evaluateFormulas(lines, values) {
  let guard = 0;
  let changed = true;
  while (changed && guard++ < 25) {
    changed = false;
    for (const line of lines) {
      if (line.calc_type !== 'formula' || !line.formula) continue;
      const tokens = line.formula.split(/([+-])/).map(t => t.trim()).filter(t => t !== '');
      let total = 0, sign = 1, ok = true;
      for (const t of tokens) {
        if (t === '+') { sign = 1; continue; }
        if (t === '-') { sign = -1; continue; }
        if (!(t in values)) { ok = false; break; }
        total += sign * values[t];
      }
      if (ok && values[line.line_code] !== total) {
        values[line.line_code] = total;
        changed = true;
      }
    }
  }
}

// ============ Truy vấn số dư / phát sinh ============

const branchInput = (req, branch) =>
  req.input('branch', sql.VarChar, branch && branch.trim() !== '' ? branch.trim() : null);

async function loadCdtkNet(pool, nam, branch) {
  const req = branchInput(new sql.Request(pool).input('nam', sql.Int, nam), branch);
  const res = await req.query(`
    SELECT RTRIM(tk) AS tk, SUM(du_no00 - du_co00) AS net
    FROM cdtk WHERE nam = @nam AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    GROUP BY tk
  `);
  return new Map(res.recordset.map(r => [r.tk, parseFloat(r.net)]));
}

async function loadCdkhNet(pool, nam, branch) {
  const req = branchInput(new sql.Request(pool).input('nam', sql.Int, nam), branch);
  const res = await req.query(`
    SELECT RTRIM(tk) AS tk, RTRIM(ISNULL(ma_kh, '')) AS kh, SUM(du_no00 - du_co00) AS net
    FROM cdkh WHERE nam = @nam AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    GROUP BY tk, ma_kh
  `);
  return new Map(res.recordset.map(r => [`${r.tk}|${r.kh}`, parseFloat(r.net)]));
}

async function loadMovementNet(pool, from, to, branch, byPartner = false) {
  const req = branchInput(
    new sql.Request(pool).input('f', sql.DateTime, from).input('t', sql.DateTime, to), branch);
  const res = await req.query(`
    SELECT RTRIM(tk) AS tk${byPartner ? ", RTRIM(ISNULL(ma_kh, '')) AS kh" : ''}, SUM(ps_no - ps_co) AS net
    FROM ct00
    WHERE status = '2' AND tk IS NOT NULL AND ngay_ct >= @f AND ngay_ct <= @t
      AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    GROUP BY tk${byPartner ? ', ma_kh' : ''}
  `);
  return new Map(res.recordset.map(r => [byPartner ? `${r.tk}|${r.kh}` : r.tk, parseFloat(r.net)]));
}

function addInto(target, source) {
  for (const [k, v] of source) target.set(k, (target.get(k) || 0) + v);
  return target;
}

// Kết chuyển ảo cuối kỳ (chỉ dùng cho kỳ CHƯA khóa sổ)
function applyVirtualClosing(acctMap) {
  let toInventory = 0, toProfit = 0;
  for (const [tk, net] of acctMap) {
    if (/^(621|622|627)/.test(tk)) toInventory += net;
    else if (/^[5-8]/.test(tk)) toProfit += net;
  }
  acctMap.set('154', (acctMap.get('154') || 0) + toInventory);
  acctMap.set('4212', (acctMap.get('4212') || 0) + toProfit);
}

// ============ Tính giá trị dòng lá ============

function leafBalance(line, acctMap, khMap, khSumByTk) {
  const isDebit = line.side === 'debit';
  if (line.per_partner) {
    let total = 0;
    for (const [key, net] of khMap) {
      const tk = key.split('|')[0];
      if (!line.prefixes.some(p => tk.startsWith(p))) continue;
      if (isDebit && net > 0) total += net;
      if (!isDebit && net < 0) total += -net;
    }
    // "Đối tác phần dư": phần số dư cấp tài khoản chưa được chi tiết theo đối tác
    // (VD ký quỹ 2442 có dư đầu năm trong cdtk nhưng không có dòng cdkh) được xử lý
    // như một đối tác ảo để không thất thoát số liệu.
    for (const [tk, net] of acctMap) {
      if (!line.prefixes.some(p => tk.startsWith(p))) continue;
      const residual = net - (khSumByTk.get(tk) || 0);
      if (Math.abs(residual) < 0.005) continue;
      if (isDebit && residual > 0) total += residual;
      if (!isDebit && residual < 0) total += -residual;
    }
    return total;
  }
  let total = 0;
  for (const p of line.prefixes) {
    let s = 0;
    for (const [tk, net] of acctMap) if (tk.startsWith(p)) s += net;
    if (!isDebit) s = -s;
    if (line.clamp_positive && s < 0) s = 0;
    total += s;
  }
  return total;
}

// Helper: format kỳ báo cáo thành nhãn hiển thị
function periodLabel(from, to) {
  const f = new Date(from), t = new Date(to);
  const fy = f.getFullYear(), ty = t.getFullYear();
  const fm = f.getMonth(), tm = t.getMonth(), td = t.getDate();
  // Quý
  if (fm === 0 && td >= 31 && tm === 2)  return `Q1/${ty}`;
  if (fm === 0 && td >= 30 && tm === 5)  return `6T/${ty}`;
  if (fm === 0 && td >= 30 && tm === 8)  return `9T/${ty}`;
  if (fm === 0 && td >= 31 && tm === 11) return `Năm ${ty}`;
  return `${f.toLocaleDateString('vi-VN')}–${t.toLocaleDateString('vi-VN')}`;
}


// ============ BÁO CÁO TÌNH HÌNH TÀI CHÍNH (balance_sheet) ============

export async function computeBalanceSheetV2(pool, framework, toDate, branch, periodType = 'annual') {
  const template = await loadTemplate(pool, framework.id, 'balance_sheet', periodType);
  if (!template) throw new Error(`Khung ${framework.framework_code} chưa có mẫu balance_sheet`);
  const to = new Date(toDate);
  const year = to.getFullYear();
  const isYearEnd = to.getMonth() === 11 && to.getDate() === 31;

  const openMap = await loadCdtkNet(pool, year, branch);
  const khOpenMap = await loadCdkhNet(pool, year, branch);

  let closeMap, khCloseMap, officialClosing = false;
  if (isYearEnd) {
    const next = await loadCdtkNet(pool, year + 1, branch);
    if (next.size > 0) {
      closeMap = next;
      khCloseMap = await loadCdkhNet(pool, year + 1, branch);
      officialClosing = true;
    }
  }
  if (!officialClosing) {
    const jan1 = new Date(year, 0, 1);
    closeMap = addInto(new Map(openMap), await loadMovementNet(pool, jan1, to, branch));
    applyVirtualClosing(closeMap);
    khCloseMap = addInto(new Map(khOpenMap), await loadMovementNet(pool, jan1, to, branch, true));
  }

  const sumByTk = (khMap) => {
    const m = new Map();
    for (const [key, net] of khMap) {
      const tk = key.split('|')[0];
      m.set(tk, (m.get(tk) || 0) + net);
    }
    return m;
  };
  const khOpenSum = sumByTk(khOpenMap);
  const khCloseSum = sumByTk(khCloseMap);

  const openValues = {}, closeValues = {};
  for (const l of template.lines) {
    if (l.calc_type === 'balance') {
      openValues[l.line_code] = leafBalance(l, openMap, khOpenMap, khOpenSum);
      closeValues[l.line_code] = leafBalance(l, closeMap, khCloseMap, khCloseSum);
    } else if (l.calc_type !== 'formula') {
      openValues[l.line_code] = 0;
      closeValues[l.line_code] = 0;
    }
  }
  evaluateFormulas(template.lines, openValues);
  evaluateFormulas(template.lines, closeValues);

  // Phát hiện tài khoản có số dư nhưng chưa được mẫu phủ
  const leafPrefixes = template.lines
    .filter(l => l.calc_type === 'balance')
    .flatMap(l => l.prefixes);
  const unmapped = [];
  for (const [tk, net] of closeMap) {
    if (!/^[1-4]/.test(tk) || Math.abs(net) < 1) continue;
    if (!leafPrefixes.some(p => tk.startsWith(p))) unmapped.push({ tk, so_du_net: net });
  }
  unmapped.sort((a, b) => Math.abs(b.so_du_net) - Math.abs(a.so_du_net));

  const isInterim = periodType && periodType.startsWith('interim');
  const colOpenLabel  = isInterim ? 'Số đầu năm' : 'Số đầu năm';
  const colCloseLabel = isInterim
    ? `Số cuối kỳ (${to.toLocaleDateString('vi-VN')})`
    : (isYearEnd ? 'Số cuối năm' : 'Số cuối kỳ');

  return {
    template_code: template.template_code,
    template_name: template.template_name,
    period_type: template.period_type || 'annual',
    columns: [colOpenLabel, colCloseLabel],
    rows: template.lines.map(l => ({
      line_code: l.line_code,
      line_name: l.line_name,
      bold: !!l.is_bold,
      is_detail: !!l.is_detail,
      is_provisional: !!l.is_provisional,
      provisional_note: l.provisional_note,
      col1: openValues[l.line_code] || 0,
      col2: closeValues[l.line_code] || 0
    })),
    meta: {
      official_closing: officialClosing,
      note: officialClosing
        ? 'Số cuối kỳ lấy từ số dư chính thức sau khóa sổ.'
        : 'Kỳ chưa khóa sổ: đầu năm + phát sinh sổ cái + kết chuyển ảo (621/622/627→154, lớp 5-8→4212).',
      unmapped_accounts: unmapped
    }
  };
}

// ============ BÁO CÁO KQKD (income_statement) ============

export async function computeIncomeStatementV2(pool, framework, fromDate, toDate, branch,
  periodType = 'annual', compareFrom = null, compareTo = null) {
  const template = await loadTemplate(pool, framework.id, 'income_statement', periodType);
  if (!template) throw new Error(`Khung ${framework.framework_code} chưa có mẫu income_statement`);

  async function periodValues(from, to) {
    const moveMap = await loadMovementNet(pool, from, to, branch);
    const values = {};
    for (const l of template.lines) {
      if (l.calc_type === 'pl_activity') {
        let s = 0;
        for (const [tk, net] of moveMap) {
          if (l.prefixes.some(p => tk.startsWith(p))) s += net;
        }
        values[l.line_code] = l.side === 'credit' ? -s : s;
      } else if (l.calc_type !== 'formula') {
        values[l.line_code] = 0;
      }
    }
    evaluateFormulas(template.lines, values);
    return values;
  }

  const from = new Date(fromDate), to = new Date(toDate);
  // Kỳ so sánh: dùng explicit compareFrom/compareTo nếu có, không thì lùi 1 năm
  const pf = compareFrom ? new Date(compareFrom) : new Date(new Date(from).setFullYear(from.getFullYear() - 1));
  const pt = compareTo  ? new Date(compareTo)  : new Date(new Date(to).setFullYear(to.getFullYear() - 1));

  const kyNay   = await periodValues(from, to);
  const kyTruoc = await periodValues(pf, pt);

  const col1Label = periodLabel(from, to);
  const col2Label = periodLabel(pf, pt);

  return {
    template_code: template.template_code,
    template_name: template.template_name,
    period_type: template.period_type || 'annual',
    columns: [col1Label, col2Label],
    rows: template.lines.map(l => ({
      line_code: l.line_code,
      line_name: l.line_name,
      bold: !!l.is_bold,
      is_detail: !!l.is_detail,
      is_provisional: !!l.is_provisional,
      provisional_note: l.provisional_note,
      col1: kyNay[l.line_code]   || 0,
      col2: kyTruoc[l.line_code] || 0
    })),
    meta: {}
  };
}

// ============ BÁO CÁO LƯU CHUYỂN TIỀN TỆ trực tiếp (cash_flow) ============

export async function computeCashFlowV2(pool, framework, fromDate, toDate, branch,
  periodType = 'annual', compareFrom = null, compareTo = null) {
  const template = await loadTemplate(pool, framework.id, 'cash_flow', periodType);
  if (!template) throw new Error(`Khung ${framework.framework_code} chưa có mẫu cash_flow`);

  const cashLine = template.lines.find(l => l.line_code === '60');
  const cashPrefixes = cashLine ? cashLine.prefixes : ['111', '112', '113'];
  const inRules  = template.rules.filter(r => r.direction === 'inflow');
  const outRules = template.rules.filter(r => r.direction === 'outflow');

  async function cashOpeningAt(dateExclusive) {
    const y = dateExclusive.getFullYear();
    const acct = await loadCdtkNet(pool, y, branch);
    const dayBefore = new Date(dateExclusive.getTime() - 24 * 3600 * 1000);
    if (dayBefore >= new Date(y, 0, 1)) {
      addInto(acct, await loadMovementNet(pool, new Date(y, 0, 1), dayBefore, branch));
    }
    let s = 0;
    for (const [tk, net] of acct) if (cashPrefixes.some(p => tk.startsWith(p))) s += net;
    return s;
  }

  async function periodValues(from, to) {
    const req = branchInput(
      new sql.Request(pool).input('f', sql.DateTime, from).input('t', sql.DateTime, to), branch);
    const res = await req.query(`
      SELECT RTRIM(tk) AS tk, RTRIM(ISNULL(tk_du, '')) AS tk_du, SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co
      FROM ct00
      WHERE status = '2' AND tk IS NOT NULL AND ngay_ct >= @f AND ngay_ct <= @t
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
      GROUP BY tk, tk_du
    `);

    const values = {};
    for (const l of template.lines) {
      if (l.calc_type !== 'formula') values[l.line_code] = 0;
    }
    for (const r of res.recordset) {
      if (!cashPrefixes.some(p => r.tk.startsWith(p))) continue;
      const inAmt  = parseFloat(r.ps_no) || 0;
      const outAmt = parseFloat(r.ps_co) || 0;
      if (inAmt > 0) {
        const rule = inRules.find(x => x.prefixes.length === 0 || x.prefixes.some(p => r.tk_du.startsWith(p)));
        if (rule && rule.line_code !== 'SKIP') values[rule.line_code] = (values[rule.line_code] || 0) + inAmt;
      }
      if (outAmt > 0) {
        const rule = outRules.find(x => x.prefixes.length === 0 || x.prefixes.some(p => r.tk_du.startsWith(p)));
        if (rule && rule.line_code !== 'SKIP') values[rule.line_code] = (values[rule.line_code] || 0) - outAmt;
      }
    }
    values['60'] = await cashOpeningAt(from);
    evaluateFormulas(template.lines, values);
    return values;
  }

  const from = new Date(fromDate), to = new Date(toDate);
  const pf = compareFrom ? new Date(compareFrom) : new Date(new Date(from).setFullYear(from.getFullYear() - 1));
  const pt = compareTo  ? new Date(compareTo)  : new Date(new Date(to).setFullYear(to.getFullYear() - 1));

  const kyNay   = await periodValues(from, to);
  const kyTruoc = await periodValues(pf, pt);

  const dayAfter = new Date(to.getTime() + 24 * 3600 * 1000);
  const actualClosing = await cashOpeningAt(dayAfter);
  const line70 = kyNay['70'] || 0;

  const col1Label = periodLabel(from, to);
  const col2Label = periodLabel(pf, pt);

  return {
    template_code: template.template_code,
    template_name: template.template_name,
    period_type: template.period_type || 'annual',
    columns: [col1Label, col2Label],
    rows: template.lines.map(l => ({
      line_code: /^(I|II|III)$/.test(l.line_code) ? '' : l.line_code,
      line_name: l.line_name,
      bold: !!l.is_bold,
      is_detail: !!l.is_detail,
      is_provisional: !!l.is_provisional,
      provisional_note: l.provisional_note,
      col1: kyNay[l.line_code]   || 0,
      col2: kyTruoc[l.line_code] || 0
    })),
    meta: {
      check_70_vs_actual: {
        line_70: line70,
        actual_closing_cash: actualClosing,
        chenh_lech: line70 - actualClosing,
        note: 'Chênh lệch (nếu có) thường do ảnh hưởng tỷ giá (chỉ tiêu 61) chưa nhập hoặc dòng tiền chưa phân loại.'
      }
    }
  };
}
