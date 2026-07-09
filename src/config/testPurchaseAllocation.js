// testPurchaseAllocation.js
// Node.js native fetch E2E Test for PUR-ALLOC-T01 (Phân bổ chi phí mua hàng)
// docs/decisions/2026-07-08_pur-alloc-scope-confirmation.md +
// quyết định chỉnh sửa 2026-07-08 (source_mode=DIRECT khóa cứng; so_luong_da_xuat chỉ là
// cache đối chiếu với ledger inventory_issue_allocations).
//
// Kịch bản: validate header -> tạo 5 lô hàng (A còn nguyên, B bán một phần, C bán hết, D/E
// dùng cho test ledger) -> tính toán phân bổ 3 trường hợp R/Q/S -> đối chiếu sổ chi tiết ↔ sổ
// cái -> chặn ghi sổ trùng/hủy khi chưa unpost -> hủy ghi sổ (terminal) -> tồn vật lý KHÔNG
// đổi sau ghi sổ/hủy ghi sổ -> ledger: nhiều lần xuất cùng lô, đảo xuất, điều chuyển không đổi
// cache, trả hàng hoàn nguyên, 1 lần xuất từ nhiều lô, chặn xuất vượt tồn -> cache lệch ledger
// bị chặn -> DIRECT ghi đúng 1 TK Có (331/111/112) -> REALLOCATION bị từ chối -> kỳ khóa ->
// phân trang -> permission 403.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

// TK thật đã xác nhận (không suy đoán):
// 15211 (NVL chính cho sp vải, leaf, 152) — TK hàng nhập, tự động lấy từ purchase_invoice_lines.tk_no
// 6322  (Giá vốn hàng bán - vải, leaf, 632)
// 1331  (Thuế GTGT được khấu trừ, leaf, 133)
// 33114 (Phải trả NCC hàng SX-VND, leaf, 331)
// 1111  (Tiền Việt Nam, leaf, 111)
// 11212 (Tiền gửi VND VCB, leaf, 112)
// K01   (Kho công ty — dmkho, 1 dòng duy nhất)
// ASUP000 (dmkh — dùng chung làm NCC/đối tác test)
const TK_STOCK = '15211';
const TK_GIA_VON = '6322';
const TK_THUE = '1331';
const TK_CO_331 = '33114';
const TK_CO_111 = '1111';
const TK_CO_112 = '11212';
const MA_KHO = 'K01';
const MA_KH = 'ASUP000';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('    OK: ' + msg);
}

/** Tạo + auto-post 1 hóa đơn mua hàng với đúng 1 dòng STOCK, trả về goods_receipt_line_id + q. */
async function createReceiptLot(headers, { maHang, tenHang, soLuong, donGia, soHdNcc }) {
  const payload = {
    so_hd_ncc: soHdNcc, ngay_hd: '2026-07-08', ngay_ct: '2026-07-08', ma_dvcs: 'CTY',
    ma_kh: MA_KH, ma_kho: MA_KHO, dien_giai: `Lô test PUR-ALLOC-T01 — ${tenHang}`,
    lines: [{
      line_type: 'STOCK', ma_hang: maHang, ten_hang: tenHang, dvt: 'm',
      so_luong: soLuong, don_gia: donGia, thue_suat: 10, tien_thue: round2(soLuong * donGia * 0.1),
      tk_no: TK_STOCK, tk_thue: TK_THUE, tk_co: TK_CO_331,
    }],
  };
  const c = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify(payload) });
  if (c.status !== 201) throw new Error(`Create receipt lot ${maHang} failed: ` + JSON.stringify(c.body));
  const confirmRes = await api(headers, `/purchase-invoices/${c.body.data.id}/confirm`, { method: 'POST' });
  if (!confirmRes.body.data.autoPosted) throw new Error(`Auto-post receipt lot ${maHang} failed: ` + JSON.stringify(confirmRes.body));
  const detail = await api(headers, `/purchase-invoices/${c.body.data.id}`);
  const grlId = detail.body.data.lines[0].goods_receipt_line_id;
  return { invoiceId: c.body.data.id, goodsReceiptLineId: grlId, maHang, q: soLuong };
}

function round2(x) { return Math.round((parseFloat(x) || 0) * 100) / 100; }

