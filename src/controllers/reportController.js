import { sql, poolPromise } from '../config/db.js';

// 1. TRIAL BALANCE REPORT (Bảng cân đối phát sinh tài khoản)
export async function getTrialBalance(req, res) {
  const { fromDate, toDate } = req.query;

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
      .query(`
        WITH OpeningBalance AS (
            SELECT tk, 
                   SUM(ps_no) AS open_no, 
                   SUM(ps_co) AS open_co
            FROM ct00
            WHERE ngay_ct < @fromDate AND status = '2'
            GROUP BY tk
        ),
        PeriodBalance AS (
            SELECT tk, 
                   SUM(ps_no) AS period_no, 
                   SUM(ps_co) AS period_co
            FROM ct00
            WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
            GROUP BY tk
        )
        SELECT t.tk, t.ten_tk, t.loai_tk,
               COALESCE(o.open_no, 0) AS open_no,
               COALESCE(o.open_co, 0) AS open_co,
               COALESCE(p.period_no, 0) AS period_no,
               COALESCE(p.period_co, 0) AS period_co
        FROM dmtk t
        LEFT JOIN OpeningBalance o ON t.tk = o.tk
        LEFT JOIN PeriodBalance p ON t.tk = p.tk
        WHERE o.open_no IS NOT NULL OR o.open_co IS NOT NULL OR p.period_no IS NOT NULL OR p.period_co IS NOT NULL
        ORDER BY t.tk
      `);

    // Process and calculate opening/closing balances based on account nature
    const trialBalance = result.recordset.map(row => {
      const openNo = parseFloat(row.open_no);
      const openCo = parseFloat(row.open_co);
      const periodNo = parseFloat(row.period_no);
      const periodCo = parseFloat(row.period_co);
      const loaiTk = row.loai_tk || '1'; // '1' = Asset/Debit, '2' = Liability/Credit

      let openingDebit = 0;
      let openingCredit = 0;
      let closingDebit = 0;
      let closingCredit = 0;

      // Opening Balance Netting
      if (loaiTk === '1') {
        const net = openNo - openCo;
        if (net > 0) openingDebit = net;
        else openingCredit = -net;
      } else {
        const net = openCo - openNo;
        if (net > 0) openingCredit = net;
        else openingDebit = -net;
      }

      // Closing Balance Netting
      const totalNo = openNo + periodNo;
      const totalCo = openCo + periodCo;
      
      if (loaiTk === '1') {
        const net = totalNo - totalCo;
        if (net > 0) closingDebit = net;
        else closingCredit = -net;
      } else {
        const net = totalCo - totalNo;
        if (net > 0) closingCredit = net;
        else closingDebit = -net;
      }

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
    });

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
  const { fromDate, toDate, account } = req.query;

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
      .input('account', sql.VarChar, account);

    // 1. Get Opening Balance Netting before fromDate
    const openResult = await request.query(`
      SELECT 
        COALESCE(SUM(ps_no), 0) AS open_no, 
        COALESCE(SUM(ps_co), 0) AS open_co
      FROM ct00
      WHERE tk = @account AND ngay_ct < @fromDate AND status = '2'
    `);
    
    const openNo = openResult.recordset[0].open_no;
    const openCo = openResult.recordset[0].open_co;

    // Get Account details to check nature
    const acctDetailResult = await new sql.Request(pool)
      .input('account', sql.VarChar, account)
      .query('SELECT loai_tk, ten_tk FROM dmtk WHERE tk = @account');
    
    const loaiTk = acctDetailResult.recordset[0]?.loai_tk || '1';
    const tenTk = acctDetailResult.recordset[0]?.ten_tk || '';
    
    let openingBalance = 0;
    if (loaiTk === '1') {
      openingBalance = openNo - openCo; // assets usually have Debit balances
    } else {
      openingBalance = openCo - openNo; // liabilities usually have Credit balances
    }

    // 2. Get Period Ledger entries
    const entriesResult = await request.query(`
      SELECT ngay_ct, so_ct, ma_ct, tk_du, ps_no, ps_co, dien_giai, ma_kh, stt_rec
      FROM ct00
      WHERE tk = @account AND ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
      ORDER BY ngay_ct, so_ct, stt_rec0
    `);

    // Calculate running balance
    let runningBalance = openingBalance;
    const items = entriesResult.recordset.map(row => {
      const psNo = parseFloat(row.ps_no);
      const psCo = parseFloat(row.ps_co);

      if (loaiTk === '1') {
        runningBalance += (psNo - psCo);
      } else {
        runningBalance += (psCo - psNo);
      }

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
  const { fromDate, toDate } = req.query;

  if (!fromDate || !toDate) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu ngày bắt đầu (fromDate) và ngày kết thúc (toDate).' }
    });
  }

  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool)
      .input('fromDate', sql.DateTime, new Date(fromDate))
      .input('toDate', sql.DateTime, new Date(toDate))
      .query(`
        SELECT ngay_ct, so_ct, ma_ct, tk, tk_du, ps_no, ps_co, dien_giai, ma_kh, stt_rec
        FROM ct00
        WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate AND status = '2'
        ORDER BY ngay_ct, so_ct, stt_rec, stt_rec0
      `);

    return res.json({
      success: true,
      data: result.recordset
    });

  } catch (err) {
    console.error('Error in getGeneralJournal:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất sổ nhật ký chung thất bại.' }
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
