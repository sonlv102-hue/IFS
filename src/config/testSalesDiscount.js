// testSalesDiscount.js
// Node.js native fetch E2E Test for SALE-DISC-T01 (Giảm giá hàng bán sau ghi sổ)
// docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 4.
//
// Kịch bản: validate header/dòng -> chặn giảm giá hóa đơn CHƯA ghi sổ (phải sửa trực tiếp) ->
// tạo giảm giá cho hóa đơn đã posted -> tự động hạch toán -> đối chiếu sổ chi tiết (Nợ 511+3331
// / Có 131) -> bút toán hóa đơn GỐC không đổi -> chặn ghi sổ trùng/hủy khi chưa unpost -> hủy
// ghi sổ (terminal) -> REVERSED chặn mọi thao tác tiếp -> giới hạn lũy kế "giá trị còn có thể
// giảm" qua nhiều chứng từ -> thuế suất gốc lưu đúng theo dòng (không theo thuế suất hiện hành)
// -> 1 chứng từ giảm giá cho nhiều hóa đơn khác nhau -> ngoại lệ TK sai vào Exception Center ->
// kỳ khóa -> phân trang -> permission 403.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

// TK thật đã xác nhận (khớp testSalesInvoice.js, không suy đoán):
// 131212 (Phải thu từ khách hàng VN-VND, leaf, 131) — TK Có chứng từ giảm giá + TK gốc hóa đơn
// 51111  (Doanh thu bán hàng hóa_Vải, leaf, 511) — TK Nợ giảm doanh thu
// 33311  (Thuế GTGT đầu ra, leaf, 3331) — TK Nợ giảm thuế
const TK_NO_DT = '51111';
const TK_NO_THUE = '33311';
const TK_CO = '131212';
const MA_KH = 'ASUP000';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('    OK: ' + msg);
}
function round2(x) { return Math.round((parseFloat(x) || 0) * 100) / 100; }

async function createInvoice(headers, { soHd, tienHang, tienThue, autoPost }) {
  const payload = {
    so_hd: soHd, ngay_hd: '2026-07-08', ngay_ct: '2026-07-08', ma_dvcs: 'CTY',
    ma_kh: MA_KH, dien_giai: `HĐ test SALE-DISC-T01 — ${soHd}`,
    tien_hang: tienHang, tien_thue: tienThue,
    tk_no: '131212', tk_co_dt: '51111', tk_co_thue: '33311',
  };
  const c = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify(payload) });
  if (c.status !== 201) throw new Error(`Create invoice ${soHd} failed: ` + JSON.stringify(c.body));
  const id = c.body.data.id;
  if (autoPost) {
    const confirmRes = await api(headers, `/sales-invoices/${id}/confirm`, { method: 'POST' });
    if (!confirmRes.body.data.autoPosted) throw new Error(`Auto-post invoice ${soHd} failed: ` + JSON.stringify(confirmRes.body));
  }
  return { id, soHd, tienHang: round2(tienHang), tienThue: round2(tienThue) };
}

