// testNavT03VoucherTypeMapping.js — NAV-T03: Tiền mặt & Ngân hàng — mapping menu/route/voucherType
//
// Root cause đã xác minh (xem docs/project-audit/acceptance/NAV-T03-VOUCHER-TYPE-MAPPING.md):
//  1. (frontend) voucherType chỉ tồn tại trong MENU_CONFIG item, không có trong
//     NAVIGATION_REGISTRY — F5/Back/Forward (tra theo route, không theo lượt click)
//     rơi vào "defaults" cứng trong renderViewContent(), hiển thị NHẦM loại chứng từ.
//  2. (backend) requireVoucherPermission() so khớp `type === 'PK1'` phân biệt hoa/
//     thường; type không khớp (vd chữ thường, chuỗi lạ) khiến requiredPerm rỗng và
//     request LỌT QUA kiểm tra quyền hoàn toàn — role không có bất kỳ quyền jv/cash/
//     bank nào (vd treasurer) vẫn đọc được API nếu gửi type='pk1' thay vì 'PK1'.
//
// Phần 1 (không cần server): kiểm tra NAVIGATION_REGISTRY — nguồn định tuyến duy
// nhất — mang đúng voucherType cho từng leaf menu.
// Phần 2 (cần server đang chạy ở :3000): kiểm tra API thật — lọc đúng loại chứng
// từ, whitelist/permission, và luồng tạo mới lưu đúng mã chứng từ.
//
// Chạy: node server.js (terminal khác), rồi node src/config/testNavT03VoucherTypeMapping.js

import { MENU_CONFIG, NAVIGATION_REGISTRY } from '../../public/navigationConfig.js';

