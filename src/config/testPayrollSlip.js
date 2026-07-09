// testPayrollSlip.js — PAY-SLIP-T01: Phiếu lương (danh sách + chi tiết)
// Trước đợt này: API (/api/v1/payroll/slips*) + UI (loadPaySlipView) đã có sẵn nhưng
// CHƯA TỪNG được xác nhận với dữ liệu thật — MinERP_DEV chưa có kỳ lương nào để hiển
// thị (chỉ xác nhận được trạng thái danh sách rỗng). Ticket này tạo 1 nhân viên +
// bảng công + tính lương (period cô lập, xa tương lai — cùng quy ước testPayrollPayment.js,
// không đụng dữ liệu thật) rồi xác nhận listSlips()/getSlipDetail() trả đúng dữ liệu.
//
// Chỉ TÍNH lương (không duyệt/ghi sổ) — đúng phạm vi hẹp của ticket (chỉ xác nhận màn
// hình phiếu lương, không lặp lại test approve/post/pay đã có ở testPayrollPayment.js).

const BASE = 'http://localhost:3000/api/v1';
const TEST_YEAR = 2071 + (Date.now() % 8);
const TEST_MONTH = (Date.now() % 12) + 1;
const TEST_PERIOD = `${TEST_YEAR}${String(TEST_MONTH).padStart(2, '0')}`;
const STD_WORKDAYS = 22;
const SALARY = 8000000;
const ALLOWANCE = 500000;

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
  console.log('PAY-SLIP-T01 — Phiếu lương (danh sách + chi tiết) — TEST');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  console.log(`[Setup] period test = ${TEST_PERIOD}`);
  const empCode = `TESTSLIP${Date.now().toString().slice(-8)}`;
  const imp = await api(headers, '/hr/employees/import', {
    method: 'POST',
    body: JSON.stringify({
      rows: [{ emp_code: empCode, full_name: 'Test PAY-SLIP-T01', labor_type: 'DIRECT',
        salary: String(SALARY), allowance: String(ALLOWANCE), tk_cp: '62211', dept_code: 'MAY1' }],
    }),
  });
  assert('Tạo nhân viên test thành công', imp.status === 200 && imp.body.data.success === 1);
  const empId = imp.body.data.results[0].id;

  const attImp = await api(headers, '/hr/attendance/import', {
    method: 'POST',
    body: JSON.stringify({ period: TEST_PERIOD, rows: [{ emp_code: empCode, code: 'X', qty: STD_WORKDAYS }] }),
  });
  assert('Nhập bảng công thành công', attImp.status === 200 && attImp.body.data.success === 1);

  const compute = await api(headers, '/payroll/runs/compute', {
    method: 'POST', body: JSON.stringify({ period: TEST_PERIOD, branch: 'CTY', std_workdays: STD_WORKDAYS }),
  });
  assert('Tính lương kỳ test thành công', compute.status === 200);
  const runId = compute.body.data.runId;
  const expectedEarning = SALARY + ALLOWANCE; // đủ công chuẩn -> LUONG_TG=SALARY, PC_CD=ALLOWANCE

  console.log('[Danh sách phiếu lương — GET /payroll/slips]');
  const emptyPeriodList = await api(headers, `/payroll/slips?period=999912`);
  assert('Kỳ không tồn tại -> danh sách rỗng (không lỗi)', emptyPeriodList.status === 200 && Array.isArray(emptyPeriodList.body.data) && emptyPeriodList.body.data.length === 0);

  const listByPeriod = await api(headers, `/payroll/slips?period=${TEST_PERIOD}`);
  assert('Danh sách theo kỳ trả về 200', listByPeriod.status === 200);
  const row = (listByPeriod.body.data || []).find((r) => r.emp_code.trim() === empCode);
  assert('Nhân viên test xuất hiện trong danh sách phiếu lương', !!row);
  if (row) {
    assert(`total_earning đúng = ${expectedEarning}`, Math.abs(parseFloat(row.total_earning) - expectedEarning) < 0.01);
    assert('total_deduction = 0 (không có khấu trừ)', parseFloat(row.total_deduction) === 0);
    assert(`net_pay đúng = ${expectedEarning}`, Math.abs(parseFloat(row.net_pay) - expectedEarning) < 0.01);
    assert('run_status = 0 (nháp, chưa duyệt/ghi sổ)', String(row.run_status) === '0');
    assert('run_id khớp kỳ vừa tính', row.run_id === runId);
    assert('dept_code truyền qua đúng', row.dept_code && row.dept_code.trim() === 'MAY1');
  }

  const listByEmp = await api(headers, `/payroll/slips?employee_id=${encodeURIComponent(empCode)}`);
  assert('Lọc theo mã nhân viên trả đúng 1 dòng', listByEmp.status === 200 && listByEmp.body.data.length === 1);

  console.log('[Chi tiết phiếu lương — GET /payroll/slips/:runId/:empId]');
  const detail = await api(headers, `/payroll/slips/${runId}/${empId}`);
  assert('Chi tiết trả về 200', detail.status === 200);
  const d = detail.body.data;
  if (d) {
    assert('emp.emp_code đúng', d.emp.emp_code.trim() === empCode);
    assert(`emp.period đúng = ${TEST_PERIOD}`, String(d.emp.period) === TEST_PERIOD);
    assert(`emp.std_workdays đúng = ${STD_WORKDAYS}`, parseFloat(d.emp.std_workdays) === STD_WORKDAYS);
    assert('Có đúng 2 dòng thu nhập (LUONG_TG + PC_CD)', d.earnings.length === 2);
    assert('Không có dòng khấu trừ', d.deductions.length === 0);
    const luongLine = d.earnings.find((l) => l.comp_code === 'LUONG_TG');
    assert(`LUONG_TG = ${SALARY}`, !!luongLine && Math.abs(parseFloat(luongLine.amount) - SALARY) < 0.01);
    assert('LUONG_TG có trace công thức đúng (chứa biến NGAY_CONG)', !!luongLine?.trace && luongLine.trace.includes('NGAY_CONG'));
    const pcLine = d.earnings.find((l) => l.comp_code === 'PC_CD');
    assert(`PC_CD = ${ALLOWANCE}`, !!pcLine && Math.abs(parseFloat(pcLine.amount) - ALLOWANCE) < 0.01);
    assert(`totalEarning đúng = ${expectedEarning}`, Math.abs(d.totalEarning - expectedEarning) < 0.01);
    assert('totalDeduction = 0', d.totalDeduction === 0);
    assert(`netPay đúng = ${expectedEarning}`, Math.abs(d.netPay - expectedEarning) < 0.01);
  }

  console.log('[Edge case: run/emp không khớp]');
  const notFound = await api(headers, `/payroll/slips/${runId}/999999999`);
  assert('emp_id không tồn tại trong run -> lỗi rõ ràng (400)', notFound.status === 400 && /không tìm thấy/i.test(notFound.body.error?.message || ''));

  console.log('[Permission]');
  const loginTreasurer = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
  });
  const treasurerData = await loginTreasurer.json();
  if (treasurerData.success) {
    const tHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
    const forbidden = await api(tHeaders, `/payroll/slips?period=${TEST_PERIOD}`);
    if (forbidden.status === 403) {
      assert('treasurer (không có payroll.view) bị 403 khi xem phiếu lương', true);
    } else {
      console.log(`  (Bỏ qua — treasurer có quyền payroll.view (status ${forbidden.status}), không phải lỗi)`);
    }
  } else {
    console.log('  (Bỏ qua kiểm tra 403 — không đăng nhập được thuquy)');
  }

  console.log('[Cleanup]');
  await api(headers, `/hr/employees/${empId}/status`, { method: 'PUT', body: JSON.stringify({ status: '0' }) });
  console.log('  Đã đưa nhân viên test về status=0 (nghỉ) — kỳ lương giữ nguyên làm bằng chứng đã có dữ liệu thật (đúng quy ước dự án, cùng cách testPayrollPayment.js/testPayrollAdjustment.js đã làm).');

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ PAY-SLIP-T01 TEST PASSED.');
  process.exit(0);
}

runTest();
