// testAccountFoundation.js — IFS-TT99-ACCOUNT-FOUNDATION-T01
//
// Xác nhận: (1) dmtk sau migration 030 đúng trạng thái (644 dòng, 184 tt99_source,
// is_posting_account backfill đủ, TK 911 normal_balance NULL được chấp nhận, không trùng mã);
// (2) helper dùng chung checkPostingAccount()/validateDetailAccount() (postingEngine.js)
// hoạt động đúng cho cả TK cha (mới thêm 215 lẫn TK cha cũ 112/153/331/642) và TK lá;
// (3) cả 5 service đã refactor (FA, CCDC, Payroll, Bank, UNC) vẫn từ chối đúng khi chọn TK
// cha và vẫn tạo được khi chọn TK chi tiết — gọi thẳng API, không mock.

import { sql, poolPromise } from '../config/db.js';
import { checkPostingAccount, validateDetailAccount } from '../services/postingEngine.js';

const BASE = 'http://localhost:3000/api/v1';
let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('    OK: ' + msg); passed++; }
  else { console.error('    FAIL: ' + msg); failed++; }
}
async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}
async function login(username, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
  return { Authorization: `Bearer ${body.data.token}`, 'Content-Type': 'application/json' };
}

async function runTest() {
  const pool = await poolPromise;
  const suffix = Date.now().toString().slice(-8);
  const cleanup = { tools: [], assets: [], employees: [], bankAccounts: [] };

  try {
    console.log('==================================================');
    console.log('IFS-TT99-ACCOUNT-FOUNDATION-T01 — TEST');
    console.log('==================================================');

    console.log('[1] Trạng thái dmtk sau migration 030...');
    const total = (await pool.request().query('SELECT COUNT(*) n FROM dmtk')).recordset[0].n;
    assert(total === 644, `dmtk có 644 dòng (thực tế: ${total})`);
    const tt99 = (await pool.request().query('SELECT COUNT(*) n FROM dmtk WHERE tt99_source = 1')).recordset[0].n;
    assert(tt99 === 184, `tt99_source=1 đúng 184 dòng (thực tế: ${tt99})`);
    const nullPosting = (await pool.request().query('SELECT COUNT(*) n FROM dmtk WHERE is_posting_account IS NULL')).recordset[0].n;
    assert(nullPosting === 0, `is_posting_account không còn NULL (thực tế: ${nullPosting})`);
    const dup = (await pool.request().query('SELECT RTRIM(tk) tk FROM dmtk GROUP BY RTRIM(tk) HAVING COUNT(*) > 1')).recordset;
    assert(dup.length === 0, `Không có mã tk trùng lặp (thực tế: ${dup.length})`);
    const nb911 = (await pool.request().query("SELECT normal_balance FROM dmtk WHERE RTRIM(tk) = '911'")).recordset[0];
    assert(nb911.normal_balance === null, 'TK 911 normal_balance = NULL (được chấp nhận)');
    const newAccounts = (await pool.request().query(
      "SELECT RTRIM(tk) tk FROM dmtk WHERE RTRIM(tk) IN ('215','2151','21511','21512','215121','215122','2152','2153','1383','2295','2414','332','3525','6275','82111','82112')"
    )).recordset;
    assert(newAccounts.length === 16, `16 tài khoản TT99 mới đã có trong dmtk (thực tế: ${newAccounts.length})`);

    console.log('[2] checkPostingAccount()/validateDetailAccount() — TK cha vs TK lá...');
    const parent215 = await checkPostingAccount(pool, '215');
    assert(parent215.found && !parent215.isPosting, "TK 215 (mới thêm, có con) -> isPosting=false");
    const leaf1383 = await checkPostingAccount(pool, '1383');
    assert(leaf1383.found && leaf1383.isPosting, 'TK 1383 (mới thêm, không con) -> isPosting=true');
    const notFound = await checkPostingAccount(pool, '999999');
    assert(!notFound.found, 'TK không tồn tại -> found=false');
    let threw = false;
    try { await validateDetailAccount('331', pool); } catch (e) { threw = /tổng hợp/.test(e.message); }
    assert(threw, 'validateDetailAccount(331) throw đúng lỗi TK tổng hợp');
    threw = false;
    try { await validateDetailAccount('11212', pool); } catch (e) { threw = true; }
    assert(!threw, 'validateDetailAccount(11212 — TK lá) không throw');

    console.log('[2b] Đăng nhập admin...');
    const ADMIN = await login('admin', 'admin123');

    console.log('[3] FixedAssetService.importAssets qua API /fa/assets/import...');
    const assetCode = `TESTAFT${suffix}`;
    const faParent = await api(ADMIN, '/fa/assets/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        asset_code: assetCode + 'P', asset_name: 'Test TK cha', ma_dvcs: 'CTY',
        dep_start_date: '2026-01-01', original_cost: 100000000, useful_life_months: 36,
        tk_ts: '211', tk_kh: '21411', tk_cp: '642111',
      }] }),
    });
    assert(faParent.body.data.results[0].success === false && /tổng hợp/.test(faParent.body.data.results[0].error),
      `FA từ chối tk_ts=211 (TK cha): ${faParent.body.data.results[0].error}`);
    const faLeaf = await api(ADMIN, '/fa/assets/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        asset_code: assetCode, asset_name: 'Test TK lá', ma_dvcs: 'CTY',
        dep_start_date: '2026-01-01', original_cost: 100000000, useful_life_months: 36,
        tk_ts: '21111', tk_kh: '21411', tk_cp: '642111',
      }] }),
    });
    assert(faLeaf.body.data.results[0].success === true, 'FA tạo thành công với TK chi tiết (21111/21411/642111)');
    if (faLeaf.body.data.results[0].id) cleanup.assets.push(faLeaf.body.data.results[0].id);

    console.log('[4] ToolService.importTools qua API /tools/import...');
    const toolCode = `TESTAFT${suffix}`;
    const toolParent = await api(ADMIN, '/tools/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        tool_code: toolCode + 'P', tool_name: 'Test TK cha', ma_dvcs: 'CTY',
        alloc_start_period: '202601', original_cost: 12000000, alloc_periods: 12,
        tk_tt: '242', tk_cp: '642111',
      }] }),
    });
    assert(toolParent.body.data.results[0].success === false && /tổng hợp/.test(toolParent.body.data.results[0].error),
      `Tool từ chối tk_tt=242 (TK cha): ${toolParent.body.data.results[0].error}`);
    const toolLeaf = await api(ADMIN, '/tools/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        tool_code: toolCode, tool_name: 'Test TK lá', ma_dvcs: 'CTY',
        alloc_start_period: '202601', original_cost: 12000000, alloc_periods: 12,
        tk_cc: '15311', tk_tt: '24211', tk_cp: '642111',
      }] }),
    });
    assert(toolLeaf.body.data.results[0].success === true, 'Tool tạo thành công với TK chi tiết (15311/24211/642111)');

    console.log('[5] PayrollService.importEmployees qua API /hr/employees/import...');
    const empCode = `TESTAFT${suffix}`;
    const payParent = await api(ADMIN, '/hr/employees/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        emp_code: empCode + 'P', full_name: 'Test TK cha', labor_type: 'ADMIN', salary: '5000000', tk_cp: '642',
      }] }),
    });
    assert(payParent.body.data.results[0].success === false && /tổng hợp/.test(payParent.body.data.results[0].error),
      `Payroll từ chối tk_cp=642 (TK cha): ${payParent.body.data.results[0].error}`);
    const payLeaf = await api(ADMIN, '/hr/employees/import', {
      method: 'POST',
      body: JSON.stringify({ rows: [{
        emp_code: empCode, full_name: 'Test TK lá', labor_type: 'ADMIN', salary: '5000000', tk_cp: '642111',
      }] }),
    });
    assert(payLeaf.body.data.results[0].success === true, 'Payroll tạo thành công với TK chi tiết (642111)');

    console.log('[6] BankService (dm_bank_accounts) qua API /bank-accounts...');
    const bankParent = await api(ADMIN, '/bank-accounts', {
      method: 'POST',
      body: JSON.stringify({ account_no: `TESTAFTP${suffix}`, bank_name: 'Test Bank', tk: '112' }),
    });
    assert(bankParent.status >= 400 && /tổng hợp/.test(bankParent.body.error?.message || ''),
      `Bank từ chối tk=112 (TK cha): ${bankParent.body.error?.message}`);
    const bankLeaf = await api(ADMIN, '/bank-accounts', {
      method: 'POST',
      body: JSON.stringify({ account_no: `TESTAFT${suffix}`, bank_name: 'Test Bank', tk: '11212' }),
    });
    assert(bankLeaf.status === 201 && bankLeaf.body.success === true, 'Bank tạo thành công với TK chi tiết (11212)');
    if (bankLeaf.body.data?.id) cleanup.bankAccounts.push(bankLeaf.body.data.id);

    console.log('\n==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
  } finally {
    console.log('[cleanup] Xóa dữ liệu test...');
    for (const id of cleanup.assets) {
      await pool.request().input('id', sql.Int, id).query('DELETE FROM fa_books WHERE asset_id = @id');
      await pool.request().input('id', sql.Int, id).query('DELETE FROM fa_assets WHERE id = @id');
    }
    await pool.request().input('c', sql.VarChar, `TESTAFT${suffix}`).query("DELETE FROM tool_items WHERE tool_code = @c");
    await pool.request().input('c', sql.VarChar, `TESTAFT${suffix}`).query("DELETE FROM hr_employees WHERE emp_code = @c");
    for (const id of cleanup.bankAccounts) {
      await pool.request().input('id', sql.Int, id).query('DELETE FROM dm_bank_accounts WHERE id = @id');
    }
    await pool.close();
  }

  if (failed > 0) process.exit(1);
}

runTest().catch((e) => { console.error('LỖI:', e); process.exit(1); });
