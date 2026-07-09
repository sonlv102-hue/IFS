// testPurchaseInvoice.js
// Node.js native fetch E2E Test for PUR-INV-MIN-T01 (Hóa đơn mua hàng tối thiểu)
// docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 2 + mục 7 (17 nguyên
// tắc kỹ thuật bắt buộc). Kịch bản bao phủ: validate header/dòng -> tạo nháp (dòng
// STOCK + EXPENSE_SERVICE) -> chặn trùng số HĐ -> chặn ghi sổ sớm -> xác nhận (tự động
// hạch toán) -> phiếu nhập + tồn kho cơ bản cộng đúng số lượng -> đối chiếu sổ chi tiết
// với sổ cái (cân đối Nợ/Có theo từng TK) -> chặn sửa/xác nhận/ghi sổ trùng sau posted ->
// hủy ghi sổ (posted -> reversed, KHÔNG quay lại confirmed) -> tồn kho trừ lại đúng số ->
// phiếu nhập vẫn còn (bằng chứng lịch sử) -> chặn ghi sổ lại/hủy ghi sổ lại sau reversed ->
// hóa đơn chỉ có dòng EXPENSE_SERVICE không sinh phiếu nhập -> ngoại lệ TK sai (Exception
// Center module PURCHASE_INVOICE) -> kỳ khóa chặn tự động hạch toán -> phân trang nhiều
// trang -> permission 403.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

// TK thật đã xác nhận qua INFORMATION_SCHEMA/dmtk (không suy đoán):
// 15211 (NVL chính cho sp vải, leaf, prefix 152) — hàng nhập kho
// 64171 (Vận chuyển, leaf, prefix 641) — chi phí dịch vụ
// 1331  (Thuế GTGT được khấu trừ HH-DV, leaf, prefix 133)
// 33114 (Phải trả NCC hàng SX-VND, leaf, prefix 331)
// K01   (Kho công ty — dmkho, 1 dòng duy nhất trong dữ liệu thật)
// ASUP000 (dmkh — dùng chung làm "nhà cung cấp" test, dữ liệu thật không phân loại
//          cc_yn/kh_yn cho bất kỳ đối tác nào — xác nhận qua GROUP BY cc_yn/kh_yn: chỉ
//          có 0/NULL, không có giá trị 1 nào trong toàn bộ dmkh)
const TK_STOCK = '15211';
const TK_EXPENSE = '64171';
const TK_THUE = '1331';
const TK_CO = '33114';
const MA_KHO = 'K01';
const MA_KH = 'ASUP000';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('    OK: ' + msg);
}

async function getInventoryBalance(pool, maKho, maHang) {
  const rs = await pool.request()
    .input('kho', sql.VarChar, maKho).input('hang', sql.VarChar, maHang)
    .query('SELECT so_luong_ton FROM inventory_balances WHERE ma_kho = @kho AND ma_hang = @hang');
  return rs.recordset.length ? parseFloat(rs.recordset[0].so_luong_ton) : 0;
}

