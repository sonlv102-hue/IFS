// testNavT06FaDisposal.js — NAV-T06: modal Thanh lý TSCĐ nhận giá bán/chi phí thanh lý
// Xác nhận: (1) trước khi sửa, disposal_proceeds/disposal_cost luôn NULL vì UI không
// gửi; (2) sau khi sửa, gửi kèm 2 field này qua API -> fa_movements lưu đúng giá trị.
// Đây là test tầng API (đại diện cho hành vi UI mới trong openMovementModal), không
// phải Playwright — xác nhận backend đã sẵn sàng nhận đúng field UI mới sẽ gửi.

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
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
  console.log('NAV-T06 — Thanh lý TSCĐ với giá bán/chi phí thanh lý');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  const assetCode = `TESTDISP${Date.now().toString().slice(-8)}`;
  const imp = await api(headers, '/fa/assets/import', {
    method: 'POST',
    body: JSON.stringify({
      rows: [{
        asset_code: assetCode, asset_name: 'Test disposal NAV-T06', ma_dvcs: 'CTY',
        dep_start_date: '2026-01-01', original_cost: 100000000, opening_accum_dep: 0,
        opening_period: '202601', useful_life_months: 36,
        tk_ts: '21111', tk_kh: '21411', tk_cp: '642111',
      }],
    }),
  });
  assert('Tạo tài sản test thành công', imp.status === 200 && imp.body.data.success === 1);
  const assetId = imp.body.data.results[0].id;

  const dispose = await api(headers, `/fa/assets/${assetId}/movements`, {
    method: 'POST',
    body: JSON.stringify({
      mv_type: 'DISPOSAL', mv_date: '2026-07-07', reason: 'Test NAV-T06',
      disposal_proceeds: 15000000, disposal_cost: 500000,
    }),
  });
  assert('Thanh lý (kèm giá bán/chi phí) thành công', dispose.status === 200);

  const movements = await api(headers, `/fa/assets/${assetId}/movements`);
  const mv = (movements.body.data || []).find((m) => m.mv_type === 'DISPOSAL');
  assert('Có bản ghi movement DISPOSAL', !!mv);
  assert('disposal_proceeds lưu đúng giá trị (không còn NULL như trước khi có UI)', mv && parseFloat(mv.disposal_proceeds) === 15000000);
  assert('disposal_cost lưu đúng giá trị', mv && parseFloat(mv.disposal_cost) === 500000);

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  // Dùng process.exitCode thay vì process.exit() ngay — để Node tự thoát khi
  // event loop rỗng thay vì ngắt cưỡng bức. Sửa lỗi crash libuv ngẫu nhiên
  // ("Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)") phát hiện khi
  // chạy `npm test` chuỗi 34 file — process.exit() cưỡng bức đôi khi ngắt giữa
  // lúc handle HTTP keep-alive của fetch() đang tự dọn dẹp.
  if (failed > 0) { process.exitCode = 1; return; }
  console.log('✅ NAV-T06 TEST PASSED.');
  process.exitCode = 0;
}

runTest();
