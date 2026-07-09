// testPeriodLockEnforcement.js — IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01
//
// Chứng minh khóa kỳ kế toán chặn được TẠO MỚI/SỬA/XÓA/GHI SỔ/HỦY GHI SỔ cho đúng phạm vi
// bắt buộc: PK1 (Phiếu kế toán), PT1 (Phiếu thu), PC1 (Phiếu chi), BC1 (Báo Có), BN1 (Báo Nợ)
// — dùng chung voucherController.js — và UNC (Ủy nhiệm chi) — uncService.js/uncController.js.
//
// Gọi THẲNG API REST (không qua UI) để chứng minh không thể bypass qua API, đúng yêu cầu.
// Dùng 1 kỳ kế toán riêng (2078-01, tạo/xóa trong chính test này — không đụng dữ liệu/kỳ
// thật) để lock/unlock thật qua API POST /periods/:id/lock|unlock, không giả lập.
//
// PK1 và UNC được test đầy đủ cả 5 thao tác (2 luồng khác code path: voucherController.js
// dùng chung cho PK1/PT1/PC1/BC1/BN1, uncService.js là code path riêng cho UNC — mỗi luồng
// chỉ cần xác nhận đầy đủ 1 lần). PT1/PC1/BC1/BN1 dùng CHUNG 100% code với PK1 (cùng hàm
// createVoucher/updateVoucher/deleteVoucher/postVoucher/unpostVoucher, chỉ khác tham số
// `type`) — test riêng "tạo mới bị chặn" cho từng loại để có bằng chứng tường minh theo
// đúng yêu cầu liệt kê từng loại, không cần lặp lại cả 5 thao tác x 5 loại (dư thừa).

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

const LOCKED_DATE = '2078-01-15';
const TK_A = '1111';     // Tiền Việt Nam — lá
const TK_B = '11212';    // TGNH VCB — lá
const TK_C = '131212';   // Phải thu KH VN-VND — lá
const TK_D = '33114';    // Phải trả NCC hàng SX-VND — lá

