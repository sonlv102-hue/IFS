// testDocNumberWidth.js — DB-FIELD-WIDTH-T01
// Rà soát độ rộng số chứng từ giữa bảng nghiệp vụ và ct00 (migration 026: ct00/ct00history.so_ct
// CHAR(16) -> VARCHAR(30)). Phát hiện gốc: SALES-INV-T01 Playwright verify gặp lỗi hạch toán
// "String or binary data would be truncated" vì sales_invoices.so_hd VARCHAR(20) > ct00.so_ct
// CHAR(16) cũ.
//
// Rà soát đủ 5 luồng theo yêu cầu (mua hàng/bán hàng/phân bổ chi phí/thanh toán — "phiếu thu/chi"
// PT1/PC1 xác nhận qua INFORMATION_SCHEMA đã CHAR(16) khớp sẵn từ thiết kế gốc, không cần test —
// xem acceptance/DB-FIELD-WIDTH-T01.md mục rà soát). Mỗi luồng: tạo chứng từ với số dài SÁT NGƯỠNG
// (bằng đúng giới hạn VARCHAR của cột nguồn) -> ghi sổ qua PostingEngine -> xác nhận (1) ghi sổ
// THÀNH CÔNG (không còn lỗi truncation) và (2) ct00.so_ct lưu ĐÚNG NGUYÊN VĂN, không bị cắt bớt.
//
// [9] bổ sung theo yêu cầu rà soát thêm luồng lương/BHXH (LG1/BH1): payrollService/insuranceService
// không truyền ev.soCt nên PostingEngine tự dùng sttRec (luôn ngắn) -> miễn nhiễm mismatch này về mặt
// cấu trúc. Kiểm chứng bằng dữ liệu LG1/BH1 thật đã ghi sổ trong MinERP_DEV, không cần tạo run mới.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('    OK: ' + msg);
}
function round2(x) { return Math.round((parseFloat(x) || 0) * 100) / 100; }

