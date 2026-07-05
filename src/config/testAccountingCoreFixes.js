// testAccountingCoreFixes.js
// E2E test cho 8 lỗi lõi hạch toán đã sửa (docs/project-audit/03-accounting-core-audit.md,
// docs/project-audit/accounting-core-fixes.md) — khóa kỳ áp dụng mọi người dùng, kiểm soát
// tài khoản chi tiết trong VoucherService, chống ghi trùng acc_events, lịch sử hạch toán đã
// hủy, ghi sổ hàng loạt, ghi sổ tự động FX Revalue, đối chiếu tổng hợp sổ cái/sổ chi tiết.

const BASE = 'http://localhost:3000/api/v1';
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { fail++; console.error(`  ✗ FAIL: ${name}${extra ? ' — ' + extra : ''}`); }
};

async function api(headers, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers, ...opts });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function run() {
  console.log('==================================================');
  console.log('STARTING ACCOUNTING CORE FIXES TEST SUITE');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) throw new Error('Login failed: ' + loginData.error.message);
  const H = { Authorization: `Bearer ${loginData.data.token}`, 'Content-Type': 'application/json' };

  // ── Lỗi 1+2: tìm một kỳ đã khóa + một chứng từ PK1 đã ghi sổ trong kỳ đó ──
  console.log('\n[Lỗi 1+2] Khóa kỳ áp dụng cho mọi người dùng kể cả admin...');
  const periodsRes = await api(H, '/periods?type=monthly');
  const lockedPeriod = periodsRes.body.data.find(p => p.status === 'locked');
  if (lockedPeriod) {
    const fromD = lockedPeriod.from_date.slice(0, 10);
    const createInLocked = await api(H, '/vouchers/PK1', {
      method: 'POST',
      body: JSON.stringify({
        header: { ngay_ct: fromD, so_ct: 'TEST_LOCK', dien_giai: 'Test khóa kỳ', t_tien: 0 },
        details: [
          { tk_i: '1111', ps_no: 100000, ps_co: 0 },
          { tk_i: '1112', ps_no: 0, ps_co: 100000 },
        ],
      }),
    });
    check('Tạo chứng từ trong kỳ đã khóa bị chặn 409 (admin không bypass)',
      createInLocked.status === 409, createInLocked.body.error?.message);
  } else {
    console.log('    (Không có kỳ nào đang khóa — bỏ qua, xem docs/project-audit cho bằng chứng thủ công)');
  }

  // ── Lỗi 3: VoucherService chặn TK tổng hợp (kiểm cả trim padding cột CHAR) ──
  console.log('\n[Lỗi 3] VoucherService chặn ghi sổ vào TK tổng hợp (152 có TK con)...');
  const cSummary = await api(H, '/vouchers/PK1', {
    method: 'POST',
    body: JSON.stringify({
      header: { ngay_ct: new Date().toISOString().slice(0, 10), so_ct: 'TEST_SUMMARY', dien_giai: 'Test TK tổng hợp', t_tien: 0 },
      details: [
        { tk_i: '152', ps_no: 50000, ps_co: 0 },
        { tk_i: '1111', ps_no: 0, ps_co: 50000 },
      ],
    }),
  });
  if (cSummary.body?.success) {
    const id = cSummary.body.data.stt_rec;
    const postSummary = await api(H, `/vouchers/PK1/${id}/post`, { method: 'POST' });
    check('Ghi sổ TK tổng hợp 152 bị chặn', postSummary.status === 400 &&
      /tổng hợp/i.test(postSummary.body.error?.message || ''), postSummary.body.error?.message);
    await api(H, `/vouchers/PK1/${id}`, { method: 'DELETE' });
  } else {
    check('Tạo chứng từ test TK tổng hợp', false, cSummary.body.error?.message);
  }

  // ── Lỗi 9: Batch Post ──
  console.log('\n[Lỗi 9] Batch Post — ghi sổ hàng loạt, mỗi chứng từ transaction riêng...');
  const today = new Date().toISOString().slice(0, 10);
  const draftIds = [];
  const batchTag = String(Date.now()).slice(-6); // so_ct max 16 ký tự — giữ ngắn gọn
  for (let i = 0; i < 2; i++) {
    const c = await api(H, '/vouchers/PK1', {
      method: 'POST',
      body: JSON.stringify({
        header: { ngay_ct: today, so_ct: `BATCH${batchTag}${i}`, dien_giai: 'Test batch post', t_tien: 0 },
        details: [
          { tk_i: '1111', ps_no: 20000, ps_co: 0 },
          { tk_i: '1112', ps_no: 0, ps_co: 20000 },
        ],
      }),
    });
    if (c.body?.success) draftIds.push(c.body.data.stt_rec);
  }
  check('Tạo 2 chứng từ nháp để test batch', draftIds.length === 2);
  const batchRes = await api(H, '/vouchers/PK1/batch-post', { method: 'POST', body: JSON.stringify({ ids: draftIds }) });
  check('Batch post trả về 200', batchRes.status === 200);
  check('Batch post: 2/2 thành công', batchRes.body?.data?.successCount === 2, JSON.stringify(batchRes.body?.data?.results));
  for (const id of draftIds) await api(H, `/vouchers/PK1/${id}/unpost`, { method: 'POST' });
  for (const id of draftIds) await api(H, `/vouchers/PK1/${id}`, { method: 'DELETE' });

  // ── Lỗi 5: Lịch sử hạch toán đã hủy (ct00history) ──
  console.log('\n[Lỗi 5] Lịch sử hạch toán đã hủy — dữ liệu unpost ở trên phải xuất hiện...');
  const rvh = await api(H, `/reports/reversal-history?fromDate=${today}&toDate=${today}&limit=50`);
  check('API reversal-history trả về 200', rvh.status === 200);
  check('Có dữ liệu lịch sử đã hủy trong hôm nay', (rvh.body?.data?.items?.length || 0) > 0, `${rvh.body?.data?.total} dòng`);

  // ── Lỗi 10: Đối chiếu tổng hợp ──
  console.log('\n[Lỗi 10] Đối chiếu tổng hợp Sổ cái ↔ sổ chi tiết (TSCĐ/CCDC/Lương)...');
  const period = today.slice(0, 4) + today.slice(5, 7);
  const recon = await api(H, `/reconcile/summary?period=${period}`);
  check('API reconcile/summary trả về 200', recon.status === 200, recon.body.error?.message);
  check('Có 3 phần đối chiếu (TSCĐ/CCDC/Lương)', recon.body?.data?.sections?.length === 3);

  // ── Lỗi 8: FX Revalue ghi sổ tự động ──
  console.log('\n[Lỗi 8] FX Revalue — ghi sổ tự động qua Posting Engine, chỉ TK tiền tệ...');
  let fxDate = null;
  for (const d of ['2026-07-04', '2026-12-05', today]) {
    const preview = await api(H, `/reports/fx-revalue?toDate=${d}`);
    if (preview.body?.data?.lines?.length > 0) { fxDate = d; break; }
  }
  if (fxDate) {
    const fxPost = await api(H, '/reports/fx-revalue/post', { method: 'POST', body: JSON.stringify({ toDate: fxDate }) });
    check('FX post thành công', fxPost.status === 200, fxPost.body.error?.message || fxPost.body.data?.message);
    if (fxPost.status === 200) {
      const sttRec = fxPost.body.data.sttRec;
      const gj = await api(H, `/reports/general-journal?fromDate=${fxDate}&toDate=${fxDate}&limit=2000`);
      const rows = (gj.body.data?.items || gj.body.data || []).filter(r => r.stt_rec.trim() === sttRec);
      const sumNo = rows.reduce((s, r) => s + parseFloat(r.ps_no || 0), 0);
      const sumCo = rows.reduce((s, r) => s + parseFloat(r.ps_co || 0), 0);
      check('Bút toán FX cân Nợ/Có', rows.length > 0 && sumNo === sumCo, `${rows.length} dòng, Nợ ${sumNo} / Có ${sumCo}`);

      const fxUnpost = await api(H, '/reports/fx-revalue/unpost', { method: 'POST', body: JSON.stringify({ toDate: fxDate }) });
      check('FX unpost thành công', fxUnpost.status === 200, fxUnpost.body.data?.message || fxUnpost.body.error?.message);
    }
  } else {
    console.log('    (Không tìm thấy ngày nào có chênh lệch tỷ giá — bỏ qua test post/unpost)');
  }

  console.log(`\n===== KẾT QUẢ: ${pass} PASS / ${fail} FAIL =====`);
  if (fail > 0) {
    console.error('❌ ACCOUNTING CORE FIXES TEST FAILED.');
    process.exit(1);
  } else {
    console.log('✅ ACCOUNTING CORE FIXES TEST PASSED.');
  }
}

run().catch(err => {
  console.error('❌ TEST SUITE ERROR:', err.message);
  process.exit(1);
});
