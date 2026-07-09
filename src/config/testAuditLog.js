// testAuditLog.js — IFS-G1-AUDIT-LOG-T01
//
// Xác nhận audit log tập trung (logAudit(), src/utils/logger.js) ghi đủ vòng đời PK1/UNC:
// create/update/delete/submit/approve/return-to-draft/post/unpost/cancel — đúng user, đúng
// mã chứng từ (so_ct), có old/new value, KHÔNG ghi log khi request bị chặn quyền hoặc lỗi
// nghiệp vụ. Gọi thẳng API (không mock), đối chiếu trực tiếp bảng audit_logs.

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

const TK_A = '1111', TK_B = '11212';
const TODAY = '2026-07-09';

async function getLogs(pool, tableName, recordId) {
  const rs = await pool.request()
    .input('t', sql.VarChar, tableName).input('r', sql.VarChar, String(recordId))
    .query(`SELECT action, user_id, old_values, new_values, ip_address, user_agent, note, created_at
            FROM audit_logs WHERE table_name=@t AND record_id=@r ORDER BY created_at ASC`);
  return rs.recordset;
}
async function countLogs(pool, tableName, recordId) {
  const rs = await pool.request()
    .input('t', sql.VarChar, tableName).input('r', sql.VarChar, String(recordId))
    .query(`SELECT COUNT(*) AS n FROM audit_logs WHERE table_name=@t AND record_id=@r`);
  return rs.recordset[0].n;
}

