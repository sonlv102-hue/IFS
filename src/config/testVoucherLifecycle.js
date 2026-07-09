// testVoucherLifecycle.js — IFS-G1-VOUCHER-LIFECYCLE-T01
//
// Chứng minh vòng đời 5 trạng thái (Nháp/Chờ duyệt/Đã duyệt/Đã ghi sổ/Đã hủy) cho
// PK1/PT1/PC1/BC1/BN1 qua PostgreSQL... (voucherController.js dùng chung). Gọi thẳng API
// REST (không qua UI) để chứng minh không bypass được. Test cả 2 chế độ: không bắt buộc
// duyệt (default) và bắt buộc duyệt theo ma_ct (company_settings override).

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

const TK_A = '1111';    // Tiền Việt Nam — lá
const TK_B = '11212';   // TGNH VCB — lá
const TODAY = '2026-07-09';

function pk1Payload(soCt, tien = 100000) {
  return {
    header: { ngay_ct: TODAY, so_ct: soCt, dien_giai: 'Test lifecycle ' + soCt, t_tien: tien },
    details: [
      { tk_i: TK_A, ps_no: tien, ps_co: 0, dien_giaii: 'No' },
      { tk_i: TK_B, ps_no: 0, ps_co: tien, dien_giaii: 'Co' },
    ],
  };
}

