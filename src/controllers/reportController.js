import { sql, poolPromise } from '../config/db.js';
import { computeBalanceSheet, computeIncomeStatement } from '../services/tt200Service.js';
import {
  getFrameworkForDate,
  computeBalanceSheetV2,
  computeIncomeStatementV2,
  computeCashFlowV2
} from '../services/financialReportService.js';
import { computeAging } from '../services/arApAgingService.js';

// 1. TRIAL BALANCE REPORT (Bảng cân đối phát sinh tài khoản)
export async function getTrialBalance(req, res) {
  const { fromDate, toDate, branch } = req.query;

  if (!fromDate || !toDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu tham số ngày bắt đầu (fromDate) và ngày kết thúc (toDate).' }
    });
  }

  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool)
      .input('fromDate', sql.DateTime, new Date(fromDate))
      .input('toDate', sql.DateTime, new Date(toDate))
      .input('branch', sql.VarChar, branch && branch.trim() !== '' ? branch.trim() : null)
      .query(`
        WITH OpeningYear AS (
            -- Số dư đầu năm của năm chứa fromDate (lọc theo đơn vị cơ sở nếu có)
            SELECT tk,
                   SUM(du_no00) AS year_no,
                   SUM(du_co00) AS year_co
            FROM cdtk
            WHERE nam = YEAR(@fromDate)
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        ),
        OpeningMove AS (
            -- Phát sinh từ đầu năm đến trước fromDate
            SELECT tk,
                   SUM(ps_no) AS mv_no,
                   SUM(ps_co) AS mv_co
            FROM ct00
            WHERE ngay_ct >= DATEFROMPARTS(YEAR(@fromDate), 1, 1)
              AND ngay_ct < @fromDate AND status = '2'
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        ),
        PeriodBalance AS (
            SELECT tk,
                   SUM(ps_no) AS period_no,
                   SUM(ps_co) AS period_co
            FROM ct00
            WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
            GROUP BY tk
        )
        SELECT t.tk, t.ten_tk, t.loai_tk,
               COALESCE(y.year_no, 0) + COALESCE(m.mv_no, 0) AS open_no,
               COALESCE(y.year_co, 0) + COALESCE(m.mv_co, 0) AS open_co,
               COALESCE(p.period_no, 0) AS period_no,
               COALESCE(p.period_co, 0) AS period_co
        FROM dmtk t
        LEFT JOIN OpeningYear y ON t.tk = y.tk
        LEFT JOIN OpeningMove m ON t.tk = m.tk
        LEFT JOIN PeriodBalance p ON t.tk = p.tk
        WHERE y.tk IS NOT NULL OR m.tk IS NOT NULL OR p.tk IS NOT NULL
        ORDER BY t.tk
      `);

    // Netting: dư ròng bên Nợ dương → cột Nợ, âm → cột Có (không phụ thuộc loai_tk,
    // vì loai_tk trong dữ liệu thật chỉ nhận giá trị 0/1 và không phản ánh tính chất Nợ/Có)
    const trialBalance = result.recordset.map(row => {
      const openNo = parseFloat(row.open_no);
      const openCo = parseFloat(row.open_co);
      const periodNo = parseFloat(row.period_no);
      const periodCo = parseFloat(row.period_co);

      let openingDebit = 0;
      let openingCredit = 0;
      let closingDebit = 0;
      let closingCredit = 0;

      const openNet = openNo - openCo;
      if (openNet > 0) openingDebit = openNet;
      else openingCredit = -openNet;

      const closeNet = openNet + periodNo - periodCo;
      if (closeNet > 0) closingDebit = closeNet;
      else closingCredit = -closeNet;

      return {
        tk: row.tk.trim(),
        ten_tk: row.ten_tk,
        opening_debit: openingDebit,
        opening_credit: openingCredit,
        period_debit: periodNo,
        period_credit: periodCo,
        closing_debit: closingDebit,
        closing_credit: closingCredit
      };
    }).filter(r =>
      r.opening_debit !== 0 || r.opening_credit !== 0 ||
      r.period_debit !== 0 || r.period_credit !== 0 ||
      r.closing_debit !== 0 || r.closing_credit !== 0
    );

    return res.json({
      success: true,
      data: trialBalance
    });

  } catch (err) {
    console.error('Error in getTrialBalance:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lập bảng cân đối phát sinh thất bại.' }
    });
  }
}

