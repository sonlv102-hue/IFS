// ============================================================
// Test NAV-T04 — 4 view loader khai báo sai scope (đã sửa)
// Kiểm tra cấu trúc: registry entry, feature status, và cờ môi trường
// SHOW_DEVELOPMENT_FEATURES. Phần hành vi trình duyệt thật (click không
// crash, URL đổi đúng, F5, Back/Forward, empty/error state, console error)
// đã kiểm chứng bằng Playwright thật trong phiên sửa — xem
// docs/project-audit/acceptance/NAV-T04-VIEW-SCOPE-FIX.md mục "Test đã chạy".
// Chạy: node src/config/testNavT04ViewLoaders.js
// ============================================================
import {
  NAVIGATION_REGISTRY, getFeatureStatus, isMenuVisible, SHOW_DEVELOPMENT_FEATURES,
} from '../../public/navigationConfig.js';

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

console.log('=== Test NAV-T04 — View loader scope fix ===\n');

const TARGET_IDS = ['pending-vouchers', 'unposted-vouchers', 'payroll-adjustment', 'payroll-slip'];
const EXPECTED_ROUTE = {
  'pending-vouchers': '/overview/pending-vouchers',
  'unposted-vouchers': '/overview/unposted-vouchers',
  'payroll-adjustment': '/payroll/payroll-adjustment',
  'payroll-slip': '/payroll/payroll-slip',
};
const EXPECTED_VIEW = {
  'pending-vouchers': 'pending-vouchers',
  'unposted-vouchers': 'unposted-vouchers',
  'payroll-adjustment': 'payroll-adjustment',
  'payroll-slip': 'payroll-slip',
};
const EXPECTED_STATUS = {
  'pending-vouchers': 'done',
  'unposted-vouchers': 'done',
  // payroll-adjustment nâng lên 'done' sau PAY-ADJ-T01 (2026-07-07) — xác nhận
  // luồng CRUD hoạt động đúng đầu-cuối với nhân viên status='1' thật, xem
  // testPayrollAdjustment.js. Không vi phạm rule "không đánh DONE chỉ vì mở
  // được" của NAV-T04 vì đây là xác nhận MỚI, độc lập, bằng dữ liệu thật.
  'payroll-adjustment': 'done',
  // payroll-slip nâng lên 'done' sau PAY-SLIP-T01 (2026-07-09) — cùng lý do:
  // xác nhận danh sách/chi tiết/in với dữ liệu THẬT (nhân viên + bảng công +
  // kỳ lương tính qua computeRun()), không chỉ "màn hình mở được rỗng" như
  // trước. Xem testPayrollSlip.js + docs/project-audit/acceptance/PAY-SLIP-T01.md.
  'payroll-slip': 'done',
};

// 1. Mỗi menu id đích có entry hợp lệ trong NAVIGATION_REGISTRY (loader registered)
for (const id of TARGET_IDS) {
  const entry = NAVIGATION_REGISTRY[id];
  assert(`${id}: entry tồn tại trong NAVIGATION_REGISTRY`, !!entry);
  if (!entry) continue;
  assert(`${id}: route = "${EXPECTED_ROUTE[id]}" (got "${entry.route}")`, entry.route === EXPECTED_ROUTE[id]);
  assert(`${id}: view = "${EXPECTED_VIEW[id]}" (got "${entry.view}")`, entry.view === EXPECTED_VIEW[id]);
}

// 2. Feature status chính xác — không đánh 'done' chỉ vì màn hình mở được
for (const id of TARGET_IDS) {
  assert(`${id}: FEATURE_REGISTRY status = "${EXPECTED_STATUS[id]}" (got "${getFeatureStatus(id)}")`,
    getFeatureStatus(id) === EXPECTED_STATUS[id]);
}

// 3. 4 route khác nhau từng đôi một (không còn dùng chung 1 URL)
const routes = TARGET_IDS.map((id) => NAVIGATION_REGISTRY[id].route);
assert('4 route khác nhau từng đôi một', new Set(routes).size === 4);

// 4. IFS-TT99-AUDIT-T01 (2026-07-09): SHOW_DEVELOPMENT_FEATURES đổi mặc định
// thành false — không được để menu 'todo' hiện kèm "Sắp có" trong hệ thống
// chính (yêu cầu người phụ trách). Xem docs/project-audit/ifs-tt99-status-audit.md.
assert('SHOW_DEVELOPMENT_FEATURES mặc định = false (IFS-TT99-AUDIT-T01 — ẩn menu todo)', SHOW_DEVELOPMENT_FEATURES === false);

// 5. isMenuVisible: done/partial luôn hiển thị bất kể cờ (chỉ 'todo' bị cờ chi phối)
for (const id of TARGET_IDS) {
  assert(`${id}: isMenuVisible() = true (done, không phụ thuộc cờ)`, isMenuVisible(id) === true);
}

// 6. payroll-slip/ar-invoice nay 'done' là do PAY-SLIP-T01/SALES-INV-T01 xác nhận
//    MỚI bằng dữ liệu thật + Playwright (2026-07-09), không phải vì NAV-T04 tự
//    động nâng lên — rule "không đánh DONE chỉ vì mở được" của NAV-T04 vẫn giữ
//    nguyên, chỉ không còn áp dụng cho 2 mục này nữa (đã có xác nhận riêng).
//    Dùng exception-center (Automation Batch A/B — chưa kiểm chứng Playwright)
//    làm ví dụ còn giữ 'partial' hợp lệ để đối chứng rule này vẫn hoạt động.
assert("exception-center KHÔNG phải 'done' (chưa kiểm chứng Playwright)", getFeatureStatus('exception-center') !== 'done');

// 7. IFS-TT99-AUDIT-T01: chỉ 'todo' (placeholder thuần) bị ẩn khi flag=false —
// 'partial' (đã có UI + dữ liệu thật, tự nhãn "Đang hoàn thiện") KHÔNG còn bị
// cờ này chi phối, luôn hiển thị bất kể flag (tham số override thứ 2).
assert("exception-center (partial) VẪN hiện khi flag=false (đã có nội dung thật)", isMenuVisible('exception-center', false) === true);
assert("1 menu todo bất kỳ ('opening-balance') ẩn khi flag=false", isMenuVisible('opening-balance', false) === false);
// 'done' (pending-vouchers/unposted-vouchers/payroll-adjustment/payroll-slip) KHÔNG bao giờ bị ẩn bởi cờ này
assert("pending-vouchers (done) vẫn hiện khi flag=false", isMenuVisible('pending-vouchers', false) === true);
assert("unposted-vouchers (done) vẫn hiện khi flag=false", isMenuVisible('unposted-vouchers', false) === true);
assert("payroll-adjustment (done, PAY-ADJ-T01) vẫn hiện khi flag=false", isMenuVisible('payroll-adjustment', false) === true);
assert("payroll-slip (done, PAY-SLIP-T01) vẫn hiện khi flag=false", isMenuVisible('payroll-slip', false) === true);

// 8. Menu vẫn hiển thị khi flag=true (đối chứng với mục 7 — 'todo' cũng hiện lại)
assert("payroll-adjustment hiện khi flag=true", isMenuVisible('payroll-adjustment', true) === true);
assert("payroll-slip hiện khi flag=true", isMenuVisible('payroll-slip', true) === true);
assert("opening-balance (todo) hiện khi flag=true", isMenuVisible('opening-balance', true) === true);

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
else console.log('Tất cả test NAV-T04 PASSED.');