async function cleanupVoucher(pool, sttRec, headerTable = 'ph11', detailTable = 'ct11') {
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
    console.log('IFS-G1-VOUCHER-LIFECYCLE-T01 — TEST');
    console.log('==================================================');

    console.log('[1] Đăng nhập admin...');
    const loginRes = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
    const H = { Authorization: `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };
    console.log('    OK: đăng nhập thành công');

    // Đảm bảo bắt đầu ở chế độ mặc định (không bắt buộc duyệt), dọn override cũ nếu có sót
    await pool.request().query(`DELETE FROM company_settings WHERE setting_key = 'require_approval_PK1'`);

    // ============================================================
    // CHẾ ĐỘ 1: KHÔNG bắt buộc duyệt (default)
    // ============================================================
    console.log('\n=== CHẾ ĐỘ 1: KHÔNG bắt buộc duyệt (require_approval_default=false) ===\n');

    console.log('[2] Nháp: tạo, sửa, xóa (đủ điều kiện — mới tạo, chưa gửi duyệt/ghi sổ)...');
    const c1 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-DEL-01')) });
    assert(c1.status === 200, `tạo draft thành công (status ${c1.status})`);
    const id1 = c1.body.data.stt_rec;
    const u1 = await api(H, `/vouchers/PK1/${id1}`, { method: 'PUT', body: JSON.stringify(pk1Payload('LC-DEL-01', 150000)) });
    assert(u1.status === 200, `Nháp sửa được (status ${u1.status})`);
    const d1 = await api(H, `/vouchers/PK1/${id1}`, { method: 'DELETE' });
    assert(d1.status === 200 && d1.body.message.includes('Xóa chứng từ thành công'), `Nháp mới (chưa gửi duyệt/ghi sổ) xóa VẬT LÝ được: "${d1.body.message}"`);
    const check1 = await pool.request().input('s', sql.VarChar, id1).query(`SELECT COUNT(*) AS n FROM ph11 WHERE stt_rec=@s`);
    assert(check1.recordset[0].n === 0, 'Xác nhận đã xóa vật lý khỏi DB (0 dòng còn lại)');

    console.log('[3] Nháp: ghi sổ trực tiếp (không bắt buộc duyệt) phải thành công...');
    const c2 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-DIRECT-POST')) });
    const id2 = c2.body.data.stt_rec;
    const p2 = await api(H, `/vouchers/PK1/${id2}/post`, { method: 'POST' });
    assert(p2.status === 200, `Nháp ghi sổ trực tiếp thành công khi không bắt buộc duyệt (status ${p2.status})`);
    const up2 = await api(H, `/vouchers/PK1/${id2}/unpost`, { method: 'POST' });
    assert(up2.status === 200, 'Hủy ghi sổ để dọn dẹp thành công');
    await cleanupVoucher(pool, id2);

    console.log('[4] Nháp gửi duyệt -> Chờ duyệt...');
    const c3 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-SUBMIT')) });
    const id3 = c3.body.data.stt_rec;
    const s3 = await api(H, `/vouchers/PK1/${id3}/submit`, { method: 'POST' });
    assert(s3.status === 200, `Gửi duyệt thành công (status ${s3.status})`);

    console.log('[5] Chờ duyệt: không sửa/xóa trực tiếp được...');
    const u3 = await api(H, `/vouchers/PK1/${id3}`, { method: 'PUT', body: JSON.stringify(pk1Payload('LC-SUBMIT', 999)) });
    assert(u3.status === 400, `Chờ duyệt SỬA bị chặn (status ${u3.status})`);
    const d3 = await api(H, `/vouchers/PK1/${id3}`, { method: 'DELETE' });
    assert(d3.status === 400, `Chờ duyệt XÓA bị chặn (status ${d3.status})`);
    const p3fail = await api(H, `/vouchers/PK1/${id3}/post`, { method: 'POST' });
    assert(p3fail.status === 400, `Chờ duyệt GHI SỔ trực tiếp bị chặn (status ${p3fail.status})`);

    console.log('[6] Chờ duyệt -> Duyệt (Đã duyệt)...');
    const ap3 = await api(H, `/vouchers/PK1/${id3}/approve`, { method: 'POST' });
    assert(ap3.status === 200, `Duyệt thành công (status ${ap3.status})`);

    console.log('[7] Đã duyệt: trả về nháp được (chưa ghi sổ)...');
    const rtd3 = await api(H, `/vouchers/PK1/${id3}/return-to-draft`, { method: 'POST' });
    assert(rtd3.status === 200, `Đã duyệt trả về Nháp thành công (status ${rtd3.status})`);
    const check3 = await pool.request().input('s', sql.VarChar, id3).query(`SELECT status FROM ph11 WHERE stt_rec=@s`);
    assert(check3.recordset[0].status.trim() === '0', 'Xác nhận đã về đúng trạng thái Nháp (0)');

    console.log('[8] Nháp đã từng gửi duyệt -> xóa KHÔNG xóa vật lý, chuyển "Đã hủy"...');
    const d3b = await api(H, `/vouchers/PK1/${id3}`, { method: 'DELETE' });
    assert(d3b.status === 200 && d3b.body.message.includes('Đã hủy'), `Xóa chứng từ đã từng gửi duyệt -> chuyển "Đã hủy": "${d3b.body.message}"`);
    const check3b = await pool.request().input('s', sql.VarChar, id3).query(`SELECT status FROM ph11 WHERE stt_rec=@s`);
    assert(check3b.recordset.length === 1 && check3b.recordset[0].status.trim() === '4', 'Xác nhận bản ghi VẪN CÒN trong DB, status = 4 (Đã hủy)');

    console.log('[9] Đã hủy: không sửa, không ghi sổ lại, không xóa vật lý...');
    const editCancelled = await api(H, `/vouchers/PK1/${id3}`, { method: 'PUT', body: JSON.stringify(pk1Payload('LC-SUBMIT', 1)) });
    assert(editCancelled.status === 400, `Đã hủy SỬA bị chặn (status ${editCancelled.status})`);
    const postCancelled = await api(H, `/vouchers/PK1/${id3}/post`, { method: 'POST' });
    assert(postCancelled.status === 400, `Đã hủy GHI SỔ LẠI bị chặn (status ${postCancelled.status})`);
    const deleteCancelled = await api(H, `/vouchers/PK1/${id3}`, { method: 'DELETE' });
    assert(deleteCancelled.status === 400, `Đã hủy XÓA VẬT LÝ bị chặn (status ${deleteCancelled.status})`);
    await cleanupVoucher(pool, id3);

    console.log('[10] Nháp đã từng ghi sổ (rồi hủy ghi sổ, quay lại Nháp) -> xóa vẫn KHÔNG xóa vật lý...');
    const c4 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-WAS-POSTED')) });
    const id4 = c4.body.data.stt_rec;
    await api(H, `/vouchers/PK1/${id4}/post`, { method: 'POST' });
    await api(H, `/vouchers/PK1/${id4}/unpost`, { method: 'POST' });
    const d4 = await api(H, `/vouchers/PK1/${id4}`, { method: 'DELETE' });
    assert(d4.status === 200 && d4.body.message.includes('Đã hủy'), `Nháp từng ghi sổ -> xóa chuyển "Đã hủy": "${d4.body.message}"`);
    await cleanupVoucher(pool, id4);

    console.log('[11] Đã ghi sổ: không sửa/xóa được (đã có từ trước, xác nhận không hồi quy)...');
    const c5 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-POSTED-GUARD')) });
    const id5 = c5.body.data.stt_rec;
    await api(H, `/vouchers/PK1/${id5}/post`, { method: 'POST' });
    const u5 = await api(H, `/vouchers/PK1/${id5}`, { method: 'PUT', body: JSON.stringify(pk1Payload('LC-POSTED-GUARD', 1)) });
    assert(u5.status === 400, `Đã ghi sổ SỬA bị chặn (status ${u5.status})`);
    const d5 = await api(H, `/vouchers/PK1/${id5}`, { method: 'DELETE' });
    assert(d5.status === 400, `Đã ghi sổ XÓA bị chặn (status ${d5.status})`);
    await api(H, `/vouchers/PK1/${id5}/unpost`, { method: 'POST' });
    await cleanupVoucher(pool, id5);

    console.log('[12] Trạng thái sai không thực hiện được hành động sai (bypass qua API)...');
    const c6 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-BYPASS')) });
    const id6 = c6.body.data.stt_rec;
    const approveDraft = await api(H, `/vouchers/PK1/${id6}/approve`, { method: 'POST' });
    assert(approveDraft.status === 400, `Duyệt trực tiếp từ Nháp (bỏ qua Chờ duyệt) bị chặn (status ${approveDraft.status})`);
    const returnDraftFromDraft = await api(H, `/vouchers/PK1/${id6}/return-to-draft`, { method: 'POST' });
    assert(returnDraftFromDraft.status === 400, `Trả về nháp khi đang ở Nháp bị chặn (status ${returnDraftFromDraft.status})`);
    const unpostDraft = await api(H, `/vouchers/PK1/${id6}/unpost`, { method: 'POST' });
    assert(unpostDraft.status === 400, `Hủy ghi sổ khi chưa ghi sổ bị chặn (status ${unpostDraft.status})`);
    await api(H, `/vouchers/PK1/${id6}`, { method: 'DELETE' });
    await cleanupVoucher(pool, id6);

    console.log('[13] PT1/BC1: xác nhận dùng chung code path — gửi duyệt/duyệt/ghi sổ hoạt động đúng...');
    for (const t of [
      { type: 'PT1', header: 'ph41', detail: 'ct41', tk: TK_A, tkI: TK_B },
      { type: 'BC1', header: 'ph51', detail: 'ct51', tk: TK_B, tkI: TK_A },
    ]) {
      const payload = {
        header: { ngay_ct: TODAY, so_ct: `LC-${t.type}`, dien_giai: `Test lifecycle ${t.type}`, tk: t.tk, ma_kh: '', t_tien: 80000 },
        details: [{ tk_i: t.tkI, tien: 80000, ma_kh_i: '', dien_giaii: 'test' }],
      };
      const cr = await api(H, `/vouchers/${t.type}`, { method: 'POST', body: JSON.stringify(payload) });
      assert(cr.status === 200, `${t.type} tạo draft thành công`);
      const tid = cr.body.data.stt_rec;
      const sub = await api(H, `/vouchers/${t.type}/${tid}/submit`, { method: 'POST' });
      assert(sub.status === 200, `${t.type} gửi duyệt thành công`);
      const app = await api(H, `/vouchers/${t.type}/${tid}/approve`, { method: 'POST' });
      assert(app.status === 200, `${t.type} duyệt thành công`);
      const pst = await api(H, `/vouchers/${t.type}/${tid}/post`, { method: 'POST' });
      assert(pst.status === 200, `${t.type} ghi sổ (từ Đã duyệt) thành công`);
      await api(H, `/vouchers/${t.type}/${tid}/unpost`, { method: 'POST' });
      await cleanupVoucher(pool, tid, t.header, t.detail);
    }

    // ============================================================
    // CHẾ ĐỘ 2: BẮT BUỘC duyệt theo ma_ct (override company_settings)
    // ============================================================
    console.log('\n=== CHẾ ĐỘ 2: BẮT BUỘC duyệt cho PK1 (require_approval_PK1=true) ===\n');
    await pool.request().query(`
      INSERT INTO company_settings (setting_key, setting_value, setting_label, setting_group)
      VALUES ('require_approval_PK1', 'true', N'Test bắt buộc duyệt PK1', 'approval')`);

    console.log('[14] Nháp KHÔNG ghi sổ trực tiếp được khi bắt buộc duyệt...');
    const c7 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload('LC-REQ-01')) });
    const id7 = c7.body.data.stt_rec;
    const p7 = await api(H, `/vouchers/PK1/${id7}/post`, { method: 'POST' });
    assert(p7.status === 400 && p7.body.error.code === 'INVALID_STATUS', `Nháp ghi sổ trực tiếp bị chặn khi bắt buộc duyệt (status ${p7.status})`);

    console.log('[15] Đủ chu trình Nháp -> Chờ duyệt -> Đã duyệt -> Ghi sổ khi bắt buộc duyệt...');
    const s7 = await api(H, `/vouchers/PK1/${id7}/submit`, { method: 'POST' });
    assert(s7.status === 200, 'Gửi duyệt thành công');
    const ap7 = await api(H, `/vouchers/PK1/${id7}/approve`, { method: 'POST' });
    assert(ap7.status === 200, 'Duyệt thành công');
    const p7b = await api(H, `/vouchers/PK1/${id7}/post`, { method: 'POST' });
    assert(p7b.status === 200, `Ghi sổ thành công sau khi đã duyệt (status ${p7b.status})`);
    await api(H, `/vouchers/PK1/${id7}/unpost`, { method: 'POST' });
    await cleanupVoucher(pool, id7);

    // Dọn dẹp override
    await pool.request().query(`DELETE FROM company_settings WHERE setting_key = 'require_approval_PK1'`);
    const checkSetting = await pool.request().query(`SELECT COUNT(*) AS n FROM company_settings WHERE setting_key='require_approval_PK1'`);
    assert(checkSetting.recordset[0].n === 0, 'Đã dọn dẹp cấu hình override, không để lại dữ liệu thừa');

    console.log('==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL IFS-G1-VOUCHER-LIFECYCLE-T01 TESTS PASSED');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED (exception):', err.message, err.stack);
    try {
      await pool.request().query(`DELETE FROM company_settings WHERE setting_key = 'require_approval_PK1'`);
    } catch (_) {}
    process.exit(1);
  }
}

runTest();
