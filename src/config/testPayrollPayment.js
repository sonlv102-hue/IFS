// testPayrollPayment.js — PAY-PAYMENT-T01: Thanh toán lương (Nợ 334 / Có 111-112)
// Kịch bản: tạo nhân viên test -> tính lương kỳ test (period cô lập, không đụng dữ
// liệu thật) -> duyệt -> ghi sổ -> chặn thanh toán thiếu dữ liệu -> thanh toán
// thành công (Nợ 334/Có TK đã chọn) -> chặn thanh toán trùng -> chặn hủy ghi sổ
// khi đã thanh toán -> hủy thanh toán -> hủy ghi sổ -> dọn dẹp (deactivate NV).

const BASE = 'http://localhost:3000/api/v1';
// Kỳ giả định xa tương lai, SINH ĐỘNG mỗi lần chạy để không đụng dữ liệu thật và
// không bị vướng dữ liệu còn sót từ lần chạy trước (period đã approved/posted thì
// không import bảng công lại được).
// smalldatetime (dùng cho vài cột liên quan) chỉ hỗ trợ tới năm 2079 — chọn
// trong khoảng 2070-2078 để vẫn "xa tương lai" nhưng không tràn kiểu dữ liệu.
const TEST_YEAR = 2070 + (Date.now() % 9);
const TEST_MONTH = (Date.now() % 12) + 1;
const TEST_PERIOD = `${TEST_YEAR}${String(TEST_MONTH).padStart(2, '0')}`;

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
  console.log('PAY-PAYMENT-T01 — Thanh toán lương — TEST');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  const empCode = `TESTPAY${Date.now().toString().slice(-8)}`;
  const imp = await api(headers, '/hr/employees/import', {
    method: 'POST',
    body: JSON.stringify({
      rows: [{ emp_code: empCode, full_name: 'Test PAY-PAYMENT-T01', labor_type: 'ADMIN', salary: '5000000', tk_cp: '642111' }],
    }),
  });
  assert('Tạo nhân viên test thành công', imp.status === 200 && imp.body.data.success === 1);

  const attImp = await api(headers, '/hr/attendance/import', {
    method: 'POST', body: JSON.stringify({ period: TEST_PERIOD, rows: [{ emp_code: empCode, code: 'X', qty: 26 }] }),
  });
  assert('Nhập bảng công (26 ngày công chuẩn) thành công', attImp.status === 200);

  const compute = await api(headers, '/payroll/runs/compute', {
    method: 'POST', body: JSON.stringify({ period: TEST_PERIOD, branch: 'CTY', std_workdays: 26 }),
  });
  assert('Tính lương kỳ test thành công', compute.status === 200);
  const runId = compute.body.data.runId;

  const approve = await api(headers, `/payroll/runs/${runId}/approve`, { method: 'POST' });
  assert('Duyệt kỳ lương thành công', approve.status === 200);

  const post = await api(headers, `/payroll/runs/${runId}/post`, { method: 'POST' });
  assert('Ghi sổ kỳ lương thành công', post.status === 200);

  console.log('[Payment validation]');
  const missingTk = await api(headers, `/payroll/runs/${runId}/pay`, { method: 'POST', body: JSON.stringify({ paymentDate: '2026-07-07' }) });
  assert('Thiếu TK chi trả -> 400', missingTk.status === 400);

  const missingDate = await api(headers, `/payroll/runs/${runId}/pay`, { method: 'POST', body: JSON.stringify({ paymentTk: '1111' }) });
  assert('Thiếu ngày thanh toán -> 400', missingDate.status === 400);

  console.log('[Payment success]');
  const pay = await api(headers, `/payroll/runs/${runId}/pay`, { method: 'POST', body: JSON.stringify({ paymentDate: '2026-07-07', paymentTk: '1111' }) });
  assert('Thanh toán thành công', pay.status === 200 && pay.body.data.status === 'paid');
  assert('Tổng thanh toán = tổng thực lĩnh của kỳ', Math.abs(pay.body.data.total - 5000000) < 0.01);

  const detailAfterPay = await api(headers, `/payroll/runs/${runId}`);
  assert('run.payment_status = paid sau khi thanh toán', detailAfterPay.body.data.run.payment_status === 'paid');
  assert('run.payment_acc_event_id có giá trị', !!detailAfterPay.body.data.run.payment_acc_event_id);

  const rePay = await api(headers, `/payroll/runs/${runId}/pay`, { method: 'POST', body: JSON.stringify({ paymentDate: '2026-07-07', paymentTk: '1111' }) });
  assert('Thanh toán trùng bị từ chối (400)', rePay.status === 400);

  console.log('[Unpost blocked while paid]');
  const unpostBlocked = await api(headers, `/payroll/runs/${runId}/unpost`, { method: 'POST' });
  assert('Hủy ghi sổ khi đã thanh toán bị từ chối (400)', unpostBlocked.status === 400);

  console.log('[Unpay + cleanup]');
  const unpay = await api(headers, `/payroll/runs/${runId}/unpay`, { method: 'POST' });
  assert('Hủy thanh toán thành công', unpay.status === 200 && unpay.body.data.status === 'unpaid');

  const detailAfterUnpay = await api(headers, `/payroll/runs/${runId}`);
  assert('run.payment_status = unpaid sau khi hủy thanh toán', detailAfterUnpay.body.data.run.payment_status === 'unpaid');
  assert('run.payment_acc_event_id = null sau khi hủy', detailAfterUnpay.body.data.run.payment_acc_event_id === null);

  const unpostNow = await api(headers, `/payroll/runs/${runId}/unpost`, { method: 'POST' });
  assert('Hủy ghi sổ thành công sau khi đã hủy thanh toán', unpostNow.status === 200);

  const unpostAgain = await api(headers, `/payroll/runs/${runId}/unpost`, { method: 'POST' });
  assert('Hoàn tác về nháp thành công (bước 2)', unpostAgain.status === 200);

  const loginTreasurer = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
  });
  const treasurerData = await loginTreasurer.json();
  if (treasurerData.success) {
    const tHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
    const forbidden = await api(tHeaders, `/payroll/runs/${runId}/pay`, { method: 'POST', body: JSON.stringify({ paymentDate: '2026-07-07', paymentTk: '1111' }) });
    assert('treasurer (không có payroll.manage) bị 403 khi thanh toán', forbidden.status === 403);
  } else {
    console.log('  (Bỏ qua kiểm tra 403 — không đăng nhập được thuquy)');
  }

  const empList = await api(headers, '/hr/employees?search=' + empCode);
  const emp = empList.body.data.find((e) => e.emp_code.trim() === empCode);
  if (emp) {
    await api(headers, `/hr/employees/${emp.id}/status`, { method: 'PUT', body: JSON.stringify({ status: '0' }) });
    console.log('  Dọn dẹp: đã đưa nhân viên test về status=0 (nghỉ).');
  }

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ PAY-PAYMENT-T01 TEST PASSED.');
  process.exit(0);
}

runTest();
