// testExceptionCenter.js
// Node.js native fetch test for Accounting Exception Center v1 (Automation Batch A/B)
// Kịch bản: không token -> 401; tạo 1 hóa đơn ngoại lệ thật (TK không hợp lệ) rồi xác
// nhận nó xuất hiện đúng trong /exceptions với module=SALES_INVOICE; lọc theo module/
// severity hoạt động đúng; summary.total khớp số items; dọn dẹp.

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
  console.log('ACCOUNTING EXCEPTION CENTER v1 — TEST');
  console.log('==================================================');

  const noToken = await fetch(`${BASE}/exceptions`);
  assert('Không token -> 401', noToken.status === 401);

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  const before = await api(headers, '/exceptions?module=SALES_INVOICE&limit=200');
  assert('GET /exceptions trả về 200', before.status === 200);
  const beforeCount = before.body.data.summary.total;

  const soHd = `HDX${Date.now().toString().slice(-10)}`;
  const create = await api(headers, '/sales-invoices', {
    method: 'POST',
    body: JSON.stringify({
      ngay_hd: '2026-07-07', ngay_ct: '2026-07-07', ma_dvcs: 'CTY', ma_kh: 'ASUP000',
      dien_giai: 'Test Exception Center', tien_hang: 5000000, tien_thue: 0,
      tk_no: '131212', tk_co_dt: '999999', // TK không tồn tại -> auto-post phải thất bại
      so_hd: soHd,
    }),
  });
  assert('Tạo hóa đơn test (nháp) thành công', create.status === 201);
  const id = create.body.data.id;

  const confirm = await api(headers, `/sales-invoices/${id}/confirm`, { method: 'POST' });
  assert('Xác nhận thành công (200) dù auto-post sẽ thất bại', confirm.status === 200);
  assert('autoPosted=false vì TK doanh thu không tồn tại', confirm.body.data.autoPosted === false);

  const after = await api(headers, '/exceptions?module=SALES_INVOICE&limit=200');
  const afterCount = after.body.data.summary.total;
  assert('Tổng ngoại lệ SALES_INVOICE tăng đúng 1 sau khi tạo ngoại lệ mới', afterCount === beforeCount + 1);

  const found = after.body.data.items.find((e) => e.source_ref === String(id));
  assert('Ngoại lệ mới xuất hiện với source_ref đúng', !!found);
  assert('Ngoại lệ có module=SALES_INVOICE', found?.module === 'SALES_INVOICE');
  assert('Ngoại lệ có severity=high (có last_post_error)', found?.severity === 'high');
  assert('Ngoại lệ có suggested_action và source_link', !!found?.suggested_action && found?.source_link === 'ar-invoice');

  const bySeverity = await api(headers, '/exceptions?severity=high&limit=200');
  assert('Lọc severity=high chỉ trả về severity high', bySeverity.body.data.items.every((e) => e.severity === 'high'));

  const summaryCheck = await api(headers, '/exceptions?limit=500');
  const sumBy = summaryCheck.body.data.summary.by_module;
  const sumTotal = Object.values(sumBy).reduce((a, b) => a + b, 0);
  assert('summary.by_module cộng lại đúng bằng summary.total', sumTotal === summaryCheck.body.data.summary.total);

  const cleanup = await api(headers, `/sales-invoices/${id}/cancel`, { method: 'POST' });
  assert('Dọn dẹp: hủy hóa đơn test thành công', cleanup.status === 200);

  console.log('[DB-DATE-NULL-T01 — nguồn ngoại lệ thứ 5]');
  const dateNull = await api(headers, '/exceptions?module=VOUCHER_DATE_NULL&limit=200');
  assert('GET /exceptions?module=VOUCHER_DATE_NULL trả về 200', dateNull.status === 200);
  assert('Có đúng 28 chứng từ ngay_ct NULL đã biết (audit 2026-07-07)', dateNull.body.data.summary.total === 28);
  assert('Mọi ngoại lệ ngay_ct NULL đều severity=high', dateNull.body.data.items.every((e) => e.severity === 'high'));
  assert('Có tham chiếu đúng docs/project-audit/DB-DATE-NULL-T01.md trong suggested_action', dateNull.body.data.items.every((e) => e.suggested_action.includes('DB-DATE-NULL-T01.md')));

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ EXCEPTION CENTER TEST PASSED.');
  process.exit(0);
}

runTest();
