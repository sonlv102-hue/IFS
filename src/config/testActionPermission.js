// testActionPermission.js — IFS-G1-ACTION-PERMISSION-T01
//
// Trước migration 028, mọi hành động khác 'view' của PT1/PC1 (cash) và BC1/BN1 (bank) đều
// dùng chung permission 'cash.create'/'bank.create' — nghĩa là bất kỳ ai tạo được phiếu cũng
// tự gửi duyệt/tự duyệt/tự hủy được, không có phân tách nhiệm vụ (segregation of duties).
// Ticket này thêm 8 permission chi tiết (cash/bank × update/delete/approve/cancel), mirror
// đúng mô hình đã có sẵn của jv (PK1), và phát hiện thêm 1 quyền "chết" — jv.update tồn tại
// trong DB/role_permissions từ trước nhưng CHƯA TỪNG được authMiddleware.js kiểm tra (route
// PUT dùng chung action 'write' -> jv.create) — nay tách riêng action 'update' -> jv.update
// cho cả 3 nhóm (jv/cash/bank).
//
// Gọi thẳng API REST bằng 4 user thật đã có sẵn (admin/kttruong=chief_accountant/
// ktvien=accountant/thuquy=treasurer, xem src/config/setupDb.js) — không mock permission.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';
let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('    OK: ' + msg); passed++; }
  else { console.error('    FAIL: ' + msg); failed++; }
}
async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}
async function login(username, password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login thất bại (${username}): ${body.error?.message}`);
  return { Authorization: `Bearer ${body.data.token}`, 'Content-Type': 'application/json' };
}

const TK_CASH = '1111';   // Tiền Việt Nam — lá
const TK_BANK = '11212';  // TGNH VCB — lá
const TODAY = '2026-07-09';

const DEFAULT_TK = { PT1: [TK_CASH, TK_BANK], BC1: [TK_BANK, TK_CASH] };
function voucherPayload(type, soCt, tien = 70000, tk, tkI) {
  const [defTk, defTkI] = DEFAULT_TK[type];
  return {
    header: { ngay_ct: TODAY, so_ct: soCt, dien_giai: `Test action-perm ${type}`, tk: tk || defTk, ma_kh: '', t_tien: tien },
    details: [{ tk_i: tkI || defTkI, tien, ma_kh_i: '', dien_giaii: 'test' }],
  };
}

async function cleanupVoucher(pool, sttRec, headerTable, detailTable) {
  await pool.request().input('s', sql.VarChar, sttRec).query(`DELETE FROM ${detailTable} WHERE stt_rec=@s`);
  await pool.request().input('s', sql.VarChar, sttRec).query(`DELETE FROM ${headerTable} WHERE stt_rec=@s`);
  await pool.request().input('s', sql.VarChar, sttRec).query(`DELETE FROM ct00 WHERE stt_rec=@s`);
  await pool.request().input('s', sql.VarChar, sttRec).query(`DELETE FROM ct00history WHERE stt_rec=@s`);
  await pool.request().input('s', sql.VarChar, sttRec).query(`DELETE FROM audit_logs WHERE record_id=@s`);
}

async function runTest() {
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('IFS-G1-ACTION-PERMISSION-T01 — TEST');
    console.log('==================================================');

    console.log('[1] Đăng nhập 4 user thật (admin/chief_accountant/accountant/treasurer)...');
    const ADMIN = await login('admin', 'admin123');
    const CHIEF = await login('kttruong', 'kttruong123');
    const ACCOUNTANT = await login('ktvien', 'ktvien123');
    const TREASURER = await login('thuquy', 'thuquy123');
    console.log('    OK: cả 4 user đăng nhập thành công');

    // ============================================================
    // Nhóm CASH (PT1) — accountant có update/delete, KHÔNG có approve/cancel
    // ============================================================
    console.log('\n=== Nhóm cash (PT1) ===\n');

    console.log('[2] treasurer (chỉ cash.view) không tạo được phiếu thu...');
    const trCreate = await api(TREASURER, '/vouchers/PT1', { method: 'POST', body: JSON.stringify(voucherPayload('PT1', 'AP-TR-DENY')) });
    assert(trCreate.status === 403, `treasurer tạo PT1 bị chặn (status ${trCreate.status})`);

    console.log('[3] accountant (cash.create) tạo phiếu thu thành công...');
    const cr = await api(ACCOUNTANT, '/vouchers/PT1', { method: 'POST', body: JSON.stringify(voucherPayload('PT1', 'AP-PT1-01')) });
    assert(cr.status === 200, `accountant tạo PT1 thành công (status ${cr.status})`);
    const ptId = cr.body.data.stt_rec;

    console.log('[4] accountant (cash.update, mới thêm) sửa được Nháp...');
    const upd = await api(ACCOUNTANT, `/vouchers/PT1/${ptId}`, { method: 'PUT', body: JSON.stringify(voucherPayload('PT1', 'AP-PT1-01', 75000)) });
    assert(upd.status === 200, `accountant sửa PT1 (cash.update) thành công (status ${upd.status})`);

    console.log('[5] treasurer không sửa được (thiếu cash.update)...');
    const trUpd = await api(TREASURER, `/vouchers/PT1/${ptId}`, { method: 'PUT', body: JSON.stringify(voucherPayload('PT1', 'AP-PT1-01')) });
    assert(trUpd.status === 403, `treasurer sửa PT1 bị chặn (status ${trUpd.status})`);

    console.log('[6] accountant gửi duyệt (cash.create, không đổi)...');
    const sub = await api(ACCOUNTANT, `/vouchers/PT1/${ptId}/submit`, { method: 'POST' });
    assert(sub.status === 200, `accountant gửi duyệt thành công (status ${sub.status})`);

    console.log('[7] accountant KHÔNG tự duyệt được phiếu của chính mình (thiếu cash.approve — hành vi MỚI, trước đây lọt qua)...');
    const selfApprove = await api(ACCOUNTANT, `/vouchers/PT1/${ptId}/approve`, { method: 'POST' });
    assert(selfApprove.status === 403 && selfApprove.body.error.message.includes('cash.approve'), `accountant tự duyệt bị chặn, đúng thông báo yêu cầu cash.approve (status ${selfApprove.status}: "${selfApprove.body.error?.message}")`);

    console.log('[8] chief_accountant (cash.approve) duyệt được...');
    const chiefApprove = await api(CHIEF, `/vouchers/PT1/${ptId}/approve`, { method: 'POST' });
    assert(chiefApprove.status === 200, `chief_accountant duyệt thành công (status ${chiefApprove.status})`);

    console.log('[9] accountant KHÔNG tự trả về nháp được (thiếu cash.cancel — hành vi MỚI)...');
    const selfReturn = await api(ACCOUNTANT, `/vouchers/PT1/${ptId}/return-to-draft`, { method: 'POST' });
    assert(selfReturn.status === 403 && selfReturn.body.error.message.includes('cash.cancel'), `accountant tự trả về nháp bị chặn, đúng thông báo yêu cầu cash.cancel (status ${selfReturn.status}: "${selfReturn.body.error?.message}")`);

    console.log('[10] chief_accountant (cash.cancel) trả về nháp được...');
    const chiefReturn = await api(CHIEF, `/vouchers/PT1/${ptId}/return-to-draft`, { method: 'POST' });
    assert(chiefReturn.status === 200, `chief_accountant trả về nháp thành công (status ${chiefReturn.status})`);

    console.log('[11] accountant (cash.delete, mới thêm) thực hiện xóa được (đã từng gửi duyệt nên chuyển "Đã hủy" theo IFS-G1-VOUCHER-LIFECYCLE-T01, không phải xóa vật lý — ở đây chỉ kiểm tra permission cash.delete được chấp nhận)...');
    const del = await api(ACCOUNTANT, `/vouchers/PT1/${ptId}`, { method: 'DELETE' });
    assert(del.status === 200, `accountant xóa PT1 thành công, đúng quyền cash.delete (status ${del.status})`);
    await cleanupVoucher(pool, ptId, 'ph41', 'ct41');

    // ============================================================
    // Nhóm BANK (BC1) — mirror đúng cash, dùng bank.*
    // ============================================================
    console.log('\n=== Nhóm bank (BC1) ===\n');

    console.log('[12] treasurer (chỉ bank.view) không tạo được Báo Có...');
    const trCreateB = await api(TREASURER, '/vouchers/BC1', { method: 'POST', body: JSON.stringify(voucherPayload('BC1', 'AP-TR-DENY-B')) });
    assert(trCreateB.status === 403, `treasurer tạo BC1 bị chặn (status ${trCreateB.status})`);

    console.log('[13] accountant tạo, gửi duyệt Báo Có...');
    const crB = await api(ACCOUNTANT, '/vouchers/BC1', { method: 'POST', body: JSON.stringify(voucherPayload('BC1', 'AP-BC1-01')) });
    assert(crB.status === 200, `accountant tạo BC1 thành công (status ${crB.status})`);
    const bcId = crB.body.data.stt_rec;
    const updB = await api(ACCOUNTANT, `/vouchers/BC1/${bcId}`, { method: 'PUT', body: JSON.stringify(voucherPayload('BC1', 'AP-BC1-01', 90000)) });
    assert(updB.status === 200, `accountant sửa BC1 (bank.update) thành công (status ${updB.status})`);
    const subB = await api(ACCOUNTANT, `/vouchers/BC1/${bcId}/submit`, { method: 'POST' });
    assert(subB.status === 200, `accountant gửi duyệt BC1 thành công (status ${subB.status})`);

    console.log('[14] accountant KHÔNG tự duyệt/tự hủy Báo Có (thiếu bank.approve/bank.cancel)...');
    const selfApproveB = await api(ACCOUNTANT, `/vouchers/BC1/${bcId}/approve`, { method: 'POST' });
    assert(selfApproveB.status === 403 && selfApproveB.body.error.message.includes('bank.approve'), `accountant tự duyệt BC1 bị chặn, đúng thông báo yêu cầu bank.approve (status ${selfApproveB.status})`);

    console.log('[15] chief_accountant duyệt + trả về nháp Báo Có (bank.approve/bank.cancel)...');
    const chiefApproveB = await api(CHIEF, `/vouchers/BC1/${bcId}/approve`, { method: 'POST' });
    assert(chiefApproveB.status === 200, `chief_accountant duyệt BC1 thành công (status ${chiefApproveB.status})`);
    const chiefReturnB = await api(CHIEF, `/vouchers/BC1/${bcId}/return-to-draft`, { method: 'POST' });
    assert(chiefReturnB.status === 200, `chief_accountant trả BC1 về nháp thành công (status ${chiefReturnB.status})`);

    console.log('[16] accountant xóa Báo Có (bank.delete, mới thêm — đã từng gửi duyệt nên chuyển "Đã hủy", chỉ kiểm tra permission được chấp nhận)...');
    const delB = await api(ACCOUNTANT, `/vouchers/BC1/${bcId}`, { method: 'DELETE' });
    assert(delB.status === 200, `accountant xóa BC1 thành công, đúng quyền bank.delete (status ${delB.status})`);
    await cleanupVoucher(pool, bcId, 'ph51', 'ct51');

    // ============================================================
    // PK1: xác nhận jv.update (quyền "chết" trước migration) nay thật sự có tác dụng
    // ============================================================
    console.log('\n=== PK1: xác nhận jv.update thật sự được kiểm tra (trước đây PUT dùng chung jv.create) ===\n');

    console.log('[17] accountant (đã có jv.update sẵn) sửa PK1 vẫn hoạt động bình thường (không hồi quy)...');
    const pk1Payload = (soCt, tien = 50000) => ({
      header: { ngay_ct: TODAY, so_ct: soCt, dien_giai: 'Test action-perm PK1', t_tien: tien },
      details: [
        { tk_i: TK_CASH, ps_no: tien, ps_co: 0, dien_giaii: 'No' },
        { tk_i: TK_BANK, ps_no: 0, ps_co: tien, dien_giaii: 'Co' },
      ],
    });
    const crJv = await api(ACCOUNTANT, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('AP-PK1-01')) });
    assert(crJv.status === 200, `accountant tạo PK1 thành công (status ${crJv.status})`);
    const jvId = crJv.body.data.stt_rec;
    const updJv = await api(ACCOUNTANT, `/vouchers/PK1/${jvId}`, { method: 'PUT', body: JSON.stringify(pk1Payload('AP-PK1-01', 55000)) });
    assert(updJv.status === 200, `accountant sửa PK1 thành công, dùng jv.update (status ${updJv.status})`);

    console.log('[18] Thu hồi tạm thời jv.update khỏi role accountant -> đăng nhập lại -> sửa PK1 phải bị chặn 403...');
    const roleRow = await pool.request().query(`SELECT id FROM roles WHERE code='accountant'`);
    const permRow = await pool.request().query(`SELECT id FROM permissions WHERE code='jv.update'`);
    const roleId = roleRow.recordset[0].id;
    const permId = permRow.recordset[0].id;
    const hadIt = await pool.request()
      .input('r', sql.UniqueIdentifier, roleId).input('p', sql.UniqueIdentifier, permId)
      .query(`SELECT COUNT(*) AS n FROM role_permissions WHERE role_id=@r AND permission_id=@p`);
    assert(hadIt.recordset[0].n === 1, 'Xác nhận trạng thái ban đầu: accountant đang CÓ jv.update (để khôi phục đúng sau test)');
    await pool.request().input('r', sql.UniqueIdentifier, roleId).input('p', sql.UniqueIdentifier, permId)
      .query(`DELETE FROM role_permissions WHERE role_id=@r AND permission_id=@p`);

    const ACCOUNTANT_NO_JVUPDATE = await login('ktvien', 'ktvien123');
    const updJvDenied = await api(ACCOUNTANT_NO_JVUPDATE, `/vouchers/PK1/${jvId}`, { method: 'PUT', body: JSON.stringify(pk1Payload('AP-PK1-01', 60000)) });
    assert(updJvDenied.status === 403 && updJvDenied.body.error.message.includes('jv.update'), `Không còn jv.update -> sửa PK1 bị chặn đúng permission (status ${updJvDenied.status}: "${updJvDenied.body.error?.message}")`);

    console.log('[19] Khôi phục jv.update cho accountant -> đăng nhập lại -> sửa PK1 lại thành công...');
    await pool.request().input('r', sql.UniqueIdentifier, roleId).input('p', sql.UniqueIdentifier, permId)
      .query(`INSERT INTO role_permissions (role_id, permission_id) VALUES (@r, @p)`);
    const restoredCheck = await pool.request()
      .input('r', sql.UniqueIdentifier, roleId).input('p', sql.UniqueIdentifier, permId)
      .query(`SELECT COUNT(*) AS n FROM role_permissions WHERE role_id=@r AND permission_id=@p`);
    assert(restoredCheck.recordset[0].n === 1, 'Đã khôi phục đúng 1 dòng role_permissions (không tạo trùng)');

    const ACCOUNTANT_RESTORED = await login('ktvien', 'ktvien123');
    const updJvOk = await api(ACCOUNTANT_RESTORED, `/vouchers/PK1/${jvId}`, { method: 'PUT', body: JSON.stringify(pk1Payload('AP-PK1-01', 65000)) });
    assert(updJvOk.status === 200, `Sau khi khôi phục, sửa PK1 lại thành công (status ${updJvOk.status})`);

    await api(ADMIN, `/vouchers/PK1/${jvId}`, { method: 'DELETE' });
    await cleanupVoucher(pool, jvId, 'ph11', 'ct11');

    console.log('==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL IFS-G1-ACTION-PERMISSION-T01 TESTS PASSED');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED (exception):', err.message, err.stack);
    process.exit(1);
  }
}

runTest();
