// ============================================================
// Test Navigation — Tiền lương (NAV-T01: 6 màn hình tách riêng)
// Kiểm tra 6 menu id payroll-* có route/mode/featureKey riêng biệt, không còn
// gộp về 1 view không tham số dùng chung như trước (lỗi gốc đã xác nhận).
// Chạy: node src/config/testPayrollNavigation.js
// ============================================================
import { NAVIGATION_REGISTRY, FEATURE_REGISTRY, getFeatureStatus } from '../../public/navigationConfig.js';

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

console.log('=== Test Payroll (Tiền lương) Navigation — 6 màn hình ===\n');

const EXPECTED = {
  'payroll-employees': { route: '/payroll/employees', mode: 'employees', status: 'done' },
  'payroll-import':    { route: '/payroll/import',    mode: 'import',    status: 'done' },
  'payroll-timesheet': { route: '/payroll/timesheet', mode: 'timesheet', status: 'done' },
  'payroll-calculate': { route: '/payroll/calculate', mode: 'calculate', status: 'done' },
  'payroll-sheet':     { route: '/payroll/sheet',     mode: 'sheet',     status: 'done' },
  'payroll-post':      { route: '/payroll/post',      mode: 'post',      status: 'done' },
};
const ids = Object.keys(EXPECTED);

for (const id of ids) {
  const entry = NAVIGATION_REGISTRY[id];
  const exp = EXPECTED[id];
  assert(`${id}: entry tồn tại trong NAVIGATION_REGISTRY`, !!entry);
  if (!entry) continue;
  assert(`${id}: route = "${exp.route}" (got "${entry.route}")`, entry.route === exp.route);
  assert(`${id}: view = "payroll"`, entry.view === 'payroll');
  assert(`${id}: mode = "${exp.mode}" (got "${entry.mode}")`, entry.mode === exp.mode);
  assert(`${id}: featureKey = chính id (${entry.featureKey})`, entry.featureKey === id);
  assert(`${id}: FEATURE_REGISTRY status = "${exp.status}" (got "${getFeatureStatus(id)}")`, getFeatureStatus(id) === exp.status);
}

// 6 mode khác nhau từng đôi một — không còn tình trạng cả 6 id cùng rơi vào 1 view
// không phân biệt (lỗi gốc NAV-T01: mode luôn null trước khi sửa).
const modes = ids.map((id) => NAVIGATION_REGISTRY[id].mode);
assert(`6 mode khác nhau từng đôi một (${modes.join(', ')})`, new Set(modes).size === modes.length);
assert('Không mode nào là null (trước khi sửa cả 6 đều null)', modes.every((m) => m !== null && m !== undefined));

// 6 route khác nhau từng đôi một
const routes = ids.map((id) => NAVIGATION_REGISTRY[id].route);
assert('6 route khác nhau từng đôi một', new Set(routes).size === routes.length);

// payroll-adjustment/payroll-slip (NAV-T04, đã tách trước đó qua VIEW_LOADERS)
// KHÔNG thuộc phạm vi NAV-T01 — không được lẫn vào danh sách 6 id trên.
assert('payroll-adjustment không nằm trong danh sách NAV-T01 (đã tách riêng ở NAV-T04)', !ids.includes('payroll-adjustment'));
assert('payroll-slip không nằm trong danh sách NAV-T01 (đã tách riêng ở NAV-T04)', !ids.includes('payroll-slip'));

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
else console.log('Tất cả test Payroll Navigation PASSED.');