async function runTest() {
  let lockedPeriodId = null;
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR PUR-INV-MIN-T01 (purchase_invoices, auto-post + kho cơ bản)');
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
    const maHangStock = `TEST-VAI-${uniq}`;
    const soHd = `HDMT${uniq}`;
    const stockLine = {
      line_type: 'STOCK', ma_hang: maHangStock, ten_hang: 'Vải test PUR-INV-MIN-T01',
      dvt: 'm', so_luong: 100, don_gia: 50000, thue_suat: 10, tien_thue: 500000,
      tk_no: TK_STOCK, tk_thue: TK_THUE, tk_co: TK_CO,
    };
    const expenseLine = {
      line_type: 'EXPENSE_SERVICE', ten_hang: 'Chi phí vận chuyển test',
      dvt: null, so_luong: 1, don_gia: 300000, thue_suat: 10, tien_thue: 30000,
      tk_no: TK_EXPENSE, tk_thue: TK_THUE, tk_co: TK_CO,
    };
    const basePayload = {
      ngay_hd: '2026-07-08', ngay_ct: '2026-07-08', ma_dvcs: 'CTY',
      ma_kh: MA_KH, ma_kho: MA_KHO, dien_giai: 'Mua hàng test PUR-INV-MIN-T01',
      lines: [stockLine, expenseLine],
    };

    console.log('[2] Missing required header field must be rejected...');
    const missing = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: undefined }) });
    assert(missing.status === 400, `expected 400 for missing so_hd_ncc, got ${missing.status}`);

    console.log('[3] Non-existent supplier must be rejected...');
    const badKh = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd, ma_kh: 'NCC-NOT-EXIST-XYZ' }) });
    assert(badKh.status === 400, `expected 400 for non-existent supplier, got ${badKh.status}`);

    console.log('[4] STOCK line without ma_hang must be rejected...');
    const noMaHang = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd, lines: [{ ...stockLine, ma_hang: null }, expenseLine] }) });
    assert(noMaHang.status === 400, `expected 400 for STOCK line missing ma_hang, got ${noMaHang.status}`);

    console.log('[5] STOCK line present but missing header ma_kho must be rejected...');
    const noKho = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd, ma_kho: null }) });
    assert(noKho.status === 400, `expected 400 for STOCK line without ma_kho, got ${noKho.status}`);

    console.log('[6] Non-existent warehouse must be rejected...');
    const badKho = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd, ma_kho: 'KHO-NOT-EXIST-XYZ' }) });
    assert(badKho.status === 400, `expected 400 for non-existent warehouse, got ${badKho.status}`);

    console.log('[7] Tax without tk_thue must be rejected...');
    const noTkThue = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd, lines: [{ ...stockLine, tk_thue: null }, expenseLine] }) });
    assert(noTkThue.status === 400, `expected 400 for tien_thue>0 without tk_thue, got ${noTkThue.status}`);

    const balBefore = await getInventoryBalance(pool, MA_KHO, maHangStock);
    console.log(`[8] Creating draft invoice (STOCK ${maHangStock} qty=100 + EXPENSE_SERVICE)... baseline tồn kho = ${balBefore}`);
    const c1 = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd }) });
    if (c1.status !== 201) throw new Error('Create invoice failed: ' + JSON.stringify(c1.body));
    const id = c1.body.data.id;
    console.log(`    Created ${c1.body.data.so_hd_ncc} (id=${id}).`);

    console.log('[9] Duplicate (ma_kh, so_hd_ncc) must be rejected...');
    const dup = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: soHd }) });
    assert(dup.status === 400, `expected 400 for duplicate so_hd_ncc, got ${dup.status}`);

    console.log('[10] Manual post before confirm must be rejected...');
    const earlyPost = await api(headers, `/purchase-invoices/${id}/post`, { method: 'POST' });
    assert(earlyPost.status === 400, `expected 400 for early post, got ${earlyPost.status}`);

    console.log('[11] Server-computed totals must match sum of lines (5,000,000+300,000 hàng; 500,000+30,000 thuế)...');
    const created = await api(headers, `/purchase-invoices/${id}`);
    assert(parseFloat(created.body.data.tien_hang) === 5300000, `tien_hang = ${created.body.data.tien_hang}, expected 5300000`);
    assert(parseFloat(created.body.data.tien_thue) === 530000, `tien_thue = ${created.body.data.tien_thue}, expected 530000`);
    assert(parseFloat(created.body.data.tong_tien) === 5830000, `tong_tien = ${created.body.data.tong_tien}, expected 5830000`);

    console.log('[12] AUTOMATION: Confirming a VALID invoice must AUTO-POST immediately...');
    const confirm1 = await api(headers, `/purchase-invoices/${id}/confirm`, { method: 'POST' });
    if (confirm1.status !== 200) throw new Error('Confirm failed: ' + JSON.stringify(confirm1.body));
    assert(confirm1.body.data.autoPosted === true, `expected autoPosted=true, got ${JSON.stringify(confirm1.body.data)}`);
    assert(confirm1.body.data.status === 'posted', `expected status=posted, got ${confirm1.body.data.status}`);
    const sttRec = confirm1.body.data.stt_rec;
    console.log(`    ${confirm1.body.data.message}`);

    console.log('[13] Ledger reconciliation — sổ chi tiết (ct00) phải cân đối và khớp từng TK...');
    const glRs = await pool.request().input('stt', sql.VarChar, sttRec)
      .query('SELECT RTRIM(tk) AS tk, SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co FROM ct00 WHERE stt_rec = @stt GROUP BY RTRIM(tk)');
    const byTk = Object.fromEntries(glRs.recordset.map((r) => [r.tk, { no: parseFloat(r.ps_no), co: parseFloat(r.ps_co) }]));
    assert(byTk[TK_STOCK]?.no === 5000000, `TK ${TK_STOCK} Nợ = ${byTk[TK_STOCK]?.no}, expected 5000000`);
    assert(byTk[TK_EXPENSE]?.no === 300000, `TK ${TK_EXPENSE} Nợ = ${byTk[TK_EXPENSE]?.no}, expected 300000`);
    assert(byTk[TK_THUE]?.no === 530000, `TK ${TK_THUE} Nợ = ${byTk[TK_THUE]?.no}, expected 530000 (2 dòng thuế gộp)`);
    assert(byTk[TK_CO]?.co === 5830000, `TK ${TK_CO} Có = ${byTk[TK_CO]?.co}, expected 5830000`);
    const totalNo = glRs.recordset.reduce((s, r) => s + parseFloat(r.ps_no), 0);
    const totalCo = glRs.recordset.reduce((s, r) => s + parseFloat(r.ps_co), 0);
    assert(Math.abs(totalNo - totalCo) < 0.01, `sổ cái phải cân đối: Nợ=${totalNo}, Có=${totalCo}`);

    console.log('[14] Phiếu nhập (goods_receipts) phải được tạo đúng 1 lần, chỉ chứa dòng STOCK...');
    const grRs = await pool.request().input('id', sql.Int, id)
      .query("SELECT id FROM goods_receipts WHERE source_type = 'purchase_invoice' AND source_id = @id");
    assert(grRs.recordset.length === 1, `expected đúng 1 goods_receipts, got ${grRs.recordset.length}`);
    const receiptId = grRs.recordset[0].id;
    const grlRs = await pool.request().input('rid', sql.Int, receiptId)
      .query('SELECT ma_hang, so_luong FROM goods_receipt_lines WHERE receipt_id = @rid');
    assert(grlRs.recordset.length === 1, `expected đúng 1 goods_receipt_lines (chỉ dòng STOCK), got ${grlRs.recordset.length}`);
    assert(grlRs.recordset[0].ma_hang.trim() === maHangStock, 'goods_receipt_lines.ma_hang phải khớp dòng STOCK');
    assert(parseFloat(grlRs.recordset[0].so_luong) === 100, `goods_receipt_lines.so_luong = ${grlRs.recordset[0].so_luong}, expected 100`);

    console.log('[15] Tồn kho cơ bản (inventory_balances) phải cộng đúng +100...');
    const balAfterPost = await getInventoryBalance(pool, MA_KHO, maHangStock);
    assert(balAfterPost === balBefore + 100, `tồn kho sau posting = ${balAfterPost}, expected ${balBefore + 100}`);

    console.log('[16] Editing after posted must be rejected...');
    const editAfter = await api(headers, `/purchase-invoices/${id}`, { method: 'PUT', body: JSON.stringify(basePayload) });
    assert(editAfter.status === 400, `expected 400 for edit after posted, got ${editAfter.status}`);

    console.log('[17] Re-confirming (already posted) must be rejected...');
    const reConfirm = await api(headers, `/purchase-invoices/${id}/confirm`, { method: 'POST' });
    assert(reConfirm.status === 400, `expected 400 for re-confirm, got ${reConfirm.status}`);

    console.log('[18] Manual re-posting must be rejected (no duplicate journal entry / no double inventory increment)...');
    const rePost = await api(headers, `/purchase-invoices/${id}/post`, { method: 'POST' });
    assert(rePost.status === 400, `expected 400 for re-post, got ${rePost.status}`);
    const balNoDoublePost = await getInventoryBalance(pool, MA_KHO, maHangStock);
    assert(balNoDoublePost === balAfterPost, 'tồn kho không được cộng thêm khi re-post bị chặn');

    console.log('[19] Invoice must NOT appear in "needs posting" list (already auto-posted)...');
    const listNeeds = await api(headers, '/purchase-invoices?needsPosting=1&limit=100');
    assert(!listNeeds.body.data.items.some((i) => i.id === id), 'auto-posted invoice không được hiện trong needs-posting list');

    console.log('[20] Cancelling a posted invoice must be rejected (must unpost first)...');
    const cancelPosted = await api(headers, `/purchase-invoices/${id}/cancel`, { method: 'POST' });
    assert(cancelPosted.status === 400, `expected 400 for cancel posted invoice, got ${cancelPosted.status}`);

    console.log('[21] Unposting (posted -> reversed, KHÔNG quay lại confirmed)...');
    const unpost1 = await api(headers, `/purchase-invoices/${id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'Test rollback PUR-INV-MIN-T01' }) });
    if (unpost1.status !== 200) throw new Error('Unpost failed: ' + JSON.stringify(unpost1.body));
    assert(unpost1.body.data.status === 'reversed', `expected status=reversed, got ${unpost1.body.data.status}`);

    console.log('[22] Tồn kho cơ bản phải trừ lại đúng -100 (về đúng baseline)...');
    const balAfterReverse = await getInventoryBalance(pool, MA_KHO, maHangStock);
    assert(balAfterReverse === balBefore, `tồn kho sau hủy ghi sổ = ${balAfterReverse}, expected trở về baseline ${balBefore}`);

    console.log('[23] Ledger (ct00) phải đã bị xóa (đảo bút toán) sau khi hủy ghi sổ...');
    const glAfterReverse = await pool.request().input('stt', sql.VarChar, sttRec).query('SELECT COUNT(*) AS n FROM ct00 WHERE stt_rec = @stt');
    assert(glAfterReverse.recordset[0].n === 0, 'ct00 phải rỗng cho stt_rec đã hủy ghi sổ');

    console.log('[24] Phiếu nhập (goods_receipts/lines) PHẢI CÒN NGUYÊN — bằng chứng lịch sử, không xóa...');
    const grAfterReverse = await pool.request().input('id', sql.Int, id)
      .query("SELECT id FROM goods_receipts WHERE source_type = 'purchase_invoice' AND source_id = @id");
    assert(grAfterReverse.recordset.length === 1, 'goods_receipts không được xóa khi hủy ghi sổ (audit trail)');

    console.log('[25] REVERSED là trạng thái terminal — không thể re-post, re-confirm, hủy ghi sổ lại, hoặc hủy (cancel)...');
    const postAfterReverse = await api(headers, `/purchase-invoices/${id}/post`, { method: 'POST' });
    assert(postAfterReverse.status === 400, `expected 400 posting reversed invoice, got ${postAfterReverse.status}`);
    const confirmAfterReverse = await api(headers, `/purchase-invoices/${id}/confirm`, { method: 'POST' });
    assert(confirmAfterReverse.status === 400, `expected 400 confirming reversed invoice, got ${confirmAfterReverse.status}`);
    const unpostAgain = await api(headers, `/purchase-invoices/${id}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'double unpost attempt' }) });
    assert(unpostAgain.status === 400, `expected 400 re-unposting reversed invoice, got ${unpostAgain.status}`);
    const cancelReversed = await api(headers, `/purchase-invoices/${id}/cancel`, { method: 'POST' });
    assert(cancelReversed.status === 400, `expected 400 cancelling reversed invoice, got ${cancelReversed.status}`);
    const balFinal = await getInventoryBalance(pool, MA_KHO, maHangStock);
    assert(balFinal === balBefore, 'tồn kho không được thay đổi bởi các thao tác bị chặn trên trạng thái reversed');

    console.log('[26] Hóa đơn chỉ có dòng EXPENSE_SERVICE (không STOCK) — KHÔNG được sinh phiếu nhập...');
    const soHdSvc = `HDMS${uniq}`;
    const cSvc = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({
      so_hd_ncc: soHdSvc, ngay_hd: '2026-07-08', ngay_ct: '2026-07-08', ma_dvcs: 'CTY', ma_kh: MA_KH, ma_kho: null,
      dien_giai: 'Chi phí thuần test', lines: [{ ...expenseLine, ten_hang: 'Phí dịch vụ thuần test' }],
    }) });
    if (cSvc.status !== 201) throw new Error('Create expense-only invoice failed: ' + JSON.stringify(cSvc.body));
    const idSvc = cSvc.body.data.id;
    const confirmSvc = await api(headers, `/purchase-invoices/${idSvc}/confirm`, { method: 'POST' });
    assert(confirmSvc.body.data.autoPosted === true, 'hóa đơn chỉ EXPENSE_SERVICE cũng phải tự động hạch toán được');
    const grSvc = await pool.request().input('id', sql.Int, idSvc)
      .query("SELECT COUNT(*) AS n FROM goods_receipts WHERE source_type = 'purchase_invoice' AND source_id = @id");
    assert(grSvc.recordset[0].n === 0, 'hóa đơn không có dòng STOCK thì KHÔNG được sinh goods_receipts');
    await api(headers, `/purchase-invoices/${idSvc}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });

    console.log('[27] AUTOMATION EXCEPTION PATH: invoice với TK Có không tồn tại phải confirmed nhưng KHÔNG auto-post...');
    const soHdBad = `HDMB${uniq}`;
    const c2 = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({
      ...basePayload, so_hd_ncc: soHdBad,
      lines: [{ ...stockLine, ma_hang: `${maHangStock}-BAD`, tk_co: '999999' }],
    }) });
    if (c2.status !== 201) throw new Error('Create invoice (bad tk) failed: ' + JSON.stringify(c2.body));
    const idBad = c2.body.data.id;
    const confirm2 = await api(headers, `/purchase-invoices/${idBad}/confirm`, { method: 'POST' });
    if (confirm2.status !== 200) throw new Error('Confirm (bad tk) failed unexpectedly: ' + JSON.stringify(confirm2.body));
    assert(confirm2.body.data.autoPosted === false, `expected autoPosted=false for invalid TK, got ${JSON.stringify(confirm2.body.data)}`);
    assert(confirm2.body.data.status === 'confirmed', `expected status=confirmed (exception), got ${confirm2.body.data.status}`);
    assert(!!confirm2.body.data.postError, 'expected postError message');
    const balAfterBadInvoice = await getInventoryBalance(pool, MA_KHO, `${maHangStock}-BAD`);
    assert(balAfterBadInvoice === 0, 'hóa đơn hạch toán thất bại KHÔNG được cộng tồn kho (toàn bộ transaction phải rollback)');

    console.log('[28] Exception invoice phải xuất hiện trong Exception Center (module PURCHASE_INVOICE)...');
    const excCenter = await api(headers, '/exceptions?module=PURCHASE_INVOICE&limit=200');
    const foundInCenter = excCenter.body.data.items.some((e) => e.source_ref === String(idBad));
    assert(foundInCenter, 'exception invoice phải xuất hiện trong Exception Center');
    await api(headers, `/purchase-invoices/${idBad}/cancel`, { method: 'POST' });

    console.log('[29] LOCKED PERIOD: tự động hạch toán phải bị chặn khi kỳ chứng từ đã khóa...');
    const periodsRs = await api(headers, '/periods?year=2026');
    const testPeriod = periodsRs.body.data.find((p) => p.period_month === 12);
    if (!testPeriod) {
      console.log('    (Bỏ qua — không tìm thấy kỳ 2026-12 để kiểm tra khóa sổ.)');
    } else {
      assert(testPeriod.status === 'open', 'kỳ 2026-12 phải đang mở trước khi test (không được đụng vào kỳ khác)');
      const soHdLocked = `HDML${uniq}`;
      const cLocked = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({
        ...basePayload, so_hd_ncc: soHdLocked, ngay_hd: '2026-12-15', ngay_ct: '2026-12-15',
        lines: [{ ...expenseLine, ten_hang: 'Chi phí test kỳ khóa' }],
      }) });
      if (cLocked.status !== 201) throw new Error('Create invoice (locked period test) failed: ' + JSON.stringify(cLocked.body));
      const idLocked = cLocked.body.data.id;

      const lockRes = await api(headers, `/periods/${testPeriod.id}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Test PUR-INV-MIN-T01 — sẽ mở lại ngay' }) });
      if (lockRes.status !== 200) throw new Error('Lock period failed: ' + JSON.stringify(lockRes.body));
      lockedPeriodId = testPeriod.id;

      const confirmLocked = await api(headers, `/purchase-invoices/${idLocked}/confirm`, { method: 'POST' });
      assert(confirmLocked.body.data.autoPosted === false, 'xác nhận trong kỳ đã khóa KHÔNG được tự động hạch toán');
      assert(confirmLocked.body.data.status === 'confirmed', 'hóa đơn phải dừng ở confirmed khi kỳ khóa');
      assert(/khóa/i.test(confirmLocked.body.data.postError || ''), `postError phải nêu rõ lý do khóa kỳ, got: ${confirmLocked.body.data.postError}`);
      console.log('    Correctly blocked auto-post for locked period.');

      const unlockRes = await api(headers, `/periods/${testPeriod.id}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Kết thúc test PUR-INV-MIN-T01' }) });
      if (unlockRes.status !== 200) throw new Error('Unlock period failed: ' + JSON.stringify(unlockRes.body));
      lockedPeriodId = null;

      // Hóa đơn đã ở "confirmed" (do lần confirm trước, chỉ auto-post thất bại) — retry
      // hạch toán dùng /post (đúng nút "Thử lại hạch toán" trên UI), KHÔNG gọi lại
      // /confirm (chỉ hợp lệ từ draft, gọi lại sẽ bị 400 — đúng thiết kế, không phải lỗi).
      const postAfterUnlock = await api(headers, `/purchase-invoices/${idLocked}/post`, { method: 'POST' });
      if (postAfterUnlock.status !== 200) throw new Error('Post after unlock failed: ' + JSON.stringify(postAfterUnlock.body));
      assert(postAfterUnlock.body.data.status === 'posted', 'sau khi mở lại kỳ, hạch toán (thử lại) phải thành công');
      await api(headers, `/purchase-invoices/${idLocked}/unpost`, { method: 'POST', body: JSON.stringify({ reason: 'cleanup' }) });
    }

    console.log('[30] PAGINATION: nhiều trang nhỏ phải ghép lại đúng bằng 1 lần tải lớn, không trùng không thiếu...');
    const pagPrefix = `HDMP${uniq}`;
    const createdIds = [];
    for (let n = 1; n <= 7; n++) {
      const r = await api(headers, '/purchase-invoices', { method: 'POST', body: JSON.stringify({
        ngay_hd: '2026-07-08', ngay_ct: '2026-07-08', ma_dvcs: 'CTY', ma_kh: MA_KH, ma_kho: null,
        dien_giai: 'Phân trang test', so_hd_ncc: `${pagPrefix}-${n}`,
        lines: [{ ...expenseLine, ten_hang: `Dòng phân trang ${n}` }],
      }) });
      if (r.status !== 201) throw new Error(`Create pagination invoice #${n} failed: ` + JSON.stringify(r.body));
      createdIds.push(r.body.data.id);
    }
    const bigPage = await api(headers, `/purchase-invoices?search=${encodeURIComponent(pagPrefix)}&limit=200`);
    assert(bigPage.body.data.total === 7, `expected total=7 hóa đơn phân trang, got ${bigPage.body.data.total}`);
    let paged = [];
    for (let page = 1; page <= 10; page++) {
      const r = await api(headers, `/purchase-invoices?search=${encodeURIComponent(pagPrefix)}&page=${page}&limit=3`);
      paged = paged.concat(r.body.data.items);
      if (paged.length >= r.body.data.total || r.body.data.items.length === 0) break;
    }
    assert(paged.length === 7, `ghép các trang nhỏ (limit=3) phải ra đúng 7 dòng, got ${paged.length}`);
    const pagedIds = new Set(paged.map((i) => i.id));
    assert(pagedIds.size === 7, 'không được có ID trùng lặp giữa các trang');
    for (const cid of createdIds) assert(pagedIds.has(cid), `hóa đơn id=${cid} phải có mặt khi ghép các trang nhỏ`);
    for (const cid of createdIds) await api(headers, `/purchase-invoices/${cid}`, { method: 'DELETE' });

    console.log('[31] User without permission must receive 403...');
    const loginTreasurer = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
    });
    const treasurerData = await loginTreasurer.json();
    if (treasurerData.success) {
      const treasurerHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
      const forbidden = await api(treasurerHeaders, '/purchase-invoices', { method: 'POST', body: JSON.stringify({ ...basePayload, so_hd_ncc: `HDMF${uniq}` }) });
      assert(forbidden.status === 403, `expected 403 for user without purchase_invoice.manage, got ${forbidden.status}`);
    } else {
      console.log('    (Bỏ qua — không đăng nhập được tài khoản thuquy để kiểm tra 403, xem log: ' + treasurerData.error?.message + ')');
    }

    console.log('==================================================');
    console.log('✅ ALL PUR-INV-MIN-T01 TESTS PASSED');
    console.log('==================================================');
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    if (lockedPeriodId) {
      console.error(`⚠ Dọn dẹp khẩn cấp: mở lại kỳ id=${lockedPeriodId} đã bị khóa bởi test này...`);
      try {
        await fetch(`${BASE}/periods/${lockedPeriodId}/unlock`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${(await (await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) })).json()).data.token}`, 'Content-Type': 'application/json' },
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
