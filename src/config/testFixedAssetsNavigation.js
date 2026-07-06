// ============================================================
// Test Navigation — Tài sản cố định (7 màn hình tách riêng)
// Kiểm tra 7 menu id fa-* có route/mode/featureKey riêng biệt, không còn
// gộp về 1 view/tabTarget dùng chung như trước (lỗi gốc đã xác nhận).
// Chạy: node src/config/testFixedAssetsNavigation.js
// ============================================================
import { NAVIGATION_REGISTRY, FEATURE_REGISTRY, getFeatureStatus } from '../../public/navigationConfig.js';

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

console.log('=== Test Fixed Assets (TSCĐ) Navigation — 7 màn hình ===\n');

const EXPECTED = {
  'fa-list':           { route: '/fixed-assets/master',               mode: 'master',                status: 'done' },
  'fa-opening':        { route: '/fixed-assets/opening-balances',     mode: 'opening-balances',       status: 'done' },
  'fa-depreciation':   { route: '/fixed-assets/depreciation-posting', mode: 'depreciation-posting',   status: 'done' },
  'fa-schedule':       { route: '/fixed-assets/depreciation-schedule',mode: 'depreciation-schedule',  status: 'done' },
  'fa-transfer':       { route: '/fixed-assets/transfer-suspension',  mode: 'transfer-suspension',    status: 'done' },
  'fa-disposal':       { route: '/fixed-assets/disposal',             mode: 'disposal',               status: 'partial' },
  'fa-reconcile':      { route: '/fixed-assets/reconciliation',       mode: 'reconciliation',         status: 'done' },
};
const ids = Object.keys(EXPECTED);

for (const id of ids) {
  const entry = NAVIGATION_REGISTRY[id];
  const exp = EXPECTED[id];
  assert(`${id}: entry tồn tại trong NAVIGATION_REGISTRY`, !!entry);
  if (!entry) continue;
  assert(`${id}: route = "${exp.route}" (got "${entry.route}")`, entry.route === exp.route);
  assert(`${id}: view = "fa"`, entry.view === 'fa');
  assert(`${id}: mode = "${exp.mode}" (got "${entry.mode}")`, entry.mode === exp.mode);
  assert(`${id}: featureKey = chính id (${entry.featureKey})`, entry.featureKey === id);
  assert(`${id}: FEATURE_REGISTRY status = "${exp.status}" (got "${getFeatureStatus(id)}")`, getFeatureStatus(id) === exp.status);
}

// Không menu id nào rơi về mode mặc định 'master' khi thực chất khác nhau —
// tức là 7 mode phải khác nhau từng đôi một.
const modes = ids.map((id) => NAVIGATION_REGISTRY[id].mode);
assert(`7 mode khác nhau từng đôi một (${modes.join(', ')})`, new Set(modes).size === modes.length);

// 7 route khác nhau từng đôi một (không còn cùng 1 URL cho 7 chức năng)
const routes = ids.map((id) => NAVIGATION_REGISTRY[id].route);
assert('7 route khác nhau từng đôi một', new Set(routes).size === routes.length);

// Đúng 6 màn hình 'done' (list/khấu hao/bảng/đối chiếu/opening/transfer đã có API đầy đủ,
// kể cả lịch sử) và 1 màn hình 'partial' (disposal — thiếu ô giá bán/chi phí thanh lý, NAV-T06)
const doneCount = ids.filter((id) => getFeatureStatus(id) === 'done').length;
const partialCount = ids.filter((id) => getFeatureStatus(id) === 'partial').length;
assert(`Đúng 6 màn hình 'done' (got ${doneCount})`, doneCount === 6);
assert(`Đúng 1 màn hình 'partial' (got ${partialCount})`, partialCount === 1);

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
else console.log('Tất cả test Fixed Assets Navigation PASSED.');