// 2. ACCOUNT LEDGER REPORT (Sổ chi tiết tài khoản / Sổ quỹ)
export async function getAccountLedger(req, res) {
  const { fromDate, toDate, account, branch } = req.query;

  if (!fromDate || !toDate || !account) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu đầy đủ từ ngày (fromDate), đến ngày (toDate) và số tài khoản (account).' }
    });
  }

  try {
    const pool = await poolPromise;
    const request = new sql.Request(pool)
      .input('fromDate', sql.DateTime, new Date(fromDate))
      .input('toDate', sql.DateTime, new Date(toDate))
      .input('account', sql.VarChar, account)
      .input('branch', sql.VarChar, branch && branch.trim() !== '' ? branch.trim() : null);

    // 1. Opening balance = số dư đầu năm (cdtk) + phát sinh từ đầu năm đến trước fromDate
    const openResult = await request.query(`
      SELECT
        (SELECT COALESCE(SUM(du_no00 - du_co00), 0) FROM cdtk
          WHERE tk = @account AND nam = YEAR(@fromDate)
            AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)) AS year_open,
        (SELECT COALESCE(SUM(ps_no - ps_co), 0) FROM ct00
          WHERE tk = @account AND status = '2'
            AND ngay_ct >= DATEFROMPARTS(YEAR(@fromDate), 1, 1)
            AND ngay_ct < @fromDate
            AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)) AS pre_period_move
    `);

    const acctDetailResult = await new sql.Request(pool)
      .input('account', sql.VarChar, account)
      .query('SELECT loai_tk, ten_tk FROM dmtk WHERE tk = @account');

    const loaiTk = acctDetailResult.recordset[0]?.loai_tk ?? 1;
    const tenTk = acctDetailResult.recordset[0]?.ten_tk || '';

    // Quy ước dấu thống nhất với Bảng cân đối: dương = dư Nợ, âm = dư Có
    const openingBalance = parseFloat(openResult.recordset[0].year_open)
      + parseFloat(openResult.recordset[0].pre_period_move);

    // 2. Get Period Ledger entries
    const entriesResult = await request.query(`
      SELECT ngay_ct, so_ct, ma_ct, tk_du, ps_no, ps_co, dien_giai, ma_kh, stt_rec
      FROM ct00
      WHERE tk = @account AND ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
      ORDER BY ngay_ct, so_ct, stt_rec0
    `);

    // Calculate running balance
    let runningBalance = openingBalance;
    const items = entriesResult.recordset.map(row => {
      const psNo = parseFloat(row.ps_no);
      const psCo = parseFloat(row.ps_co);

      runningBalance += (psNo - psCo);

      return {
        ngay_ct: row.ngay_ct,
        so_ct: row.so_ct.trim(),
        ma_ct: row.ma_ct.trim(),
        tk_du: row.tk_du.trim(),
        ps_no: psNo,
        ps_co: psCo,
        dien_giai: row.dien_giai,
        ma_kh: row.ma_kh ? row.ma_kh.trim() : '',
        stt_rec: row.stt_rec.trim(),
        balance: runningBalance
      };
    });

    return res.json({
      success: true,
      data: {
        account: account,
        account_name: tenTk,
        loai_tk: loaiTk,
        opening_balance: openingBalance,
        items: items,
        closing_balance: runningBalance
      }
    });

  } catch (err) {
    console.error('Error in getAccountLedger:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất sổ chi tiết tài khoản thất bại.' }
    });
  }
}