async function runTest() {
  const pool = await poolPromise;
  let periodId = null;
  try {
    console.log('==================================================');
    console.log('IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01 — TEST');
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

    console.log('[2] Tạo kỳ kế toán riêng cho test (2078-01, chưa khóa)...');
    const insRs = await pool.request()
      .input('y', sql.SmallInt, 2078).input('m', sql.TinyInt, 1)
      .input('f', sql.Date, '2078-01-01').input('t', sql.Date, '2078-01-31')
      .query(`INSERT INTO accounting_periods (period_year, period_month, period_type, from_date, to_date, status)
              OUTPUT INSERTED.id VALUES (@y, @m, 'monthly', @f, @t, 'open')`);
    periodId = insRs.recordset[0].id;
    assert(!!periodId, `tạo kỳ test 2078-01 thành công, id=${periodId}`);

    // ========== [3] PK1 — đủ 5 thao tác (đại diện voucherController.js dùng chung) ==========
    console.log('[3] PK1 — kiểm chứng đủ 5 thao tác (tạo/sửa/xóa/ghi sổ/hủy ghi sổ)...');
    const pk1Payload = {
      header: { ngay_ct: LOCKED_DATE, so_ct: 'LOCK-PK1', dien_giai: 'Test khóa kỳ PK1', t_tien: 500000 },
      details: [
        { tk_i: TK_A, ps_no: 500000, ps_co: 0, dien_giaii: 'No' },
        { tk_i: TK_B, ps_no: 0, ps_co: 500000, dien_giaii: 'Co' },
      ],
    };
    // 3.1 Tạo draft trong khi kỳ CHƯA khóa — phải thành công (để có dữ liệu test sửa/xóa/ghi sổ)
    const cPk1 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify(pk1Payload) });
    assert(cPk1.status === 200, `PK1 tạo draft khi kỳ MỞ thành công (status ${cPk1.status})`);
    const pk1Id = cPk1.body.data?.stt_rec;

    // 3.2 Khóa kỳ qua API thật
    const lockRs = await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Test IFS-G1-P0-LOCK' }) });
    assert(lockRs.status === 200, `Khóa kỳ 2078-01 qua API thành công (status ${lockRs.status})`);

    // 3.3 Tạo mới bị chặn
    const c2Pk1 = await api(H, '/vouchers/PK1', { method: 'POST', body: JSON.stringify({ ...pk1Payload, header: { ...pk1Payload.header, so_ct: 'LOCK-PK1-2' } }) });
    assert(c2Pk1.status === 409 && c2Pk1.body.error?.code === 'PERIOD_LOCKED', `PK1 TẠO MỚI bị chặn khi kỳ khóa (status ${c2Pk1.status}, code ${c2Pk1.body.error?.code})`);

    // 3.4 Sửa bị chặn
    const uPk1 = await api(H, `/vouchers/PK1/${pk1Id}`, { method: 'PUT', body: JSON.stringify({ ...pk1Payload, header: { ...pk1Payload.header, dien_giai: 'Sửa khi khóa' } }) });
    assert(uPk1.status === 409 && uPk1.body.error?.code === 'PERIOD_LOCKED', `PK1 SỬA bị chặn khi kỳ khóa (status ${uPk1.status}, code ${uPk1.body.error?.code})`);

    // 3.5 Xóa bị chặn
    const dPk1 = await api(H, `/vouchers/PK1/${pk1Id}`, { method: 'DELETE' });
    assert(dPk1.status === 409 && dPk1.body.error?.code === 'PERIOD_LOCKED', `PK1 XÓA bị chặn khi kỳ khóa (status ${dPk1.status}, code ${dPk1.body.error?.code})`);

    // 3.6 Ghi sổ bị chặn
    const pPk1 = await api(H, `/vouchers/PK1/${pk1Id}/post`, { method: 'POST' });
    assert(pPk1.status === 409 && pPk1.body.error?.code === 'PERIOD_LOCKED', `PK1 GHI SỔ bị chặn khi kỳ khóa (status ${pPk1.status}, code ${pPk1.body.error?.code})`);

    // 3.7 Mở lại kỳ — thao tác phải hoạt động lại bình thường
    const unlockRs1 = await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Mo lai de tiep tuc test' }) });
    assert(unlockRs1.status === 200, `Mở lại kỳ 2078-01 thành công (status ${unlockRs1.status})`);
    const pPk1b = await api(H, `/vouchers/PK1/${pk1Id}/post`, { method: 'POST' });
    assert(pPk1b.status === 200, `PK1 ghi sổ thành công sau khi mở lại kỳ (status ${pPk1b.status})`);

    // 3.8 Khóa lại — hủy ghi sổ phải bị chặn
    await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Lock lai test unpost' }) });
    const upPk1 = await api(H, `/vouchers/PK1/${pk1Id}/unpost`, { method: 'POST' });
    assert(upPk1.status === 409 && upPk1.body.error?.code === 'PERIOD_LOCKED', `PK1 HỦY GHI SỔ bị chặn khi kỳ khóa (status ${upPk1.status}, code ${upPk1.body.error?.code})`);

    // Dọn dẹp PK1: mở kỳ, hủy ghi sổ, xóa draft
    await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Don dep test PK1' }) });
    await api(H, `/vouchers/PK1/${pk1Id}/unpost`, { method: 'POST' });
    await api(H, `/vouchers/PK1/${pk1Id}`, { method: 'DELETE' });
    console.log('    (đã dọn dẹp chứng từ PK1 test)');

    // ========== [4] PT1/PC1/BC1/BN1 — tạo mới bị chặn khi khóa (dùng chung code PK1) ==========
    console.log('[4] PT1/PC1/BC1/BN1 — xác nhận từng loại đều bị chặn TẠO MỚI khi kỳ khóa...');
    await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Lock cho test 4 loai con lai' }) });

    const otherTypes = [
      { type: 'PT1', tk: TK_A, tkI: TK_C }, // Phiếu thu: Nợ quỹ / Có phải thu
      { type: 'PC1', tk: TK_A, tkI: TK_D }, // Phiếu chi: Nợ phải trả / Có quỹ (mô hình chung, chỉ cần payload hợp lệ cấu trúc)
      { type: 'BC1', tk: TK_B, tkI: TK_C }, // Báo Có: Nợ NH / Có phải thu
      { type: 'BN1', tk: TK_B, tkI: TK_D }, // Báo Nợ: Nợ phải trả / Có NH
    ];
    for (const t of otherTypes) {
      const payload = {
        header: { ngay_ct: LOCKED_DATE, so_ct: `LOCK-${t.type}`, dien_giai: `Test khóa kỳ ${t.type}`, tk: t.tk, ma_kh: '', t_tien: 200000 },
        details: [{ tk_i: t.tkI, tien: 200000, ma_kh_i: '', dien_giaii: 'test' }],
      };
      const r = await api(H, `/vouchers/${t.type}`, { method: 'POST', body: JSON.stringify(payload) });
      assert(r.status === 409 && r.body.error?.code === 'PERIOD_LOCKED', `${t.type} TẠO MỚI bị chặn khi kỳ khóa (status ${r.status}, code ${r.body.error?.code})`);
    }
    await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Don dep test 4 loai' }) });

    // ========== [5] UNC — đủ 5 thao tác (code path riêng, mới sửa trong ticket này) ==========
    console.log('[5] UNC — kiểm chứng đủ 5 thao tác (tạo/sửa/xóa/ghi sổ/hủy ghi sổ)...');
    const listBa = await api(H, '/bank-accounts');
    const bankAccountId = listBa.body.data.items.find((b) => b.tk.trim() === TK_B)?.id || listBa.body.data.items[0]?.id;
    if (!bankAccountId) throw new Error('Không tìm thấy bank_account để test UNC.');

    const uncPayload = {
      so_unc: `LOCK-UNC-${Date.now()}`.slice(0, 20), ngay_lap: LOCKED_DATE, ngay_ct: LOCKED_DATE, ma_dvcs: 'CTY',
      bank_account_id: bankAccountId, beneficiary_name: 'Test khóa kỳ UNC', beneficiary_bank: 'Test Bank',
      noi_dung: 'IFS-G1-P0-LOCK test', ma_nt: 'VND', ty_gia: 1, so_tien: 300000, tk_no: TK_D,
      refs: [{ ref_type: 'manual', ref_no: `REF-LOCK-${Date.now()}`, ref_amount: 300000, note: 'test' }],
    };
    // 5.1 Tạo draft khi kỳ MỞ — thành công
    const cUnc = await api(H, '/unc', { method: 'POST', body: JSON.stringify(uncPayload) });
    assert(cUnc.status === 201, `UNC tạo draft khi kỳ MỞ thành công (status ${cUnc.status})`);
    const uncId = cUnc.body.data?.id;

    // 5.2 Khóa kỳ
    await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Lock cho test UNC' }) });

    // 5.3 Tạo mới bị chặn
    const c2Unc = await api(H, '/unc', { method: 'POST', body: JSON.stringify({ ...uncPayload, so_unc: `LOCK-UNC2-${Date.now()}`.slice(0, 20) }) });
    assert(c2Unc.status === 409 && c2Unc.body.error?.code === 'PERIOD_LOCKED', `UNC TẠO MỚI bị chặn khi kỳ khóa (status ${c2Unc.status}, code ${c2Unc.body.error?.code})`);

    // 5.4 Sửa bị chặn
    const uUnc = await api(H, `/unc/${uncId}`, { method: 'PUT', body: JSON.stringify({ ...uncPayload, noi_dung: 'Sua khi khoa' }) });
    assert(uUnc.status === 409 && uUnc.body.error?.code === 'PERIOD_LOCKED', `UNC SỬA bị chặn khi kỳ khóa (status ${uUnc.status}, code ${uUnc.body.error?.code})`);

    // 5.5 Xóa bị chặn
    const dUnc = await api(H, `/unc/${uncId}`, { method: 'DELETE' });
    assert(dUnc.status === 409 && dUnc.body.error?.code === 'PERIOD_LOCKED', `UNC XÓA bị chặn khi kỳ khóa (status ${dUnc.status}, code ${dUnc.body.error?.code})`);

    // 5.6 Mở lại kỳ — đẩy UNC qua vòng đời submit→approve→send→paid (không bị khóa kỳ chi phối,
    // đây không phải bước ghi ct00) rồi khóa lại để test post bị chặn
    await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Mo de day workflow UNC' }) });
    for (const step of ['submit', 'approve', 'send', 'paid']) {
      const r = await api(H, `/unc/${uncId}/${step}`, { method: 'POST' });
      if (r.status !== 200) throw new Error(`UNC transition '${step}' thất bại: ${JSON.stringify(r.body)}`);
    }
    await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Lock lai test post UNC' }) });

    // 5.7 Ghi sổ bị chặn
    const pUnc = await api(H, `/unc/${uncId}/post`, { method: 'POST' });
    assert(pUnc.status === 409 && pUnc.body.error?.code === 'PERIOD_LOCKED', `UNC GHI SỔ bị chặn khi kỳ khóa (status ${pUnc.status}, code ${pUnc.body.error?.code})`);

    // 5.8 Mở lại — ghi sổ thành công
    await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Mo de ghi so UNC' }) });
    const pUncB = await api(H, `/unc/${uncId}/post`, { method: 'POST' });
    assert(pUncB.status === 200, `UNC ghi sổ thành công sau khi mở lại kỳ (status ${pUncB.status})`);

    // 5.9 Khóa lại — hủy ghi sổ bị chặn
    await api(H, `/periods/${periodId}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Lock lai test unpost UNC' }) });
    const upUnc = await api(H, `/unc/${uncId}/unpost`, { method: 'POST' });
    assert(upUnc.status === 409 && upUnc.body.error?.code === 'PERIOD_LOCKED', `UNC HỦY GHI SỔ bị chặn khi kỳ khóa (status ${upUnc.status}, code ${upUnc.body.error?.code})`);

    // Dọn dẹp UNC: sau unpost, status quay về 'paid' (không phải 'draft') — TRANSITIONS
    // không cho 'paid' -> 'cancelled'/'draft' qua API (đúng nghiệp vụ: đã ghi nhận thanh
    // toán thì không "hủy" ngầm được), nên DELETE /unc/:id (chỉ nhận status='draft') chắc
    // chắn thất bại nếu gọi qua API. Dọn trực tiếp bằng SQL (cùng cách đã dùng cho
    // accounting_periods) — không phải lỗi ứng dụng, chỉ là hạn chế cleanup của bản thân
    // kịch bản test này.
    await api(H, `/periods/${periodId}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Don dep test UNC' }) });
    await api(H, `/unc/${uncId}/unpost`, { method: 'POST' });
    await pool.request().input('id', sql.Int, uncId).query('DELETE FROM bank_payment_order_refs WHERE unc_id = @id');
    await pool.request().input('id', sql.Int, uncId).query('DELETE FROM bank_payment_orders WHERE id = @id');
    const uncGone = await pool.request().input('id', sql.Int, uncId).query('SELECT COUNT(*) AS n FROM bank_payment_orders WHERE id = @id');
    assert(uncGone.recordset[0].n === 0, 'Đã dọn dẹp chứng từ UNC test, không để lại dữ liệu thừa');

    // ========== [6] Dọn dẹp kỳ test (đúng thứ tự FK: unlock_log trước, period sau) ==========
    console.log('[6] Dọn dẹp kỳ kế toán test 2078-01...');
    await pool.request().input('pid', sql.Int, periodId).query('DELETE FROM period_unlock_log WHERE period_id = @pid');
    await pool.request().input('id', sql.Int, periodId).query('DELETE FROM accounting_periods WHERE id = @id');
    const checkGone = await pool.request().input('id', sql.Int, periodId).query('SELECT COUNT(*) AS n FROM accounting_periods WHERE id = @id');
    assert(checkGone.recordset[0].n === 0, 'Đã xóa sạch kỳ test 2078-01, không để lại dữ liệu thừa');

    console.log('==================================================');
    console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
    console.log('==================================================');
    if (failed > 0) { console.error('❌ CÓ TEST FAILED'); process.exit(1); }
    console.log('✅ ALL IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01 TESTS PASSED');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED (exception):', err.message);
    // Cố gắng dọn dẹp kỳ test nếu còn sót lại, không để lại dữ liệu rác
    if (periodId) {
      try {
        await pool.request().input('pid', sql.Int, periodId).query('DELETE FROM period_unlock_log WHERE period_id = @pid');
        await pool.request().input('id', sql.Int, periodId).query('DELETE FROM accounting_periods WHERE id = @id');
        console.error('    (đã dọn dẹp kỳ test 2078-01 sau lỗi)');
      } catch (cleanupErr) {
        console.error('    CẢNH BÁO: dọn dẹp kỳ test thất bại, có thể còn sót kỳ 2078-01:', cleanupErr.message);
      }
    }
    process.exit(1);
  }
}

runTest();
