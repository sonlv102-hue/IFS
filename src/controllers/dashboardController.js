import { sql, poolPromise } from '../config/db.js';

export async function getFinancialMetrics(req, res) {
  try {
    const pool = await poolPromise;

    // 1. Get Cash Balance (TK 111*)
    const cashResult = await new sql.Request(pool).query(`
      SELECT COALESCE(SUM(ps_no - ps_co), 0) AS balance 
      FROM ct00 
      WHERE tk LIKE '111%'
    `);
    const cashBalance = cashResult.recordset[0].balance;

    // 2. Get Bank Balance (TK 112*)
    const bankResult = await new sql.Request(pool).query(`
      SELECT COALESCE(SUM(ps_no - ps_co), 0) AS balance 
      FROM ct00 
      WHERE tk LIKE '112%'
    `);
    const bankBalance = bankResult.recordset[0].balance;

    // 3. Get Accounts Receivable (TK 131*)
    const arResult = await new sql.Request(pool).query(`
      SELECT COALESCE(SUM(ps_no - ps_co), 0) AS balance 
      FROM ct00 
      WHERE tk LIKE '131%'
    `);
    const arBalance = arResult.recordset[0].balance;

    // 4. Get Accounts Payable (TK 331*)
    const apResult = await new sql.Request(pool).query(`
      SELECT COALESCE(SUM(ps_co - ps_no), 0) AS balance 
      FROM ct00 
      WHERE tk LIKE '331%'
    `);
    const apBalance = apResult.recordset[0].balance;

    // 5. Get Transaction Counts by ma_ct
    const countsResult = await new sql.Request(pool).query(`
      SELECT ma_ct, COUNT(DISTINCT stt_rec) AS count 
      FROM ct00 
      GROUP BY ma_ct
      ORDER BY count DESC
    `);
    const counts = countsResult.recordset;

    // 6. Get Top 10 Recent Transactions
    const recentResult = await new sql.Request(pool).query(`
      SELECT TOP 10 
        stt_rec, 
        ma_ct, 
        ngay_ct, 
        so_ct, 
        COALESCE(SUM(ps_no), 0) AS total_amount, 
        dien_giai0 AS description 
      FROM ct00 
      GROUP BY stt_rec, ma_ct, ngay_ct, so_ct, dien_giai0 
      ORDER BY ngay_ct DESC, so_ct DESC
    `);
    const recentTransactions = recentResult.recordset;

    // 7. Get Master counts (dmtk, dmkh)
    const dmtkResult = await new sql.Request(pool).query("SELECT COUNT(*) AS cnt FROM dmtk");
    const dmkhResult = await new sql.Request(pool).query("SELECT COUNT(*) AS cnt FROM dmkh");
    const masterData = {
      accounts_count: dmtkResult.recordset[0].cnt,
      partners_count: dmkhResult.recordset[0].cnt
    };

    return res.json({
      success: true,
      message: 'Lấy số liệu tài chính thành công',
      data: {
        metrics: {
          cash_balance: cashBalance,
          bank_balance: bankBalance,
          accounts_receivable: arBalance,
          accounts_payable: apBalance
        },
        transaction_counts: counts,
        recent_transactions: recentTransactions,
        master_data: masterData
      }
    });

  } catch (err) {
    console.error('Error fetching dashboard metrics: ', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy số liệu tài chính thất bại.'
      }
    });
  }
}