/** Chuỗi số chứng từ đúng độ dài yêu cầu, duy nhất theo mili-giây + random 3 số. */
function mkNo(prefix, totalLen) {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 900 + 100)}`;
  const s = (prefix + suffix).slice(0, totalLen);
  return s.length < totalLen ? s.padEnd(totalLen, '0') : s;
}

// TK thật đã xác nhận qua INFORMATION_SCHEMA/dmtk (không suy đoán) — dùng lại đúng các TK đã
// dùng xuyên suốt session này cho từng luồng, không phát sinh TK mới:
const TK_AR = '131212';       // Phải thu KH VN-VND (131)
const TK_DOANHTHU = '51111';  // Doanh thu bán hàng hóa_Vải (511)
const TK_THUE_RA = '33311';   // Thuế GTGT đầu ra (3331)
const TK_STOCK = '15211';     // NVL chính cho sp vải (152)
const TK_GIA_VON = '6322';    // Giá vốn hàng bán - vải (632)
const TK_THUE_VAO = '1331';   // Thuế GTGT được khấu trừ (133)
const TK_PHAI_TRA = '33114';  // Phải trả NCC hàng SX-VND (331)
const MA_KHO = 'K01';
const MA_KH = 'ASUP000';

async function runTest() {
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('DB-FIELD-WIDTH-T01 — Độ rộng số chứng từ nguồn vs ct00.so_ct — TEST');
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

    console.log('[2] Schema: ct00/ct00history.so_ct phải là VARCHAR(30) sau migration 026...');
    const colRs = await pool.request().query(`
      SELECT TABLE_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME IN ('ct00','ct00history') AND COLUMN_NAME='so_ct'`);
    for (const r of colRs.recordset) {
      assert(r.DATA_TYPE === 'varchar' && r.CHARACTER_MAXIMUM_LENGTH === 30,
        `${r.TABLE_NAME}.so_ct = ${r.DATA_TYPE}(${r.CHARACTER_MAXIMUM_LENGTH}), expected varchar(30)`);
    }

    async function assertCt00SoCtExact(sttRec, expectedSoCt, label) {
      const rs = await pool.request().input('s', sql.VarChar, sttRec)
        .query('SELECT DISTINCT RTRIM(so_ct) AS so_ct FROM ct00 WHERE stt_rec = @s');
      assert(rs.recordset.length > 0, `${label}: có dòng ct00 cho stt_rec ${sttRec}`);
      assert(rs.recordset[0].so_ct === expectedSoCt,
        `${label}: ct00.so_ct = "${rs.recordset[0].so_ct}" (len ${rs.recordset[0].so_ct.length}), expected NGUYÊN VĂN "${expectedSoCt}" (len ${expectedSoCt.length}) — không bị cắt bớt`);
    }

    // ========== [3] BÁN HÀNG — sales_invoices.so_hd VARCHAR(20), sát ngưỡng 20 ký tự ==========
    console.log('[3] BÁN HÀNG: sales_invoices.so_hd đúng 20 ký tự (ngưỡng tối đa cột)...');
    const soHd20 = mkNo('SI', 20);
    assert(soHd20.length === 20, `so_hd test đúng 20 ký tự: "${soHd20}"`);
    const cInv = await api(headers, '/sales-invoices', { method: 'POST', body: JSON.stringify({
      so_hd: soHd20, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', ma_dvcs: 'CTY', ma_kh: MA_KH,
      dien_giai: 'DB-FIELD-WIDTH-T01 — so_hd 20 ký tự', tien_hang: 10000000, tien_thue: 1000000,
      tk_no: TK_AR, tk_co_dt: TK_DOANHTHU, tk_co_thue: TK_THUE_RA,
    }) });
    if (cInv.status !== 201) throw new Error('Create sales_invoice failed: ' + JSON.stringify(cInv.body));
    const invId = cInv.body.data.id;
    const confirmInv = await api(headers, `/sales-invoices/${invId}/confirm`, { method: 'POST' });
    if (!confirmInv.body.data.autoPosted) throw new Error('Auto-post sales_invoice failed (mismatch chưa được sửa?): ' + JSON.stringify(confirmInv.body));
    assert(confirmInv.body.data.status === 'posted', 'sales_invoice so_hd 20 ký tự hạch toán thành công (không còn lỗi truncation)');
    await assertCt00SoCtExact(confirmInv.body.data.stt_rec, soHd20, 'sales_invoices');

    // ========== [4] BÁN HÀNG — GIẢM GIÁ — sales_discounts.so_ct VARCHAR(30) ==========
    console.log('[4] BÁN HÀNG (giảm giá): sales_discounts.so_ct 28 ký tự...');
    const soCtDisc = mkNo('GG-WIDTH-', 28);
    assert(soCtDisc.length === 28, `so_ct giảm giá đúng 28 ký tự: "${soCtDisc}"`);
    const cDisc = await api(headers, '/sales-discounts', { method: 'POST', body: JSON.stringify({
      so_ct: soCtDisc, ngay_ct: '2026-07-09', ly_do: 'DB-FIELD-WIDTH-T01 — so_ct 28 ký tự', tk_co: TK_AR,
      lines: [{ sales_invoice_id: invId, thue_suat: 10, tien_giam_chua_thue: 100000, tien_giam_thue: 10000, tk_no_dt: TK_DOANHTHU, tk_no_thue: TK_THUE_RA }],
    }) });
    if (cDisc.status !== 201) throw new Error('Create sales_discount failed: ' + JSON.stringify(cDisc.body));
    const confirmDisc = await api(headers, `/sales-discounts/${cDisc.body.data.id}/confirm`, { method: 'POST' });
    if (!confirmDisc.body.data.autoPosted) throw new Error('Auto-post sales_discount failed: ' + JSON.stringify(confirmDisc.body));
    assert(confirmDisc.body.data.status === 'posted', 'sales_discount so_ct 28 ký tự hạch toán thành công');
    await assertCt00SoCtExact(confirmDisc.body.data.stt_rec, soCtDisc, 'sales_discounts');

    // ========== [5] MUA HÀNG — purchase_invoices.so_hd_ncc VARCHAR(30) ==========
    console.log('[5] MUA HÀNG: purchase_invoices.so_hd_ncc đúng 30 ký tự (ngưỡng tối đa cột)...');
    const soHdNcc30 = mkNo('PI-WIDTHTEST-', 30);
    assert(soHdNcc30.length === 30, `so_hd_ncc test đúng 30 ký tự: "${soHdNcc30}"`);
    const uniq = Date.now().toString().slice(-8);
    const cPur = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({
      so_hd_ncc: soHdNcc30, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', ma_dvcs: 'CTY',
      ma_kh: MA_KH, ma_kho: MA_KHO, dien_giai: 'DB-FIELD-WIDTH-T01 — so_hd_ncc 30 ký tự',
      lines: [{
        line_type: 'STOCK', ma_hang: `TEST-DFW-${uniq}`, ten_hang: 'Vải test DB-FIELD-WIDTH-T01',
        dvt: 'm', so_luong: 10, don_gia: 50000, thue_suat: 10, tien_thue: 50000,
        tk_no: TK_STOCK, tk_thue: TK_THUE_VAO, tk_co: TK_PHAI_TRA,
      }],
    }) });
    if (cPur.status !== 201) throw new Error('Create purchase_invoice failed: ' + JSON.stringify(cPur.body));
    const purId = cPur.body.data.id;
    const confirmPur = await api(headers, `/purchase-invoices/${purId}/confirm`, { method: 'POST' });
    if (!confirmPur.body.data.autoPosted) throw new Error('Auto-post purchase_invoice failed: ' + JSON.stringify(confirmPur.body));
    assert(confirmPur.body.data.status === 'posted', 'purchase_invoice so_hd_ncc 30 ký tự hạch toán thành công');
    await assertCt00SoCtExact(confirmPur.body.data.stt_rec, soHdNcc30, 'purchase_invoices');
    const purDetail = await api(headers, `/purchase-invoices/${purId}`);
    const grlId = purDetail.body.data.lines[0].goods_receipt_line_id;

    // ========== [6] PHÂN BỔ CHI PHÍ — purchase_cost_allocations.so_ct VARCHAR(30) ==========
    console.log('[6] PHÂN BỔ CHI PHÍ: purchase_cost_allocations.so_ct đúng 30 ký tự...');
    const soCtAlloc = mkNo('PB-WIDTHTEST-', 30);
    assert(soCtAlloc.length === 30, `so_ct phân bổ đúng 30 ký tự: "${soCtAlloc}"`);
    const cAlloc = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      so_ct: soCtAlloc, ngay_ct: '2026-07-09', dien_giai: 'DB-FIELD-WIDTH-T01 — so_ct 30 ký tự',
      phuong_phap: 'GIA_TRI', tong_chi_phi: 100000, tk_co: TK_PHAI_TRA, ma_kh: MA_KH,
    }) });
    if (cAlloc.status !== 201) throw new Error('Create purchase_cost_allocation failed: ' + JSON.stringify(cAlloc.body));
    const allocId = cAlloc.body.data.id;
    // Lô mới tạo chưa từng xuất -> R=Q (100% vào tồn kho) -> không cần tk_gia_von.
    const calcAlloc = await api(headers, `/purchase-allocations/${allocId}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [{ goods_receipt_line_id: grlId }],
    }) });
    if (calcAlloc.status !== 200) throw new Error('Calculate allocation failed: ' + JSON.stringify(calcAlloc.body));
    const postAlloc = await api(headers, `/purchase-allocations/${allocId}/post`, { method: 'POST' });
    if (postAlloc.status !== 200) throw new Error('Post allocation failed (mismatch chưa được sửa?): ' + JSON.stringify(postAlloc.body));
    assert(true, 'purchase_cost_allocation so_ct 30 ký tự hạch toán thành công');
    await assertCt00SoCtExact(postAlloc.body.data.stt_rec, soCtAlloc, 'purchase_cost_allocations');

    // ========== [7] THANH TOÁN — bank_payment_orders.so_unc VARCHAR(20) ==========
    console.log('[7] THANH TOÁN (UNC): bank_payment_orders.so_unc đúng 20 ký tự (ngưỡng tối đa cột)...');
    const soUnc20 = mkNo('UN', 20);
    assert(soUnc20.length === 20, `so_unc test đúng 20 ký tự: "${soUnc20}"`);
    const listBa = await api(headers, '/bank-accounts');
    const bankAccountId = listBa.body.data.items.find((b) => b.tk.trim() === '11212')?.id
      || listBa.body.data.items[0]?.id;
    if (!bankAccountId) throw new Error('Không tìm thấy bank_account nào để test UNC.');
    const cUnc = await api(headers, '/unc', { method: 'POST', body: JSON.stringify({
      so_unc: soUnc20, ngay_lap: '2026-07-09', ngay_ct: '2026-07-09', ma_dvcs: 'CTY',
      bank_account_id: bankAccountId, beneficiary_name: 'DB-FIELD-WIDTH-T01 test', beneficiary_bank: 'Test Bank',
      noi_dung: 'DB-FIELD-WIDTH-T01 — so_unc 20 ký tự', ma_nt: 'VND', ty_gia: 1, so_tien: 500000, tk_no: TK_PHAI_TRA,
      refs: [{ ref_type: 'manual', ref_no: `REF-${uniq}`, ref_amount: 500000, note: 'test' }],
    }) });
    if (cUnc.status !== 201) throw new Error('Create UNC failed: ' + JSON.stringify(cUnc.body));
    const uncId = cUnc.body.data.id;
    for (const step of ['submit', 'approve', 'send', 'paid']) {
      const r = await api(headers, `/unc/${uncId}/${step}`, { method: 'POST' });
      if (r.status !== 200) throw new Error(`UNC transition '${step}' failed: ` + JSON.stringify(r.body));
    }
    const postUnc = await api(headers, `/unc/${uncId}/post`, { method: 'POST' });
    if (postUnc.status !== 200) throw new Error('Post UNC failed (mismatch chưa được sửa?): ' + JSON.stringify(postUnc.body));
    assert(true, 'UNC so_unc 20 ký tự hạch toán thành công');
    await assertCt00SoCtExact(postUnc.body.data.stt_rec, soUnc20, 'bank_payment_orders');

    // ========== [8] PHIẾU THU/CHI CŨ (PT1/PC1...) — xác nhận KHÔNG bị ảnh hưởng ==========
    console.log('[8] Xác nhận header table PT1/PC1/PK1/BC1/BN1 (ph41/ph46/ph11/ph51/ph56) vẫn CHAR(16) khớp ct00 — không cần sửa...');
    const legacyRs = await pool.request().query(`
      SELECT TABLE_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME IN ('ph11','ph41','ph46','ph51','ph56') AND COLUMN_NAME='so_ct'`);
    assert(legacyRs.recordset.length === 5, `đủ 5 bảng header cũ có cột so_ct, got ${legacyRs.recordset.length}`);
    for (const r of legacyRs.recordset) {
      assert(r.DATA_TYPE === 'char' && r.CHARACTER_MAXIMUM_LENGTH === 16,
        `${r.TABLE_NAME}.so_ct vẫn char(16), khớp ct00 — không có mismatch (thiết kế gốc đã nhất quán)`);
    }

    // ========== [9] LƯƠNG/BHXH (LG1/BH1) — xác nhận miễn nhiễm vì không truyền soCt ==========
    console.log('[9] LƯƠNG/BHXH (LG1/BH1): payrollService/insuranceService không truyền ev.soCt cho');
    console.log('    PostingEngine.postEvent() (xác nhận qua grep mã nguồn) -> so_ct luôn = sttRec tự sinh');
    console.log('    (dạng MaCt+YYMM+seq, luôn ngắn) -> không thể mismatch dù dữ liệu nguồn dài bao nhiêu.');
    console.log('    Kiểm chứng bằng dữ liệu LG1/BH1 thật đã từng ghi sổ trong MinERP_DEV (ct00 + ct00history):');
    const payrollRs = await pool.request().query(`
      SELECT RTRIM(stt_rec) AS stt_rec, RTRIM(so_ct) AS so_ct FROM ct00 WHERE ma_ct IN ('LG1','BH1')
      UNION ALL
      SELECT RTRIM(stt_rec) AS stt_rec, RTRIM(so_ct) AS so_ct FROM ct00history WHERE ma_ct IN ('LG1','BH1')`);
    assert(payrollRs.recordset.length > 0, `có dữ liệu LG1/BH1 thật để kiểm chứng (tìm thấy ${payrollRs.recordset.length} dòng)`);
    const mismatchRow = payrollRs.recordset.find((r) => r.so_ct !== r.stt_rec);
    assert(!mismatchRow, mismatchRow
      ? `LG1/BH1 stt_rec="${mismatchRow.stt_rec}" có so_ct="${mismatchRow.so_ct}" KHÁC stt_rec — vi phạm giả định miễn nhiễm`
      : `toàn bộ ${payrollRs.recordset.length} dòng LG1/BH1 (ct00 + ct00history) có so_ct = stt_rec (chưa từng có so_ct dài riêng)`);

    console.log('==================================================');
    console.log('✅ ALL DB-FIELD-WIDTH-T01 TESTS PASSED');
    console.log('==================================================');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    process.exit(1);
  }
}

runTest();
