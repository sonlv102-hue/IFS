// testVouchers.js
// Node.js native fetch E2E Test for Chart of Accounts, Partners, and Vouchers CRUD & Posting

async function runTest() {
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR ACCOUNTS & VOUCHERS');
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

    // 2. Fetch Accounts
    console.log('[2] Fetching accounts list...');
    const acctRes = await fetch('http://localhost:3000/api/v1/accounts?search=152', { headers });
    const acctData = await acctRes.json();
    if (!acctData.success) throw new Error('Fetch accounts failed.');
    console.log(`    Found ${acctData.data.length} accounts matching '152'.`);
    // '152' and '1521' are summary accounts (have child accounts) — VoucherService
    // now rejects posting into summary accounts (accounting-core fix #3), so pick two
    // genuine detail (leaf) accounts instead: '15211' and '15212'.
    const acct1 = acctData.data.find(a => a.tk.trim() === '15211').tk;
    const acct2 = acctData.data.find(a => a.tk.trim() === '15212').tk;
    console.log(`    Selected accounts for test: ${acct1}, ${acct2}`);

    // 3. Fetch Partners
    console.log('[3] Fetching partners list...');
    const partnerRes = await fetch('http://localhost:3000/api/v1/partners?limit=5', { headers });
    const partnerData = await partnerRes.json();
    if (!partnerData.success) throw new Error('Fetch partners failed.');
    console.log(`    Found ${partnerData.data.items.length} partners.`);
    const partner1 = partnerData.data.items[0].ma_kh;
    console.log(`    Selected partner for test: ${partner1}`);

    // 4. Create PK1 Voucher (Draft)
    console.log('[4] Creating new PK1 voucher (Draft)...');
    const voucherPayload = {
      header: {
        ngay_ct: new Date('2026-07-03'),
        so_ct: 'TEST_PK001',
        dien_giai: 'Phieu ke toan E2E test',
        t_tien: 1000000.0,
        ma_kh: partner1
      },
      details: [
        {
          tk_i: acct1,
          ps_no: 1000000.0,
          ps_co: 0,
          ma_kh_i: partner1,
          dien_giaii: 'Nợ tài khoản test 1'
        },
        {
          tk_i: acct2,
          ps_no: 0,
          ps_co: 1000000.0,
          ma_kh_i: partner1,
          dien_giaii: 'Có tài khoản test 2'
        }
      ]
    };

    const createRes = await fetch('http://localhost:3000/api/v1/vouchers/PK1', {
      method: 'POST',
      headers,
      body: JSON.stringify(voucherPayload)
    });
    const createData = await createRes.json();
    if (!createData.success) throw new Error('Create voucher failed: ' + createData.error.message);
    const stt_rec = createData.data.stt_rec;
    console.log(`    Voucher created successfully. stt_rec: ${stt_rec}, so_ct: ${createData.data.so_ct}`);

    // 5. Update Voucher
    console.log('[5] Updating voucher description...');
    voucherPayload.header.dien_giai = 'Phieu ke toan E2E test (Updated)';
    voucherPayload.details[0].ps_no = 1500000.0;
    voucherPayload.details[1].ps_co = 1500000.0;
    voucherPayload.header.t_tien = 1500000.0;

    const updateRes = await fetch(`http://localhost:3000/api/v1/vouchers/PK1/${stt_rec}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(voucherPayload)
    });
    const updateData = await updateRes.json();
    if (!updateData.success) throw new Error('Update voucher failed: ' + updateData.error.message);
    console.log('    Voucher updated successfully.');

    // 6. Post Voucher (Ghi sổ)
    console.log('[6] Posting voucher to General Ledger (ct00)...');
    const postRes = await fetch(`http://localhost:3000/api/v1/vouchers/PK1/${stt_rec}/post`, {
      method: 'POST',
      headers
    });
    const postData = await postRes.json();
    if (!postData.success) throw new Error('Post voucher failed: ' + postData.error.message);
    console.log('    Voucher posted successfully.');

    // 7. Verify in database (Via a temporary API query or check recent transactions in metrics!)
    console.log('[7] Verifying live postings in Dashboard Metrics...');
    const metricsRes = await fetch('http://localhost:3000/api/v1/dashboard/metrics', { headers });
    const metricsData = await metricsRes.json();
    if (!metricsData.success) throw new Error('Fetch metrics failed.');
    
    const recent = metricsData.data.recent_transactions.find(tx => tx.stt_rec === stt_rec);
    if (recent) {
      console.log('    VERIFIED: Found voucher posting in ct00!');
      console.log(`    Details: ${recent.so_ct} - ${recent.description} - Amount: ${recent.total_amount}`);
    } else {
      console.warn('    WARNING: Voucher not found in top 10 recent transactions (which is normal if there are newer postings, but let\'s make sure).');
    }

    // 8. Unpost Voucher (Hủy ghi sổ)
    console.log('[8] Unposting voucher (removing from ct00)...');
    const unpostRes = await fetch(`http://localhost:3000/api/v1/vouchers/PK1/${stt_rec}/unpost`, {
      method: 'POST',
      headers
    });
    const unpostData = await unpostRes.json();
    if (!unpostData.success) throw new Error('Unpost voucher failed: ' + unpostData.error.message);
    console.log('    Voucher unposted successfully.');

    // 9. Delete Voucher
    console.log('[9] Deleting voucher...');
    const deleteRes = await fetch(`http://localhost:3000/api/v1/vouchers/PK1/${stt_rec}`, {
      method: 'DELETE',
      headers
    });
    const deleteData = await deleteRes.json();
    if (!deleteData.success) throw new Error('Delete voucher failed: ' + deleteData.error.message);
    console.log('    Voucher deleted successfully.');

    console.log('==================================================');
    console.log('INTEGRATION TEST PASSED SUCCESSFULLY!');
    console.log('==================================================');

  } catch (err) {
    console.error('==================================================');
    console.error('INTEGRATION TEST FAILED!');
    console.error('Error Details:', err.message);
    console.error('==================================================');
    process.exit(1);
  }
}

runTest();