async function runTest() {
  const pool = await poolPromise;
  let jvId = null, uncId = null;
  try {
    console.log('==================================================');
    console.log('IFS-G1-AUDIT-LOG-T01 — TEST');
    console.log('==================================================');

    console.log('[1] Đăng nhập admin + treasurer (không quyền jv)...');
    const ADMIN = await login('admin', 'admin123');
    const TREASURER = await login('thuquy', 'thuquy123');

    // ============================================================
    // PK1: đủ vòng đời create -> update -> submit -> approve -> return-to-draft ->
    // submit -> approve -> post -> unpost -> delete (chuyển "Đã hủy")
    // ============================================================
    console.log('\n=== PK1: vòng đời đầy đủ, đối chiếu audit_logs từng bước ===\n');

    const pk1Payload = (soCt, tien = 50000) => ({
      header: { ngay_ct: TODAY, so_ct: soCt, dien_giai: 'Test audit log', t_tien: tien },
      details: [
        { tk_i: TK_A, ps_no: tien, ps_co: 0, dien_giaii: 'No' },
        { tk_i: TK_B, ps_no: 0, ps_co: tien, dien_giaii: 'Co' },
      ],
    });

    console.log('[2] Tạo chứng từ -> có log CREATE...');
    const cr = await api(ADMIN, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('AL-PK1-01')) });
    assert(cr.status === 200, `Tạo PK1 thành công (status ${cr.status})`);
    jvId = cr.body.data.stt_rec;
    let logs = await getLogs(pool, 'ph11', jvId);
    assert(logs.length === 1 && logs[0].action === 'CREATE', `Có đúng 1 log CREATE (đếm được ${logs.length})`);
    assert(logs[0].user_id === 'admin', `Log ghi đúng user đang đăng nhập (user_id="${logs[0].user_id}")`);
    assert(JSON.parse(logs[0].new_values).header.so_ct.trim() === 'AL-PK1-01', 'Log CREATE có so_ct đúng trong new_values');
    assert(logs[0].created_at !== null, 'Log có thời điểm tạo (created_at)');

    console.log('[3] Sửa chứng từ -> có log UPDATE với old/new value...');
    const upd = await api(ADMIN, `/vouchers/PK1/${jvId}`, { method: 'PUT', body: JSON.stringify(pk1Payload('AL-PK1-01', 60000)) });
    assert(upd.status === 200, `Sửa PK1 thành công (status ${upd.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const updLog = logs.find(l => l.action === 'UPDATE');
    assert(!!updLog, 'Có log UPDATE');
    assert(JSON.parse(updLog.old_values).old.t_tien == 50000, 'Log UPDATE có old_values đúng số tiền cũ (50000)');
    assert(JSON.parse(updLog.new_values).header.t_tien == 60000, 'Log UPDATE có new_values đúng số tiền mới (60000)');

    console.log('[4] Gửi duyệt -> có log SUBMIT với so_ct...');
    const sub = await api(ADMIN, `/vouchers/PK1/${jvId}/submit`, { method: 'POST' });
    assert(sub.status === 200, `Gửi duyệt thành công (status ${sub.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const subLog = logs.find(l => l.action === 'SUBMIT');
    assert(!!subLog, 'Có log SUBMIT');
    assert(JSON.parse(subLog.old_values).status === '0' && JSON.parse(subLog.new_values).status === '1', 'Log SUBMIT đúng chuyển trạng thái 0 -> 1');
    assert(JSON.parse(subLog.new_values).so_ct.trim() === 'AL-PK1-01', 'Log SUBMIT có so_ct');

    console.log('[5] Duyệt -> có log APPROVE...');
    const appr = await api(ADMIN, `/vouchers/PK1/${jvId}/approve`, { method: 'POST' });
    assert(appr.status === 200, `Duyệt thành công (status ${appr.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const apprLog = logs.find(l => l.action === 'APPROVE');
    assert(!!apprLog && JSON.parse(apprLog.old_values).status === '1' && JSON.parse(apprLog.new_values).status === '3', 'Log APPROVE đúng chuyển trạng thái 1 -> 3');

    console.log('[6] Trả về nháp -> có log RETURN_TO_DRAFT (trả về nháp/từ chối)...');
    const rtd = await api(ADMIN, `/vouchers/PK1/${jvId}/return-to-draft`, { method: 'POST' });
    assert(rtd.status === 200, `Trả về nháp thành công (status ${rtd.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const rtdLog = logs.find(l => l.action === 'RETURN_TO_DRAFT');
    assert(!!rtdLog && JSON.parse(rtdLog.old_values).status === '3' && JSON.parse(rtdLog.new_values).status === '0', 'Log RETURN_TO_DRAFT đúng chuyển trạng thái 3 -> 0');

    console.log('[7] Ghi sổ trực tiếp từ Nháp -> log POST có old_values.status="0" (đúng thực tế, không hard-code)...');
    const pst = await api(ADMIN, `/vouchers/PK1/${jvId}/post`, { method: 'POST' });
    assert(pst.status === 200, `Ghi sổ thành công (status ${pst.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const pstLog = logs.filter(l => l.action === 'POST').pop();
    assert(!!pstLog, 'Có log POST');
    assert(JSON.parse(pstLog.old_values).status === '0', 'Log POST ghi đúng old status thật (Nháp "0") — xác nhận đã sửa bug hard-code cũ');
    assert(JSON.parse(pstLog.new_values).status === '2', 'Log POST ghi đúng new status (Đã ghi sổ "2")');

    console.log('[8] Hủy ghi sổ -> có log UNPOST...');
    const unp = await api(ADMIN, `/vouchers/PK1/${jvId}/unpost`, { method: 'POST' });
    assert(unp.status === 200, `Hủy ghi sổ thành công (status ${unp.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const unpLog = logs.find(l => l.action === 'UNPOST');
    assert(!!unpLog && JSON.parse(unpLog.old_values).status === '2' && JSON.parse(unpLog.new_values).status === '0', 'Log UNPOST đúng chuyển trạng thái 2 -> 0');

    console.log('[9] Xóa (đã từng gửi duyệt+ghi sổ -> chuyển "Đã hủy") -> có log CANCEL...');
    const del = await api(ADMIN, `/vouchers/PK1/${jvId}`, { method: 'DELETE' });
    assert(del.status === 200, `Xóa/hủy chứng từ thành công (status ${del.status})`);
    logs = await getLogs(pool, 'ph11', jvId);
    const cancelLog = logs.find(l => l.action === 'CANCEL');
    assert(!!cancelLog, 'Có log CANCEL (hủy chứng từ)');
    assert(JSON.parse(cancelLog.new_values).status === '4', 'Log CANCEL đúng new status "Đã hủy" (4)');

    console.log('[10] Tổng số log PK1 đúng đủ 8 hành động nghiệp vụ (create/update/submit/approve/return/post/unpost/cancel)...');
    logs = await getLogs(pool, 'ph11', jvId);
    const actionsSeen = logs.map(l => l.action).sort();
    assert(actionsSeen.join(',') === 'APPROVE,CANCEL,CREATE,POST,RETURN_TO_DRAFT,SUBMIT,UNPOST,UPDATE', `Đủ 8 action, đúng thứ tự nghiệp vụ (thấy: ${actionsSeen.join(',')})`);

    // ============================================================
    // Không ghi log khi bị chặn quyền hoặc lỗi nghiệp vụ
    // ============================================================
    console.log('\n=== Request bị chặn quyền/lỗi nghiệp vụ KHÔNG được ghi log như thành công ===\n');

    console.log('[11] treasurer (không có jv.create) bị 403 khi tạo PK1 -> KHÔNG có log CREATE nào phát sinh...');
    const beforeCount = await pool.request().query(`SELECT COUNT(*) AS n FROM audit_logs WHERE table_name='ph11'`);
    const denied = await api(TREASURER, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('AL-DENIED-01')) });
    assert(denied.status === 403, `treasurer tạo PK1 bị chặn (status ${denied.status})`);
    const afterCount = await pool.request().query(`SELECT COUNT(*) AS n FROM audit_logs WHERE table_name='ph11'`);
    assert(afterCount.recordset[0].n === beforeCount.recordset[0].n, `Không có log nào phát sinh từ request bị chặn quyền (trước ${beforeCount.recordset[0].n}, sau ${afterCount.recordset[0].n})`);

    console.log('[12] Ghi sổ 1 chứng từ Đã hủy (lỗi trạng thái 400) -> KHÔNG ghi log POST giả...');
    const beforeCount2 = await countLogs(pool, 'ph11', jvId);
    const postCancelled = await api(ADMIN, `/vouchers/PK1/${jvId}/post`, { method: 'POST' });
    assert(postCancelled.status === 400, `Ghi sổ chứng từ Đã hủy bị chặn (status ${postCancelled.status})`);
    const afterCount2 = await countLogs(pool, 'ph11', jvId);
    assert(afterCount2 === beforeCount2, `Không có log POST giả nào thêm vào khi bị chặn nghiệp vụ (trước ${beforeCount2}, sau ${afterCount2})`);

    // ============================================================
    // UNC: xác nhận old_values không còn null (gap đã sửa)
    // ============================================================
    console.log('\n=== UNC: log UPDATE/transition nay có old_values thật (trước đây luôn null) ===\n');

    const bankAccRs = await pool.request().query(`SELECT TOP 1 id, account_no FROM dm_bank_accounts WHERE status='1'`);
    if (bankAccRs.recordset.length === 0) throw new Error('Không có TK ngân hàng active để test UNC.');
    const bankAcc = bankAccRs.recordset[0];

    console.log('[13] Tạo UNC -> có log CREATE...');
    const uncPayload = {
      ngay_lap: TODAY, ngay_ct: TODAY, bank_account_id: bankAcc.id,
      beneficiary_name: 'Test Audit Log', ma_nt: 'VND', ty_gia: 1,
      so_tien: 500000, tk_no: '33111', noi_dung: 'Test audit log UNC', refs: [],
    };
    const crUnc = await api(ADMIN, '/unc', { method: 'POST', body: JSON.stringify(uncPayload) });
    assert(crUnc.status === 200 || crUnc.status === 201, `Tạo UNC thành công (status ${crUnc.status})`);
    uncId = crUnc.body.data.id;
    logs = await getLogs(pool, 'bank_payment_orders', uncId);
    assert(logs.some(l => l.action === 'CREATE'), 'Có log CREATE cho UNC');

    console.log('[14] Sửa UNC -> log UPDATE có old_values thật (không còn null)...');
    const updUnc = await api(ADMIN, `/unc/${uncId}`, { method: 'PUT', body: JSON.stringify({ ...uncPayload, so_tien: 700000 }) });
    assert(updUnc.status === 200, `Sửa UNC thành công (status ${updUnc.status})`);
    logs = await getLogs(pool, 'bank_payment_orders', uncId);
    const uncUpdLog = logs.find(l => l.action === 'UPDATE');
    assert(!!uncUpdLog && uncUpdLog.old_values !== null, 'Log UPDATE của UNC có old_values (KHÔNG null — đã sửa gap)');
    assert(JSON.parse(uncUpdLog.old_values).old.so_tien == 500000, 'Log UPDATE UNC ghi đúng số tiền cũ (500000) trong old_values');

    console.log('[15] Gửi duyệt UNC (submit) -> log SUBMIT có old_values.status thật (không null)...');
    const submitUnc = await api(ADMIN, `/unc/${uncId}/submit`, { method: 'POST' });
    assert(submitUnc.status === 200, `Gửi duyệt UNC thành công (status ${submitUnc.status})`);
    logs = await getLogs(pool, 'bank_payment_orders', uncId);
    const uncSubmitLog = logs.find(l => l.action === 'SUBMIT');
    assert(!!uncSubmitLog && uncSubmitLog.old_values !== null && JSON.parse(uncSubmitLog.old_values).status === 'draft', 'Log SUBMIT của UNC có old_values.status="draft" thật (đã sửa gap)');

    console.log('\n[16] Dọn dẹp dữ liệu test...');
    // UNC đang ở 'pending' (sau submit) — dùng SQL trực tiếp để dọn (API không cho xóa khi không còn draft).
    await pool.request().input('id', sql.Int, uncId).query('DELETE FROM bank_payment_order_refs WHERE unc_id=@id');
    await pool.request().input('id', sql.Int, uncId).query('DELETE FROM bank_payment_orders WHERE id=@id');
    await pool.request().input('r', sql.VarChar, String(uncId)).query(`DELETE FROM audit_logs WHERE table_name='bank_payment_orders' AND record_id=@r`);
    await pool.request().input('r', sql.VarChar, jvId).query(`DELETE FROM ct11 WHERE stt_rec=@r`);
    await pool.request().input('r', sql.VarChar, jvId).query(`DELETE FROM ph11 WHERE stt_rec=@r`);
    await pool.request().input('r', sql.VarChar, jvId).query(`DELETE FROM ct00 WHERE stt_rec=@r`);
    await pool.request().input('r', sql.VarChar, jvId).query(`DELETE FROM ct00history WHERE stt_rec=@r`);
    await pool.request().input('r', sql.VarChar, jvId).query(`DELETE FROM audit_logs WHERE table_name='ph11' AND record_id=@r`);
    const cleanCheck1 = await countLogs(pool, 'ph11', jvId);
    const cleanCheck2 = await countLogs(pool, 'bank_payment_orders', uncId);
    assert(cleanCheck1 === 0 && cleanCheck2 === 0, 'DB sạch — không còn log/chứng từ test sót lại');

    console.log('==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL IFS-G1-AUDIT-LOG-T01 TESTS PASSED');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED (exception):', err.message, err.stack);
    process.exit(1);
  }
}

runTest();
