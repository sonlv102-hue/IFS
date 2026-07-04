/**
 * closingEntryService.js — Engine bút toán kết chuyển cuối kỳ
 *
 * Nghiệp vụ: Cuối mỗi kỳ kế toán, kết chuyển doanh thu/chi phí → 4212 (LNST chưa phân phối)
 * và chi phí sản xuất 621/622/627 → 154 (Chi phí SXKD dở dang).
 *
 * Pattern: Dùng PostingEngine.postEvent() — giống KH1, PB1, LG1, BH1.
 * ma_ct mới: KC1 (Kết chuyển cuối kỳ)
 */
import { sql } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';

// ─── Cấu hình tài khoản kết chuyển ──────────────────────────────────────────
// Chi phí sản xuất → 154 (WIP)
const PRODUCTION_PREFIXES = ['621', '622', '627'];

// Doanh thu (class 5 + 7) → 4212
const REVENUE_PREFIXES = ['511', '512', '515', '521', '711'];

// Chi phí (class 6 trừ SX + class 8) → 4212
const EXPENSE_PREFIXES = ['632', '635', '641', '642', '811', '821'];

const TARGET_PNL   = '4212';  // Lợi nhuận sau thuế chưa phân phối kỳ này
const TARGET_WIP   = '154';   // Chi phí SXKD dở dang

/**
 * Lấy số dư phát sinh trong kỳ (từ ct00) cho các TK class 5-8
 * Returns Map<tk, { ps_no, ps_co, net }>
 */
async function getPeriodBalances(pool, fromDate, toDate) {
  const result = await new sql.Request(pool)
    .input('fromDate', sql.Date, fromDate)
    .input('toDate',   sql.Date, toDate)
    .query(`
      SELECT tk,
             SUM(ps_no) AS ps_no,
             SUM(ps_co) AS ps_co,
             SUM(ps_no) - SUM(ps_co) AS net
      FROM ct00
      WHERE ngay_ct >= @fromDate
        AND ngay_ct <= @toDate
        AND status  = '2'
        AND LEFT(tk, 1) IN ('5', '6', '7', '8')
        AND ma_ct   != 'KC1'
      GROUP BY tk
      HAVING ABS(SUM(ps_no) - SUM(ps_co)) > 0.005
      ORDER BY tk
    `);
  return result.recordset;
}

/**
 * Kiểm tra kỳ đã có bút toán kết chuyển chưa
 */
async function getExistingClosingEvent(pool, periodId) {
  const result = await new sql.Request(pool)
    .input('sourceRef', sql.VarChar, `CLOSE:${periodId}`)
    .query(`
      SELECT id, stt_rec, ma_ct, ngay_ct, total_amount, status, created_by, created_at
      FROM acc_events
      WHERE source_ref = @sourceRef
        AND source_module = 'CLOSING'
        AND status = '2'
    `);
  return result.recordset.length ? result.recordset[0] : null;
}

/**
 * Lấy thông tin kỳ kế toán
 */
async function getPeriodInfo(pool, periodId) {
  const result = await new sql.Request(pool)
    .input('id', sql.Int, periodId)
    .query(`SELECT * FROM accounting_periods WHERE id = @id`);
  if (!result.recordset.length) throw new Error(`Kỳ kế toán ${periodId} không tồn tại.`);
  return result.recordset[0];
}

/**
 * Build danh sách bút toán kết chuyển từ số dư phát sinh trong kỳ.
 *
 * Logic VN:
 *   - TK doanh thu (5xx, 7xx) thường dư Có → kết chuyển: Nợ TK / Có 4212
 *   - TK chi phí (6xx, 8xx) thường dư Nợ  → kết chuyển: Nợ 4212 / Có TK
 *   - TK giảm trừ DT (521) dư Nợ → kết chuyển: Nợ 4212 / Có 521
 *   - Chi phí SX (621/622/627) → kết chuyển: Nợ 154 / Có TK
 *
 * Xử lý theo NET balance:
 *   net > 0 (Nợ > Có) → TK dư Nợ → Nợ TARGET / Có TK
 *   net < 0 (Có > Nợ) → TK dư Có → Nợ TK / Có TARGET
 */
