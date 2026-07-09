// testReportDisclosures.js — RPT-B05-T01: Thuyết minh BCTC (B09-DN, TT99/2025)
// Kịch bản: không token -> 401; danh sách trả đủ 9 phần chuẩn kèm guidance_text;
// lưu nội dung (tạo mới) -> đọc lại đúng; lưu lần 2 (cập nhật, không tạo dòng
// mới - upsert đúng); người không có reports.manage bị 403 khi lưu; bảng phụ
// tăng giảm TSCĐ trả về đúng cấu trúc số.
// Dùng periodType riêng cho mỗi lần chạy test (không phải 'annual' thật) để
// không đụng dữ liệu thật và để test chạy lại nhiều lần không bị vướng dữ liệu
// còn sót từ lần chạy trước (UNIQUE theo section_id+period_year+period_type).

const BASE = 'http://localhost:3000/api/v1';
const PERIOD_TYPE = `t${Date.now().toString().slice(-10)}`;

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
  console.log('RPT-B05-T01 — Thuyết minh BCTC (B09-DN) — TEST');
  console.log('==================================================');

  const noToken = await fetch(`${BASE}/report-disclosures?periodYear=2026&periodType=${PERIOD_TYPE}`);
  assert('Không token -> 401', noToken.status === 401);

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  const list = await api(headers, `/report-disclosures?periodYear=2026&periodType=${PERIOD_TYPE}`);
  assert('GET list trả về 200', list.status === 200);
  assert('Đủ 9 phần chuẩn (I,II,III,IV,V,VII,VIII,IX,X)', list.body.data.length === 9);
  assert('Có section_code=I với guidance_text không rỗng', list.body.data.some((s) => s.section_code === 'I' && s.guidance_text && s.guidance_text.length > 10));
  assert('Đúng thứ tự display_order tăng dần', list.body.data.every((s, i, arr) => i === 0 || arr[i - 1].display_order < s.display_order));
  assert('Chưa nhập gì (periodType mới) thì content=null, entry_id=null', list.body.data.every((s) => s.content === null && s.entry_id === null));

  const sectionII = list.body.data.find((s) => s.section_code === 'II');
  const testContent = `Test RPT-B05-T01 — ${Date.now()}`;

  const save1 = await api(headers, `/report-disclosures/${sectionII.section_id}`, {
    method: 'PUT', body: JSON.stringify({ periodYear: 2026, periodType: PERIOD_TYPE, content: testContent }),
  });
  assert('Lưu nội dung lần 1 (tạo mới) thành công', save1.status === 200 && save1.body.data.created === true);

  const detail1 = await api(headers, `/report-disclosures/${sectionII.section_id}?periodYear=2026&periodType=${PERIOD_TYPE}`);
  assert('Đọc lại đúng nội dung vừa lưu', detail1.body.data.content === testContent);

  const testContent2 = `${testContent} (updated)`;
  const save2 = await api(headers, `/report-disclosures/${sectionII.section_id}`, {
    method: 'PUT', body: JSON.stringify({ periodYear: 2026, periodType: PERIOD_TYPE, content: testContent2 }),
  });
  assert('Lưu lần 2 (cập nhật, không tạo dòng mới)', save2.status === 200 && save2.body.data.created === false && save2.body.data.id === save1.body.data.id);

  const detail2 = await api(headers, `/report-disclosures/${sectionII.section_id}?periodYear=2026&periodType=${PERIOD_TYPE}`);
  assert('Đọc lại đúng nội dung đã cập nhật', detail2.body.data.content === testContent2);

  const listAfter = await api(headers, `/report-disclosures?periodYear=2026&periodType=${PERIOD_TYPE}`);
  const countWithContent = listAfter.body.data.filter((s) => s.content !== null).length;
  assert('Danh sách phản ánh đúng 1 phần đã có nội dung', countWithContent === 1);

  const faSummary = await api(headers, '/report-disclosures/fa-movement-summary?periodYear=2026');
  assert('Bảng phụ tăng giảm TSCĐ trả về 200', faSummary.status === 200);
  assert('Bảng phụ có đủ trường số', ['opening_cost', 'additions', 'disposals_cost', 'disposal_proceeds', 'disposal_cost_total'].every((k) => faSummary.body.data[k] !== undefined));

  const loginTreasurer = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
  });
  const treasurerData = await loginTreasurer.json();
  if (treasurerData.success) {
    const tHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
    const forbidden = await api(tHeaders, `/report-disclosures/${sectionII.section_id}`, {
      method: 'PUT', body: JSON.stringify({ periodYear: 2026, periodType: PERIOD_TYPE, content: 'should not save' }),
    });
    assert('treasurer (không có reports.manage) bị 403 khi lưu', forbidden.status === 403);
    const viewForbidden = await api(tHeaders, `/report-disclosures?periodYear=2026&periodType=${PERIOD_TYPE}`);
    assert('treasurer (không có reports.view) bị 403 khi xem danh sách', viewForbidden.status === 403);
  } else {
    console.log('  (Bỏ qua kiểm tra 403 — không đăng nhập được thuquy: ' + treasurerData.error?.message + ')');
  }

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ RPT-B05-T01 TEST PASSED.');
  process.exit(0);
}

runTest();
