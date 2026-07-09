// testStability.js
// Enterprise-Grade Stability, Validation, Transaction Rollback, and Concurrency Test Suite

import { sql, poolPromise } from './db.js';

async function runStabilityTests() {
  const baseUrl = 'http://localhost:3000/api/v1';
  let token = '';

  console.log('================================================================');
  console.log('       STARTING SYSTEM STABILITY & ROBUSTNESS TEST SUITE       ');
  console.log('================================================================');

  try {
    // 0. Login to acquire Token
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const loginData = await loginRes.json();
    token = loginData.data.token;
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    // --- TEST 1: TRANSACTION INTEGRITY & ROLLBACK ---
    console.log('\n[TEST 1] Transaction Rollback Integrity Test...');
    // We try to create a voucher with a correct header but one invalid detail row (missing account)
    const invalidPayload = {
      header: {
        ngay_ct: new Date(),
        so_ct: 'STAB_ROLLBACK_01',
        dien_giai: 'Test rollback transaction',
        t_tien: 500000.0,
        ma_kh: 'ASUP000'
      },
      details: [
        { tk_i: '1111', ps_no: 500000.0, ps_co: 0 },
        { tk_i: '', ps_no: 0, ps_co: 500000.0 } // invalid row: missing account!
      ]
    };

    const res1 = await fetch(`${baseUrl}/vouchers/PK1`, {
      method: 'POST',
      headers,
      body: JSON.stringify(invalidPayload)
    });
    const data1 = await res1.json();
    
    if (res1.status === 400 || !data1.success) {
      console.log('    ✓ Correctly rejected by API validation.');
    } else {
      console.warn('    ⚠ API did not return error, checking if database stayed clean...');
    }

    // Double check that NO record with so_ct = 'STAB_ROLLBACK_01' was inserted in ph11
    const searchVouchersRes = await fetch(`${baseUrl}/vouchers/PK1?search=STAB_ROLLBACK_01`, { headers });
    const searchVouchersData = await searchVouchersRes.json();
    if (searchVouchersData.data.items.length === 0) {
      console.log('    ✓ VERIFIED: Database stayed clean (No header record was left). Transaction rolled back perfectly!');
    } else {
      throw new Error('Database integrity failed! A header record was saved despite details failing.');
    }


    // --- TEST 2: DOUBLE-ENTRY BALANCE VALIDATION ---
    console.log('\n[TEST 2] Double-Entry Balance Validation Test...');
    const unbalancedPayload = {
      header: {
        ngay_ct: new Date(),
        so_ct: 'STAB_UNBAL_01',
        dien_giai: 'Test unbalanced voucher',
        t_tien: 1000000.0,
        ma_kh: 'ASUP000'
      },
      details: [
        { tk_i: '1111', ps_no: 1000000.0, ps_co: 0 },
        { tk_i: '1121', ps_no: 0, ps_co: 900000.0 } // unbalanced: 1,000,000 != 900,000
      ]
    };

    const res2 = await fetch(`${baseUrl}/vouchers/PK1`, {
      method: 'POST',
      headers,
      body: JSON.stringify(unbalancedPayload)
    });
    const data2 = await res2.json();

    if (res2.status === 400 && !data2.success) {
      console.log(`    ✓ API correctly blocked unbalanced entry: "${data2.error.message}"`);
    } else {
      throw new Error('API failed to block an unbalanced voucher!');
    }


    // --- TEST 3: COMPLEX N-N TWO-POINTER MATCHING ACCURACY ---
    console.log('\n[TEST 3] Complex N-N Double-Entry Posting Accuracy Test...');
    // We will post a voucher with 2 Debits and 2 Credits, totaling 1,000,000
    // Debit 1: 15211 (300,000)
    // Debit 2: 15212 (700,000)
    // Credit 1: 1111 (400,000)
    // Credit 2: 1112 (600,000)
    // NOTE: '152' and '1521' are summary accounts (have child accounts) — VoucherService
    // now rejects posting into summary accounts (accounting-core fix #3), so this test
    // uses genuine detail (leaf) accounts: 15211/15212/1111/1112.
    const complexPayload = {
      header: {
        ngay_ct: new Date('2026-07-03'),
        so_ct: 'STAB_POST_NN',
        dien_giai: 'Test complex N-N posting stability',
        t_tien: 1000000.0,
        ma_kh: 'ASUP000'
      },
      details: [
        { tk_i: '15211           ', ps_no: 300000.0, ps_co: 0, ma_kh_i: 'ASUP000' }, // 15211
        { tk_i: '15212           ', ps_no: 700000.0, ps_co: 0, ma_kh_i: 'ASUP000' }, // 15212
        { tk_i: '1111            ', ps_no: 0, ps_co: 400000.0, ma_kh_i: 'ASUP000' }, // 1111
        { tk_i: '1112            ', ps_no: 0, ps_co: 600000.0, ma_kh_i: 'ASUP000' }  // 1112
      ]
    };

    // Create Draft
    const createRes = await fetch(`${baseUrl}/vouchers/PK1`, {
      method: 'POST',
      headers,
      body: JSON.stringify(complexPayload)
    });
    const createData = await createRes.json();
    const stt_rec = createData.data.stt_rec;
    console.log(`    - Draft voucher created. stt_rec: ${stt_rec}`);

    // Post to Ledger (ct00)
    console.log('    - Posting complex voucher to Ledger...');
    const postRes = await fetch(`${baseUrl}/vouchers/PK1/${stt_rec}/post`, { method: 'POST', headers });
    const postData = await postRes.json();
    if (!postData.success) throw new Error('Post failed: ' + postData.error.message);
    console.log('    - Posted successfully. Fetching ledger matching entries...');

    // Fetch ledger postings for verification using general-journal api filtered by our voucher code
    const ledgerQueryRes = await fetch(`${baseUrl}/reports/general-journal?fromDate=2026-07-03&toDate=2026-07-03`, { headers });
    const ledgerQueryData = await ledgerQueryRes.json();
    const matches = ledgerQueryData.data.filter(r => r.stt_rec.trim() === stt_rec.trim());

    console.log(`    - Found ${matches.length} offset-mapping postings in ct00 ledger:`);
    matches.forEach(m => {
      console.log(`      * TK: ${m.tk.trim()} | TK_DU: ${m.tk_du.trim()} | Nợ: ${m.ps_no} | Có: ${m.ps_co}`);
    });

    // Verification of Two-pointer offsetting results:
    // Debit lines:
    //   - 15211 (300k) should match Credit 1111 (300k) -> remaining 1111 is 100k
    //   - 15212 (700k) should match remaining Credit 1111 (100k) and Credit 1112 (600k)
    // Credit lines:
    //   - 1111 (400k) matches 15211 (300k) and 15212 (100k)
    //   - 1112 (600k) matches 15212 (600k)
    const expectedMatchCount = 6; // 3 matches * 2 lines (Debit + Credit side) = 6 rows
    if (matches.length === expectedMatchCount) {
      console.log(`    ✓ VERIFIED: Two-pointer algorithm correctly mapped offsets into ${expectedMatchCount} balanced ledger lines!`);
    } else {
      throw new Error(`Offset mapping verification failed. Expected ${expectedMatchCount} lines, got ${matches.length}`);
    }

    // Clean up: Unpost and Delete — mỗi bước phải kiểm tra kết quả, lỗi cleanup phải làm test
    // fail (không được nuốt lỗi im lặng — xem docs/project-audit/acceptance/APK10079281-DATA-REMEDIATION.md
    // để biết hậu quả khi bước dọn dẹp gọi API mà không kiểm tra response).
    //
    // IFS-G1-VOUCHER-LIFECYCLE-T01 (2026-07-09): chứng từ ĐÃ TỪNG ghi sổ (dù đã hủy ghi sổ,
    // quay lại Nháp) nay không còn xóa VẬT LÝ được qua API nữa — DELETE sẽ chuyển sang "Đã
    // hủy" (status 4) để giữ dấu vết, đúng Quyết định C. Test này chỉ cần dọn sạch DB thật
    // (không phải kiểm tra hành vi xóa), nên dọn trực tiếp bằng SQL sau khi gọi API xong.
    console.log('    - Cleaning up: Unposting and Deleting test voucher...');
    const unpostCleanup = await fetch(`${baseUrl}/vouchers/PK1/${stt_rec}/unpost`, { method: 'POST', headers });
    if (!unpostCleanup.ok) throw new Error(`Cleanup TEST 3 thất bại ở bước unpost (status ${unpostCleanup.status}) — dữ liệu có thể còn sót trong ct00.`);
    const deleteCleanup = await fetch(`${baseUrl}/vouchers/PK1/${stt_rec}`, { method: 'DELETE', headers });
    if (!deleteCleanup.ok) throw new Error(`Cleanup TEST 3 thất bại ở bước delete (status ${deleteCleanup.status}) — chứng từ có thể còn sót lại.`);
    // Dọn sạch DB thật bằng SQL trực tiếp (đã từng ghi sổ nên API delete chỉ chuyển "Đã hủy").
    const poolCleanup = await poolPromise;
    await poolCleanup.request().input('s', sql.VarChar, stt_rec).query('DELETE FROM ct11 WHERE stt_rec=@s');
    await poolCleanup.request().input('s', sql.VarChar, stt_rec).query('DELETE FROM ph11 WHERE stt_rec=@s');
    await poolCleanup.request().input('s', sql.VarChar, stt_rec).query('DELETE FROM ct00 WHERE stt_rec=@s');
    await poolCleanup.request().input('s', sql.VarChar, stt_rec).query('DELETE FROM ct00history WHERE stt_rec=@s');
    await poolCleanup.request().input('s', sql.VarChar, stt_rec).query("DELETE FROM audit_logs WHERE record_id=@s");
    const rereadCleanup = await fetch(`${baseUrl}/vouchers/PK1/${stt_rec}`, { headers });
    if (rereadCleanup.status !== 404) throw new Error(`Cleanup TEST 3 không xác nhận được — chứng từ ${stt_rec} vẫn còn tồn tại sau khi xóa (status ${rereadCleanup.status}).`);
    console.log('    ✓ Clean up successful (đã xác nhận xóa hẳn khỏi DB thật, qua SQL trực tiếp vì API giữ lại "Đã hủy" theo thiết kế mới).');


    // --- TEST 4: CONCURRENT LOAD & CONNECTION POOL RESILIENCE ---
    console.log('\n[TEST 4] Concurrent Connection Pool Resilience Test...');
    const concurrentRequests = 30;
    console.log(`    - Dispatching ${concurrentRequests} concurrent dashboard metrics queries...`);
    const startTime = Date.now();

    const promises = [];
    for (let k = 0; k < concurrentRequests; k++) {
      promises.push(fetch(`${baseUrl}/dashboard/metrics`, { headers }).then(r => r.json()));
    }

    const results = await Promise.all(promises);
    const timeTaken = Date.now() - startTime;

    const failedCount = results.filter(r => !r.success).length;
    console.log(`    - Time taken: ${timeTaken}ms (${Math.round(timeTaken/concurrentRequests)}ms average per request)`);
    if (failedCount === 0) {
      console.log(`    ✓ VERIFIED: Connection pool successfully handled all ${concurrentRequests} parallel queries with 0 errors!`);
    } else {
      throw new Error(`Connection pool failed! ${failedCount} out of ${concurrentRequests} requests failed.`);
    }

    console.log('\n================================================================');
    console.log('        ALL STABILITY & TRANSACTION TESTS PASSED WITH 100%       ');
    console.log('================================================================');

  } catch (err) {
    console.error('\n================================================================');
    console.error('      STABILITY TEST FAILED!');
    console.error('      Error Details:', err.message);
    console.error('================================================================');
    process.exit(1);
  }
}

runStabilityTests();