// 3. GENERAL JOURNAL REPORT (Sổ nhật ký chung)
export async function getGeneralJournal(req, res) {
  const { fromDate, toDate, branch, page = 1, limit = 1000 } = req.query;

  if (!fromDate || !toDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu ngày bắt đầu (fromDate) và ngày kết thúc (toDate).' }
    });
  }

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(5000, Math.max(1, parseInt(limit) || 1000));
  const offset = (pageNum - 1) * limitNum;

  try {
    const pool = await poolPromise;
    const request = new sql.Request(pool)
      .input('fromDate', sql.DateTime, new Date(fromDate))
      .input('toDate', sql.DateTime, new Date(toDate))
      .input('branch', sql.VarChar, branch && branch.trim() !== '' ? branch.trim() : null)
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limitNum);

    const countResult = await request.query(`
      SELECT COUNT(*) AS total FROM ct00
      WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    `);

    const result = await request.query(`
        SELECT ngay_ct, so_ct, ma_ct, tk, tk_du, ps_no, ps_co, dien_giai, ma_kh, stt_rec
        FROM ct00
        WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
          AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
        ORDER BY ngay_ct, so_ct, stt_rec, stt_rec0
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
      `);

    return res.json({
      success: true,
      data: result.recordset,
      meta: {
        total: countResult.recordset[0].total,
        page: pageNum,
        limit: limitNum
      }
    });

  } catch (err) {
    console.error('Error in getGeneralJournal:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất sổ nhật ký chung thất bại.' }
    });
  }
}

// 3b. TT200 - BẢNG CÂN ĐỐI KẾ TOÁN (B01-DN)
export async function getTT200BalanceSheet(req, res) {
  const { date, branch } = req.query;

  if (!date) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu tham số ngày lập báo cáo (date).' }
    });
  }

  try {
    const pool = await poolPromise;
    const { rows, meta } = await computeBalanceSheet(pool, date, branch);

    // Kiểm soát cân đối: 270 (Tổng tài sản) phải bằng 440 (Tổng nguồn vốn)
    const ts = rows.find(r => r.ma_so === '270');
    const nv = rows.find(r => r.ma_so === '440');
    const balanceCheck = {
      tong_tai_san: ts ? ts.cuoi_ky : null,
      tong_nguon_von: nv ? nv.cuoi_ky : null,
      chenh_lech: ts && nv ? ts.cuoi_ky - nv.cuoi_ky : null
    };

    return res.json({ success: true, data: { rows, balance_check: balanceCheck, meta } });
  } catch (err) {
    console.error('Error in getTT200BalanceSheet:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lập Bảng cân đối kế toán (TT200) thất bại.' }
    });
  }
}

// 3c. TT200 - BÁO CÁO KẾT QUẢ KINH DOANH (B02-DN)
export async function getTT200IncomeStatement(req, res) {
  const { fromDate, toDate, branch } = req.query;

  if (!fromDate || !toDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu ngày bắt đầu (fromDate) và ngày kết thúc (toDate).' }
    });
  }

  try {
    const pool = await poolPromise;
    const rows = await computeIncomeStatement(pool, fromDate, toDate, branch);
    return res.json({ success: true, data: { rows } });
  } catch (err) {
    console.error('Error in getTT200IncomeStatement:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lập Báo cáo kết quả kinh doanh (TT200) thất bại.' }
    });
  }
}

