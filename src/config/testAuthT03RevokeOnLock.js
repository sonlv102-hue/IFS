// testAuthT03RevokeOnLock.js — AUTH-T03 (Phương án 1)
//
// Xác nhận: authenticateToken() tra users.status ở MỌI request có xác thực — khóa tài
// khoản có hiệu lực NGAY LẬP TỨC cho request kế tiếp, không cần chờ token hết hạn (8h)
// hay đăng nhập lại. Trước ticket này, JWT chỉ verify chữ ký/hạn — token cũ của tài
// khoản đã bị khóa vẫn dùng được tới khi hết hạn.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';
let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('    OK: ' + msg); passed++; }
  else { console.error('    FAIL: ' + msg); failed++; }
}
async function login(username, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
  return `Bearer ${body.data.token}`;
}

async function runTest() {
  const pool = await poolPromise;
  let userId = null, oldStatus = null;
  try {
    console.log('==================================================');
    console.log('AUTH-T03 — Revocation tức thời khi khóa tài khoản — TEST');
    console.log('==================================================');

    console.log('[1] Đăng nhập treasurer, xác nhận token hoạt động bình thường...');
    const token = await login('thuquy', 'thuquy123');
    const before = await fetch(`${BASE}/vouchers/PT1?limit=1`, { headers: { Authorization: token } });
    assert(before.status === 200, `token hợp lệ -> 200 trước khi khóa (got ${before.status})`);

    const row = (await pool.request().query("SELECT id, status FROM users WHERE username='thuquy'")).recordset[0];
    userId = row.id;
    oldStatus = row.status;
    assert(oldStatus === '1', `xác nhận trạng thái ban đầu của thuquy đang active (got ${oldStatus})`);

    console.log('[2] Khóa tài khoản trực tiếp qua DB (mô phỏng admin khóa user)...');
    await pool.request().input('id', sql.UniqueIdentifier, userId).query("UPDATE users SET status='0' WHERE id=@id");

    console.log('[3] Cùng token cũ (KHÔNG đăng nhập lại) — request kế tiếp phải bị chặn ngay...');
    const afterLock = await fetch(`${BASE}/vouchers/PT1?limit=1`, { headers: { Authorization: token } });
    const afterLockBody = await afterLock.json();
    assert(afterLock.status === 403, `token cũ bị chặn 403 ngay sau khi khóa (got ${afterLock.status})`);
    assert(afterLockBody.error?.code === 'USER_INACTIVE', `đúng mã lỗi USER_INACTIVE (got ${afterLockBody.error?.code})`);

    // Kiểm tra ở MỘT route khác để xác nhận áp dụng cho MỌI route qua authenticateToken,
    // không riêng /vouchers.
    const afterLockMe = await fetch(`${BASE}/auth/me`, { headers: { Authorization: token } });
    assert(afterLockMe.status === 403, `route khác (/auth/me) cũng bị chặn (got ${afterLockMe.status})`);

    console.log('[4] Mở lại tài khoản — CÙNG token cũ phải hoạt động lại ngay (không cần đăng nhập lại)...');
    await pool.request().input('id', sql.UniqueIdentifier, userId).query("UPDATE users SET status='1' WHERE id=@id");
    const afterUnlock = await fetch(`${BASE}/vouchers/PT1?limit=1`, { headers: { Authorization: token } });
    assert(afterUnlock.status === 200, `mở lại -> token cũ hoạt động lại ngay, không cần login lại (got ${afterUnlock.status})`);
    oldStatus = null; // đã khôi phục, không cần khôi phục lại ở finally

    console.log('[5] Hành vi không đổi: sai token/không token vẫn như cũ...');
    const badToken = await fetch(`${BASE}/vouchers/PT1?limit=1`, { headers: { Authorization: 'Bearer garbage' } });
    assert(badToken.status === 403, `token sai vẫn -> 403 INVALID_TOKEN như cũ (got ${badToken.status})`);
    const noToken = await fetch(`${BASE}/vouchers/PT1?limit=1`);
    assert(noToken.status === 401, `không token vẫn -> 401 như cũ (got ${noToken.status})`);

    console.log('[6] Admin (không bị ảnh hưởng) vẫn hoạt động bình thường...');
    const adminToken = await login('admin', 'admin123');
    const adminReq = await fetch(`${BASE}/vouchers/PK1?limit=1`, { headers: { Authorization: adminToken } });
    assert(adminReq.status === 200, `admin vẫn hoạt động bình thường (got ${adminReq.status})`);

    console.log('\n==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL AUTH-T03 TESTS PASSED');
    process.exit(0);
  } catch (e) {
    console.error('LỖI:', e);
    process.exit(1);
  } finally {
    if (userId && oldStatus) {
      await pool.request().input('id', sql.UniqueIdentifier, userId).input('s', sql.Char(1), oldStatus)
        .query('UPDATE users SET status=@s WHERE id=@id');
    }
  }
}

runTest();
