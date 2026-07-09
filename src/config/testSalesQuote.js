// testSalesQuote.js
// Node.js native fetch E2E Test for SALE-QUOTE-T01 (Báo giá bán hàng)
// docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 3.
//
// Kịch bản: validate header/dòng -> cho phép dòng KHÔNG mã hàng -> chặn chiết khấu vượt giá trị
// dòng -> chặn ngày hết hạn trước ngày báo giá -> chặn khách hàng không tồn tại -> tong_tien/
// thanh_tien tính server-side (không tin số client) -> chỉ sửa/xóa được khi draft -> draft->sent
// khóa sửa -> accept/reject/expire chỉ từ sent -> 3 trạng thái quyết định TERMINAL chéo nhau ->
// convert chỉ từ accepted -> convert tạo sales_invoices draft mới (snapshot, không liên kết
// động) -> chặn convert thiếu trường bắt buộc -> chặn convert trùng lần 2 -> is_overdue tính
// đúng -> KHÔNG phát sinh bất kỳ bút toán nào (không posting_rules/acc_events) -> phân trang ->
// tìm kiếm -> permission 403.

import { sql, poolPromise } from '../config/db.js';

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

// TK thật đã xác nhận (khớp testSalesInvoice.js/testSalesDiscount.js, không suy đoán):
// 131212 (Phải thu từ khách hàng VN-VND, leaf, 131), 51111 (Doanh thu bán hàng hóa_Vải, leaf, 511)
const TK_NO = '131212';
const TK_CO_DT = '51111';
const MA_KH = 'ASUP000';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('    OK: ' + msg);
}
function round2(x) { return Math.round((parseFloat(x) || 0) * 100) / 100; }

