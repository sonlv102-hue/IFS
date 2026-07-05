// ============================================================
// Test Navigation — Công cụ dụng cụ / CCDC (8 màn hình tách riêng)
// Cùng lỗi gốc và cùng cách sửa như Tài sản cố định (dùng chung
// renderSubledgerView) — mở rộng phạm vi sửa sang CCDC theo quyết định
// của người phụ trách dự án (xem plan phiên làm việc).
// Chạy: node src/config/testCcdcNavigation.js
// ============================================================
import { NAVIGATION_REGISTRY, FEATURE_REGISTRY, getFeatureStatus } from '../../public/navigationConfig.js';

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

console.log('=== Test CCDC Navigation — 8 màn hình ===\n');

const EXPECTED = {
  'tool-list':         { route: '/tools/master',              mode: 'master',              status: 'done' },
  'tool-opening':      { route: '/tools/opening-balances',    mode: 'opening-balances',    status: 'partial' },
  'tool-allocate':     { route: '/tools/allocation-posting',  mode: 'allocation-posting',  status: 'done' },
  'tool-alloc-table':  { route: '/tools/allocation-schedule', mode: 'allocation-schedule', status: 'done' },
  'tool-transfer':     { route: '/tools/transfer-suspension', mode: 'transfer-suspension', status: 'partial' },
  'tool-broken':       { route: '/tools/broken-lost',         mode: 'broken-lost',         status: 'partial' },
  'tool-disposal':     { route: '/tools/disposal',            mode: 'disposal',            status: 'partial' },
  'tool-reconcile':    { route: '/tools/reconciliation',      mode: 'reconciliation',      status: 'done' },
};
const ids = Object.keys(EXPECTED);

for (const id of ids) {
  const entry = NAVIGATION_REGISTRY[id];
  const exp = EXPECTED[id];
  assert(`${id}: entry tồn tại trong NAVIGATION_REGISTRY`, !!entry);
  if (!entry) continue;
  assert(`${id}: route = "${exp.route}" (got "${entry.route}")`, entry.route === exp.route);
  assert(`${id}: view = "ccdc"`, entry.view === 'ccdc');
  assert(`${id}: mode = "${exp.mode}" (got "${entry.mode}")`, entry.mode === exp.mode);
  assert(`${id}: featureKey = chính id (${entry.featureKey})`, entry.featureKey === id);
  assert(`${id}: FEATURE_REGISTRY status = "${exp.status}" (got "${getFeatureStatus(id)}")`, getFeatureStatus(id) === exp.status);
}

const modes = ids.map((id) => NAVIGATION_REGISTRY[id].mode);
assert(`8 mode khác nhau từng đôi một (${modes.join(', ')})`, new Set(modes).size === modes.length);

const routes = ids.map((id) => NAVIGATION_REGISTRY[id].route);
assert('8 route khác nhau từng đôi một', new Set(routes).size === routes.length);

const doneCount = ids.filter((id) => getFeatureStatus(id) === 'done').length;
const partialCount = ids.filter((id) => getFeatureStatus(id) === 'partial').length;
assert(`Đúng 4 màn hình 'done' (got ${doneCount})`, doneCount === 4);
assert(`Đúng 4 màn hình 'partial' (got ${partialCount})`, partialCount === 4);

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
else console.log('Tất cả test CCDC Navigation PASSED.');
