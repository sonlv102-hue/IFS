// testArApAging.js — Công nợ AR/AP Phase 1 (Tuổi nợ + Dự phòng phải thu khó đòi TT48/2019)
//
// Xác nhận: (1) báo cáo tuổi nợ (FIFO trên ct00) trả đúng cấu trúc bucket, tổng từng đối
// tác cộng đúng lên grandTotal; (2) dự phòng cần trích = SUM(bucket_amount * rate) đúng
// công thức TT48 (đối chiếu độc lập ở tầng test, không chỉ tin server); (3) ghi sổ điều
// chỉnh dự phòng qua Posting Engine cân Nợ/Có, đúng permission ar_provision.manage; (4)
// hủy ghi sổ dọn sạch ct00, không để lại dữ liệu thừa.

import { sql, poolPromise } from '../config/db.js';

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
  const TEST_DATE = '2078-01-15'; // ngày xa thực tế, tránh trùng sourceRef với lần chạy khác
  try {
    console.log('==================================================');
    console.log('Công nợ AR/AP Phase 1 — Tuổi nợ + Dự phòng phải thu khó đòi — TEST');
    console.log('==================================================');

    const ADMIN = await login('admin', 'admin123');
    const TREASURER = await login('thuquy', 'thuquy123');

    console.log('[1] Báo cáo tuổi nợ — validation & cấu trúc...');
    const noTk = await api(ADMIN, '/reports/ar-ap-aging');
    assert(noTk.status === 400, `thiếu tk -> 400 (got ${noTk.status})`);
    const badTk = await api(ADMIN, '/reports/ar-ap-aging?tk=999');
    assert(badTk.status === 400, `tk sai (999) -> 400 (got ${badTk.status})`);
    const noAuth = await fetch(`${BASE}/reports/ar-ap-aging?tk=131`);
    assert(noAuth.status === 401, `không token -> 401 (got ${noAuth.status})`);

    const aging131 = await api(ADMIN, '/reports/ar-ap-aging?tk=131&asOfDate=2026-07-10');
    assert(aging131.status === 200, `GET tuổi nợ TK 131 trả về 200 (got ${aging131.status})`);
    const d131 = aging131.body.data;
    assert(d131.tk === '131', 'tk trả về đúng 131');
    assert(Array.isArray(d131.buckets) && d131.buckets.length === 5, `đúng 5 bậc tuổi nợ (got ${d131.buckets?.length})`);
    assert(d131.buckets.map((b) => b.rate).join(',') === '0,0.3,0.5,0.7,1',
      `tỷ lệ đúng TT48: 0/30%/50%/70%/100% (got ${d131.buckets.map((b) => b.rate).join(',')})`);

    // Đối chiếu độc lập: tổng từng đối tác cộng đúng lên grandTotal
    let sumPartnerTotal = 0;
    const bucketSums = {};
    for (const b of d131.buckets) bucketSums[b.key] = 0;
    for (const p of d131.partners) {
      sumPartnerTotal += p.total;
      for (const b of d131.buckets) bucketSums[b.key] += p.buckets[b.key] || 0;
    }
    assert(Math.abs(sumPartnerTotal - d131.grandTotal.total) < 1,
      `tổng từng đối tác = grandTotal.total (${sumPartnerTotal.toFixed(0)} vs ${d131.grandTotal.total.toFixed(0)})`);
    for (const b of d131.buckets) {
      assert(Math.abs(bucketSums[b.key] - d131.grandTotal.buckets[b.key]) < 1,
        `bucket ${b.key}: tổng đối tác khớp grandTotal`);
    }

    const aging331 = await api(ADMIN, '/reports/ar-ap-aging?tk=331&asOfDate=2026-07-10');
    assert(aging331.status === 200 && aging331.body.data.tk === '331', 'GET tuổi nợ TK 331 trả về 200, tk=331');

    console.log('[2] Dự phòng — công thức = SUM(bucket_amount * rate), đối chiếu độc lập...');
    const preview = await api(ADMIN, '/reports/ar-provision-preview?asOfDate=2026-07-10');
    assert(preview.status === 200, `GET provision preview trả về 200 (got ${preview.status})`);
    let expectedRequired = 0;
    for (const b of d131.buckets) expectedRequired += (d131.grandTotal.buckets[b.key] || 0) * b.rate;
    expectedRequired = Math.round(expectedRequired);
    assert(Math.abs(preview.body.data.required - expectedRequired) <= 1,
      `required tính độc lập khớp server (test=${expectedRequired}, server=${preview.body.data.required})`);
    assert(typeof preview.body.data.current === 'number', 'preview.current là số (số dư 2293 hiện tại)');
    assert(preview.body.data.diff === preview.body.data.required - preview.body.data.current,
      'diff = required - current');

    console.log('[3] Ghi sổ điều chỉnh dự phòng qua Posting Engine (event AR_PROVISION)...');
    const treasurerPost = await api(TREASURER, '/ar-provision/post', {
      method: 'POST', body: JSON.stringify({ asOfDate: TEST_DATE }),
    });
    assert(treasurerPost.status === 403, `treasurer (không có ar_provision.manage) bị chặn 403 (got ${treasurerPost.status})`);

    const previewTest = await api(ADMIN, `/reports/ar-provision-preview?asOfDate=${TEST_DATE}`);
    const diffTest = previewTest.body.data.diff;
    let sttRec = null;
    if (Math.abs(diffTest) >= 1) {
      const post = await api(ADMIN, '/ar-provision/post', {
        method: 'POST', body: JSON.stringify({ asOfDate: TEST_DATE }),
      });
      assert(post.status === 200, `ghi sổ dự phòng thành công (got ${post.status}: ${post.body.error?.message})`);
      sttRec = post.body.data?.sttRec;

      if (sttRec) {
        const ct00Rows = await pool.request().input('s', sql.VarChar, sttRec)
          .query("SELECT tk, tk_du, ps_no, ps_co FROM ct00 WHERE stt_rec = @s");
        const sumNo = ct00Rows.recordset.reduce((s, r) => s + parseFloat(r.ps_no || 0), 0);
        const sumCo = ct00Rows.recordset.reduce((s, r) => s + parseFloat(r.ps_co || 0), 0);
        assert(ct00Rows.recordset.length === 2, `đúng 2 dòng ct00 (1 cặp Nợ/Có), got ${ct00Rows.recordset.length}`);
        assert(Math.abs(sumNo - sumCo) < 0.01, `bút toán dự phòng cân Nợ/Có (Nợ=${sumNo}, Có=${sumCo})`);
        const tks = ct00Rows.recordset.map((r) => r.tk.trim()).sort();
        assert(tks.join(',') === '2293,6426', `đúng cặp TK 2293/6426 (got ${tks.join(',')})`);
      }

      console.log('[4] Hủy ghi sổ — dọn sạch ct00...');
      const unpost = await api(ADMIN, '/ar-provision/unpost', {
        method: 'POST', body: JSON.stringify({ asOfDate: TEST_DATE }),
      });
      assert(unpost.status === 200, `hủy ghi sổ thành công (got ${unpost.status}: ${unpost.body.error?.message})`);
      if (sttRec) {
        const cleanCheck = await pool.request().input('s', sql.VarChar, sttRec)
          .query("SELECT COUNT(*) n FROM ct00 WHERE stt_rec = @s");
        assert(cleanCheck.recordset[0].n === 0, 'ct00 sạch sau khi hủy ghi sổ');
      }
    } else {
      console.log('    (Không có chênh lệch dự phòng cần trích cho ngày test — bỏ qua post/unpost)');
    }

    console.log('\n==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL AR/AP AGING + PROVISION TESTS PASSED');
    process.exit(0);
  } finally {
    await pool.close();
  }
}

runTest().catch((e) => { console.error('LỖI:', e); process.exit(1); });