async function runTest() {
  let lockedPeriodId = null;
  const pool = await poolPromise;
  try {
    console.log('==================================================');
    console.log('STARTING INTEGRATION TEST FOR SALE-QUOTE-T01 (sales_quotes, báo giá bán hàng)');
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
    const missingHeader = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({ lines: [] }) });
    assert(missingHeader.status === 400, `expected 400 for missing header, got ${missingHeader.status}`);

    console.log('[3] Dòng thiếu tên hàng phải bị chặn...');
    const missingTenHang = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH,
      lines: [{ so_luong: 1, don_gia: 100000 }],
    }) });
    assert(missingTenHang.status === 400, `expected 400 for missing ten_hang, got ${missingTenHang.status}`);

    console.log('[4] Dòng KHÔNG có mã hàng phải được PHÉP (dịch vụ/hàng đặt riêng/báo giá tổng quát)...');
    const noMaHang = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH, dien_giai: 'Test dòng không mã hàng',
      lines: [{ ten_hang: 'Dịch vụ may gia công theo yêu cầu', dvt: 'Bộ', so_luong: 1, don_gia: 500000 }],
    }) });
    assert(noMaHang.status === 201, `expected 201 (cho phép không mã hàng), got ${noMaHang.status}: ${JSON.stringify(noMaHang.body)}`);
    const detailNoMaHang = await api(headers, `/sales-quotes/${noMaHang.body.data.id}`);
    assert(detailNoMaHang.body.data.lines[0].ma_hang === null, 'ma_hang phải lưu NULL khi không nhập');
    await api(headers, `/sales-quotes/${noMaHang.body.data.id}`, { method: 'DELETE' });

    console.log('[5] Chiết khấu vượt giá trị dòng (SL*đơn giá) phải bị chặn...');
    const ckOver = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH,
      lines: [{ ten_hang: 'Vải kaki', so_luong: 10, don_gia: 50000, chiet_khau: 999999 }],
    }) });
    assert(ckOver.status === 400, `expected 400 for chiet_khau > line value, got ${ckOver.status}`);

    console.log('[6] Ngày hết hạn trước ngày báo giá phải bị chặn...');
    const hethanBad = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ngay_het_han: '2026-07-01', ma_kh: MA_KH,
      lines: [{ ten_hang: 'Vải kaki', so_luong: 10, don_gia: 50000 }],
    }) });
    assert(hethanBad.status === 400, `expected 400 for ngay_het_han < ngay_bg, got ${hethanBad.status}`);

    console.log('[7] Khách hàng không tồn tại trong danh mục phải bị chặn...');
    const khBad = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: 'KH_KHONG_TON_TAI_XYZ',
      lines: [{ ten_hang: 'Vải kaki', so_luong: 10, don_gia: 50000 }],
    }) });
    assert(khBad.status === 400, `expected 400 for nonexistent ma_kh, got ${khBad.status}`);

    console.log('[8] Tạo báo giá hợp lệ 2 dòng — tong_tien/thanh_tien TÍNH SERVER-SIDE (không tin số client gửi)...');
    const cMain = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      so_bg: `BG-${uniq}`, ngay_bg: '2026-07-09', ngay_het_han: '2026-08-09', ma_kh: MA_KH,
      dien_giai: 'Báo giá test SALE-QUOTE-T01',
      lines: [
        { ma_hang: 'VAI001', ten_hang: 'Vải kaki xanh', dvt: 'm', so_luong: 100, don_gia: 80000, chiet_khau: 100000, thue_suat_tk: 10, thanh_tien: 999999999 },
        { ten_hang: 'Phí kiểm định chất lượng', dvt: 'Lần', so_luong: 1, don_gia: 500000, thue_suat_tk: 8 },
      ],
    }) });
    if (cMain.status !== 201) throw new Error('Create main quote failed: ' + JSON.stringify(cMain.body));
    const quoteId = cMain.body.data.id;
    const detailMain = await api(headers, `/sales-quotes/${quoteId}`);
    const line1 = detailMain.body.data.lines.find((l) => l.ma_hang === 'VAI001');
    assert(round2(line1.thanh_tien) === round2(100 * 80000 - 100000), `dòng 1 thanh_tien server tính = ${line1.thanh_tien}, expected ${100 * 80000 - 100000} (BỎ QUA giá trị client gửi 999999999)`);
    const expectedTotal = round2((100 * 80000 - 100000) + (1 * 500000));
    assert(round2(detailMain.body.data.tong_tien) === expectedTotal, `tong_tien = ${detailMain.body.data.tong_tien}, expected ${expectedTotal}`);

    console.log('[9] Sửa báo giá khi còn draft phải thành công, tính lại tong_tien...');
    const upd = await api(headers, `/sales-quotes/${quoteId}`, { method: 'PUT', body: JSON.stringify({
      so_bg: `BG-${uniq}`, ngay_bg: '2026-07-09', ngay_het_han: '2026-08-09', ma_kh: MA_KH, dien_giai: 'Đã sửa',
      lines: [{ ma_hang: 'VAI001', ten_hang: 'Vải kaki xanh', dvt: 'm', so_luong: 50, don_gia: 80000, chiet_khau: 0 }],
    }) });
    if (upd.status !== 200) throw new Error('Update quote failed: ' + JSON.stringify(upd.body));
    const detailUpd = await api(headers, `/sales-quotes/${quoteId}`);
    assert(round2(detailUpd.body.data.tong_tien) === round2(50 * 80000), `sau khi sửa, tong_tien = ${detailUpd.body.data.tong_tien}, expected ${50 * 80000}`);
    assert(detailUpd.body.data.lines.length === 1, 'sau khi sửa chỉ còn đúng 1 dòng (đã xóa+ghi lại)');

    console.log('[10] Gửi báo giá (draft -> sent)...');
    const sendRes = await api(headers, `/sales-quotes/${quoteId}/send`, { method: 'POST' });
    if (sendRes.status !== 200) throw new Error('Send failed: ' + JSON.stringify(sendRes.body));
    assert(sendRes.body.data.status === 'sent', `expected status=sent, got ${sendRes.body.data.status}`);

    console.log('[11] Sau khi gửi (sent), sửa/xóa phải bị chặn (chứng từ coi như đã phát hành)...');
    const updAfterSend = await api(headers, `/sales-quotes/${quoteId}`, { method: 'PUT', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH, lines: [{ ten_hang: 'x', so_luong: 1, don_gia: 1 }],
    }) });
    assert(updAfterSend.status === 400, `expected 400 editing sent quote, got ${updAfterSend.status}`);
    const delAfterSend = await api(headers, `/sales-quotes/${quoteId}`, { method: 'DELETE' });
    assert(delAfterSend.status === 400, `expected 400 deleting sent quote, got ${delAfterSend.status}`);

    console.log('[12] accept/reject/expire chỉ áp dụng khi đang sent — thử trên báo giá còn draft phải bị chặn...');
    const cDraft2 = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH, lines: [{ ten_hang: 'Test draft', so_luong: 1, don_gia: 1000 }],
    }) });
    const acceptDraft = await api(headers, `/sales-quotes/${cDraft2.body.data.id}/accept`, { method: 'POST' });
    assert(acceptDraft.status === 400, `expected 400 accepting a draft quote, got ${acceptDraft.status}`);

    console.log('[13] Chấp nhận báo giá đã gửi (sent -> accepted)...');
    const acceptRes = await api(headers, `/sales-quotes/${quoteId}/accept`, { method: 'POST' });
    if (acceptRes.status !== 200) throw new Error('Accept failed: ' + JSON.stringify(acceptRes.body));
    assert(acceptRes.body.data.status === 'accepted', `expected status=accepted, got ${acceptRes.body.data.status}`);

    console.log('[14] TERMINAL CHÉO NHAU: báo giá đã accepted không được reject/expire lại...');
    const rejectAfterAccept = await api(headers, `/sales-quotes/${quoteId}/reject`, { method: 'POST' });
    assert(rejectAfterAccept.status === 400, `expected 400 rejecting an already-accepted quote, got ${rejectAfterAccept.status}`);
    const expireAfterAccept = await api(headers, `/sales-quotes/${quoteId}/expire`, { method: 'POST' });
    assert(expireAfterAccept.status === 400, `expected 400 expiring an already-accepted quote, got ${expireAfterAccept.status}`);

    console.log('[15] Convert chỉ áp dụng khi accepted — thử convert báo giá đang sent phải bị chặn...');
    const cSent2 = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH, lines: [{ ten_hang: 'Test sent', so_luong: 1, don_gia: 1000 }],
    }) });
    await api(headers, `/sales-quotes/${cSent2.body.data.id}/send`, { method: 'POST' });
    const convertSent = await api(headers, `/sales-quotes/${cSent2.body.data.id}/convert`, { method: 'POST', body: JSON.stringify({
      so_hd: `HDCV-BAD-${uniq}`, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', tk_no: TK_NO, tk_co_dt: TK_CO_DT,
    }) });
    assert(convertSent.status === 400, `expected 400 converting a sent (not accepted) quote, got ${convertSent.status}`);

    console.log('[16] Convert thiếu trường bắt buộc (thiếu so_hd/tk_no/tk_co_dt) phải bị chặn...');
    const convertMissing = await api(headers, `/sales-quotes/${quoteId}/convert`, { method: 'POST', body: JSON.stringify({
      ngay_hd: '2026-07-09', ngay_ct: '2026-07-09',
    }) });
    assert(convertMissing.status === 400, `expected 400 for missing convert fields, got ${convertMissing.status}`);

    console.log('[17] Chuyển đổi thành công — tạo sales_invoices MỚI trạng thái draft (mặc định tien_hang = tong_tien báo giá)...');
    const convertOk = await api(headers, `/sales-quotes/${quoteId}/convert`, { method: 'POST', body: JSON.stringify({
      so_hd: `HDCV-${uniq}`, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', tk_no: TK_NO, tk_co_dt: TK_CO_DT,
    }) });
    if (convertOk.status !== 200) throw new Error('Convert failed: ' + JSON.stringify(convertOk.body));
    const newInvoiceId = convertOk.body.data.invoiceId;
    const invAfterConvert = await api(headers, `/sales-invoices/${newInvoiceId}`);
    assert(invAfterConvert.body.data.status === 'draft', `hóa đơn mới tạo phải ở trạng thái draft, got ${invAfterConvert.body.data.status}`);
    assert(round2(invAfterConvert.body.data.tien_hang) === round2(50 * 80000), `hóa đơn mới tien_hang mặc định = tong_tien báo giá = ${invAfterConvert.body.data.tien_hang}, expected ${50 * 80000}`);
    assert(round2(invAfterConvert.body.data.tien_thue) === 0, 'hóa đơn mới tien_thue mặc định = 0 khi không override');

    console.log('[18] Báo giá sau khi convert phải chuyển status=converted và lưu converted_invoice_id...');
    const detailConverted = await api(headers, `/sales-quotes/${quoteId}`);
    assert(detailConverted.body.data.status === 'converted', `expected status=converted, got ${detailConverted.body.data.status}`);
    assert(detailConverted.body.data.converted_invoice_id === newInvoiceId, `converted_invoice_id = ${detailConverted.body.data.converted_invoice_id}, expected ${newInvoiceId}`);

    console.log('[19] SNAPSHOT — KHÔNG liên kết động: sửa hóa đơn (đang draft) không ảnh hưởng báo giá gốc...');
    await api(headers, `/sales-invoices/${newInvoiceId}`, { method: 'PUT', body: JSON.stringify({
      so_hd: `HDCV-${uniq}`, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', ma_kh: MA_KH,
      tien_hang: 999888777, tk_no: TK_NO, tk_co_dt: TK_CO_DT,
    }) });
    const quoteAfterInvoiceEdit = await api(headers, `/sales-quotes/${quoteId}`);
    assert(round2(quoteAfterInvoiceEdit.body.data.tong_tien) === round2(50 * 80000), `báo giá gốc KHÔNG được đổi theo khi sửa hóa đơn đã tạo — tong_tien vẫn = ${quoteAfterInvoiceEdit.body.data.tong_tien}, expected ${50 * 80000}`);

    console.log('[20] Chuyển đổi TRÙNG lần 2 phải bị chặn — không tạo thêm hóa đơn mới...');
    const convertTwice = await api(headers, `/sales-quotes/${quoteId}/convert`, { method: 'POST', body: JSON.stringify({
      so_hd: `HDCV-DUP-${uniq}`, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', tk_no: TK_NO, tk_co_dt: TK_CO_DT,
    }) });
    assert(convertTwice.status === 400, `expected 400 for duplicate convert, got ${convertTwice.status}`);
    assert(/chuyển đổi/i.test(convertTwice.body.error?.message || ''), `thông báo phải nêu rõ đã chuyển đổi trước đó, got: ${convertTwice.body.error?.message}`);
    const dupCheck = await pool.request().input('so', sql.VarChar, `HDCV-DUP-${uniq}`).query('SELECT COUNT(*) AS n FROM sales_invoices WHERE so_hd = @so');
    assert(dupCheck.recordset[0].n === 0, 'không được tạo hóa đơn trùng khi chuyển đổi lần 2 bị chặn');

    console.log('[21] KHÔNG phát sinh bất kỳ bút toán nào cho toàn bộ vòng đời báo giá (không PostingEngine)...');
    const noPostingRule = await pool.request().query("SELECT COUNT(*) AS n FROM posting_rules WHERE event_code LIKE '%QUOTE%'");
    assert(noPostingRule.recordset[0].n === 0, 'không được có posting_rules nào cho báo giá');
    const noAccEvents = await pool.request().query("SELECT COUNT(*) AS n FROM acc_events WHERE source_module = 'SALES_QUOTE'");
    assert(noAccEvents.recordset[0].n === 0, 'không được có acc_events nào với source_module=SALES_QUOTE');

    console.log('[22] REJECT: báo giá sent -> rejected, không convert được...');
    const cRej = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ma_kh: MA_KH, lines: [{ ten_hang: 'Test reject', so_luong: 1, don_gia: 1000 }],
    }) });
    await api(headers, `/sales-quotes/${cRej.body.data.id}/send`, { method: 'POST' });
    const rejectRes = await api(headers, `/sales-quotes/${cRej.body.data.id}/reject`, { method: 'POST' });
    assert(rejectRes.status === 200 && rejectRes.body.data.status === 'rejected', `expected rejected, got ${JSON.stringify(rejectRes.body.data)}`);
    const convertRejected = await api(headers, `/sales-quotes/${cRej.body.data.id}/convert`, { method: 'POST', body: JSON.stringify({
      so_hd: `X-${uniq}`, ngay_hd: '2026-07-09', ngay_ct: '2026-07-09', tk_no: TK_NO, tk_co_dt: TK_CO_DT,
    }) });
    assert(convertRejected.status === 400, `expected 400 converting a rejected quote, got ${convertRejected.status}`);
    const acceptRejected = await api(headers, `/sales-quotes/${cRej.body.data.id}/accept`, { method: 'POST' });
    assert(acceptRejected.status === 400, 'rejected là terminal — không tự chuyển sang accepted được');

    console.log('[23] EXPIRE: báo giá sent -> expired thủ công, is_overdue tính đúng theo ngay_het_han...');
    const cExp = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-01-01', ngay_het_han: '2026-01-10', ma_kh: MA_KH,
      lines: [{ ten_hang: 'Test overdue', so_luong: 1, don_gia: 1000 }],
    }) });
    await api(headers, `/sales-quotes/${cExp.body.data.id}/send`, { method: 'POST' });
    const detailOverdue = await api(headers, `/sales-quotes/${cExp.body.data.id}`);
    assert(detailOverdue.body.data.is_overdue === true, `báo giá sent quá hạn phải is_overdue=true, got ${detailOverdue.body.data.is_overdue}`);
    const listOverdue = await api(headers, '/sales-quotes?onlyOverdue=1&limit=100');
    assert(listOverdue.body.data.items.some((i) => i.id === cExp.body.data.id), 'báo giá quá hạn phải xuất hiện trong filter onlyOverdue=1');
    const expireRes = await api(headers, `/sales-quotes/${cExp.body.data.id}/expire`, { method: 'POST' });
    assert(expireRes.status === 200 && expireRes.body.data.status === 'expired', `expected expired, got ${JSON.stringify(expireRes.body.data)}`);

    console.log('[24] Báo giá tương lai (chưa hết hạn) phải is_overdue=false...');
    const cFuture = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
      ngay_bg: '2026-07-09', ngay_het_han: '2099-01-01', ma_kh: MA_KH,
      lines: [{ ten_hang: 'Test not overdue', so_luong: 1, don_gia: 1000 }],
    }) });
    await api(headers, `/sales-quotes/${cFuture.body.data.id}/send`, { method: 'POST' });
    const detailFuture = await api(headers, `/sales-quotes/${cFuture.body.data.id}`);
    assert(detailFuture.body.data.is_overdue === false, `báo giá còn hạn phải is_overdue=false, got ${detailFuture.body.data.is_overdue}`);

    console.log('[25] LOCKED PERIOD không áp dụng cho báo giá (không hạch toán) — gửi/chấp nhận vào ngày thuộc kỳ đã khóa vẫn phải cho phép...');
    const periodsRs = await api(headers, '/periods?year=2026');
    const testPeriod = periodsRs.body.data.find((p) => p.period_month === 10);
    if (!testPeriod) {
      console.log('    (Bỏ qua — không tìm thấy kỳ 2026-10 để kiểm tra.)');
    } else {
      assert(testPeriod.status === 'open', 'kỳ 2026-10 phải đang mở trước khi test (không đụng kỳ khác)');
      const lockRes = await api(headers, `/periods/${testPeriod.id}/lock`, { method: 'POST', body: JSON.stringify({ note: 'Test SALE-QUOTE-T01 — sẽ mở lại ngay' }) });
      if (lockRes.status !== 200) throw new Error('Lock period failed: ' + JSON.stringify(lockRes.body));
      lockedPeriodId = testPeriod.id;

      const cLocked = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
        ngay_bg: '2026-10-15', ma_kh: MA_KH, lines: [{ ten_hang: 'Test kỳ khóa', so_luong: 1, don_gia: 1000 }],
      }) });
      assert(cLocked.status === 201, `báo giá KHÔNG hạch toán nên không bị chặn bởi kỳ khóa, got ${cLocked.status}: ${JSON.stringify(cLocked.body)}`);
      const sendLocked = await api(headers, `/sales-quotes/${cLocked.body.data.id}/send`, { method: 'POST' });
      assert(sendLocked.status === 200, `gửi báo giá trong kỳ khóa vẫn phải cho phép (không đụng ct00), got ${sendLocked.status}`);

      const unlockRes = await api(headers, `/periods/${testPeriod.id}/unlock`, { method: 'POST', body: JSON.stringify({ reason: 'Kết thúc test SALE-QUOTE-T01' }) });
      if (unlockRes.status !== 200) throw new Error('Unlock period failed: ' + JSON.stringify(unlockRes.body));
      lockedPeriodId = null;
    }

    console.log('[26] PAGINATION: nhiều trang nhỏ phải ghép lại đúng bằng 1 lần tải lớn...');
    const pagPrefix = `SQPAG${uniq}`;
    const createdIds = [];
    for (let n = 1; n <= 7; n++) {
      const r = await api(headers, '/sales-quotes', { method: 'POST', body: JSON.stringify({
        so_bg: `${pagPrefix}-${n}`, ngay_bg: '2026-07-09', ma_kh: MA_KH,
        lines: [{ ten_hang: 'Phân trang test', so_luong: 1, don_gia: 1000 + n }],
      }) });
      if (r.status !== 201) throw new Error(`Create pagination quote #${n} failed: ` + JSON.stringify(r.body));
      createdIds.push(r.body.data.id);
    }
    const bigPage = await api(headers, `/sales-quotes?search=${encodeURIComponent(pagPrefix)}&limit=200`);
    assert(bigPage.body.data.total === 7, `expected total=7, got ${bigPage.body.data.total}`);
    let paged = [];
    for (let page = 1; page <= 10; page++) {
      const r = await api(headers, `/sales-quotes?search=${encodeURIComponent(pagPrefix)}&page=${page}&limit=3`);
      paged = paged.concat(r.body.data.items);
      if (paged.length >= r.body.data.total || r.body.data.items.length === 0) break;
    }
    assert(paged.length === 7, `ghép các trang nhỏ phải ra đúng 7 dòng, got ${paged.length}`);
    assert(new Set(paged.map((i) => i.id)).size === 7, 'không được có ID trùng lặp giữa các trang');

    console.log('[27] TÌM KIẾM theo số báo giá...');
    const searchOne = await api(headers, `/sales-quotes?search=${encodeURIComponent(`${pagPrefix}-3`)}`);
    assert(searchOne.body.data.items.length === 1 && searchOne.body.data.items[0].so_bg === `${pagPrefix}-3`, 'tìm kiếm theo số báo giá phải ra đúng 1 kết quả');
    for (const cid of createdIds) await api(headers, `/sales-quotes/${cid}`, { method: 'DELETE' });

    console.log('[28] User without permission must receive 403...');
    const loginTreasurer = await fetch(`${BASE}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'thuquy', password: 'thuquy123' }),
    });
    const treasurerData = await loginTreasurer.json();
    if (treasurerData.success) {
      const treasurerHeaders = { 'Authorization': `Bearer ${treasurerData.data.token}`, 'Content-Type': 'application/json' };
      const forbidden = await api(treasurerHeaders, '/sales-quotes', { method: 'POST', body: JSON.stringify({
        ngay_bg: '2026-07-09', ma_kh: MA_KH, lines: [],
      }) });
      assert(forbidden.status === 403, `expected 403 for user without sales_quote.manage, got ${forbidden.status}`);
    } else {
      console.log('    (Bỏ qua — không đăng nhập được tài khoản thuquy, xem log: ' + treasurerData.error?.message + ')');
    }

    console.log('==================================================');
    console.log('✅ ALL SALE-QUOTE-T01 TESTS PASSED');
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