const BASE = 'http://localhost:3000/api/v1';
let pass = 0, fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${detail ? ' — ' + detail : ''}`); }
  else       { fail++; console.error(`  ✗ FAIL: ${name}${detail ? ' — ' + detail : ''}`); }
};

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

console.log('='.repeat(70));
console.log('NAV-T03: Mapping menu/route/voucherType — Tiền mặt & Ngân hàng');
console.log('='.repeat(70));

// ════════════════════════════════════════════════════════
// PHẦN 1 — NAVIGATION_REGISTRY (thuần Node, không cần server)
// ════════════════════════════════════════════════════════
console.log('\n── PHẦN 1: NAVIGATION_REGISTRY mang đúng voucherType theo route ──\n');

// Ma trận kỳ vọng: menu id -> voucherType đúng theo mã chứng từ thật (ph41/ph46/ph51/ph56/ph11)
const EXPECTED_VOUCHER_TYPE = {
  'jv':           'PK1',
  'cash-receipt': 'PT1', // ph41 — Phiếu thu
  'cash-payment': 'PC1', // ph46 — Phiếu chi
  'bank-credit':  'BC1', // ph51 — Báo Có
  'bank-debit':   'BN1', // ph56 — Báo Nợ
};

for (const [menuId, expectedType] of Object.entries(EXPECTED_VOUCHER_TYPE)) {
  const entry = NAVIGATION_REGISTRY[menuId];
  check(`${menuId}: có entry trong NAVIGATION_REGISTRY`, !!entry);
  if (entry) {
    check(`${menuId}: registry.voucherType === '${expectedType}' (route định tuyến quyết định, không phải lượt click)`,
      entry.voucherType === expectedType, `got '${entry.voucherType}'`);
    check(`${menuId}: registry.route bắt đầu bằng '/'`, typeof entry.route === 'string' && entry.route.startsWith('/'));
  }
}

// Route riêng biệt giữa cash-receipt/cash-payment và giữa bank-credit/bank-debit
check('cash-receipt và cash-payment có route khác nhau',
  NAVIGATION_REGISTRY['cash-receipt'].route !== NAVIGATION_REGISTRY['cash-payment'].route);
check('bank-credit và bank-debit có route khác nhau',
  NAVIGATION_REGISTRY['bank-credit'].route !== NAVIGATION_REGISTRY['bank-debit'].route);

// Mọi leaf item dùng view 'cash'/'bank'/'jv' đều phải có voucherType tường minh trong
// MENU_CONFIG lẫn NAVIGATION_REGISTRY — không menu nào "dùng module cha làm voucherType"
function leafGroupsOf(group) {
  if (group.children) return [group.children];
  if (group.subGroups) return group.subGroups.map((sg) => sg.children);
  return [];
}
const allItems = [];
for (const group of MENU_CONFIG) {
  for (const leaves of leafGroupsOf(group)) {
    for (const item of leaves) allItems.push(item);
  }
}
const voucherViewItems = allItems.filter((i) => {
  const entry = NAVIGATION_REGISTRY[i.id];
  return entry && ['jv', 'cash', 'bank'].includes(entry.view);
});
const missingVoucherType = voucherViewItems.filter((i) => !NAVIGATION_REGISTRY[i.id].voucherType);
check(`Mọi menu id dùng view jv/cash/bank đều có voucherType trong registry (thiếu: ${missingVoucherType.map(i => i.id).join(', ') || 'không có'})`,
  missingVoucherType.length === 0);

const VALID_VOUCHER_TYPES = new Set(['PK1', 'PT1', 'PC1', 'BC1', 'BN1']);
const invalidVoucherType = voucherViewItems.filter((i) => !VALID_VOUCHER_TYPES.has(NAVIGATION_REGISTRY[i.id].voucherType));
check(`Mọi voucherType đều nằm trong whitelist PK1/PT1/PC1/BC1/BN1 (sai: ${invalidVoucherType.map(i => i.id).join(', ') || 'không có'})`,
  invalidVoucherType.length === 0);

// ════════════════════════════════════════════════════════
// PHẦN 2 — API thật (cần server đang chạy)
// ════════════════════════════════════════════════════════
async function runServerTests() {
  console.log('\n── PHẦN 2: API whitelist, permission, lọc đúng loại chứng từ ──\n');

  async function login(username, password) {
    const res = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const body = await res.json();
    if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
    return { Authorization: `Bearer ${body.data.token}`, 'Content-Type': 'application/json' };
  }

  const ADMIN = await login('admin', 'admin123');
  // treasurer (thuquy): chỉ có dashboard.view/accounts.view/partners.view/cash.view/
  // bank.view — KHÔNG có bất kỳ quyền jv.* nào (src/config/setupDb.js) — ca kiểm
  // chứng minh cho lỗ hổng whitelist phân biệt hoa/thường ở authMiddleware.js.
  const TREASURER = await login('thuquy', 'thuquy123');
  // chief_accountant (kttruong): CÓ jv.view — dùng để xác nhận chuẩn hoá hoa/thường
  // không chặn nhầm người dùng hợp lệ (chỉ chặn đúng người thiếu quyền).
  const CHIEF = await login('kttruong', 'kttruong123');

  // --- 2.1: mỗi API trả đúng loại chứng từ, không lẫn loại khác ---
  for (const type of ['PT1', 'PC1', 'BC1', 'BN1', 'PK1']) {
    const r = await api(ADMIN, `/vouchers/${type}?limit=50`);
    check(`GET /vouchers/${type} (admin) → 200`, r.status === 200, r.body.error?.message);
    if (r.status === 200) {
      const items = r.body.data?.items || [];
      const wrongType = items.filter((it) => (it.ma_ct || '').trim() !== type);
      check(`GET /vouchers/${type}: mọi dòng trả về đều có ma_ct='${type}' (${items.length} dòng, lẫn loại khác: ${wrongType.length})`,
        wrongType.length === 0);
    }
  }

  // --- 2.2: treasurer có cash.view/bank.view nhưng không có jv.view ---
  const treCash = await api(TREASURER, '/vouchers/PT1?limit=5');
  check('treasurer: GET /vouchers/PT1 (cash.view) → 200', treCash.status === 200, treCash.body.error?.message);
  const trePc = await api(TREASURER, '/vouchers/PC1?limit=5');
  check('treasurer: GET /vouchers/PC1 (cash.view) → 200', trePc.status === 200, trePc.body.error?.message);
  const treBc = await api(TREASURER, '/vouchers/BC1?limit=5');
  check('treasurer: GET /vouchers/BC1 (bank.view) → 200', treBc.status === 200, treBc.body.error?.message);
  const treBn = await api(TREASURER, '/vouchers/BN1?limit=5');
  check('treasurer: GET /vouchers/BN1 (bank.view) → 200', treBn.status === 200, treBn.body.error?.message);
  const trePk = await api(TREASURER, '/vouchers/PK1?limit=5');
  check('treasurer: GET /vouchers/PK1 (không có jv.view) → 403', trePk.status === 403, `got ${trePk.status}`);

  // --- 2.3: LỖ HỔNG ĐÃ SỬA — trước khi sửa, requireVoucherPermission() so khớp
  // `type === 'PK1'` phân biệt hoa/thường; 'pk1' (chữ thường) không khớp nhánh nào
  // → requiredPerm rỗng → check bị bỏ qua → next() → 200, dù treasurer không có
  // jv.view (LỌT QUA kiểm tra quyền hoàn toàn). Sau khi sửa: type được chuẩn hoá
  // .toUpperCase() TRƯỚC khi so khớp (giống getHeaderTableName()), nên 'pk1' được
  // nhận diện đúng là PK1 và áp đúng permission jv.view → treasurer bị từ chối 403
  // (không phải lọt qua như 200 nữa).
  const treLowerPk1 = await api(TREASURER, '/vouchers/pk1?limit=5');
  check('treasurer: GET /vouchers/pk1 (chữ thường, không có jv.view) → 403, KHÔNG lọt qua như 200',
    treLowerPk1.status === 403, `got ${treLowerPk1.status}`);
  const chiefLowerPk1 = await api(CHIEF, '/vouchers/pk1?limit=5');
  check('chief_accountant (có jv.view): GET /vouchers/pk1 (chữ thường) → 200 — chuẩn hoá hoa/thường không chặn nhầm người có quyền',
    chiefLowerPk1.status === 200, `got ${chiefLowerPk1.status}`);
  const treGarbage = await api(TREASURER, '/vouchers/xyz?limit=5');
  check('treasurer: GET /vouchers/xyz (ngoài whitelist) → 400', treGarbage.status === 400, `got ${treGarbage.status}`);
  const treGarbagePost = await api(TREASURER, '/vouchers/xyz', {
    method: 'POST',
    body: JSON.stringify({ header: {}, details: [] }),
  });
  check('treasurer: POST /vouchers/xyz (ngoài whitelist) → 400, không tạo được chứng từ rác',
    treGarbagePost.status === 400, `got ${treGarbagePost.status}`);

  // --- 2.4: luồng tạo mới lưu đúng mã chứng từ (PT1) — dùng lại cặp tài khoản lá
  // 1111/1112 đã được các test khác (testAccountingCoreFixes/testStability) xác
  // nhận an toàn; dọn dẹp draft ngay sau khi kiểm tra xong, không để lại dữ liệu rác.
  const periodsRes = await api(ADMIN, '/periods?type=monthly');
  const openPeriod = (periodsRes.body.data || []).find((p) => p.status === 'open');
  if (!openPeriod) {
    console.warn('  ⚠ Không có kỳ monthly đang open — bỏ qua test luồng tạo mới PT1.');
  } else {
    const openDate = openPeriod.start_date || openPeriod.from_date || new Date().toISOString().slice(0, 10);
    const ptDraft = await api(ADMIN, '/vouchers/PT1', {
      method: 'POST',
      body: JSON.stringify({
        header: { ngay_ct: openDate, so_ct: 'NAVT03_PT1_TEST', dien_giai: 'NAV-T03 mapping test', tk: '1111', ma_kh: '', t_tien: 1000 },
        details: [{ tk_i: '1112', tien: 1000, ma_kh_i: '', dien_giaii: 'NAV-T03 test' }],
      }),
    });
    check('Tạo PT1 mới thành công (header.tk=1111, detail.tk_i=1112)', ptDraft.status === 200, ptDraft.body.error?.message);
    if (ptDraft.status === 200) {
      const sttRec = ptDraft.body.data?.stt_rec;
      const reread = await api(ADMIN, `/vouchers/PT1/${sttRec}`);
      check('PT1 vừa tạo lưu đúng ma_ct=PT1 khi đọc lại',
        reread.status === 200 && (reread.body.data?.header?.ma_ct || '').trim() === 'PT1');
      const del = await api(ADMIN, `/vouchers/PT1/${sttRec}`, { method: 'DELETE' });
      check('Dọn dẹp: xóa PT1 test khỏi MinERP_DEV thành công', del.status === 200, del.body.error?.message);
    }
  }
}

runServerTests()
  .catch((err) => {
    console.error('\n⚠ Không kết nối được server ở :3000 — bỏ qua PHẦN 2 (API thật).');
    console.error(`  Chi tiết: ${err.message}`);
  })
  .finally(() => {
    console.log(`\n=== Results: ${pass} passed, ${fail} failed, ${pass + fail} total ===`);
    if (fail > 0) {
      console.error('❌ Một số test NAV-T03 FAILED.');
      process.exit(1);
    } else {
      console.log('✅ Tất cả test NAV-T03 PASSED.');
    }
  });
