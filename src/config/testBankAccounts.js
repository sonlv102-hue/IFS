// testBankAccounts.js
// Node.js native fetch E2E Test for BANK-MASTER (Danh mục tài khoản ngân hàng)
// Kịch bản: tạo, chặn trùng (account_no+bank_name), chặn TK ngoài nhóm 112,
// chặn TK tổng hợp, số dư sổ cái đúng, khóa/mở tài khoản.

const BASE = 'http://localhost:3000/api/v1';

async function runTest() {
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR BANK-MASTER (dm_bank_accounts)');
    console.log('==================================================');

    console.log('[1] Logging in as admin...');
    const loginRes = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
    const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };
    console.log('    Token acquired successfully.');

    console.log('[2] Fetching current bank account list...');
    const listRes0 = await fetch(`${BASE}/bank-accounts`, { headers });
    const listData0 = await listRes0.json();
    if (!listData0.success) throw new Error('List failed: ' + listData0.error.message);
    console.log(`    Found ${listData0.data.items.length} existing bank account(s).`);

    console.log('[3] Creating a new bank account (TK 11212 — VCB)...');
    const acctNo = `TEST-${Date.now()}`;
    const createRes = await fetch(`${BASE}/bank-accounts`, {
      method: 'POST', headers,
      body: JSON.stringify({
        bank_name: 'Ngân hàng TMCP Ngoại Thương VN (VCB)', bank_branch: 'CN Test',
        account_no: acctNo, ma_nt: 'VND', tk: '11212', ma_dvcs: 'CTY', credit_limit: 1000000000,
      }),
    });
    const createData = await createRes.json();
    if (!createData.success) throw new Error('Create failed: ' + createData.error.message);
    const id = createData.data.id;
    console.log(`    Created id=${id}.`);

    console.log('[4] Duplicate (same account_no + bank_name) must be rejected...');
    const dupRes = await fetch(`${BASE}/bank-accounts`, {
      method: 'POST', headers,
      body: JSON.stringify({ bank_name: 'Ngân hàng TMCP Ngoại Thương VN (VCB)', account_no: acctNo, tk: '11212' }),
    });
    if (dupRes.status !== 400) throw new Error(`Expected 400 for duplicate, got ${dupRes.status}`);
    console.log('    Correctly rejected duplicate account.');

    console.log('[5] Account outside group 112 must be rejected (TK 1111)...');
    const badRes = await fetch(`${BASE}/bank-accounts`, {
      method: 'POST', headers,
      body: JSON.stringify({ bank_name: 'Test', account_no: `BAD-${Date.now()}`, tk: '1111' }),
    });
    if (badRes.status !== 400) throw new Error(`Expected 400 for TK outside 112, got ${badRes.status}`);
    console.log('    Correctly rejected TK 1111 (not in group 112).');

    console.log('[6] Summary account (TK 1121, has children) must be rejected...');
    const badRes2 = await fetch(`${BASE}/bank-accounts`, {
      method: 'POST', headers,
      body: JSON.stringify({ bank_name: 'Test', account_no: `BAD2-${Date.now()}`, tk: '1121' }),
    });
    if (badRes2.status !== 400) throw new Error(`Expected 400 for summary account, got ${badRes2.status}`);
    console.log('    Correctly rejected TK 1121 (summary account with children).');

    console.log('[7] List must include ledger_balance for the new account...');
    const listRes = await fetch(`${BASE}/bank-accounts`, { headers });
    const listData = await listRes.json();
    const item = listData.data.items.find(i => i.id === id);
    if (!item) throw new Error('Newly created account not found in list.');
    if (typeof item.ledger_balance !== 'number') throw new Error('ledger_balance missing or not a number.');
    console.log(`    ledger_balance = ${item.ledger_balance} (TK ${item.tk.trim()}).`);

    console.log('[8] Lock then unlock the account...');
    const lockRes = await fetch(`${BASE}/bank-accounts/${id}/status`, {
      method: 'PUT', headers, body: JSON.stringify({ status: '0' }),
    });
    const lockData = await lockRes.json();
    if (!lockData.success) throw new Error('Lock failed: ' + lockData.error.message);
    console.log(`    ${lockData.data.message}`);

    const unlockRes = await fetch(`${BASE}/bank-accounts/${id}/status`, {
      method: 'PUT', headers, body: JSON.stringify({ status: '1' }),
    });
    const unlockData = await unlockRes.json();
    if (!unlockData.success) throw new Error('Unlock failed: ' + unlockData.error.message);
    console.log(`    ${unlockData.data.message}`);

    console.log('[9] Update account (change branch note)...');
    const updRes = await fetch(`${BASE}/bank-accounts/${id}`, {
      method: 'PUT', headers,
      body: JSON.stringify({
        bank_name: 'Ngân hàng TMCP Ngoại Thương VN (VCB)', bank_branch: 'CN Test — updated',
        account_no: acctNo, ma_nt: 'VND', tk: '11212', ma_dvcs: 'CTY',
      }),
    });
    const updData = await updRes.json();
    if (!updData.success) throw new Error('Update failed: ' + updData.error.message);
    console.log(`    ${updData.data.message}`);

    console.log('==================================================');
    console.log('BANK-MASTER INTEGRATION TEST PASSED SUCCESSFULLY!');
    console.log('==================================================');
  } catch (err) {
    console.error('==================================================');
    console.error('BANK-MASTER INTEGRATION TEST FAILED!');
    console.error('Error Details:', err.message);
    console.error('==================================================');
    process.exit(1);
  }
}

runTest();
