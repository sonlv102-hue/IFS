// ============================================================
// Test Menu Navigation — Phân hệ Ngân hàng
// Kiểm tra FEATURE_REGISTRY, badge, và placeholder behavior
// Chạy: node src/config/testBankMenu.js
// ============================================================

// Replicate logic from app.js (lines 545-581, 775-786) without browser
const FEATURE_REGISTRY = {
  'dashboard':        'done',
  'accounting-flow':  'done',
  'reconcile-close':  'done',
  'accounts':         'done',
  'partners':         'done',
  'jv':               'done',
  'cash':             'done',
  'bank':             'done',
  'trial-balance':    'done',
  'cash-ledger':      'done',
  'general-journal':  'done',
  'tt200':            'done',
  'fa':               'done',
  'ccdc':             'done',
  'payroll':          'done',
  'insurance':        'done',
  'users':            'done',
  'audit-logs':       'done',
  'setup-currency':   'done',
  'fx-revalue':       'done',
  'closing-entries':  'done',
  'setup-period':     'done',
  'setup-company':    'done',
  'bank-accounts':    'done',  // BK-T03 PASS — src/config/testBankAccounts.js
  'bank-unc':         'done',  // BK-T04 PASS — src/config/testBankUncWorkflow.js
};

function getFeatureStatus(key) {
  return FEATURE_REGISTRY[key] || 'todo';
}

function isFeatureUsable(item) {
  const status = getFeatureStatus(item.tabTarget || item.id);
  return status === 'done' || status === 'partial';
}

function getStatusBadge(status) {
  return {
    partial:  'Đang hoàn thiện',
    todo:     'Sắp có',
    broken:   'Tạm khóa',
    disabled: 'Tạm khóa',
  }[status] || null;
}

// Bank menu items (from app.js lines 209-225)
const bankMenuItems = [
  { id: 'bank-credit',          label: 'Báo Có',                       tabTarget: 'bank',          voucherType: 'BC1' },
  { id: 'bank-debit',           label: 'Báo Nợ',                       tabTarget: 'bank',          voucherType: 'BN1' },
  { id: 'bank-accounts',        label: 'Danh mục TK ngân hàng',        tabTarget: 'bank-accounts' },
  { id: 'bank-transfer-order',  label: 'Ủy nhiệm chi',                 tabTarget: 'bank-unc' },
  { id: 'bank-deposit-slip',    label: 'Giấy nộp tiền' },
  { id: 'bank-internal-transfer', label: 'Chuyển tiền nội bộ' },
  { id: 'bank-loan',            label: 'Vay và trả nợ vay' },
  { id: 'bank-fee',             label: 'Phí ngân hàng' },
  { id: 'bank-interest',        label: 'Lãi tiền gửi / Lãi tiền vay' },
  { id: 'bank-statement-import', label: 'Nhập sao kê ngân hàng' },
  { id: 'bank-reconcile',       label: 'Đối chiếu sao kê' },
  { id: 'bank-unmatched',       label: 'Giao dịch chưa khớp' },
  { id: 'bank-ledger',          label: 'Sổ tiền gửi ngân hàng' },
  { id: 'bank-balance-report',  label: 'Số dư tài khoản ngân hàng',    tabTarget: 'bank-accounts' },
  { id: 'bank-credit-limit',    label: 'Theo dõi hạn mức tín dụng' },
];

// Expected status for each menu item
const expected = {
  'bank-credit':           { status: 'done',    badge: null,              usable: true,  reason: 'BC1 — chức năng hoàn chỉnh' },
  'bank-debit':            { status: 'done',    badge: null,              usable: true,  reason: 'BN1 — chức năng hoàn chỉnh' },
  'bank-accounts':         { status: 'done',    badge: null,              usable: true,  reason: 'UI+API+DB OK, BK-T03 PASS (testBankAccounts.js)' },
  'bank-transfer-order':   { status: 'done',    badge: null,              usable: true,  reason: 'UI+API+DB OK, BK-T04 PASS (testBankUncWorkflow.js)' },
  'bank-deposit-slip':     { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T07)' },
  'bank-internal-transfer':{ status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T08)' },
  'bank-loan':             { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T11)' },
  'bank-fee':              { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T09)' },
  'bank-interest':         { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T10)' },
  'bank-statement-import': { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T12)' },
  'bank-reconcile':        { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T13)' },
  'bank-unmatched':        { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T14)' },
  'bank-ledger':           { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T15)' },
  'bank-balance-report':   { status: 'done',    badge: null,              usable: true,  reason: 'tabTarget=bank-accounts → done' },
  'bank-credit-limit':     { status: 'todo',    badge: 'Sắp có',         usable: false, reason: 'Chưa triển khai (BK-T16)' },
};

let passed = 0;
let failed = 0;

function assert(label, condition) {
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else { console.error(`  ❌ ${label}`); failed++; }
}

console.log('=== Test Bank Menu Navigation ===\n');

for (const item of bankMenuItems) {
  const resolvedKey = item.tabTarget || item.id;
  const actualStatus = getFeatureStatus(resolvedKey);
  const actualBadge = getStatusBadge(actualStatus);
  const actualUsable = isFeatureUsable(item);
  const exp = expected[item.id];

  console.log(`${item.id} (→${resolvedKey}):`);
  assert(`status = '${exp.status}' (got '${actualStatus}')`, actualStatus === exp.status);
  assert(`badge = '${exp.badge}' (got '${actualBadge}')`, actualBadge === exp.badge);
  assert(`usable = ${exp.usable} (got ${actualUsable})`, actualUsable === exp.usable);
}

// Additional rule checks
console.log('\n--- Rule Checks ---');

// Rule 1: DONE items have no badge (no "Sắp có")
const doneItems = bankMenuItems.filter(i => getFeatureStatus(i.tabTarget || i.id) === 'done');
assert(`Rule 1: DONE items (${doneItems.length}) have no badge`, doneItems.every(i => getStatusBadge(getFeatureStatus(i.tabTarget || i.id)) === null));

// Rule 2: PARTIAL items show "Đang hoàn thiện", not "Sắp có" or blank
const partialItems = bankMenuItems.filter(i => getFeatureStatus(i.tabTarget || i.id) === 'partial');
assert(`Rule 2: PARTIAL items (${partialItems.length}) show "Đang hoàn thiện"`, partialItems.every(i => getStatusBadge(getFeatureStatus(i.tabTarget || i.id)) === 'Đang hoàn thiện'));

// Rule 3: TODO items show "Sắp có"
const todoItems = bankMenuItems.filter(i => getFeatureStatus(i.tabTarget || i.id) === 'todo');
assert(`Rule 3: TODO items (${todoItems.length}) show "Sắp có"`, todoItems.every(i => getStatusBadge(getFeatureStatus(i.tabTarget || i.id)) === 'Sắp có'));

// Rule 4: No TODO item is marked usable
assert('Rule 4: No TODO item is usable', todoItems.every(i => !isFeatureUsable(i)));

// Rule 5: PARTIAL items are still usable (navigable)
assert('Rule 5: PARTIAL items are usable (navigable)', partialItems.every(i => isFeatureUsable(i)));

// Summary
console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
if (failed > 0) {
  console.error('❌ Some tests FAILED.');
  process.exit(1);
} else {
  console.log('✅ All menu tests PASSED.');
}
