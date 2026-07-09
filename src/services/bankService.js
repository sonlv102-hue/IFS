/**
 * bankService.js — BANK-MASTER: nghiệp vụ danh mục tài khoản ngân hàng doanh nghiệp
 *
 * Đọc:  dm_bank_accounts, dmtk, currencies, dmdvcs, ct00 (số dư)
 * Ghi:  dm_bank_accounts
 * Quy tắc: TK kế toán phải là TK chi tiết thuộc nhóm 112; loại tiền phải có trong currencies.
 */
import { sql, poolPromise } from '../config/db.js';

async function assertValidPayload(pool, { account_no, bank_name, tk, ma_nt, ma_dvcs }) {
  if (!account_no || !String(account_no).trim()) throw new Error('Số tài khoản ngân hàng là bắt buộc.');
  if (!bank_name || !String(bank_name).trim()) throw new Error('Tên ngân hàng là bắt buộc.');
  if (!tk || !String(tk).trim()) throw new Error('Tài khoản kế toán (112x) là bắt buộc.');

  const tkTrim = String(tk).trim();
  if (!tkTrim.startsWith('112')) {
    throw new Error(`Tài khoản kế toán ${tkTrim} không thuộc nhóm 112 — Tiền gửi ngân hàng.`);
  }
  const tkRs = await pool.request()
    .input('tk', sql.VarChar, tkTrim)
    .query(`SELECT
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) = @tk) AS found,
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) <> @tk AND RTRIM(tk) LIKE @tk + '%') AS children`);
  if (!tkRs.recordset[0].found) throw new Error(`Tài khoản ${tkTrim} không tồn tại trong hệ thống tài khoản.`);
  if (tkRs.recordset[0].children > 0) {
    throw new Error(`Tài khoản ${tkTrim} là tài khoản tổng hợp — phải chọn tài khoản chi tiết.`);
  }

  if (ma_nt) {
    const ntRs = await pool.request()
      .input('nt', sql.VarChar, String(ma_nt).trim())
      .query("SELECT COUNT(*) AS found FROM currencies WHERE RTRIM(ma_nt) = @nt AND status = '1'");
    if (!ntRs.recordset[0].found) throw new Error(`Loại tiền ${ma_nt} không có trong danh mục tiền tệ đang hoạt động.`);
  }

  if (ma_dvcs) {
    const dvRs = await pool.request()
      .input('dv', sql.VarChar, String(ma_dvcs).trim())
      .query('SELECT COUNT(*) AS found FROM dmdvcs WHERE RTRIM(ma_dvcs) = @dv');
    if (!dvRs.recordset[0].found) throw new Error(`Đơn vị ${ma_dvcs} không tồn tại.`);
  }
}

/**
 * Danh sách TK ngân hàng kèm số dư sổ cái (ct00 đã ghi sổ) và tình trạng hạn mức.
 * G1-06-T01 (2026-07-07): thêm `search` (tên NH/số TK/TK kế toán) để dùng cho
 * searchable dropdown dùng chung — trước đây chỉ có status/branch.
 */
export async function listBankAccounts({ status = null, branch = null, search = null } = {}) {
  const pool = await poolPromise;
  const rs = await pool.request()
    .input('status', sql.Char, status)
    .input('branch', sql.VarChar, branch)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .query(`
      SELECT b.*,
             COALESCE(g.balance, 0) AS ledger_balance
      FROM dm_bank_accounts b
      OUTER APPLY (
        SELECT SUM(c.ps_no - c.ps_co) AS balance
        FROM ct00 c
        WHERE RTRIM(c.tk) = RTRIM(b.tk) AND c.status = '2'
          AND (b.ma_dvcs IS NULL OR RTRIM(c.ma_dvcs) = RTRIM(b.ma_dvcs))
      ) g
      WHERE (@status IS NULL OR b.status = @status)
        AND (@branch IS NULL OR RTRIM(b.ma_dvcs) = @branch)
        AND (@search IS NULL OR b.bank_name LIKE @search OR b.account_no LIKE @search OR RTRIM(b.tk) LIKE @search)
      ORDER BY b.bank_name, b.account_no
    `);
  return rs.recordset.map(r => ({
    ...r,
    ledger_balance: parseFloat(r.ledger_balance || 0),
    credit_limit: r.credit_limit === null ? null : parseFloat(r.credit_limit),
  }));
}

