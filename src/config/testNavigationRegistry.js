// ============================================================
// Test kiến trúc Navigation — toàn hệ thống (247 menu item)
// Import trực tiếp public/navigationConfig.js — nguồn cấu hình duy nhất,
// không copy tay như các test menu trước đây (testBankMenu.js).
// Chạy: node src/config/testNavigationRegistry.js
// ============================================================
import {
  MENU_CONFIG, NAVIGATION_REGISTRY, ROUTE_INDEX, FEATURE_REGISTRY,
  getFeatureStatus,
} from '../../public/navigationConfig.js';

// Các "view" đã có nhánh xử lý thật trong public/app.js (renderViewContent).
// Danh sách này phải khớp tay với các nhánh `tabId === '...'` trong app.js —
// nếu thêm view mới phải cập nhật cả hai chỗ.
const KNOWN_VIEWS = new Set([
  'dashboard', 'accounting-flow', 'reconcile-close', 'accounts', 'partners',
  'jv', 'cash', 'bank', 'trial-balance', 'cash-ledger', 'general-journal',
  'tt200', 'fa', 'ccdc', 'payroll', 'payroll-adjustment', 'payroll-slip',
  'insurance', 'users', 'audit-logs',
  'setup-currency', 'fx-revalue', 'closing-entries', 'setup-period',
  'setup-company', 'bank-accounts', 'bank-unc', 'reversal-history',
  'batch-post', 'pending-vouchers', 'unposted-vouchers', 'bctc-b02',
  'bctc-b03', 'ar-ledger', 'ap-ledger',
  'bank-statement-import', 'bank-reconcile', 'ar-invoice', 'ap-invoice', 'inv-cost-alloc', 'ar-discount', 'ar-quote', 'exception-center', 'rpt-notes',
  'payroll-report',
]);

let passed = 0;
let failed = 0;
function assert(label, condition) {
  if (condition) { passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

function leafGroupsOf(group) {
  if (group.children) return [group.children];
  if (group.subGroups) return group.subGroups.map((sg) => sg.children);
  return [];
}

function allLeafItems() {
  const items = [];
  for (const group of MENU_CONFIG) {
    for (const leaves of leafGroupsOf(group)) {
      for (const item of leaves) items.push({ ...item, groupId: group.id });
    }
  }
  return items;
}

console.log('=== Test Navigation Registry (toàn hệ thống) ===\n');

const items = allLeafItems();
console.log(`Tổng số menu item quét được: ${items.length}\n`);

// 1. Mọi menu id là duy nhất
const idCounts = {};
items.forEach((i) => { idCounts[i.id] = (idCounts[i.id] || 0) + 1; });
const dupIds = Object.entries(idCounts).filter(([, c]) => c > 1).map(([id]) => id);
assert(`Không có id trùng (tìm thấy: ${dupIds.join(', ') || 'không có'})`, dupIds.length === 0);

// 2. Mọi menu render được đều có navigation target (entry trong registry)
const missingEntry = items.filter((i) => !NAVIGATION_REGISTRY[i.id]);
assert(`Mọi menu id đều có entry trong NAVIGATION_REGISTRY (thiếu: ${missingEntry.map(i => i.id).join(', ') || 'không có'})`,
  missingEntry.length === 0);

// 3. Mọi navigation target đều có route, và route là duy nhất
const routeCounts = {};
Object.values(NAVIGATION_REGISTRY).forEach((e) => { routeCounts[e.route] = (routeCounts[e.route] || 0) + 1; });
const dupRoutes = Object.entries(routeCounts).filter(([, c]) => c > 1).map(([r]) => r);
assert('Mọi entry đều có route (string không rỗng)', Object.values(NAVIGATION_REGISTRY).every((e) => typeof e.route === 'string' && e.route.startsWith('/')));
assert(`Không có route trùng (tìm thấy: ${dupRoutes.join(', ') || 'không có'})`, dupRoutes.length === 0);
assert('ROUTE_INDEX ánh xạ ngược đủ 1-1 với NAVIGATION_REGISTRY', Object.keys(ROUTE_INDEX).length === Object.keys(NAVIGATION_REGISTRY).length);

// 4. Mọi route đều có "view" (component dispatch key)
assert('Mọi entry đều có view', Object.values(NAVIGATION_REGISTRY).every((e) => typeof e.view === 'string' && e.view.length > 0));

// 5. Không menu DONE/PARTIAL nào trỏ tới view không tồn tại trong dispatcher
const doneOrPartialIds = Object.entries(FEATURE_REGISTRY)
  .filter(([, status]) => status === 'done' || status === 'partial')
  .map(([id]) => id);
const brokenDispatch = doneOrPartialIds.filter((id) => {
  const entry = NAVIGATION_REGISTRY[id];
  return !entry || !KNOWN_VIEWS.has(entry.view);
});
assert(`Mọi menu 'done'/'partial' đều trỏ tới view có nhánh xử lý thật (lỗi: ${brokenDispatch.join(', ') || 'không có'})`,
  brokenDispatch.length === 0);

// 6. Mọi FEATURE_REGISTRY key đều khớp 1 menu id thật (không còn key "chết" như trước)
const realIds = new Set(items.map((i) => i.id));
const danglingFeatureKeys = Object.keys(FEATURE_REGISTRY).filter((k) => !realIds.has(k));
assert(`Không có FEATURE_REGISTRY key "chết" (không khớp id nào) (tìm thấy: ${danglingFeatureKeys.join(', ') || 'không có'})`,
  danglingFeatureKeys.length === 0);

// 7. 7 màn hình TSCĐ + 8 màn hình CCDC (đã tách route/mode riêng) phải KHÔNG
// còn ở trạng thái todo mặc định — các menu fa-*/tool-* khác (vd fa-count,
// tool-ledger...) chưa nằm trong phạm vi sửa lần này thì vẫn đúng là todo.
const FA_SCREEN_IDS = ['fa-list', 'fa-opening', 'fa-depreciation', 'fa-schedule', 'fa-transfer', 'fa-disposal', 'fa-reconcile'];
const CCDC_SCREEN_IDS = ['tool-list', 'tool-opening', 'tool-allocate', 'tool-alloc-table', 'tool-transfer', 'tool-broken', 'tool-disposal', 'tool-reconcile'];
const stillTodo = [...FA_SCREEN_IDS, ...CCDC_SCREEN_IDS].filter((id) => getFeatureStatus(id) === 'todo');
assert(`7 màn hình TSCĐ + 8 màn hình CCDC đều có trạng thái done/partial (còn todo: ${stillTodo.join(', ') || 'không có'})`,
  stillTodo.length === 0);

// 8. Mỗi group id là duy nhất (điều kiện tiên quyết để route /{group}/{id} không đụng nhau giữa các group)
const groupIds = MENU_CONFIG.map((g) => g.id);
assert('Mọi group id là duy nhất', new Set(groupIds).size === groupIds.length);

console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) {
  console.error('Một số test FAILED.');
  process.exit(1);
} else {
  console.log('Tất cả test navigation registry PASSED.');
}
