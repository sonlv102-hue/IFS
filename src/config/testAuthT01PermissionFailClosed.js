// testAuthT01PermissionFailClosed.js — AUTH-T01: rà soát middleware phân quyền
// để tìm mẫu lỗi fail-open tương tự requireVoucherPermission() (NAV-T03).
//
// Phát hiện + đã sửa (xem docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md):
//  1. MISSING_GUARD: GET /api/v1/print/:type/:id chỉ có authenticateToken, KHÔNG
//     có requireVoucherPermission/requirePermission — bất kỳ user đã đăng nhập
//     nào (bất kể role) đều xem được toàn bộ nội dung chứng từ (đối tác, TK, số
//     tiền) của MỌI loại, kể cả khi API JSON tương ứng đã chặn đúng. Đã thêm
//     requireVoucherPermission('view') vào route này (server.js).
//  2. Thiếu kiểm tra trạng thái khóa tài khoản khi refresh token: refreshMe()
//     (GET /auth/me, gọi ở mọi lần khởi động app) không kiểm tra users.status —
//     token cũ của user vừa bị khóa vẫn được refresh/re-issue thành công. Đã
//     thêm kiểm tra status trước khi cấp lại token (authController.js).
//
// Đã rà soát toàn bộ authMiddleware.js + toàn bộ route trong server.js — không
// còn middleware nào khác có mẫu "không tìm thấy mapping quyền nhưng vẫn next()"
// giống requireVoucherPermission() trước khi sửa ở NAV-T03.
//
// Chạy: node server.js (terminal khác), rồi node src/config/testAuthT01PermissionFailClosed.js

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

async function login(username, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
  return { token: body.data.token, headers: { Authorization: `Bearer ${body.data.token}`, 'Content-Type': 'application/json' } };
}

console.log('='.repeat(70));
console.log('AUTH-T01: Rà soát middleware phân quyền — tìm mẫu fail-open');
console.log('='.repeat(70));