export async function getBankAccountById(id) {
  const pool = await poolPromise;
  const rs = await pool.request().input('id', sql.Int, id)
    .query('SELECT * FROM dm_bank_accounts WHERE id = @id');
  if (!rs.recordset.length) throw new Error(`Không tìm thấy tài khoản ngân hàng #${id}.`);
  return rs.recordset[0];
}

export async function createBankAccount(data, username) {
  const pool = await poolPromise;
  await assertValidPayload(pool, data);

  const dup = await pool.request()
    .input('no', sql.VarChar, String(data.account_no).trim())
    .input('bank', sql.NVarChar, String(data.bank_name).trim())
    .query('SELECT COUNT(*) AS n FROM dm_bank_accounts WHERE account_no = @no AND bank_name = @bank');
  if (dup.recordset[0].n > 0) throw new Error('Số tài khoản này đã tồn tại tại ngân hàng này.');

  const rs = await pool.request()
    .input('no',     sql.VarChar,  String(data.account_no).trim())
    .input('bank',   sql.NVarChar, String(data.bank_name).trim())
    .input('branch', sql.NVarChar, data.bank_branch || null)
    .input('nt',     sql.VarChar,  (data.ma_nt || 'VND').trim())
    .input('tk',     sql.VarChar,  String(data.tk).trim())
    .input('dvcs',   sql.VarChar,  (data.ma_dvcs || 'CTY').trim())
    .input('limit',  sql.Numeric(19, 4), data.credit_limit ?? null)
    .input('note',   sql.NVarChar, data.note || null)
    .input('user',   sql.VarChar,  username)
    .query(`INSERT INTO dm_bank_accounts
              (account_no, bank_name, bank_branch, ma_nt, tk, ma_dvcs, credit_limit, note, created_by)
            OUTPUT INSERTED.id
            VALUES (@no, @bank, @branch, @nt, @tk, @dvcs, @limit, @note, @user)`);
  return { id: rs.recordset[0].id };
}

export async function updateBankAccount(id, data, username) {
  const pool = await poolPromise;
  await getBankAccountById(id);
  await assertValidPayload(pool, data);

  const dup = await pool.request()
    .input('no', sql.VarChar, String(data.account_no).trim())
    .input('bank', sql.NVarChar, String(data.bank_name).trim())
    .input('id', sql.Int, id)
    .query('SELECT COUNT(*) AS n FROM dm_bank_accounts WHERE account_no = @no AND bank_name = @bank AND id <> @id');
  if (dup.recordset[0].n > 0) throw new Error('Số tài khoản này đã tồn tại tại ngân hàng này.');

  await pool.request()
    .input('id',     sql.Int, id)
    .input('no',     sql.VarChar,  String(data.account_no).trim())
    .input('bank',   sql.NVarChar, String(data.bank_name).trim())
    .input('branch', sql.NVarChar, data.bank_branch || null)
    .input('nt',     sql.VarChar,  (data.ma_nt || 'VND').trim())
    .input('tk',     sql.VarChar,  String(data.tk).trim())
    .input('dvcs',   sql.VarChar,  (data.ma_dvcs || 'CTY').trim())
    .input('limit',  sql.Numeric(19, 4), data.credit_limit ?? null)
    .input('note',   sql.NVarChar, data.note || null)
    .input('user',   sql.VarChar,  username)
    .query(`UPDATE dm_bank_accounts SET
              account_no = @no, bank_name = @bank, bank_branch = @branch, ma_nt = @nt,
              tk = @tk, ma_dvcs = @dvcs, credit_limit = @limit, note = @note,
              updated_at = GETDATE(), updated_by = @user
            WHERE id = @id`);
  return { id };
}

export async function setBankAccountStatus(id, status, username) {
  if (!['0', '1'].includes(String(status))) throw new Error("Trạng thái phải là '0' (khóa) hoặc '1' (hoạt động).");
  const pool = await poolPromise;
  await getBankAccountById(id);
  await pool.request()
    .input('id', sql.Int, id)
    .input('st', sql.Char, String(status))
    .input('user', sql.VarChar, username)
    .query('UPDATE dm_bank_accounts SET status = @st, updated_at = GETDATE(), updated_by = @user WHERE id = @id');
  return { id, status: String(status) };
}