async function getGrl(pool, id) {
  const rs = await pool.request().input('id', sql.Int, id).query(
    'SELECT so_luong, so_luong_da_xuat FROM goods_receipt_lines WHERE id = @id');
  return { q: parseFloat(rs.recordset[0].so_luong), s: parseFloat(rs.recordset[0].so_luong_da_xuat) };
}

async function runTest() {
  let lockedPeriodId = null;
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR PUR-ALLOC-T01 (purchase_cost_allocations, ledger R/Q/S)');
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

    console.log('[2] Missing required header fields must be rejected...');
    const missing = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({ tong_chi_phi: 0 }) });
    assert(missing.status === 400, `expected 400 for missing header fields, got ${missing.status}`);

    console.log('[3] source_mode=REALLOCATION must be rejected (chưa hỗ trợ ở bản này)...');
    const badMode = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', tong_chi_phi: 100000, tk_co: TK_CO_331, phuong_phap: 'GIA_TRI', source_mode: 'REALLOCATION',
    }) });
    assert(badMode.status === 400, `expected 400 for source_mode=REALLOCATION, got ${badMode.status}`);
    assert(/REALLOCATION|chưa được hỗ trợ/i.test(badMode.body.error?.message || ''), 'thông báo lỗi phải nêu rõ REALLOCATION chưa hỗ trợ');

    console.log('[4] Non-existent partner must be rejected...');
    const badKh = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', tong_chi_phi: 100000, tk_co: TK_CO_331, phuong_phap: 'GIA_TRI', ma_kh: 'NCC-NOT-EXIST-XYZ',
    }) });
    assert(badKh.status === 400, `expected 400 for non-existent partner, got ${badKh.status}`);

    console.log('[5] Creating 5 lô hàng (goods_receipt_lines) qua PUR-INV-MIN-T01 để test...');
    const lotA = await createReceiptLot(headers, { maHang: `ALLOC-A-${uniq}`, tenHang: 'Vải lô A (còn nguyên)', soLuong: 100, donGia: 50000, soHdNcc: `HDA${uniq}` });
    const lotB = await createReceiptLot(headers, { maHang: `ALLOC-B-${uniq}`, tenHang: 'Vải lô B (bán một phần)', soLuong: 100, donGia: 50000, soHdNcc: `HDB${uniq}` });
    const lotC = await createReceiptLot(headers, { maHang: `ALLOC-C-${uniq}`, tenHang: 'Vải lô C (bán hết)', soLuong: 100, donGia: 50000, soHdNcc: `HDC${uniq}` });
    const lotD = await createReceiptLot(headers, { maHang: `ALLOC-D-${uniq}`, tenHang: 'Vải lô D (test ledger)', soLuong: 100, donGia: 30000, soHdNcc: `HDD${uniq}` });
    const lotE = await createReceiptLot(headers, { maHang: `ALLOC-E-${uniq}`, tenHang: 'Vải lô E (test 1 xuất nhiều lô)', soLuong: 50, donGia: 20000, soHdNcc: `HDE${uniq}` });
    console.log(`    Lots created: A=${lotA.goodsReceiptLineId}, B=${lotB.goodsReceiptLineId}, C=${lotC.goodsReceiptLineId}, D=${lotD.goodsReceiptLineId}, E=${lotE.goodsReceiptLineId}`);

    console.log('[6] Mô phỏng tiêu thụ qua ledger cho lô B (40/100) và lô C (100/100, bán hết)...');
    const issueB = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotB.goodsReceiptLineId, so_luong: 40, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(issueB.status === 201, `expected 201 recording issue on lot B, got ${issueB.status}: ${JSON.stringify(issueB.body)}`);
    assert(parseFloat(issueB.body.data.so_luong_da_xuat) === 40, `lot B cache = ${issueB.body.data.so_luong_da_xuat}, expected 40`);
    const issueC = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotC.goodsReceiptLineId, so_luong: 100, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(parseFloat(issueC.body.data.so_luong_da_xuat) === 100, `lot C cache = ${issueC.body.data.so_luong_da_xuat}, expected 100`);

    console.log('[7] Tạo chứng từ phân bổ DIRECT (Có 331), tổng 1.000.000, tiêu thức GIA_TRI (Q bằng nhau -> tỷ lệ 1/3 mỗi lô)...');
    const cAlloc = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', dien_giai: 'Phân bổ chi phí vận chuyển test', phuong_phap: 'GIA_TRI',
      tong_chi_phi: 1000000, tk_co: TK_CO_331, ma_kh: MA_KH,
    }) });
    assert(cAlloc.status === 201, `create allocation failed: ${JSON.stringify(cAlloc.body)}`);
    const allocId = cAlloc.body.data.id;

    console.log('[8] Tính toán khi THIẾU TK giá vốn cho lô đã bán một phần/hết phải bị chặn...');
    const calcMissingTkGv = await api(headers, `/purchase-allocations/${allocId}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [
        { goods_receipt_line_id: lotA.goodsReceiptLineId },
        { goods_receipt_line_id: lotB.goodsReceiptLineId },
        { goods_receipt_line_id: lotC.goodsReceiptLineId },
      ],
    }) });
    assert(calcMissingTkGv.status === 400, `expected 400 for missing tk_gia_von, got ${calcMissingTkGv.status}`);

    console.log('[9] Tính toán đầy đủ TK giá vốn -> đúng công thức 3 trường hợp R/Q/S...');
    const calc1 = await api(headers, `/purchase-allocations/${allocId}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [
        { goods_receipt_line_id: lotA.goodsReceiptLineId },
        { goods_receipt_line_id: lotB.goodsReceiptLineId, tk_gia_von: TK_GIA_VON },
        { goods_receipt_line_id: lotC.goodsReceiptLineId, tk_gia_von: TK_GIA_VON },
      ],
    }) });
    if (calc1.status !== 200) throw new Error('Calculate failed: ' + JSON.stringify(calc1.body));
    const linesById = Object.fromEntries(calc1.body.data.lines.map((l) => [l.goods_receipt_line_id, l]));
    const lA = linesById[lotA.goodsReceiptLineId], lB = linesById[lotB.goodsReceiptLineId], lC = linesById[lotC.goodsReceiptLineId];
    assert(parseFloat(lA.tien_gia_von) === 0 && parseFloat(lA.tien_ton_kho) === parseFloat(lA.so_tien_phan_bo), 'Trường hợp 1 (còn nguyên): 100% vào tồn kho, giá vốn = 0');
    assert(parseFloat(lB.tien_ton_kho) > 0 && parseFloat(lB.tien_gia_von) > 0, 'Trường hợp 2 (bán một phần): chia cả 2 phần tồn kho + giá vốn');
    const expectedTonKhoB = round2(parseFloat(lB.so_tien_phan_bo) * 60 / 100);
    assert(Math.abs(parseFloat(lB.tien_ton_kho) - expectedTonKhoB) < 0.02, `lô B tồn kho = ${lB.tien_ton_kho}, expected ~${expectedTonKhoB} (R=60/Q=100)`);
    assert(parseFloat(lC.tien_ton_kho) === 0 && parseFloat(lC.tien_gia_von) === parseFloat(lC.so_tien_phan_bo), 'Trường hợp 3 (bán hết): 100% vào giá vốn, tồn kho = 0');
    const sumPhanBo = round2(parseFloat(lA.so_tien_phan_bo) + parseFloat(lB.so_tien_phan_bo) + parseFloat(lC.so_tien_phan_bo));
    assert(sumPhanBo === 1000000, `tổng phân bổ = ${sumPhanBo}, expected đúng 1000000 (không lệch làm tròn)`);
    assert(lA.tk_no_ton_kho.trim() === TK_STOCK, `TK tồn kho tự động lấy từ hóa đơn gốc = ${lA.tk_no_ton_kho}, expected ${TK_STOCK}`);

    console.log('[10] Tính lại nhiều lần KHÔNG được làm tăng/nhân đôi so_luong_da_xuat...');
    const sBBefore = (await getGrl(pool, lotB.goodsReceiptLineId)).s;
    const calc2 = await api(headers, `/purchase-allocations/${allocId}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [
        { goods_receipt_line_id: lotA.goodsReceiptLineId },
        { goods_receipt_line_id: lotB.goodsReceiptLineId, tk_gia_von: TK_GIA_VON },
        { goods_receipt_line_id: lotC.goodsReceiptLineId, tk_gia_von: TK_GIA_VON },
      ],
    }) });
    assert(calc2.status === 200, 'tính lại lần 2 phải thành công (idempotent, không lỗi trùng)');
    const sBAfter = (await getGrl(pool, lotB.goodsReceiptLineId)).s;
    assert(sBBefore === sBAfter && sBAfter === 40, `so_luong_da_xuat lô B trước/sau tính lại = ${sBBefore}/${sBAfter}, expected không đổi (40)`);
    assert(calc2.body.data.lines.length === 3, 'tính lại không tạo dòng trùng — vẫn đúng 3 dòng');

    console.log('[11] Ghi sổ...');
    const post1 = await api(headers, `/purchase-allocations/${allocId}/post`, { method: 'POST' });
    if (post1.status !== 200) throw new Error('Post failed: ' + JSON.stringify(post1.body));
    const sttRec = post1.body.data.stt_rec;
    console.log(`    ${post1.body.data.message}`);

    console.log('[12] Đối chiếu sổ chi tiết (ct00) — cân đối, đúng tổng theo từng TK (DIRECT ghi Có 331 đúng 1 tài khoản duy nhất)...');
    const glRs = await pool.request().input('stt', sql.VarChar, sttRec)
      .query('SELECT RTRIM(tk) AS tk, SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co FROM ct00 WHERE stt_rec = @stt GROUP BY RTRIM(tk)');
    const byTk = Object.fromEntries(glRs.recordset.map((r) => [r.tk, { no: parseFloat(r.ps_no), co: parseFloat(r.ps_co) }]));
    const expectedTonKhoTotal = round2(parseFloat(lA.tien_ton_kho) + parseFloat(lB.tien_ton_kho));
    const expectedGiaVonTotal = round2(parseFloat(lB.tien_gia_von) + parseFloat(lC.tien_gia_von));
    assert(Math.abs(byTk[TK_STOCK]?.no - expectedTonKhoTotal) < 0.02, `TK ${TK_STOCK} Nợ = ${byTk[TK_STOCK]?.no}, expected ${expectedTonKhoTotal}`);
    assert(Math.abs(byTk[TK_GIA_VON]?.no - expectedGiaVonTotal) < 0.02, `TK ${TK_GIA_VON} Nợ = ${byTk[TK_GIA_VON]?.no}, expected ${expectedGiaVonTotal}`);
    assert(byTk[TK_CO_331]?.co === 1000000 && Object.keys(byTk).filter((k) => byTk[k].co > 0).length === 1, 'DIRECT ghi Có 331 đúng 1 tài khoản duy nhất, tổng = 1.000.000');
    const totalNo = glRs.recordset.reduce((s, r) => s + parseFloat(r.ps_no), 0);
    const totalCo = glRs.recordset.reduce((s, r) => s + parseFloat(r.ps_co), 0);
    assert(Math.abs(totalNo - totalCo) < 0.01, `sổ cái phải cân đối: Nợ=${totalNo}, Có=${totalCo}`);

    console.log('[13] Re-post / cancel posted phải bị chặn...');
    const rePost = await api(headers, `/purchase-allocations/${allocId}/post`, { method: 'POST' });
    assert(rePost.status === 400, `expected 400 for re-post, got ${rePost.status}`);
    const cancelPosted = await api(headers, `/purchase-allocations/${allocId}/cancel`, { method: 'POST' });
    assert(cancelPosted.status === 400, `expected 400 cancelling posted allocation, got ${cancelPosted.status}`);

    console.log('[14] Hủy ghi sổ (posted -> reversed, TERMINAL)...');
    const qsBefore = await Promise.all([lotA, lotB, lotC].map((l) => getGrl(pool, l.goodsReceiptLineId)));
    const unpost1 = await api(headers, `/purchase-allocations/${allocId}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'Test rollback PUR-ALLOC-T01' }) });
    if (unpost1.status !== 200) throw new Error('Unpost failed: ' + JSON.stringify(unpost1.body));
    assert(unpost1.body.data.status === 'reversed', `expected status=reversed, got ${unpost1.body.data.status}`);

    console.log('[15] Ghi sổ + đảo PBCTMH1 KHÔNG được thay đổi số lượng tồn vật lý (Q/S của A/B/C không đổi)...');
    const qsAfter = await Promise.all([lotA, lotB, lotC].map((l) => getGrl(pool, l.goodsReceiptLineId)));
    qsBefore.forEach((before, i) => {
      assert(before.q === qsAfter[i].q && before.s === qsAfter[i].s, `lô ${['A', 'B', 'C'][i]}: Q/S trước=${before.q}/${before.s}, sau=${qsAfter[i].q}/${qsAfter[i].s} — phải giống hệt nhau`);
    });
    const glAfterReverse = await pool.request().input('stt', sql.VarChar, sttRec).query('SELECT COUNT(*) AS n FROM ct00 WHERE stt_rec = @stt');
    assert(glAfterReverse.recordset[0].n === 0, 'ct00 phải rỗng cho stt_rec đã hủy ghi sổ');

    console.log('[16] REVERSED là terminal — không cho ghi sổ/hủy ghi sổ lại/hủy...');
    const postAfterReverse = await api(headers, `/purchase-allocations/${allocId}/post`, { method: 'POST' });
    assert(postAfterReverse.status === 400, `expected 400 posting reversed allocation, got ${postAfterReverse.status}`);
    const unpostAgain = await api(headers, `/purchase-allocations/${allocId}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'double unpost' }) });
    assert(unpostAgain.status === 400, `expected 400 re-unposting reversed allocation, got ${unpostAgain.status}`);
    const cancelReversed = await api(headers, `/purchase-allocations/${allocId}/cancel`, { method: 'POST' });
    assert(cancelReversed.status === 400, `expected 400 cancelling reversed allocation, got ${cancelReversed.status}`);

    console.log('[17] LEDGER: nhiều lần xuất cùng 1 lô (lô D)...');
    const d1 = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 30, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(d1.status === 201 && parseFloat(d1.body.data.so_luong_da_xuat) === 30, `lô D sau xuất lần 1 = ${d1.body.data?.so_luong_da_xuat}, expected 30`);
    const d1Id = (await pool.request().input('id', sql.Int, lotD.goodsReceiptLineId).query(
      "SELECT TOP 1 id FROM inventory_issue_allocations WHERE goods_receipt_line_id = @id AND movement_type='ISSUE_SALE' ORDER BY id")).recordset[0].id;
    const d2 = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 20, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(d2.status === 201 && parseFloat(d2.body.data.so_luong_da_xuat) === 50, `lô D sau xuất lần 2 = ${d2.body.data?.so_luong_da_xuat}, expected 50 (nhiều dòng xuất cùng 1 lô)`);
    const d2Id = (await pool.request().input('id', sql.Int, lotD.goodsReceiptLineId).query(
      `SELECT id FROM inventory_issue_allocations WHERE goods_receipt_line_id = @id AND movement_type='ISSUE_SALE' AND so_luong=20`)).recordset[0].id;

    console.log('[18] Xuất vượt số lượng còn tồn phải bị chặn (R hiện tại=50, thử xuất 60)...');
    const dOver = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 60, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(dOver.status === 400, `expected 400 for over-issue, got ${dOver.status}`);

    console.log('[19] Đảo 1 phần xuất bán làm giảm lại so_luong_da_xuat...');
    const dRev = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 30, movement_type: 'REVERSAL', reversal_of_id: d1Id, ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(dRev.status === 201 && parseFloat(dRev.body.data.so_luong_da_xuat) === 20, `lô D sau đảo = ${dRev.body.data?.so_luong_da_xuat}, expected 20 (50-30)`);

    console.log('[20] Đảo lần nữa cùng gốc (đã đảo hết) phải bị chặn...');
    const dRevAgain = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 10, movement_type: 'REVERSAL', reversal_of_id: d1Id, ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(dRevAgain.status === 400, `expected 400 re-reversing already fully-reversed movement, got ${dRevAgain.status}`);

    console.log('[21] Điều chuyển kho KHÔNG được làm thay đổi so_luong_da_xuat...');
    const dTransfer = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 10, movement_type: 'TRANSFER', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(dTransfer.status === 201 && parseFloat(dTransfer.body.data.so_luong_da_xuat) === 20, `lô D sau điều chuyển = ${dTransfer.body.data?.so_luong_da_xuat}, expected vẫn 20 (không đổi)`);

    console.log('[22] Hàng bán trả lại hoàn nguyên đúng lượng tiêu thụ theo nguồn (trả 5/20 của lần xuất thứ 2)...');
    const dReturn = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 5, movement_type: 'RETURN', reversal_of_id: d2Id, ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(dReturn.status === 201 && parseFloat(dReturn.body.data.so_luong_da_xuat) === 15, `lô D sau trả hàng = ${dReturn.body.data?.so_luong_da_xuat}, expected 15 (20-5)`);

    console.log('[23] Một lần xuất lấy từ nhiều dòng nhập (lô D còn lại + lô E, chung inventory_issue_line_id)...');
    const issueMultiD = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 10, movement_type: 'ISSUE_SALE', inventory_issue_line_id: 'ISSUE-MULTI-001', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(issueMultiD.status === 201 && parseFloat(issueMultiD.body.data.so_luong_da_xuat) === 25, `lô D sau xuất multi-lot = ${issueMultiD.body.data?.so_luong_da_xuat}, expected 25 (15+10)`);
    const issueMultiE = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotE.goodsReceiptLineId, so_luong: 15, movement_type: 'ISSUE_SALE', inventory_issue_line_id: 'ISSUE-MULTI-001', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(issueMultiE.status === 201 && parseFloat(issueMultiE.body.data.so_luong_da_xuat) === 15, `lô E sau xuất multi-lot = ${issueMultiE.body.data?.so_luong_da_xuat}, expected 15`);

    console.log('[24] Loại chuyển động không hợp lệ / số lượng <= 0 phải bị chặn...');
    const badType = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 1, movement_type: 'NOT_A_TYPE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(badType.status === 400, `expected 400 for invalid movement_type, got ${badType.status}`);
    const zeroQty = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotD.goodsReceiptLineId, so_luong: 0, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(zeroQty.status === 400, `expected 400 for so_luong=0, got ${zeroQty.status}`);

    console.log('[25] Đối chiếu SUM(R theo lô) = inventory_balances (theo kho+mã hàng) — vẫn khớp sau các chuyển động ledger...');
    const balD = await pool.request().input('kho', sql.VarChar, MA_KHO).input('hang', sql.VarChar, lotD.maHang)
      .query('SELECT so_luong_ton FROM inventory_balances WHERE ma_kho = @kho AND ma_hang = @hang');
    const grlD = await getGrl(pool, lotD.goodsReceiptLineId);
    assert(parseFloat(balD.recordset[0].so_luong_ton) === round2(grlD.q - grlD.s), `inventory_balances lô D = ${balD.recordset[0].so_luong_ton}, expected R = ${round2(grlD.q - grlD.s)} (Q=${grlD.q}, S=${grlD.s})`);

    console.log('[26] Cache lệch ledger (giả lập hỏng dữ liệu) phải chặn cả ghi ledger lẫn tính toán phân bổ...');
    // Lô E: Q=50, ledger thật S=15 (bước 23). Giả lập cache hỏng = 40 — vẫn trong khoảng hợp lệ
    // [0,Q] (không vi phạm CK_grl_daxuat) nhưng SAI so với ledger thật, đúng kịch bản cần test.
    await pool.request().input('id', sql.Int, lotE.goodsReceiptLineId).query(
      'UPDATE goods_receipt_lines SET so_luong_da_xuat = 40 WHERE id = @id'); // giả lập cache hỏng (không qua ledger)
    const ledgerOnCorrupted = await api(headers, '/purchase-allocations/ledger', { method: 'POST', body: JSON.stringify({
      goods_receipt_line_id: lotE.goodsReceiptLineId, so_luong: 1, movement_type: 'ISSUE_SALE', ngay_chuyen_dong: '2026-07-08',
    }) });
    assert(ledgerOnCorrupted.status === 400, `expected 400 ghi ledger khi cache hỏng, got ${ledgerOnCorrupted.status}`);
    const cAllocBad = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', tong_chi_phi: 50000, tk_co: TK_CO_331, phuong_phap: 'GIA_TRI',
    }) });
    const calcOnCorrupted = await api(headers, `/purchase-allocations/${cAllocBad.body.data.id}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [{ goods_receipt_line_id: lotE.goodsReceiptLineId, tk_gia_von: TK_GIA_VON }],
    }) });
    assert(calcOnCorrupted.status === 400, `expected 400 tính toán khi cache hỏng, got ${calcOnCorrupted.status}`);
    assert(/không khớp/i.test(calcOnCorrupted.body.error?.message || ''), 'thông báo lỗi phải nêu rõ cache không khớp ledger');
    // Dọn dẹp: khôi phục cache đúng bằng công thức ledger thật (không để lại dữ liệu hỏng)
    const correctS = (await pool.request().input('id', sql.Int, lotE.goodsReceiptLineId).query(`
      SELECT SUM(CASE WHEN movement_type IN ('ISSUE_SALE','ISSUE_INTERNAL') THEN so_luong ELSE 0 END)
           - SUM(CASE WHEN movement_type IN ('RETURN','REVERSAL') THEN so_luong ELSE 0 END) AS s
      FROM inventory_issue_allocations WHERE goods_receipt_line_id = @id AND status='posted'`)).recordset[0].s;
    await pool.request().input('id', sql.Int, lotE.goodsReceiptLineId).input('s', sql.Numeric(19, 4), correctS || 0)
      .query('UPDATE goods_receipt_lines SET so_luong_da_xuat = @s WHERE id = @id');
    await api(headers, `/purchase-allocations/${cAllocBad.body.data.id}/cancel`, { method: 'POST' });
    console.log('    Đã khôi phục cache đúng và dọn dẹp chứng từ test.');

    console.log('[27] DIRECT ghi Có 111 (tiền mặt) đúng 1 lần...');
    const cCash = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', tong_chi_phi: 200000, tk_co: TK_CO_111, phuong_phap: 'GIA_TRI', dien_giai: 'Test Có 111',
    }) });
    await api(headers, `/purchase-allocations/${cCash.body.data.id}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [{ goods_receipt_line_id: lotA.goodsReceiptLineId }],
    }) });
    const postCash = await api(headers, `/purchase-allocations/${cCash.body.data.id}/post`, { method: 'POST' });
    if (postCash.status !== 200) throw new Error('Post (Có 111) failed: ' + JSON.stringify(postCash.body));
    const glCash = await pool.request().input('stt', sql.VarChar, postCash.body.data.stt_rec).query(
      "SELECT RTRIM(tk) AS tk, SUM(ps_co) AS co FROM ct00 WHERE stt_rec = @stt AND ps_co > 0 GROUP BY RTRIM(tk)");
    assert(glCash.recordset.length === 1 && glCash.recordset[0].tk === TK_CO_111 && parseFloat(glCash.recordset[0].co) === 200000, 'Có 111 ghi đúng 1 tài khoản, đúng số tiền');
    await api(headers, `/purchase-allocations/${cCash.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[28] DIRECT ghi Có 112 (ngân hàng) đúng 1 lần...');
    const cBank = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
      ngay_ct: '2026-07-08', tong_chi_phi: 150000, tk_co: TK_CO_112, phuong_phap: 'GIA_TRI', dien_giai: 'Test Có 112',
    }) });
    await api(headers, `/purchase-allocations/${cBank.body.data.id}/calculate`, { method: 'POST', body: JSON.stringify({
      lines: [{ goods_receipt_line_id: lotA.goodsReceiptLineId }],
    }) });
    const postBank = await api(headers, `/purchase-allocations/${cBank.body.data.id}/post`, { method: 'POST' });
    if (postBank.status !== 200) throw new Error('Post (Có 112) failed: ' + JSON.stringify(postBank.body));
    const glBank = await pool.request().input('stt', sql.VarChar, postBank.body.data.stt_rec).query(
      "SELECT RTRIM(tk) AS tk, SUM(ps_co) AS co FROM ct00 WHERE stt_rec = @stt AND ps_co > 0 GROUP BY RTRIM(tk)");
    assert(glBank.recordset.length === 1 && glBank.recordset[0].tk === TK_CO_112 && parseFloat(glBank.recordset[0].co) === 150000, 'Có 112 ghi đúng 1 tài khoản, đúng số tiền');
    await api(headers, `/purchase-allocations/${cBank.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[29] LOCKED PERIOD: ghi sổ phải bị chặn khi kỳ đã khóa...');
    const periodsRs = await api(headers, '/periods?year=2026');
    const testPeriod = periodsRs.body.data.find((p) => p.period_month === 11);
    if (!testPeriod) {
      console.log('    (Bỏ qua — không tìm thấy kỳ 2026-11 để kiểm tra khóa sổ.)');
    } else {
      assert(testPeriod.status === 'open', 'kỳ 2026-11 phải đang mở trước khi test (không đụng kỳ khác)');
      const cLocked = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
        ngay_ct: '2026-11-15', tong_chi_phi: 90000, tk_co: TK_CO_331, phuong_phap: 'GIA_TRI', ma_kh: MA_KH,
      }) });
      await api(headers, `/purchase-allocations/${cLocked.body.data.id}/calculate`, { method: 'POST', body: JSON.stringify({
        lines: [{ goods_receipt_line_id: lotA.goodsReceiptLineId }],
      }) });

      const lockRes = await api(headers, `/periods/${testPeriod.id}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Test PUR-ALLOC-T01 — sẽ mở lại ngay' }) });
      if (lockRes.status !== 200) throw new Error('Lock period failed: ' + JSON.stringify(lockRes.body));
      lockedPeriodId = testPeriod.id;

      const postLocked = await api(headers, `/purchase-allocations/${cLocked.body.data.id}/post`, { method: 'POST' });
      assert(postLocked.status === 400, `expected 400 posting in locked period, got ${postLocked.status}`);
      assert(/khóa/i.test(postLocked.body.error?.message || ''), `postError phải nêu rõ lý do khóa kỳ, got: ${postLocked.body.error?.message}`);

      const unlockRes = await api(headers, `/periods/${testPeriod.id}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Kết thúc test PUR-ALLOC-T01' }) });
      if (unlockRes.status !== 200) throw new Error('Unlock period failed: ' + JSON.stringify(unlockRes.body));
      lockedPeriodId = null;

      const postAfterUnlock = await api(headers, `/purchase-allocations/${cLocked.body.data.id}/post`, { method: 'POST' });
      assert(postAfterUnlock.status === 200, 'sau khi mở lại kỳ, hạch toán phải thành công');
      await api(headers, `/purchase-allocations/${cLocked.body.data.id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });
    }

    console.log('[30] PAGINATION: nhiều trang nhỏ phải ghép lại đúng bằng 1 lần tải lớn...');
    const pagPrefix = `ALLOC-PAG-${uniq}`;
    const createdIds = [];
    for (let n = 1; n <= 7; n++) {
      const r = await api(headers, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
        so_ct: `${pagPrefix}-${n}`, ngay_ct: '2026-07-08', tong_chi_phi: 10000 + n, tk_co: TK_CO_331,
        phuong_phap: 'GIA_TRI', dien_giai: 'Phân trang test',
      }) });
      if (r.status !== 201) throw new Error(`Create pagination allocation #${n} failed: ` + JSON.stringify(r.body));
      createdIds.push(r.body.data.id);
    }
    const bigPage = await api(headers, `/purchase-allocations?search=${encodeURIComponent(pagPrefix)}&limit=200`);
    assert(bigPage.body.data.total === 7, `expected total=7, got ${bigPage.body.data.total}`);
    let paged = [];
    for (let page = 1; page <= 10; page++) {
      const r = await api(headers, `/purchase-allocations?search=${encodeURIComponent(pagPrefix)}&page=${page}&limit=3`);
      paged = paged.concat(r.body.data.items);
      if (paged.length >= r.body.data.total || r.body.data.items.length === 0) break;
    }
    assert(paged.length === 7, `ghép các trang nhỏ phải ra đúng 7 dòng, got ${paged.length}`);
    assert(new Set(paged.map((i) => i.id)).size === 7, 'không được có ID trùng lặp giữa các trang');
    for (const cid of createdIds) await api(headers, `/purchase-allocations/${cid}`, { method: 'DELETE' });

    console.log('[31] User without permission must receive 403...');
    const loginTreasurer = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
    });
    const treasurerData = await loginTreasurer.json();
    if (treasurerData.success) {
      const treasurerHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
      const forbidden = await api(treasurerHeaders, '/purchase-allocations', { method: 'POST', body: JSON.stringify({
        ngay_ct: '2026-07-08', tong_chi_phi: 1000, tk_co: TK_CO_331, phuong_phap: 'GIA_TRI',
      }) });
      assert(forbidden.status === 403, `expected 403 for user without purchase_allocation.manage, got ${forbidden.status}`);
    } else {
      console.log('    (Bỏ qua — không đăng nhập được tài khoản thuquy, xem log: ' + treasurerData.error?.message + ')');
    }

    console.log('==================================================');
    console.log('✅ ALL PUR-ALLOC-T01 TESTS PASSED');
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
