// testPayrollMonthlyReport.js — PAY-REPORT-T01: Báo cáo lương/BHXH tháng
// Kịch bản: không token -> 401; sai định dạng period -> 400; kỳ có dữ liệu thật
// (202606, dữ liệu sẵn có từ PAY-ADJ-T01) trả về đúng cấu trúc + tổng khớp giữa
// payrollByDept và totals; nhân viên không có dept_code gộp vào nhóm "(Chưa phân
// bộ phận)" thay vì bị rơi mất khỏi báo cáo.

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
  console.log('PAY-REPORT-T01 — Báo cáo lương/BHXH tháng — TEST');
  console.log('==================================================');

  const noToken = await fetch(`${BASE}/payroll/monthly-report?period=202606`);
  assert('Không token -> 401', noToken.status === 401);

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  const badFormat = await api(headers, '/payroll/monthly-report?period=2026');
  assert('Sai định dạng period (không đủ 6 số) -> 400', badFormat.status === 400);

  const noPeriod = await api(headers, '/payroll/monthly-report');
  assert('Thiếu period -> 400', noPeriod.status === 400);

  const res = await api(headers, '/payroll/monthly-report?period=202606');
  assert('Kỳ có dữ liệu thật trả về 200', res.status === 200);
  const d = res.body.data;
  assert('Có payrollByDept', Array.isArray(d.payrollByDept) && d.payrollByDept.length > 0);
  assert('Có nhóm "(Chưa phân bộ phận)" cho NV975256C (dept_code NULL) — không bị rơi mất', d.payrollByDept.some((r) => r.dept_code === '(Chưa phân bộ phận)'));
  assert('Có nhóm VP và KD', d.payrollByDept.some((r) => r.dept_code === 'VP') && d.payrollByDept.some((r) => r.dept_code === 'KD'));

  const sumEarningByDept = d.payrollByDept.reduce((s, r) => s + parseFloat(r.total_earning || 0), 0);
  assert('Tổng thu nhập theo bộ phận khớp totals.total_earning', Math.abs(sumEarningByDept - d.totals.total_earning) < 0.01);

  const vp = d.payrollByDept.find((r) => r.dept_code === 'VP');
  assert('Bộ phận VP có đúng 1 lao động (NV975256A)', vp && vp.emp_count === 1);
  assert('Bộ phận VP tổng thu nhập = 13,000,000 + 520,000 + 937,500 = 14,457,500', vp && Math.abs(parseFloat(vp.total_earning) - 14457500) < 0.01);

  assert('totals.net_pay = total_earning - total_deduction', Math.abs(d.totals.net_pay - (d.totals.total_earning - d.totals.total_deduction)) < 0.01);
  assert('status.payroll_runs >= 1 (đã có kỳ chạy)', d.status.payroll_runs >= 1);
  assert('Có insuranceByType (mảng, có thể rỗng nếu chưa chạy BHXH)', Array.isArray(d.insuranceByType));

  const emptyPeriod = await api(headers, '/payroll/monthly-report?period=209912');
  assert('Kỳ không có dữ liệu vẫn trả 200 với mảng rỗng (không lỗi 500)', emptyPeriod.status === 200 && emptyPeriod.body.data.payrollByDept.length === 0);

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ PAY-REPORT-T01 TEST PASSED.');
  process.exit(0);
}

runTest();
