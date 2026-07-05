// testBankUncWorkflow.js
// Node.js native fetch E2E Test for BANK-UNC (Ủy nhiệm chi) — full lifecycle
// Kịch bản: tạo nháp -> chặn trùng hóa đơn -> chặn TK Nợ tổng hợp -> chặn ghi sổ
// sớm -> submit->approve->send->paid -> chặn sửa sau Nháp -> ghi sổ qua Posting
// Engine (event UNC_PAID, ma_ct UN1) -> xác nhận bút toán cân Nợ/Có trong Sổ
// Nhật ký chung -> in UNC -> hủy ghi sổ (bút toán biến mất) -> sao chép -> hủy.

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function runTest() {
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR BANK-UNC (bank_payment_orders)');
    console.log('==================================================');

    console.log('[1] Logging in as admin...');
    const loginRes = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
    const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };
    console.log('    Token acquired successfully.');

    console.log('[2] Ensuring a bank account exists (TK 11212 — VCB, dư dương)...');
    const listBa = await api(headers, '/bank-accounts');
    let bankAccountId = listBa.body.data.items.find(b => b.tk.trim() === '11212')?.id;
    if (!bankAccountId) {
      const createBa = await api(headers, '/bank-accounts', {
        method: 'POST',
        body: JSON.stringify({
          bank_name: 'Ngân hàng TMCP Ngoại Thương VN (VCB)', bank_branch: 'CN Test',
          account_no: `TEST-UNC-${Date.now()}`, ma_nt: 'VND', tk: '11212', ma_dvcs: 'CTY',
        }),
      });
      if (createBa.status !== 201) throw new Error('Could not create bank account: ' + createBa.body.error?.message);
      bankAccountId = createBa.body.data.id;
    }
    console.log(`    Using bank_account_id=${bankAccountId}.`);

    console.log('[3] Creating draft UNC (Nợ 33111 / Có 11212)...');
    const invNo = `HD-TEST-${Date.now()}`;
    const payload = {
      ngay_lap: '2026-07-05', ngay_ct: '2026-07-05', ma_dvcs: 'CTY',
      bank_account_id: bankAccountId,
      beneficiary_name: 'CÔNG TY TNHH VẢI SỢI ABC', beneficiary_bank: 'Vietcombank',
      beneficiary_account: '00110002223334', noi_dung: 'Thanh toán tiền vải theo HĐ ' + invNo,
      ma_nt: 'VND', ty_gia: 1, so_tien: 15000000, tk_no: '33111',
      refs: [{ ref_type: 'invoice', ref_no: invNo, ref_amount: 15000000, note: 'HĐ GTGT' }],
    };
    const c1 = await api(headers, '/unc', { method: 'POST', body: JSON.stringify(payload) });
    if (c1.status !== 201) throw new Error('Create UNC failed: ' + c1.body.error?.message);
    const id = c1.body.data.id;
    console.log(`    Created ${c1.body.data.so_unc} (id=${id}).`);

    console.log('[4] Duplicate invoice payment must be rejected...');
    const c2 = await api(headers, '/unc', { method: 'POST', body: JSON.stringify(payload) });
    if (c2.status !== 400) throw new Error(`Expected 400 for duplicate invoice, got ${c2.status}`);
    console.log('    Correctly rejected duplicate invoice payment.');

    console.log('[5] Summary Nợ account (331) must be rejected...');
    const c3 = await api(headers, '/unc', { method: 'POST', body: JSON.stringify({ ...payload, tk_no: '331', refs: [] }) });
    if (c3.status !== 400) throw new Error(`Expected 400 for summary Nợ account, got ${c3.status}`);
    console.log('    Correctly rejected TK 331 (summary account).');

    console.log('[6] Posting before payment confirmation must be rejected...');
    const c4 = await api(headers, `/unc/${id}/post`, { method: 'POST' });
    if (c4.status !== 400) throw new Error(`Expected 400 for early post, got ${c4.status}`);
    console.log('    Correctly rejected post() from draft status.');

    console.log('[7] Lifecycle: submit -> approve -> send -> paid...');
    for (const step of ['submit', 'approve', 'send', 'paid']) {
      const r = await api(headers, `/unc/${id}/${step}`, { method: 'POST' });
      if (r.status !== 200) throw new Error(`Transition '${step}' failed: ` + r.body.error?.message);
      console.log(`    ${step} -> ${r.body.data.message}`);
    }

    console.log('[8] Editing UNC after leaving draft must be rejected...');
    const c6 = await api(headers, `/unc/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    if (c6.status !== 400) throw new Error(`Expected 400 for edit after draft, got ${c6.status}`);
    console.log('    Correctly rejected edit — UNC is no longer a draft.');

    console.log('[9] Posting via Posting Engine (event UNC_PAID, ma_ct UN1)...');
    const c7 = await api(headers, `/unc/${id}/post`, { method: 'POST' });
    if (c7.status !== 200) throw new Error('Post failed: ' + c7.body.error?.message);
    const sttRec = c7.body.data.stt_rec;
    console.log(`    Posted. stt_rec=${sttRec}.`);

    console.log('[10] Verifying balanced entry in General Journal...');
    const gj = await api(headers, '/reports/general-journal?fromDate=2026-07-05&toDate=2026-07-05&limit=1000');
    const rows = (gj.body.data?.items || gj.body.data || []).filter(r => (r.stt_rec || '').trim() === sttRec);
    if (rows.length !== 2) throw new Error(`Expected 2 journal rows, found ${rows.length}.`);
    const sumNo = rows.reduce((s, r) => s + parseFloat(r.ps_no || 0), 0);
    const sumCo = rows.reduce((s, r) => s + parseFloat(r.ps_co || 0), 0);
    if (sumNo !== sumCo || sumNo !== 15000000) throw new Error(`Entry not balanced: Nợ ${sumNo} / Có ${sumCo}.`);
    console.log(`    Balanced: Nợ ${sumNo} = Có ${sumCo} = 15,000,000.`);

    console.log('[11] Detail must show status=posted with acc_event_id...');
    const d9 = await api(headers, `/unc/${id}`);
    if (d9.body.data.header.status !== 'posted') throw new Error('Status is not posted.');
    if (!d9.body.data.header.acc_event_id) throw new Error('acc_event_id missing.');
    console.log('    status=posted, acc_event_id present.');

    console.log('[12] Print template must render HTML with amount in words...');
    const printRes = await fetch(`${BASE}/unc/${id}/print`, { headers: { Authorization: headers.Authorization } });
    const html = await printRes.text();
    if (printRes.status !== 200 || !html.includes('ỦY NHIỆM CHI')) throw new Error('Print template invalid.');
    if (!html.includes('Mười lăm triệu đồng')) throw new Error('Amount-in-words missing from print output.');
    console.log('    Print OK — title and amount-in-words present.');

    console.log('[13] Unpost — entry must disappear from ledger...');
    const u11 = await api(headers, `/unc/${id}/unpost`, { method: 'POST' });
    if (u11.status !== 200) throw new Error('Unpost failed: ' + u11.body.error?.message);
    const gj2 = await api(headers, '/reports/general-journal?fromDate=2026-07-05&toDate=2026-07-05&limit=1000');
    const rows2 = (gj2.body.data?.items || gj2.body.data || []).filter(r => (r.stt_rec || '').trim() === sttRec);
    if (rows2.length !== 0) throw new Error(`Expected 0 journal rows after unpost, found ${rows2.length}.`);
    console.log('    Unposted — ledger rows removed.');

    console.log('[14] Copy UNC (refs excluded to avoid false duplicate blocking)...');
    const cp = await api(headers, `/unc/${id}/copy`, { method: 'POST' });
    if (cp.status !== 201) throw new Error('Copy failed: ' + cp.body.error?.message);
    const copyId = cp.body.data.id;
    console.log(`    Copied as ${cp.body.data.so_unc}.`);

    console.log('[15] Cancel the copied draft...');
    const cc = await api(headers, `/unc/${copyId}/cancel`, { method: 'POST' });
    if (cc.status !== 200) throw new Error('Cancel failed: ' + cc.body.error?.message);
    console.log(`    ${cc.body.data.message}`);

    console.log('[16] Cleanup: cancel + verify delete is blocked once past draft...');
    const del = await api(headers, `/unc/${id}`, { method: 'DELETE' });
    if (del.status !== 400) throw new Error(`Expected delete to be blocked (UNC past draft), got ${del.status}`);
    console.log('    Correctly rejected delete for non-draft UNC.');

    console.log('==================================================');
    console.log('BANK-UNC WORKFLOW TEST PASSED SUCCESSFULLY!');
    console.log('==================================================');
  } catch (err) {
    console.error('==================================================');
    console.error('BANK-UNC WORKFLOW TEST FAILED!');
    console.error('Error Details:', err.message);
    console.error('==================================================');
    process.exit(1);
  }
}

runTest();
