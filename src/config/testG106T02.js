// testG106T02.js — G1-06-T02: Searchable dropdown cho chứng từ PK1/PT1/PC1/BC1/BN1
// Kiểm tra tầng API mà createAsyncSearchSelect() gọi trong form chứng từ (public/app.js,
// openVoucherEditModal) — không phải test UI (đã kiểm chứng UI thật bằng Playwright thủ
// công, xem docs/project-audit/acceptance/G1-06-T02.md). Xác nhận:
// 1. GET /api/v1/vouchers/PT1/:id (voucher có header.ma_kh) trả về header.ten_kh thật —
//    JOIN dmkh mới thêm ở voucherController.getVoucherById.
// 2. GET /api/v1/vouchers/PK1/:id — KHÔNG lỗi 500 (ph11 không có cột ma_kh, JOIN header
//    phải bỏ qua cho PK1 — đây chính là bug đã sửa, testStability.js phát hiện lần đầu).
//    Header KHÔNG có field ten_kh (đúng vì ph11 không có ma_kh để join).
// 3. Dòng chi tiết PK1 có ma_kh_i -> ten_kh_i trả về đúng tên (JOIN detail áp dụng cho
//    mọi loại chứng từ, không type-conditional như header).
// 4. Không token -> 401.

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path) {
  const res = await fetch(`${BASE}${path}`, { headers });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

let passed = 0, failed = 0;
function assert(label, cond) {
  if (cond) { passed++; console.log(`  OK: ${label}`); }
  else { failed++; console.error(`  FAIL: ${label}`); }
}

async function runTest() {
  console.log('==================================================');
  console.log('G1-06-T02 — Searchable dropdown chứng từ (tầng API) — TEST');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exitCode = 1; return; }
  const headers = { Authorization: `Bearer ${loginData.data.token}` };

  console.log('[0] Không token -> 401');
  const noAuth = await fetch(`${BASE}/vouchers/PT1/x`);
  assert('GET /vouchers/PT1/:id không token -> 401', noAuth.status === 401);

  console.log('[1] PT1 — header.ten_kh trả về đúng tên thật qua JOIN dmkh mới thêm');
  const ptList = await api(headers, '/vouchers/PT1?page=1&limit=50');
  assert('GET /vouchers/PT1 (list) trả về 200', ptList.status === 200);
  const ptWithKh = (ptList.body.data?.items || []).find((v) => (v.ma_kh || '').trim());
  if (ptWithKh) {
    const ptDetail = await api(headers, `/vouchers/PT1/${ptWithKh.stt_rec.trim()}`);
    assert('GET /vouchers/PT1/:id trả về 200', ptDetail.status === 200);
    assert('header.ten_kh có giá trị thật (không rỗng, không phải "undefined")',
      !!ptDetail.body.data?.header?.ten_kh && ptDetail.body.data.header.ten_kh !== 'undefined');
  } else {
    console.log('  (không có PT1 nào có ma_kh trong 50 dòng đầu — bỏ qua, không phải lỗi)');
  }

  console.log('[2] PK1 — GET không lỗi 500 dù ph11 không có cột ma_kh (bug đã sửa)');
  const pkList = await api(headers, '/vouchers/PK1?page=1&limit=50');
  assert('GET /vouchers/PK1 (list) trả về 200', pkList.status === 200);
  const pkItems = pkList.body.data?.items || [];
  assert('Có ít nhất 1 chứng từ PK1 để kiểm thử', pkItems.length > 0);
  if (pkItems.length > 0) {
    const pkDetail = await api(headers, `/vouchers/PK1/${pkItems[0].stt_rec.trim()}`);
    assert('GET /vouchers/PK1/:id trả về 200 (KHÔNG 500 — regression đã sửa)', pkDetail.status === 200);
    assert('header KHÔNG có field ten_kh (ph11 không có cột ma_kh để join)',
      pkDetail.status === 200 && !('ten_kh' in (pkDetail.body.data?.header || {})));

    console.log('[3] PK1 — dòng chi tiết có ma_kh_i -> ten_kh_i trả về đúng tên');
    const rowsWithKh = (pkDetail.body.data?.details || []).filter((d) => (d.ma_kh_i || '').trim());
    if (rowsWithKh.length > 0) {
      assert('ten_kh_i có giá trị thật cho dòng có ma_kh_i',
        rowsWithKh.every((d) => !!d.ten_kh_i && d.ten_kh_i !== 'undefined'));
    } else {
      // Thử thêm vài chứng từ khác trong danh sách để tìm dòng có ma_kh_i
      let found = false;
      for (const item of pkItems.slice(1, 10)) {
        const d2 = await api(headers, `/vouchers/PK1/${item.stt_rec.trim()}`);
        const rows2 = (d2.body.data?.details || []).filter((d) => (d.ma_kh_i || '').trim());
        if (rows2.length > 0) {
          assert('ten_kh_i có giá trị thật cho dòng có ma_kh_i (chứng từ khác)',
            rows2.every((d) => !!d.ten_kh_i && d.ten_kh_i !== 'undefined'));
          found = true;
          break;
        }
      }
      if (!found) console.log('  (không tìm thấy dòng PK1 nào có ma_kh_i trong 10 chứng từ đầu — bỏ qua)');
    }
  }

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) { process.exitCode = 1; return; }
  console.log('✅ G1-06-T02 TEST PASSED.');
  process.exitCode = 0;
}

runTest();