// 3d. BÁO CÁO TÀI CHÍNH HỢP NHẤT ĐA KHUNG PHÁP LÝ (TT99 từ 2026, TT200 cho kỳ trước)
// GET /api/v1/reports/fs?report=B01|B02|B03&date=...&fromDate=...&toDate=...&branch=...
export async function getFinancialStatement(req, res) {
  const { report, date, fromDate, toDate, branch,
          period_type = 'annual', compareFrom, compareTo } = req.query;

  if (!['B01', 'B02', 'B03'].includes(report)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Tham số report phải là B01, B02 hoặc B03.' }
    });
  }
  const anchorDate = report === 'B01' ? date : toDate;
  if (!anchorDate || (report !== 'B01' && !fromDate)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Thiếu tham số kỳ báo cáo (date hoặc fromDate/toDate).' }
    });
  }

  try {
    const pool = await poolPromise;
    const framework = await getFrameworkForDate(pool, anchorDate);
    if (!framework) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_FRAMEWORK', message: 'Không xác định được chế độ kế toán cho kỳ này.' }
      });
    }

    let result;
    try {
      if (report === 'B01') {
        result = await computeBalanceSheetV2(pool, framework, date, branch, period_type);
      } else if (report === 'B02') {
        result = await computeIncomeStatementV2(pool, framework, fromDate, toDate, branch,
          period_type, compareFrom || null, compareTo || null);
      } else {
        result = await computeCashFlowV2(pool, framework, fromDate, toDate, branch,
          period_type, compareFrom || null, compareTo || null);
      }
    } catch (engineErr) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TEMPLATE_NOT_AVAILABLE',
          message: `${engineErr.message}. Với kỳ thuộc TT200 (đến hết 2025), dùng menu "Báo cáo tài chính (TT200)".`
        }
      });
    }

    return res.json({
      success: true,
      data: {
        framework: {
          code: framework.framework_code,
          name: framework.framework_name,
          legal_document: framework.legal_document
        },
        period_type,
        ...result
      }
    });
  } catch (err) {
    console.error('Error in getFinancialStatement:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lập báo cáo tài chính thất bại.' }
    });
  }
}

