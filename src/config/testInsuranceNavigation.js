// ============================================================
// Test Navigation — BHXH & Công đoàn (NAV-T02: 4 màn hình tách riêng)
// Kiểm tra 4 menu id ins-* có route/mode/featureKey riêng biệt, không còn
// gộp về 1 view không tham số dùng chung như trước (lỗi gốc đã xác nhận).
// Chạy: node src/config/testInsuranceNavigation.js
// ============================================================
import { NAVIGATION_REGISTRY, FEATURE_REGISTRY, getFeatureStatus } from '../../public/navigationConfig.js';

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

console.log('=== Test Insurance (BHXH & Công đoàn) Navigation — 4 màn hình ===\n');

const EXPECTED = {
  'ins-rate':      { route: '/insurance/rate',      mode: 'rate',      status: 'done' },
  'ins-run':       { route: '/insurance/run',       mode: 'run',       status: 'done' },
  'ins-reconcile': { route: '/insurance/reconcile', mode: 'reconcile', status: 'done' },
  'ins-post':      { route: '/insurance/post',      mode: 'post',      status: 'done' },
};
const ids = Object.keys(EXPECTED);

for (const id of ids) {
  const entry = NAVIGATION_REGISTRY[id];
  const exp = EXPECTED[id];
  assert(`${id}: entry tồn tại trong NAVIGATION_REGISTRY`, !!entry);
  if (!entry) continue;
  assert(`${id}: route = "${exp.route}" (got "${entry.route}")`, entry.route === exp.route);
  assert(`${id}: view = "insurance"`, entry.view === 'insurance');
  assert(`${id}: mode = "${exp.mode}" (got "${entry.mode}")`, entry.mode === exp.mode);
  assert(`${id}: featureKey = chính id (${entry.featureKey})`, entry.featureKey === id);
  assert(`${id}: FEATURE_REGISTRY status = "${exp.status}" (got "${getFeatureStatus(id)}")`, getFeatureStatus(id) === exp.status);
}

// 4 mode khác nhau từng đôi một — lỗi gốc NAV-T02: mode luôn null trước khi sửa.
const modes = ids.map((id) => NAVIGATION_REGISTRY[id].mode);
assert(`4 mode khác nhau từng đôi một (${modes.join(', ')})`, new Set(modes).size === modes.length);
assert('Không mode nào là null (trước khi sửa cả 4 đều null)', modes.every((m) => m !== null && m !== undefined));

// 4 route khác nhau từng đôi một
const routes = ids.map((id) => NAVIGATION_REGISTRY[id].route);
assert('4 route khác nhau từng đôi một', new Set(routes).size === routes.length);

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
else console.log('Tất cả test Insurance Navigation PASSED.');