function buildClosingLines(balances) {
  const lines = {
    production: [],   // 621/622/627 → 154
    revenue: [],      // 511/515/711 → 4212
    expense: [],      // 632/641/642/635/811/821 → 4212
  };

  let totalRevenue  = 0;
  let totalExpense  = 0;
  let totalProduction = 0;

  for (const row of balances) {
    const tk  = row.tk.trim();
    const net = parseFloat(row.net);
    if (Math.abs(net) < 0.01) continue;

    const amount = Math.abs(net);

    // Xác định nhóm
    const isProduction = PRODUCTION_PREFIXES.some(p => tk.startsWith(p));
    const isRevenue    = REVENUE_PREFIXES.some(p => tk.startsWith(p));
    const isExpense    = EXPENSE_PREFIXES.some(p => tk.startsWith(p));

    if (isProduction) {
      // Chi phí SX dư Nợ → Nợ 154 / Có TK
      if (net > 0) {
        lines.production.push({ tk_no: TARGET_WIP, tk_co: tk, amount, dien_giai: `KC chi phí SX ${tk}` });
      } else {
        lines.production.push({ tk_no: tk, tk_co: TARGET_WIP, amount, dien_giai: `KC chi phí SX ${tk} (đảo)` });
      }
      totalProduction += amount;
    } else if (isRevenue) {
      // Doanh thu dư Có → Nợ TK / Có 4212
      if (net < 0) {
        lines.revenue.push({ tk_no: tk, tk_co: TARGET_PNL, amount, dien_giai: `KC doanh thu ${tk}` });
      } else {
        // Giảm trừ DT (521) hoặc TK DT dư Nợ bất thường
        lines.revenue.push({ tk_no: TARGET_PNL, tk_co: tk, amount, dien_giai: `KC giảm trừ DT ${tk}` });
      }
      totalRevenue += amount;
    } else if (isExpense) {
      // Chi phí dư Nợ → Nợ 4212 / Có TK
      if (net > 0) {
        lines.expense.push({ tk_no: TARGET_PNL, tk_co: tk, amount, dien_giai: `KC chi phí ${tk}` });
      } else {
        lines.expense.push({ tk_no: tk, tk_co: TARGET_PNL, amount, dien_giai: `KC chi phí ${tk} (đảo)` });
      }
      totalExpense += amount;
    }
    // Các TK class 5-8 khác không nằm trong danh sách → bỏ qua (cần config thêm)
  }

  return { lines, totalRevenue, totalExpense, totalProduction };
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Preview bút toán kết chuyển — KHÔNG ghi sổ, chỉ trả về dữ liệu
 */
export async function previewClosingEntries(pool, periodId) {
  const period  = await getPeriodInfo(pool, periodId);
  const existing = await getExistingClosingEvent(pool, periodId);

  const balances = await getPeriodBalances(pool, period.from_date, period.to_date);
  const { lines, totalRevenue, totalExpense, totalProduction } = buildClosingLines(balances);

  const allLines = [...lines.production, ...lines.revenue, ...lines.expense];

  // Tính P&L summary
  const revenueNet  = balances
    .filter(r => REVENUE_PREFIXES.some(p => r.tk.trim().startsWith(p)))
    .reduce((s, r) => s - parseFloat(r.net), 0);  // doanh thu dư Có → negative net → negate

  const expenseNet  = balances
    .filter(r => EXPENSE_PREFIXES.some(p => r.tk.trim().startsWith(p)))
    .reduce((s, r) => s + parseFloat(r.net), 0);   // chi phí dư Nợ → positive net

  const profitLoss = revenueNet - expenseNet;

  return {
    period: {
      id:     period.id,
      year:   period.period_year,
      month:  period.period_month,
      type:   period.period_type,
      from:   period.from_date,
      to:     period.to_date,
      status: period.status,
    },
    existingClosing: existing ? {
      eventId:     existing.id,
      sttRec:      existing.stt_rec,
      totalAmount: existing.total_amount,
      createdBy:   existing.created_by,
      createdAt:   existing.created_at,
    } : null,
    summary: {
      totalRevenue:    Math.round(revenueNet),
      totalExpense:    Math.round(expenseNet),
      profitLoss:      Math.round(profitLoss),
      isProfitable:    profitLoss >= 0,
      productionCost:  Math.round(totalProduction),
      lineCount:       allLines.length,
    },
    lines: allLines,
    rawBalances: balances,
  };
}

/**
 * Thực hiện kết chuyển — ghi sổ thật vào ct00 qua PostingEngine
 */
export async function executeClosingEntries(pool, periodId, username) {
  const period  = await getPeriodInfo(pool, periodId);

  // Guard: kỳ đã locked → không cho kết chuyển
  if (period.status === 'locked') {
    throw new Error(`Kỳ ${period.period_month}/${period.period_year} đã bị khóa. Mở lại kỳ trước khi kết chuyển.`);
  }

  // Guard: đã có kết chuyển → phải hoàn tác trước
  const existing = await getExistingClosingEvent(pool, periodId);
  if (existing) {
    throw new Error(`Kỳ này đã có bút toán kết chuyển (${existing.stt_rec}). Hoàn tác trước khi kết chuyển lại.`);
  }

  // Tính toán
  const balances = await getPeriodBalances(pool, period.from_date, period.to_date);
  const { lines } = buildClosingLines(balances);
  const allLines = [...lines.production, ...lines.revenue, ...lines.expense];

  if (allLines.length === 0) {
    throw new Error('Không có số dư cần kết chuyển trong kỳ này.');
  }

  // Ngày chứng từ = ngày cuối kỳ
  const ngayCt = new Date(period.to_date);

  // Tạo transaction
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    const ev = {
      eventCode:    'CLOSE_PNL',
      sourceModule: 'CLOSING',
      sourceRef:    `CLOSE:${periodId}`,
      maCt:         'KC1',
      ngayCt:       ngayCt,
      dienGiai:     `Kết chuyển cuối kỳ ${period.period_month}/${period.period_year}`,
      maDvcs:       'CTY',
      username:     username,
      lines:        allLines,
    };

    const result = await PostingEngine.postEvent(ev, transaction);
    await transaction.commit();

    return {
      success:     true,
      sttRec:      result.sttRec,
      eventId:     result.eventId,
      totalAmount: result.totalAmount,
      lineCount:   allLines.length,
      message:     `Đã kết chuyển ${allLines.length} bút toán cho kỳ ${period.period_month}/${period.period_year}.`,
    };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
}

/**
 * Hoàn tác kết chuyển — reverse PostingEngine event
 */
export async function reverseClosingEntries(pool, periodId, username) {
  const period  = await getPeriodInfo(pool, periodId);
  const existing = await getExistingClosingEvent(pool, periodId);

  if (!existing) {
    throw new Error(`Kỳ ${period.period_month}/${period.period_year} chưa có bút toán kết chuyển.`);
  }

  if (period.status === 'locked') {
    throw new Error(`Kỳ ${period.period_month}/${period.period_year} đã bị khóa. Mở lại kỳ trước khi hoàn tác.`);
  }

  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    await PostingEngine.reverseEvent(existing.id, username, transaction);
    await transaction.commit();

    return {
      success: true,
      eventId: existing.id,
      sttRec:  existing.stt_rec,
      message: `Đã hoàn tác kết chuyển kỳ ${period.period_month}/${period.period_year}.`,
    };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
}