async function run() {
  console.log('\n── 1. Không đăng nhập → 401 trên các nhóm route ưu tiên ──\n');
  const noAuthTargets = [
    ['/vouchers/PT1', 'Tiền mặt (voucher PT1)'],
    ['/vouchers/BC1', 'Ngân hàng (voucher BC1)'],
    ['/fa/assets', 'TSCĐ'],
    ['/tools', 'CCDC'],
    ['/payroll/runs', 'Tiền lương'],
    ['/insurance/runs', 'BHXH'],
    ['/reports/trial-balance', 'Báo cáo tài chính'],
    ['/users', 'Quản trị người dùng'],
    ['/print/PK1/x', 'In chứng từ (mục tiêu sửa AUTH-T01)'],
  ];
  for (const [path, label] of noAuthTargets) {
    const r = await api({}, path);
    check(`${label}: không token → 401`, r.status === 401, `${path} got ${r.status}`);
  }

  const ADMIN = (await login('admin', 'admin123')).headers;
  // treasurer: dashboard.view/accounts.view/partners.view/cash.view/bank.view —
  // KHÔNG có jv.*/assets.*/payroll.*/insurance.*/admin.* (src/config/setupDb.js)
  const treasurerAuth = await login('thuquy', 'thuquy123');
  const TREASURER = treasurerAuth.headers;
  const TREASURER_TOKEN = treasurerAuth.token;

  console.log('\n── 2. treasurer thiếu quyền → 403 (Chứng từ kế toán, TSCĐ/CCDC, Lương, BHXH, Báo cáo, Quản trị) ──\n');
  const forbiddenForTreasurer = [
    ['/vouchers/PK1?limit=1', 'jv.view', 'Chứng từ kế toán PK1'],
    ['/fa/assets', 'assets.view', 'TSCĐ'],
    ['/tools', 'assets.view', 'CCDC'],
    ['/payroll/runs', 'payroll.view', 'Tiền lương'],
    ['/insurance/runs', 'insurance.view', 'BHXH'],
    ['/reports/trial-balance', 'reports.view', 'Báo cáo tài chính'],
    ['/reports/audit-logs', 'admin.view', 'Nhật ký kiểm toán'],
    ['/users', 'admin.manage', 'Quản trị người dùng'],
  ];
  for (const [path, perm, label] of forbiddenForTreasurer) {
    const r = await api(TREASURER, path);
    check(`treasurer thiếu ${perm}: ${label} → 403`, r.status === 403, `${path} got ${r.status}`);
  }

  console.log('\n── 3. treasurer đúng quyền → thành công (Tiền mặt, Ngân hàng) ──\n');
  const allowedForTreasurer = [
    ['/vouchers/PT1?limit=1', 'Phiếu thu'],
    ['/vouchers/PC1?limit=1', 'Phiếu chi'],
    ['/vouchers/BC1?limit=1', 'Báo Có'],
    ['/vouchers/BN1?limit=1', 'Báo Nợ'],
  ];
  for (const [path, label] of allowedForTreasurer) {
    const r = await api(TREASURER, path);
    check(`treasurer có cash.view/bank.view: ${label} → 200`, r.status === 200, `${path} got ${r.status}`);
  }

  console.log('\n── 4. FIX #1 — MISSING_GUARD: GET /print/:type/:id ──\n');
  const pk1List = await api(ADMIN, '/vouchers/PK1?limit=1');
  const pt1List = await api(ADMIN, '/vouchers/PT1?limit=1');
  const pk1Id = pk1List.body.data?.items?.[0]?.stt_rec?.trim();
  const pt1Id = pt1List.body.data?.items?.[0]?.stt_rec?.trim();

  if (pk1Id) {
    const treasurerPrintPk1 = await api(TREASURER, `/print/PK1/${pk1Id}`);
    check('treasurer (không có jv.view): GET /print/PK1/:id → 403 (trước khi sửa: 200, lộ toàn bộ nội dung chứng từ)',
      treasurerPrintPk1.status === 403, `got ${treasurerPrintPk1.status}`);
    const adminPrintPk1 = await api(ADMIN, `/print/PK1/${pk1Id}`);
    check('admin: GET /print/PK1/:id vẫn → 200 (admin bypass không đổi)', adminPrintPk1.status === 200, `got ${adminPrintPk1.status}`);
  } else {
    console.warn('  ⚠ Không có PK1 nào trong DB để test /print/PK1/:id — bỏ qua 2 check trên.');
  }
  if (pt1Id) {
    const treasurerPrintPt1 = await api(TREASURER, `/print/PT1/${pt1Id}`);
    check('treasurer (có cash.view): GET /print/PT1/:id vẫn → 200 (fix không nới/xiết nhầm quyền hợp lệ)',
      treasurerPrintPt1.status === 200, `got ${treasurerPrintPt1.status}`);
  }
  const printNoAuth = await api({}, '/print/PT1/anything');
  check('Không token: GET /print/PT1/:id → 401', printNoAuth.status === 401, `got ${printNoAuth.status}`);
  const printGarbageType = await api(TREASURER, '/print/xyz/1');
  check('Loại chứng từ ngoài whitelist: GET /print/xyz/:id → 400 (không lọt qua fail-open)',
    printGarbageType.status === 400, `got ${printGarbageType.status}`);
  const printLowerPk1 = await api(TREASURER, `/print/pk1/${pk1Id || 'x'}`);
  check('treasurer: GET /print/pk1/:id (chữ thường) → 403, không lọt qua như trước NAV-T03',
    printLowerPk1.status === 403, `got ${printLowerPk1.status}`);

  console.log('\n── 5. FIX #2 — refreshMe không kiểm tra trạng thái khóa tài khoản ──\n');
  const usersRes = await api(ADMIN, '/users');
  const treasurerUser = (usersRes.body.data || []).find((u) => u.username === 'thuquy');
  if (!treasurerUser) {
    console.warn('  ⚠ Không tìm thấy user thuquy trong /users — bỏ qua test khóa tài khoản.');
  } else {
    const beforeLock = await api(TREASURER, '/auth/me');
    check('refreshMe trước khi khóa: 200', beforeLock.status === 200, `got ${beforeLock.status}`);

    const lockRes = await api(ADMIN, `/users/${treasurerUser.id}/status`, {
      method: 'PUT', body: JSON.stringify({ status: '0' }),
    });
    check('admin khóa tài khoản treasurer: 200', lockRes.status === 200, `got ${lockRes.status}`);

    try {
      // Token CŨ (issued trước khi khóa) — đây chính là ca tái hiện lỗ hổng:
      // authenticateToken chỉ verify JWT (không tra DB), refreshMe trước khi sửa
      // cũng không tra users.status → token cũ vẫn được refresh bình thường.
      const afterLock = await api(TREASURER, '/auth/me');
      check('refreshMe với token CŨ sau khi tài khoản bị khóa → 403 USER_INACTIVE (trước khi sửa: 200, refresh thành công)',
        afterLock.status === 403 && afterLock.body.error?.code === 'USER_INACTIVE', `got ${afterLock.status} ${afterLock.body.error?.code || ''}`);
    } finally {
      // LUÔN mở lại tài khoản dù test ở trên pass hay fail — không để lại
      // trạng thái khóa vĩnh viễn cho user seed dùng chung giữa các bộ test.
      const unlockRes = await api(ADMIN, `/users/${treasurerUser.id}/status`, {
        method: 'PUT', body: JSON.stringify({ status: '1' }),
      });
      check('Dọn dẹp: mở lại tài khoản treasurer sau test → 200', unlockRes.status === 200, `got ${unlockRes.status}`);
      const afterUnlock = await api(TREASURER, '/auth/me');
      check('Xác nhận tài khoản treasurer hoạt động lại bình thường sau khi mở khóa', afterUnlock.status === 200, `got ${afterUnlock.status}`);
    }
  }

  console.log('\n── 6. Route alias/song song — /unc/:id/print đã có guard sẵn (không phải AUTH-T01, chỉ đối chiếu) ──\n');
  const treasurerUncPrint = await api(TREASURER, '/unc/999999/print');
  // treasurer CÓ bank.view nên không bị 403 vì thiếu quyền — có thể 404 (không có
  // UNC id đó) nhưng KHÔNG được là 401 (đã qua authenticateToken).
  check('treasurer (có bank.view): GET /unc/999999/print không bị chặn vì thiếu quyền (404 hợp lệ, không phải 403 do thiếu bank.view)',
    treasurerUncPrint.status !== 403, `got ${treasurerUncPrint.status}`);
}

run()
  .catch((err) => {
    fail++;
    console.error('\n⚠ Lỗi khi chạy test (có thể server chưa chạy ở :3000):', err.message);
  })
  .finally(() => {
    console.log(`\n=== Results: ${pass} passed, ${fail} failed, ${pass + fail} total ===`);
    if (fail > 0) {
      console.error('❌ Một số test AUTH-T01 FAILED.');
      process.exit(1);
    } else {
      console.log('✅ Tất cả test AUTH-T01 PASSED.');
    }
  });
