// testReports.js
// Node.js native fetch E2E Test for Financial Reports and Audit Logs

async function runTest() {
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR FINANCIAL REPORTS');
    console.log('==================================================');

    // 1. Login
    console.log('[1] Logging in as admin...');
    const loginRes = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
    const token = loginData.data.token;
    console.log('    Token acquired successfully.');

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    const fromDate = '2026-01-01';
    const toDate = '2026-12-31';

    // 2. Fetch Trial Balance
    console.log('[2] Querying Trial Balance Report...');
    const tbRes = await fetch(`http://localhost:3000/api/v1/reports/trial-balance?fromDate=${fromDate}&toDate=${toDate}`, { headers });
    const tbData = await tbRes.json();
    if (!tbData.success) throw new Error('Fetch Trial Balance failed.');
    console.log(`    Trial Balance loaded. Found ${tbData.data.length} accounts with balances.`);
    if (tbData.data.length > 0) {
      console.log(`    Sample: ${tbData.data[0].tk} - ${tbData.data[0].ten_tk} - Open Debit: ${tbData.data[0].opening_debit} - Close Debit: ${tbData.data[0].closing_debit}`);
    }

    // 3. Fetch Account Ledger
    const acct = '1111';
    console.log(`[3] Querying Account Ledger for TK ${acct}...`);
    const ledgerRes = await fetch(`http://localhost:3000/api/v1/reports/account-ledger?fromDate=${fromDate}&toDate=${toDate}&account=${acct}`, { headers });
    const ledgerData = await ledgerRes.json();
    if (!ledgerData.success) throw new Error('Fetch Account Ledger failed.');
    console.log(`    Account Ledger loaded for ${ledgerData.data.account_name}.`);
    console.log(`    Opening Balance: ${ledgerData.data.opening_balance} | Closing Balance: ${ledgerData.data.closing_balance}`);
    console.log(`    Found ${ledgerData.data.items.length} journal postings in the period.`);

    // 4. Fetch General Journal
    console.log('[4] Querying General Journal Book...');
    const gjRes = await fetch(`http://localhost:3000/api/v1/reports/general-journal?fromDate=${fromDate}&toDate=${toDate}`, { headers });
    const gjData = await gjRes.json();
    if (!gjData.success) throw new Error('Fetch General Journal failed.');
    console.log(`    General Journal loaded. Found ${gjData.data.length} posting rows.`);

    // 5. Fetch Audit Logs
    console.log('[5] Querying Audit Logs...');
    const auditRes = await fetch('http://localhost:3000/api/v1/reports/audit-logs?limit=5', { headers });
    const auditData = await auditRes.json();
    if (!auditData.success) throw new Error('Fetch Audit Logs failed.');
    console.log(`    Audit Logs loaded. Total audit entries: ${auditData.data.total}.`);
    if (auditData.data.items.length > 0) {
      console.log(`    Last Action: ${auditData.data.items[0].action} on ${auditData.data.items[0].table_name} by user '${auditData.data.items[0].user_id}'`);
    }

    console.log('==================================================');
    console.log('FINANCIAL REPORTS TEST PASSED SUCCESSFULLY!');
    console.log('==================================================');

  } catch (err) {
    console.error('==================================================');
    console.error('FINANCIAL REPORTS TEST FAILED!');
    console.error('Error Details:', err.message);
    console.error('==================================================');
    process.exit(1);
  }
}

runTest();
