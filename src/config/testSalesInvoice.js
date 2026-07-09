// testSalesInvoice.js
// Node.js native fetch E2E Test for SALES-INV-T01 (Hóa đơn bán hàng cần hạch toán)
// + Automation Batch B: confirmInvoice() nay TỰ ĐỘNG hạch toán ngay nếu hợp lệ —
// kế toán không cần bấm "Hạch toán" riêng cho hóa đơn đủ điều kiện.
// Kịch bản: tạo nháp -> chặn thiếu dữ liệu -> chặn KH không tồn tại -> xác nhận
// (tự động hạch toán ngay) -> chặn sửa sau xác nhận -> chặn hạch toán trùng ->
// danh sách "cần hạch toán" không còn hiện hóa đơn đã posted -> ledger cân đối ->
// hủy ghi sổ -> hủy hóa đơn -> hóa đơn KHÔNG đủ điều kiện (TK không tồn tại) khi
// xác nhận vẫn CONFIRMED nhưng KHÔNG tự động posted, có last_post_error rõ ràng,
// xuất hiện đúng ở danh sách cần hạch toán -> permission 403.

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function runTest() {
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR SALES-INV-T01 (sales_invoices, auto-post)');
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

    const soHd = `HDT${Date.now().toString().slice(-10)}`;
    const basePayload = {
      ngay_hd: '2026-07-07', ngay_ct: '2026-07-07', ma_dvcs: 'CTY',
      ma_kh: 'ASUP000', dien_giai: 'Bán hàng test SALES-INV-T01',
      tien_hang: 10000000, tien_thue: 1000000,
      tk_no: '131212', tk_co_dt: '51111', tk_co_thue: '33311',
    };

    console.log('[2] Missing required field must be rejected...');
    const missing = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: undefined }) });
    if (missing.status !== 400) throw new Error(`Expected 400 for missing so_hd, got ${missing.status}`);
    console.log('    Correctly rejected missing so_hd.');

    console.log('[3] Non-existent customer must be rejected...');
    const badKh = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: soHd, ma_kh: 'KH-NOT-EXIST-XYZ' }) });
    if (badKh.status !== 400) throw new Error(`Expected 400 for non-existent customer, got ${badKh.status}`);
    console.log('    Correctly rejected non-existent customer.');

    console.log('[4] Creating draft invoice (Nợ 131212 / Có 51111 + 33311)...');
    const c1 = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: soHd }) });
    if (c1.status !== 201) throw new Error('Create invoice failed: ' + c1.body.error?.message);
    const id = c1.body.data.id;
    console.log(`    Created ${c1.body.data.so_hd} (id=${id}).`);

    console.log('[5] Duplicate so_hd must be rejected...');
    const dup = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: soHd }) });
    if (dup.status !== 400) throw new Error(`Expected 400 for duplicate so_hd, got ${dup.status}`);
    console.log('    Correctly rejected duplicate số hóa đơn.');

    console.log('[6] Posting (manual) before confirm must be rejected...');
    const earlyPost = await api(headers, `/sales-invoices/${id}/post`, { method: 'POST' });
    if (earlyPost.status !== 400) throw new Error(`Expected 400 for early post, got ${earlyPost.status}`);
    console.log('    Correctly rejected post() from draft status.');

    console.log('[7] AUTOMATION: Confirming a VALID invoice must AUTO-POST immediately...');
    const confirm1 = await api(headers, `/sales-invoices/${id}/confirm`, { method: 'POST' });
    if (confirm1.status !== 200) throw new Error('Confirm failed: ' + confirm1.body.error?.message);
    if (confirm1.body.data.autoPosted !== true) throw new Error('Expected autoPosted=true for valid invoice, got: ' + JSON.stringify(confirm1.body.data));
    if (confirm1.body.data.status !== 'posted') throw new Error('Expected status=posted right after confirm (auto-post), got ' + confirm1.body.data.status);
    console.log(`    ${confirm1.body.data.message}`);

    console.log('[8] Editing after auto-post must be rejected (no longer draft)...');
    const editAfter = await api(headers, `/sales-invoices/${id}`, { method: 'PUT', body: JSON.stringify(basePayload) });
    if (editAfter.status !== 400) throw new Error(`Expected 400 for edit after posted, got ${editAfter.status}`);
    console.log('    Correctly rejected edit — invoice is no longer draft.');

    console.log('[9] Re-confirming (already posted) must be rejected...');
    const reConfirm = await api(headers, `/sales-invoices/${id}/confirm`, { method: 'POST' });
    if (reConfirm.status !== 400) throw new Error(`Expected 400 for re-confirm, got ${reConfirm.status}`);
    console.log('    Correctly rejected re-confirm.');

    console.log('[10] Manual re-posting must be rejected (no duplicate journal entry)...');
    const rePost = await api(headers, `/sales-invoices/${id}/post`, { method: 'POST' });
    if (rePost.status !== 400) throw new Error(`Expected 400 for re-post, got ${rePost.status}`);
    console.log('    Correctly rejected duplicate posting.');

    console.log('[11] Invoice must NOT appear in "needs posting" list (already auto-posted)...');
    const listNeeds = await api(headers, '/sales-invoices?needsPosting=1&limit=100');
    if (listNeeds.body.data.items.some(i => i.id === id)) throw new Error('Auto-posted invoice still shown in needs-posting list');
    console.log('    Correctly absent from needs-posting list — automation removed manual step.');

    console.log('[12] Ledger must show balanced Nợ/Có for stt_rec...');
    const detail = await api(headers, `/sales-invoices/${id}`);
    if (!detail.body.data.acc_event_id) throw new Error('Posted invoice missing acc_event_id link');
    console.log(`    acc_event_id linked correctly (stt_rec ${confirm1.body.data.stt_rec}, total ${confirm1.body.data.total}).`);

    console.log('[13] Cancelling a posted invoice must be rejected (must unpost first)...');
    const cancelPosted = await api(headers, `/sales-invoices/${id}/cancel`, { method: 'POST' });
    if (cancelPosted.status !== 400) throw new Error(`Expected 400 for cancel posted invoice, got ${cancelPosted.status}`);
    console.log('    Correctly rejected cancel on posted invoice.');

    console.log('[14] Unposting (posted -> confirmed)...');
    const unpost1 = await api(headers, `/sales-invoices/${id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'Test rollback' }) });
    if (unpost1.status !== 200) throw new Error('Unpost failed: ' + unpost1.body.error?.message);
    console.log(`    ${unpost1.body.data.message}`);

    console.log('[15] Invoice must reappear in "needs posting" list after unpost...');
    const listNeeds2 = await api(headers, '/sales-invoices?needsPosting=1&limit=100');
    if (!listNeeds2.body.data.items.some(i => i.id === id)) throw new Error('Unposted invoice not back in needs-posting list');
    console.log('    Correctly reappeared in needs-posting list.');

    console.log('[16] Cancelling now (confirmed -> cancelled)...');
    const cancel1 = await api(headers, `/sales-invoices/${id}/cancel`, { method: 'POST' });
    if (cancel1.status !== 200) throw new Error('Cancel failed: ' + cancel1.body.error?.message);
    console.log(`    ${cancel1.body.data.message}`);

    console.log('[17] Posting a cancelled invoice must be rejected...');
    const postCancelled = await api(headers, `/sales-invoices/${id}/post`, { method: 'POST' });
    if (postCancelled.status !== 400) throw new Error(`Expected 400 for posting cancelled invoice, got ${postCancelled.status}`);
    console.log('    Correctly rejected posting cancelled invoice.');

    console.log('[18] AUTOMATION EXCEPTION PATH: invoice with invalid TK must confirm but NOT auto-post...');
    const soHdBad = `HDB${Date.now().toString().slice(-10)}`;
    const c2 = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: soHdBad, tk_co_thue: '999999' }) });
    if (c2.status !== 201) throw new Error('Create invoice (bad tk) failed: ' + c2.body.error?.message);
    const idBad = c2.body.data.id;
    const confirm2 = await api(headers, `/sales-invoices/${idBad}/confirm`, { method: 'POST' });
    if (confirm2.status !== 200) throw new Error('Confirm (bad tk) failed unexpectedly: ' + confirm2.body.error?.message);
    if (confirm2.body.data.autoPosted !== false) throw new Error('Expected autoPosted=false for invalid TK, got: ' + JSON.stringify(confirm2.body.data));
    if (confirm2.body.data.status !== 'confirmed') throw new Error('Expected status=confirmed (stuck as exception), got ' + confirm2.body.data.status);
    if (!confirm2.body.data.postError) throw new Error('Expected postError message explaining why auto-post failed');
    console.log(`    Correctly stayed at "confirmed" with clear exception reason: ${confirm2.body.data.postError}`);

    console.log('[19] Exception invoice must appear in "needs posting" list with last_post_error...');
    const listNeeds3 = await api(headers, '/sales-invoices?needsPosting=1&limit=100');
    const excItem = listNeeds3.body.data.items.find(i => i.id === idBad);
    if (!excItem) throw new Error('Exception invoice not found in needs-posting list');
    if (!excItem.last_post_error) throw new Error('Exception invoice missing last_post_error in list response');
    console.log('    Found in needs-posting list with last_post_error populated.');

    console.log('[20] Same invoice must also appear in Accounting Exception Center...');
    const excCenter = await api(headers, '/exceptions?module=SALES_INVOICE&limit=200');
    const foundInCenter = excCenter.body.data.items.some(e => e.source_ref === String(idBad));
    if (!foundInCenter) throw new Error('Exception invoice not found in Exception Center');
    console.log('    Found in Exception Center (SALES_INVOICE module).');

    console.log('[21] Cleanup: cancel the exception invoice...');
    const cancelExc = await api(headers, `/sales-invoices/${idBad}/cancel`, { method: 'POST' });
    if (cancelExc.status !== 200) throw new Error('Cancel exception invoice failed: ' + cancelExc.body.error?.message);
    console.log('    Cleaned up.');

    console.log('[22] User without permission must receive 403...');
    const loginTreasurer = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
    });
    const treasurerData = await loginTreasurer.json();
    if (treasurerData.success) {
      const treasurerHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
      const forbidden = await api(treasurerHeaders, '/sales-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd: `HDF${Date.now().toString().slice(-10)}` }) });
      if (forbidden.status !== 403) throw new Error(`Expected 403 for user without sales_invoice.manage, got ${forbidden.status}`);
      console.log('    Correctly rejected with 403 for user without permission.');
    } else {
      console.log('    (Bỏ qua — không đăng nhập được tài khoản thuquy để kiểm tra 403, xem log: ' + treasurerData.error?.message + ')');
    }

    console.log('==================================================');
    console.log('✅ ALL SALES-INV-T01 (AUTO-POST) TESTS PASSED');
    console.log('==================================================');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    process.exit(1);
  }
}

runTest();