async function runTest() {
  let lockedPeriodId = null;
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR SALE-DISC-T01 (sales_discounts, giảm giá sau ghi sổ)');
    console.log('==================================================');

    console.log('[1] Logging in as admin...');
    const loginRes = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
    const headers = { 'Authorization': `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };
    console.log('    Token acquired successfully.');

    const uniq = Date.now().toString().slice(-10);

    console.log('[2] Missing required header/lines must be rejected...');
    const missingHeader = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({ lines: [] }) });
    assert(missingHeader.status === 400, `expected 400 for missing header, got ${missingHeader.status}`);

    console.log('[3] Creating invoices for test (2 posted, 1 draft)...');
    const inv1 = await createInvoice(headers, { soHd: `HDD1-${uniq}`, tienHang: 10000000, tienThue: 1000000, autoPost: true });
    const inv2 = await createInvoice(headers, { soHd: `HDD2-${uniq}`, tienHang: 5000000, tienThue: 400000, autoPost: true });
    const inv3 = await createInvoice(headers, { soHd: `HDD3-${uniq}`, tienHang: 3000000, tienThue: 300000, autoPost: true });
    const invDraft = await createInvoice(headers, { soHd: `HDDD-${uniq}`, tienHang: 2000000, tienThue: 200000, autoPost: false });
    console.log(`    inv1=${inv1.id} (posted, 10tr/1tr), inv2=${inv2.id} (posted, 5tr/400k, 8%), inv3=${inv3.id} (posted, 3tr/300k), invDraft=${invDraft.id} (draft)`);

    console.log('[4] Tra cứu "giá trị còn có thể giảm" — hóa đơn draft phải eligible=false...');
    const remDraft = await api(headers, `/sales-discounts/invoice-remaining/${invDraft.id}`);
    assert(remDraft.body.data.eligible === false, 'hóa đơn draft phải eligible=false (chưa ghi sổ, không dùng GGHB1)');
    const rem1 = await api(headers, `/sales-discounts/invoice-remaining/${inv1.id}`);
    assert(rem1.body.data.eligible === true && parseFloat(rem1.body.data.remain_chua_thue) === 10000000, `hóa đơn posted eligible=true, remain=${rem1.body.data.remain_chua_thue}, expected 10000000`);

    console.log('[5] Giảm giá hóa đơn CHƯA ghi sổ (draft) phải bị chặn (phải sửa trực tiếp)...');
    const cDraftDiscount = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Test chặn hóa đơn draft', tk_co: TK_CO,
      lines: [{ sales_invoice_id: invDraft.id, thue_suat: 10, tien_giam_chua_thue: 100000, tien_giam_thue: 10000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE }],
    }) });
    assert(cDraftDiscount.status === 400, `expected 400 giảm giá hóa đơn draft, got ${cDraftDiscount.status}`);
    assert(/chưa ghi sổ|sửa trực tiếp/i.test(cDraftDiscount.body.error?.message || ''), 'thông báo phải nêu rõ hóa đơn chưa ghi sổ, sửa trực tiếp');

    console.log('[6] Có giảm thuế thì phải chọn TK thuế (thiếu tk_no_thue phải bị chặn)...');
    const cMissingTkThue = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Test thiếu TK thuế', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv1.id, thue_suat: 10, tien_giam_chua_thue: 100000, tien_giam_thue: 10000, tk_no_dt: TK_NO_DT }],
    }) });
    assert(cMissingTkThue.status === 400, `expected 400 for missing tk_no_thue, got ${cMissingTkThue.status}`);

    console.log('[7] Tạo giảm giá hợp lệ cho hóa đơn inv1 (giảm 1.000.000 DT + 100.000 thuế)...');
    const c1 = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Chiết khấu thương mại lô hàng tháng 6', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv1.id, dien_giai: 'CK 10%', thue_suat: 10, tien_giam_chua_thue: 1000000, tien_giam_thue: 100000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE }],
    }) });
    if (c1.status !== 201) throw new Error('Create discount 1 failed: ' + JSON.stringify(c1.body));
    const discId1 = c1.body.data.id;

    console.log('[8] Xác nhận -> tự động hạch toán ngay...');
    const confirm1 = await api(headers, `/sales-discounts/${discId1}/confirm`, { method: 'POST' });
    if (confirm1.status !== 200) throw new Error('Confirm failed: ' + JSON.stringify(confirm1.body));
    assert(confirm1.body.data.autoPosted === true, `expected autoPosted=true, got ${JSON.stringify(confirm1.body.data)}`);
    const sttRec1 = confirm1.body.data.stt_rec;

    console.log('[9] Đối chiếu sổ chi tiết (ct00) — Nợ 511+3331 / Có 131, cân đối...');
    const gl1 = await pool.request().input('stt', sql.VarChar, sttRec1)
      .query('SELECT RTRIM(tk) AS tk, SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co FROM ct00 WHERE stt_rec = @stt GROUP BY RTRIM(tk)');
    const byTk1 = Object.fromEntries(gl1.recordset.map((r) => [r.tk, { no: parseFloat(r.ps_no), co: parseFloat(r.ps_co) }]));
    assert(byTk1[TK_NO_DT]?.no === 1000000, `TK ${TK_NO_DT} Nợ = ${byTk1[TK_NO_DT]?.no}, expected 1000000`);
    assert(byTk1[TK_NO_THUE]?.no === 100000, `TK ${TK_NO_THUE} Nợ = ${byTk1[TK_NO_THUE]?.no}, expected 100000`);
    assert(byTk1[TK_CO]?.co === 1100000, `TK ${TK_CO} Có = ${byTk1[TK_CO]?.co}, expected 1100000`);

    console.log('[10] Bút toán hóa đơn GỐC (inv1) KHÔNG được thay đổi bởi chứng từ giảm giá...');
    const invDetailBefore = await api(headers, `/sales-invoices/${inv1.id}`);
    const origSttRec = invDetailBefore.body.data.acc_event_id;
    const glOrig = await pool.request().input('evId', sql.Int, origSttRec).query(
      "SELECT stt_rec FROM acc_events WHERE id = @evId");
    const origGlRows = await pool.request().input('stt', sql.VarChar, glOrig.recordset[0].stt_rec)
      .query('SELECT SUM(ps_no) AS no, SUM(ps_co) AS co FROM ct00 WHERE stt_rec = @stt');
    assert(parseFloat(origGlRows.recordset[0].no) === 11000000, `bút toán gốc HĐ inv1 phải nguyên vẹn: Nợ=${origGlRows.recordset[0].no}, expected 11000000 (10tr+1tr)`);

    console.log('[11] Re-post / cancel posted phải bị chặn...');
    const rePost1 = await api(headers, `/sales-discounts/${discId1}/post`, { method: 'POST' });
    assert(rePost1.status === 400, `expected 400 for re-post, got ${rePost1.status}`);
    const cancelPosted1 = await api(headers, `/sales-discounts/${discId1}/cancel`, { method: 'POST' });
    assert(cancelPosted1.status === 400, `expected 400 cancelling posted discount, got ${cancelPosted1.status}`);

    console.log('[12] Hủy ghi sổ (posted -> reversed, TERMINAL)...');
    const unpost1 = await api(headers, `/sales-discounts/${discId1}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'Test rollback SALE-DISC-T01' }) });
    if (unpost1.status !== 200) throw new Error('Unpost failed: ' + JSON.stringify(unpost1.body));
    assert(unpost1.body.data.status === 'reversed', `expected status=reversed, got ${unpost1.body.data.status}`);
    const glAfterReverse1 = await pool.request().input('stt', sql.VarChar, sttRec1).query('SELECT COUNT(*) AS n FROM ct00 WHERE stt_rec = @stt');
    assert(glAfterReverse1.recordset[0].n === 0, 'ct00 phải rỗng cho stt_rec đã hủy ghi sổ');
    const origGlAfterReverse = await pool.request().input('stt', sql.VarChar, glOrig.recordset[0].stt_rec)
      .query('SELECT SUM(ps_no) AS no FROM ct00 WHERE stt_rec = @stt');
    assert(parseFloat(origGlAfterReverse.recordset[0].no) === 11000000, 'bút toán gốc HĐ inv1 vẫn phải nguyên vẹn sau khi hủy ghi sổ chứng từ giảm giá');

    console.log('[13] REVERSED là terminal — không cho ghi sổ/xác nhận/hủy ghi sổ lại/hủy...');
    const postAfterReverse1 = await api(headers, `/sales-discounts/${discId1}/post`, { method: 'POST' });
    assert(postAfterReverse1.status === 400, `expected 400 posting reversed discount, got ${postAfterReverse1.status}`);
    const confirmAfterReverse1 = await api(headers, `/sales-discounts/${discId1}/confirm`, { method: 'POST' });
    assert(confirmAfterReverse1.status === 400, `expected 400 confirming reversed discount, got ${confirmAfterReverse1.status}`);
    const unpostAgain1 = await api(headers, `/sales-discounts/${discId1}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'double unpost' }) });
    assert(unpostAgain1.status === 400, `expected 400 re-unposting reversed discount, got ${unpostAgain1.status}`);
    const cancelReversed1 = await api(headers, `/sales-discounts/${discId1}/cancel`, { method: 'POST' });
    assert(cancelReversed1.status === 400, `expected 400 cancelling reversed discount, got ${cancelReversed1.status}`);

    console.log('[14] Giới hạn lũy kế: sau khi đã giảm 1.000.000/10.000.000 (đã posted+reversed vẫn tính vào lũy kế? KHÔNG — chỉ POSTED mới tính, đã reversed thì không còn hiệu lực)...');
    const remAfterReverse = await api(headers, `/sales-discounts/invoice-remaining/${inv1.id}`);
    assert(parseFloat(remAfterReverse.body.data.remain_chua_thue) === 10000000, `sau khi hủy ghi sổ, giá trị còn có thể giảm phải trở lại đầy đủ = ${remAfterReverse.body.data.remain_chua_thue}, expected 10000000 (chứng từ đã REVERSED không tính vào lũy kế)`);

    console.log('[15] Tạo + ghi sổ lại 1 chứng từ giảm giá THẬT cho inv1 (giảm 4.000.000/400.000) để test giới hạn lũy kế tiếp theo...');
    const c2 = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Chiết khấu lần 2', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv1.id, thue_suat: 10, tien_giam_chua_thue: 4000000, tien_giam_thue: 400000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE }],
    }) });
    const confirm2 = await api(headers, `/sales-discounts/${c2.body.data.id}/confirm`, { method: 'POST' });
    assert(confirm2.body.data.autoPosted === true, 'chứng từ giảm giá lần 2 phải hạch toán thành công (còn đủ 10.000.000 vì lần 1 đã reversed)');

    console.log('[16] Giảm tiếp vượt phần còn lại (còn 6tr, thử giảm 7tr) phải bị chặn...');
    const cOverLimit = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Test vượt giới hạn lũy kế', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv1.id, thue_suat: 10, tien_giam_chua_thue: 7000000, tien_giam_thue: 0, tk_no_dt: TK_NO_DT }],
    }) });
    assert(cOverLimit.status === 400, `expected 400 for exceeding cumulative limit, got ${cOverLimit.status}`);
    assert(/vượt|còn lại/i.test(cOverLimit.body.error?.message || ''), 'thông báo phải nêu rõ vượt giá trị còn có thể giảm');

    console.log('[17] Giảm đúng phần còn lại (6.000.000) phải thành công...');
    const c3 = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Chiết khấu lần 3 - hết phần còn lại', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv1.id, thue_suat: 10, tien_giam_chua_thue: 6000000, tien_giam_thue: 0, tk_no_dt: TK_NO_DT }],
    }) });
    const confirm3 = await api(headers, `/sales-discounts/${c3.body.data.id}/confirm`, { method: 'POST' });
    assert(confirm3.body.data.autoPosted === true, 'chứng từ giảm giá lần 3 (đúng hết phần còn lại) phải hạch toán thành công');
    const remFinal = await api(headers, `/sales-discounts/invoice-remaining/${inv1.id}`);
    assert(parseFloat(remFinal.body.data.remain_chua_thue) === 0, `sau khi giảm hết, còn lại phải = 0, got ${remFinal.body.data.remain_chua_thue}`);
    // cleanup
    await api(headers, `/sales-discounts/${c2.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });
    await api(headers, `/sales-discounts/${c3.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[18] Thuế suất GỐC lưu đúng theo dòng (8% cho inv2, không phải thuế suất hiện hành)...');
    const c4 = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Chiết khấu hàng bán thuế suất 8%', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv2.id, thue_suat: 8, tien_giam_chua_thue: 500000, tien_giam_thue: 40000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE }],
    }) });
    const detail4 = await api(headers, `/sales-discounts/${c4.body.data.id}`);
    assert(parseFloat(detail4.body.data.lines[0].thue_suat) === 8, `thuế suất lưu trên dòng = ${detail4.body.data.lines[0].thue_suat}, expected 8 (giữ đúng thuế suất gốc, không phải mặc định 10%)`);
    const confirm4 = await api(headers, `/sales-discounts/${c4.body.data.id}/confirm`, { method: 'POST' });
    assert(confirm4.body.data.autoPosted === true, 'chứng từ giảm giá thuế suất 8% phải hạch toán thành công');
    await api(headers, `/sales-discounts/${c4.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[19] 1 chứng từ giảm giá cho NHIỀU hóa đơn khác nhau (inv2 + inv3) trong cùng 1 chứng từ...');
    const c5 = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Chiết khấu gộp nhiều hóa đơn', tk_co: TK_CO,
      lines: [
        { sales_invoice_id: inv2.id, thue_suat: 8, tien_giam_chua_thue: 200000, tien_giam_thue: 16000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE },
        { sales_invoice_id: inv3.id, thue_suat: 10, tien_giam_chua_thue: 300000, tien_giam_thue: 30000, tk_no_dt: TK_NO_DT, tk_no_thue: TK_NO_THUE },
      ],
    }) });
    if (c5.status !== 201) throw new Error('Create multi-invoice discount failed: ' + JSON.stringify(c5.body));
    const detail5 = await api(headers, `/sales-discounts/${c5.body.data.id}`);
    assert(detail5.body.data.lines.length === 2, `chứng từ phải có 2 dòng (2 hóa đơn khác nhau), got ${detail5.body.data.lines.length}`);
    assert(round2(detail5.body.data.tong_giam) === round2(200000 + 16000 + 300000 + 30000), `tổng giảm = ${detail5.body.data.tong_giam}, expected ${200000 + 16000 + 300000 + 30000}`);
    const confirm5 = await api(headers, `/sales-discounts/${c5.body.data.id}/confirm`, { method: 'POST' });
    if (confirm5.status !== 200 || !confirm5.body.data.autoPosted) throw new Error('Confirm multi-invoice discount failed: ' + JSON.stringify(confirm5.body));
    const gl5 = await pool.request().input('stt', sql.VarChar, confirm5.body.data.stt_rec)
      .query('SELECT SUM(ps_no) AS no, SUM(ps_co) AS co FROM ct00 WHERE stt_rec = @stt');
    assert(parseFloat(gl5.recordset[0].no) === parseFloat(gl5.recordset[0].co) && parseFloat(gl5.recordset[0].no) === 546000, `sổ cái chứng từ gộp phải cân đối và đúng tổng = ${gl5.recordset[0].no}, expected 546000`);
    await api(headers, `/sales-discounts/${c5.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[20] AUTOMATION EXCEPTION PATH: TK Nợ không tồn tại phải confirmed nhưng KHÔNG auto-post...');
    const cBad = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', ly_do: 'Test ngoại lệ TK sai', tk_co: TK_CO,
      lines: [{ sales_invoice_id: inv2.id, thue_suat: 8, tien_giam_chua_thue: 100000, tien_giam_thue: 0, tk_no_dt: '999999' }],
    }) });
    if (cBad.status !== 201) throw new Error('Create exception discount failed: ' + JSON.stringify(cBad.body));
    const confirmBad = await api(headers, `/sales-discounts/${cBad.body.data.id}/confirm`, { method: 'POST' });
    if (confirmBad.status !== 200) throw new Error('Confirm (bad tk) failed unexpectedly: ' + JSON.stringify(confirmBad.body));
    assert(confirmBad.body.data.autoPosted === false, `expected autoPosted=false for invalid TK, got ${JSON.stringify(confirmBad.body.data)}`);
    assert(confirmBad.body.data.status === 'confirmed', `expected status=confirmed (exception), got ${confirmBad.body.data.status}`);
    assert(!!confirmBad.body.data.postError, 'expected postError message');

    console.log('[21] Exception discount phải xuất hiện trong Exception Center (module SALES_DISCOUNT)...');
    const excCenter = await api(headers, '/exceptions?module=SALES_DISCOUNT&limit=200');
    const foundInCenter = excCenter.body.data.items.some((e) => e.source_ref === String(cBad.body.data.id));
    assert(foundInCenter, 'exception discount phải xuất hiện trong Exception Center');
    const listNeeds = await api(headers, '/sales-discounts?needsPosting=1&limit=100');
    assert(listNeeds.body.data.items.some((i) => i.id === cBad.body.data.id), 'exception discount phải xuất hiện trong needs-posting list');
    await api(headers, `/sales-discounts/${cBad.body.data.id}/cancel`, { method: 'POST' });

    console.log('[22] LOCKED PERIOD: ghi sổ phải bị chặn khi kỳ đã khóa...');
    const periodsRs = await api(headers, '/periods?year=2026');
    const testPeriod = periodsRs.body.data.find((p) => p.period_month === 10);
    if (!testPeriod) {
      console.log('    (Bỏ qua — không tìm thấy kỳ 2026-10 để kiểm tra khóa sổ.)');
    } else {
      assert(testPeriod.status === 'open', 'kỳ 2026-10 phải đang mở trước khi test (không đụng kỳ khác)');
      const cLocked = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
        ngay_ct: '2026-10-15', ly_do: 'Test kỳ khóa', tk_co: TK_CO,
        lines: [{ sales_invoice_id: inv2.id, thue_suat: 8, tien_giam_chua_thue: 50000, tien_giam_thue: 0, tk_no_dt: TK_NO_DT }],
      }) });
      const lockRes = await api(headers, `/periods/${testPeriod.id}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Test SALE-DISC-T01 — sẽ mở lại ngay' }) });
      if (lockRes.status !== 200) throw new Error('Lock period failed: ' + JSON.stringify(lockRes.body));
      lockedPeriodId = testPeriod.id;

      const confirmLocked = await api(headers, `/sales-discounts/${cLocked.body.data.id}/confirm`, { method: 'POST' });
      assert(confirmLocked.body.data.autoPosted === false, 'xác nhận trong kỳ đã khóa KHÔNG được tự động hạch toán');
      assert(/khóa/i.test(confirmLocked.body.data.postError || ''), `postError phải nêu rõ lý do khóa kỳ, got: ${confirmLocked.body.data.postError}`);

      const unlockRes = await api(headers, `/periods/${testPeriod.id}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Kết thúc test SALE-DISC-T01' }) });
      if (unlockRes.status !== 200) throw new Error('Unlock period failed: ' + JSON.stringify(unlockRes.body));
      lockedPeriodId = null;

      const postAfterUnlock = await api(headers, `/sales-discounts/${cLocked.body.data.id}/post`, { method: 'POST' });
      assert(postAfterUnlock.status === 200, 'sau khi mở lại kỳ, hạch toán phải thành công');
      await api(headers, `/sales-discounts/${cLocked.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });
    }

    console.log('[23] PAGINATION: nhiều trang nhỏ phải ghép lại đúng bằng 1 lần tải lớn...');
    const pagPrefix = `SDPAG${uniq}`;
    const createdIds = [];
    for (let n = 1; n <= 7; n++) {
      const r = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
        so_ct: `${pagPrefix}-${n}`, ngay_ct: '2026-07-08', ly_do: 'Phân trang test', tk_co: TK_CO,
        lines: [{ sales_invoice_id: inv3.id, thue_suat: 10, tien_giam_chua_thue: 1000 + n, tien_giam_thue: 0, tk_no_dt: TK_NO_DT }],
      }) });
      if (r.status !== 201) throw new Error(`Create pagination discount #${n} failed: ` + JSON.stringify(r.body));
      createdIds.push(r.body.data.id);
    }
    const bigPage = await api(headers, `/sales-discounts?search=${encodeURIComponent(pagPrefix)}&limit=200`);
    assert(bigPage.body.data.total === 7, `expected total=7, got ${bigPage.body.data.total}`);
    let paged = [];
    for (let page = 1; page <= 10; page++) {
      const r = await api(headers, `/sales-discounts?search=${encodeURIComponent(pagPrefix)}&page=${page}&limit=3`);
      paged = paged.concat(r.body.data.items);
      if (paged.length >= r.body.data.total || r.body.data.items.length === 0) break;
    }
    assert(paged.length === 7, `ghép các trang nhỏ phải ra đúng 7 dòng, got ${paged.length}`);
    assert(new Set(paged.map((i) => i.id)).size === 7, 'không được có ID trùng lặp giữa các trang');
    for (const cid of createdIds) await api(headers, `/sales-discounts/${cid}`, { method: 'DELETE' });

    console.log('[24] User without permission must receive 403...');
    const loginTreasurer = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
    });
    const treasurerData = await loginTreasurer.json();
    if (treasurerData.success) {
      const treasurerHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
      const forbidden = await api(treasurerHeaders, '/sales-discounts', { method: 'POST', body: JSON.stringify({
        ngay_ct: '2026-07-08', ly_do: 'test', tk_co: TK_CO, lines: [],
      }) });
      assert(forbidden.status === 403, `expected 403 for user without sales_discount.manage, got ${forbidden.status}`);
    } else {
      console.log('    (Bỏ qua — không đăng nhập được tài khoản thuquy, xem log: ' + treasurerData.error?.message + ')');
    }

    console.log('==================================================');
    console.log('✅ ALL SALE-DISC-T01 TESTS PASSED');
    console.log('==================================================');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    if (lockedPeriodId) {
      console.error(`⚠ Dọn dẹp khẩn cấp: mở lại kỳ id=${lockedPeriodId} đã bị khóa bởi test này...`);
      try {
        const loginData2 = await (await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) })).json();
        await fetch(`${BASE}/periods/${lockedPeriodId}/unlock`, {
          method: 'POST', headers: { 'Authorization': `Bearer ${loginData2.data.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Dọn dẹp khẩn cấp sau khi test thất bại' }),
        });
        console.error('    Đã mở lại kỳ.');
      } catch (cleanupErr) {
        console.error('    KHÔNG mở lại được kỳ tự động — cần mở lại thủ công qua UI Quản lý kỳ kế toán:', cleanupErr.message);
      }
    }
    process.exit(1);
  }
}

runTest();