// 4. AUDIT LOGS VIEWER (Xem lịch sử kiểm toán hệ thống)
export async function getAuditLogs(req, res) {
  const { search, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const pool = await poolPromise;
    const request = new sql.Request(pool);

    let whereClause = '';
    if (search) {
      whereClause = ' WHERE user_id LIKE @search OR action LIKE @search OR table_name LIKE @search OR record_id LIKE @search ';
      request.input('search', sql.VarChar, `%${search}%`);
    }

    const countResult = await request.query(`SELECT COUNT(*) AS total FROM audit_logs ${whereClause}`);
    const totalCount = countResult.recordset[0].total;

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parseInt(limit));

    const rowsResult = await request.query(`
      SELECT id, user_id, action, table_name, record_id, old_values, new_values, ip_address, created_at
      FROM audit_logs
      ${whereClause}
      ORDER BY created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return res.json({
      success: true,
      data: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        items: rowsResult.recordset
      }
    });

  } catch (err) {
    console.error('Error in getAuditLogs:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất nhật ký kiểm toán hệ thống thất bại.' }
    });
  }
}

// 5. AR/AP LEDGER — Sổ chi tiết công nợ phải thu (TK 131) / phải trả (TK 331)
// GET /api/v1/reports/ar-ap-ledger
// Params: tk (131|331), ma_kh, from_period (YYYYMM), to_period (YYYYMM), ma_dvcs
export async function getArApLedger(req, res) {
  const { tk, ma_kh, from_period, to_period, ma_dvcs } = req.query;

  if (!tk || !from_period || !to_period) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu tk (131 hoặc 331), from_period và to_period (định dạng YYYYMM).' }
    });
  }
  if (!['131', '331'].includes(String(tk).substring(0, 3))) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Tham số tk phải bắt đầu bằng 131 hoặc 331.' }
    });
  }

  // Chuyển YYYYMM → ngày đầu tháng / cuối tháng
  const fromYear  = parseInt(from_period.substring(0, 4));
  const fromMonth = parseInt(from_period.substring(4, 6));
  const toYear    = parseInt(to_period.substring(0, 4));
  const toMonth   = parseInt(to_period.substring(4, 6));

  const fromDate = new Date(fromYear, fromMonth - 1, 1);                     // đầu from_period
  const toDate   = new Date(toYear,   toMonth,       0, 23, 59, 59, 999);    // cuối to_period

  const tkPrefix = String(tk).substring(0, 3); // '131' hoặc '331'

  try {
    const pool    = await poolPromise;
    const branch  = ma_dvcs && ma_dvcs.trim() !== '' ? ma_dvcs.trim() : null;
    const partner = ma_kh   && ma_kh.trim()   !== '' ? ma_kh.trim()   : null;

    // 1. Số dư đầu kỳ = SUM(ps_no - ps_co) trong ct00 WHERE ngay_ct < fromDate
    //    Tính từ ct00 trực tiếp (cdtk không theo dõi theo đối tác ma_kh)
    const openReq = new sql.Request(pool)
      .input('tkPrefix',   sql.VarChar,   tkPrefix + '%')
      .input('ma_kh',      sql.VarChar,   partner)
      .input('fromDate',   sql.DateTime,  fromDate)
      .input('branch',     sql.VarChar,   branch);

    const openResult = await openReq.query(`
      SELECT COALESCE(SUM(ps_no - ps_co), 0) AS opening_net
      FROM ct00
      WHERE tk LIKE @tkPrefix
        AND (@ma_kh IS NULL OR RTRIM(ma_kh) = @ma_kh)
        AND ngay_ct < @fromDate
        AND status = '2'
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    `);

    const openingNet = parseFloat(openResult.recordset[0].opening_net) || 0;
    // TK 131 (phải thu): dư Nợ dương; TK 331 (phải trả): dư Có dương
    let opening_debit  = 0;
    let opening_credit = 0;
    if (openingNet > 0) opening_debit  =  openingNet;
    else                opening_credit = -openingNet;

    // 2. Phát sinh trong kỳ
    const entriesReq = new sql.Request(pool)
      .input('tkPrefix',  sql.VarChar,  tkPrefix + '%')
      .input('ma_kh',     sql.VarChar,  partner)
      .input('fromDate',  sql.DateTime, fromDate)
      .input('toDate',    sql.DateTime, toDate)
      .input('branch',    sql.VarChar,  branch);

    const entriesResult = await entriesReq.query(`
      SELECT
        c.ngay_ct,
        RTRIM(c.so_ct)    AS so_ct,
        RTRIM(c.ma_ct)    AS ma_ct,
        RTRIM(c.tk)       AS tk,
        RTRIM(c.tk_du)    AS tk_du,
        c.ps_no,
        c.ps_co,
        c.dien_giai,
        RTRIM(ISNULL(c.ma_kh, ''))  AS ma_kh,
        ''                          AS ten_kh,
        RTRIM(c.stt_rec)  AS stt_rec
      FROM ct00 c
      WHERE c.tk LIKE @tkPrefix
        AND (@ma_kh IS NULL OR RTRIM(c.ma_kh) = @ma_kh)
        AND c.ngay_ct >= @fromDate
        AND c.ngay_ct <= @toDate
        AND c.status = '2'
        AND (@branch IS NULL OR RTRIM(c.ma_dvcs) = @branch)
      ORDER BY c.ngay_ct, c.so_ct, c.stt_rec, c.stt_rec0, c.id
    `);

    // 3. Tính số dư lũy kế
    let runningNet = openingNet;
    const items = entriesResult.recordset.map(row => {
      const psNo = parseFloat(row.ps_no) || 0;
      const psCo = parseFloat(row.ps_co) || 0;
      runningNet += (psNo - psCo);

      let bal_debit  = 0;
      let bal_credit = 0;
      if (runningNet > 0) bal_debit  =  runningNet;
      else                bal_credit = -runningNet;

      return {
        ngay_ct:    row.ngay_ct,
        so_ct:      row.so_ct,
        ma_ct:      row.ma_ct,
        tk:         row.tk,
        tk_du:      row.tk_du,
        ps_no:      psNo,
        ps_co:      psCo,
        dien_giai:  row.dien_giai,
        ma_kh:      row.ma_kh,
        ten_kh:     row.ten_kh,
        stt_rec:    row.stt_rec,
        bal_debit,
        bal_credit
      };
    });

    const closingNet = runningNet;
    let closing_debit  = 0;
    let closing_credit = 0;
    if (closingNet > 0) closing_debit  =  closingNet;
    else                closing_credit = -closingNet;

    return res.json({
      success: true,
      data: {
        header: { tk: tkPrefix, ma_kh: partner, from_period, to_period, ma_dvcs: branch },
        opening_balance: { debit: opening_debit, credit: opening_credit },
        items,
        closing_balance: { debit: closing_debit, credit: closing_credit }
      }
    });

  } catch (err) {
    console.error('Error in getArApLedger:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lập sổ chi tiết công nợ thất bại.' }
    });
  }
}

// 5b. AR/AP AGING — Tuổi nợ phải thu (131) / phải trả (331) theo từng đối tác
// GET /api/v1/reports/ar-ap-aging
// Params: tk (131|331), ma_kh, ma_dvcs, asOfDate (mặc định hôm nay)
export async function getArApAging(req, res) {
  const { tk, ma_kh, ma_dvcs, asOfDate } = req.query;
  if (!tk) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu tham số tk (131 hoặc 331).' }
    });
  }
  try {
    const result = await computeAging({ tk, ma_kh: ma_kh || null, ma_dvcs: ma_dvcs || null, asOfDate: asOfDate || null });
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error in getArApAging:', err);
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: err.message }
    });
  }
}

// LỊCH SỬ HẠCH TOÁN ĐÃ HỦY GHI SỔ (đọc ct00history — trigger trg_delete_ct00 tự
// backup mọi dòng ct00 bị xóa khi hủy ghi sổ). Đáp ứng yêu cầu kiểm toán khắt khe:
// mọi bút toán từng tồn tại phải truy vết được, kể cả sau khi hủy ghi sổ.
export async function getReversalHistory(req, res) {
  const { sttRec, fromDate, toDate, branch, page = 1, limit = 100 } = req.query;

  if (!sttRec && (!fromDate || !toDate)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Cần cung cấp sttRec, hoặc cặp fromDate/toDate.' }
    });
  }

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(1000, Math.max(1, parseInt(limit) || 100));
  const offset = (pageNum - 1) * limitNum;

  try {
    const pool = await poolPromise;
    // date_del có giờ:phút thực tế (không như ngay_ct chỉ có ngày) — toDate phải lấy
    // đến hết ngày (23:59:59.999), nếu không truy vấn "trong ngày X" (from=to=X) sẽ
    // chỉ khớp đúng thời điểm 00:00:00 và bỏ sót toàn bộ dữ liệu trong ngày.
    const toDateEnd = toDate ? new Date(new Date(toDate).getTime() + 86399999) : null;
    const request = new sql.Request(pool)
      .input('sttRec', sql.VarChar, sttRec || null)
      .input('fromDate', sql.DateTime, fromDate ? new Date(fromDate) : null)
      .input('toDate', sql.DateTime, toDateEnd)
      .input('branch', sql.VarChar, branch && branch.trim() !== '' ? branch.trim() : null)
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limitNum);

    const whereClause = `
      WHERE (@sttRec IS NULL OR stt_rec = @sttRec)
        AND (@fromDate IS NULL OR date_del >= @fromDate)
        AND (@toDate IS NULL OR date_del <= @toDate)
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
    `;

    const countResult = await request.query(`SELECT COUNT(*) AS total FROM ct00history ${whereClause}`);
    const totalCount = countResult.recordset[0].total;

    const result = await request.query(`
      SELECT stt_rec, ma_ct, ngay_ct, so_ct, tk, tk_du, ps_no, ps_co, dien_giai,
             date_del, time_del, host, ma_dvcs
      FROM ct00history
      ${whereClause}
      ORDER BY date_del DESC, time_del DESC, stt_rec, tk
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return res.json({
      success: true,
      data: { total: totalCount, page: pageNum, limit: limitNum, items: result.recordset }
    });
  } catch (err) {
    console.error('Error in getReversalHistory:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất lịch sử hạch toán đã hủy thất bại.' }
    });
  }
}
