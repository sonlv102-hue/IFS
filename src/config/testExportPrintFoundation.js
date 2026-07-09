// testExportPrintFoundation.js — IFS-G1-EXPORT-PRINT-FOUNDATION-T01
//
// Xác nhận hạ tầng export/in dùng chung không làm hồi quy hành vi cũ, và phiếu lương
// giờ có route in backend nhất quán với các chứng từ khác:
// 1. Export Excel (FS/TB) vẫn trả về đúng content-type/filename sau khi dùng
//    sendExcelWorkbook() dùng chung.
// 2. In PK1 vẫn trả HTML đúng nội dung sau khi đổi sang renderPrintShell().
// 3. In UNC vẫn trả HTML đúng nội dung sau khi printUnc() bỏ code trùng lặp.
// 4. Phiếu lương có route in mới /print/payslip/:runId/:empId — đúng quyền
//    payroll.view, đúng nội dung, 404 khi không tìm thấy.

import { poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';
let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('    OK: ' + msg); passed++; }
  else { console.error('    FAIL: ' + msg); failed++; }
}
async function api(headers, path) {
  const res = await fetch(`${BASE}${path}`, { headers });
  const text = await res.text();
  return { status: res.status, text, headers: res.headers };
}
async function login(username, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
  return { Authorization: `Bearer ${body.data.token}` };
}

async function runTest() {
  console.log('==================================================');
  console.log('IFS-G1-EXPORT-PRINT-FOUNDATION-T01 — TEST');
  console.log('==================================================');

  const ADMIN = await login('admin', 'admin123');
  const TREASURER = await login('thuquy', 'thuquy123');

  console.log('[1] Excel export vẫn hoạt động đúng sau khi dùng sendExcelWorkbook()...');
  const fs = await api(ADMIN, '/export/fs?report=B01&date=2026-12-31');
  assert(fs.status === 200, `export B01 trả về 200 (got ${fs.status})`);
  assert(
    fs.headers.get('content-type')?.includes('spreadsheetml'),
    `export B01 content-type là Excel (got ${fs.headers.get('content-type')})`
  );
  assert(
    (fs.headers.get('content-disposition') || '').includes('.xlsx'),
    'export B01 Content-Disposition có tên file .xlsx'
  );

  const tb = await api(ADMIN, '/export/tb?fromDate=2026-01-01&toDate=2026-12-31');
  assert(tb.status === 200, `export TB trả về 200 (got ${tb.status})`);
  assert(
    (tb.headers.get('content-disposition') || '').includes('CDPS_'),
    'export TB Content-Disposition có tên file CDPS_*'
  );

  console.log('[2] In PK1 vẫn đúng nội dung sau khi dùng renderPrintShell()...');
  const pk1List = await (await fetch(`${BASE}/vouchers/PK1?limit=1`, { headers: ADMIN })).json();
  const pk1Id = pk1List.data?.items?.[0]?.stt_rec;
  if (pk1Id) {
    const printPk1 = await api(ADMIN, `/print/PK1/${pk1Id}`);
    assert(printPk1.status === 200, `in PK1 trả về 200 (got ${printPk1.status})`);
    assert(printPk1.text.includes('PHIẾU KẾ TOÁN'), 'HTML in PK1 có tiêu đề "PHIẾU KẾ TOÁN"');
    assert(printPk1.text.includes('print-toolbar'), 'HTML in PK1 vẫn có toolbar (renderPrintShell dùng đúng khung)');
    assert(printPk1.text.includes(pk1Id), 'HTML in PK1 chứa đúng stt_rec');
  } else {
    console.warn('    ⚠ Không có PK1 nào để test — bỏ qua.');
  }

  console.log('[3] In UNC vẫn đúng nội dung sau khi bỏ code trùng lặp...');
  const uncList = await (await fetch(`${BASE}/unc?limit=1`, { headers: ADMIN })).json();
  const uncId = uncList.data?.items?.[0]?.id;
  if (uncId) {
    const printUncRes = await api(ADMIN, `/unc/${uncId}/print`);
    assert(printUncRes.status === 200, `in UNC trả về 200 (got ${printUncRes.status})`);
    assert(printUncRes.text.includes('ỦY NHIỆM CHI'), 'HTML in UNC có tiêu đề "ỦY NHIỆM CHI"');
    assert(printUncRes.text.includes('unc-grid'), 'HTML in UNC vẫn có CSS riêng (extraCss hoạt động đúng)');
  } else {
    console.warn('    ⚠ Không có UNC nào để test — bỏ qua.');
  }

  console.log('[4] Phiếu lương — route in mới /print/payslip/:runId/:empId...');
  const pool = await poolPromise;
  const slipRow = (await pool.request().query(
    'SELECT TOP 1 run_id, emp_id FROM pr_run_lines ORDER BY id DESC'
  )).recordset[0];
  const runId = slipRow?.run_id, empId = slipRow?.emp_id;
  if (runId && empId) {
    const printSlip = await api(ADMIN, `/print/payslip/${runId}/${empId}`);
    assert(printSlip.status === 200, `in phiếu lương trả về 200 (got ${printSlip.status})`);
    assert(printSlip.text.includes('PHIẾU LƯƠNG'), 'HTML in phiếu lương có tiêu đề "PHIẾU LƯƠNG"');
    assert(printSlip.text.includes('THỰC LĨNH'), 'HTML in phiếu lương có dòng THỰC LĨNH');
  } else {
    console.warn('    ⚠ Không tìm được run/emp thật để test in phiếu lương qua danh sách runs — thử id mẫu.');
  }
  const printSlip404 = await api(ADMIN, '/print/payslip/999999/999999');
  assert(printSlip404.status === 404, `in phiếu lương không tồn tại -> 404 (got ${printSlip404.status})`);

  console.log('[5] Phân quyền: treasurer (không có payroll.view) bị chặn in phiếu lương...');
  const printSlipNoPerm = await api(TREASURER, '/print/payslip/1/1');
  assert(printSlipNoPerm.status === 403, `treasurer bị chặn 403 (got ${printSlipNoPerm.status})`);
  const printSlipNoToken = await api({}, '/print/payslip/1/1');
  assert(printSlipNoToken.status === 401, `không token -> 401 (got ${printSlipNoToken.status})`);

  console.log('\n==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
  console.log('✅ ALL IFS-G1-EXPORT-PRINT-FOUNDATION-T01 TESTS PASSED');
  process.exit(0);
}

runTest().catch((e) => { console.error('LỖI:', e); process.exit(1); });
