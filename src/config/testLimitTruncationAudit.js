// testLimitTruncationAudit.js — audit chủ động (2026-07-08): tìm các chỗ khác trong hệ
// thống có cùng lỗi "preload danh mục/danh sách với limit cứng rồi lọc/đếm ở client" như
// đã phát hiện 2 lần ở G1-06-T01 (UNC, limit=500/1869) và G1-06-T02 (voucher form,
// limit=200/1869). Audit tìm ra 2 lỗi thật khác, đã sửa:
// 1. queryReconcileClose (Đối Chiếu & Khóa Sổ) hiển thị "Số dòng bút toán" = độ dài mảng
//    bị giới hạn limit=100, thay vì tổng số thật (meta.total trả về từ COUNT(*) riêng ở
//    backend) — kỳ có 2944 dòng thật nhưng trước đây hiển thị tối đa 100, ngay trước khi
//    kế toán quyết định khóa sổ.
// 2. loadDraftList (Ghi sổ hàng loạt) lọc "chưa ghi sổ" Ở CLIENT trên 200 dòng mới nhất
//    theo ngày (limit=200, ORDER BY ngay_ct DESC) — chứng từ nháp có ngày cũ (2 chứng từ
//    PK1 thật: APK10044663 (2024), APK10011422 (2023)) bị "chôn" ngoài trang 1 khi bảng có
//    hàng chục nghìn dòng, biến mất khỏi công cụ ghi sổ hàng loạt vĩnh viễn. Sửa bằng cách
//    thêm tham số excludeStatus lọc Ở SERVER (trước OFFSET/LIMIT), và đổi loadDraftList
//    sang tải lặp qua mọi trang cho đến khi đủ res.data.total (không giả định 1 trang đủ).
//
// Bổ sung 2026-07-08 (yêu cầu đóng ticket với 3 tiêu chí cụ thể):
//   [A] excludeStatus không gây regression cho lời gọi CŨ không truyền tham số này.
//   [B] total (meta.total / data.total) phản ánh đúng tổng số bản ghi SAU KHI lọc, không
//       phải tổng bảng gốc, và không đổi theo giá trị limit.
//   [C] Cơ chế phân trang (page/limit/total) mà loadDraftList mới dùng để "tải hết mọi
//       trang" hoạt động đúng — ghép nhiều trang nhỏ phải cho kết quả giống hệt 1 lần tải
//       lớn (không trùng, không thiếu).

const BASE = 'http://localhost:3000/api/v1';

async function api(headers, path) {
  const res = await fetch(`${BASE}${path}`, { headers });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

let passed = 0, failed = 0;
function assert(label, cond) {
  if (cond) { passed++; console.log(`  OK: ${label}`); }
  else { failed++; console.error(`  FAIL: ${label}`); }
}

async function runTest() {
  console.log('==================================================');
  console.log('Audit lỗi limit cứng (Reconcile-Close + Batch-Post) — TEST');
  console.log('==================================================');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exitCode = 1; return; }
  const headers = { Authorization: `Bearer ${loginData.data.token}` };

  console.log('[1] general-journal — meta.total không bị ảnh hưởng bởi limit nhỏ');
  const gj1 = await api(headers, '/reports/general-journal?fromDate=2026-01-01&toDate=2026-12-31&page=1&limit=1');
  assert('GET general-journal trả về 200', gj1.status === 200);
  assert('data.length = 1 (đúng limit yêu cầu)', gj1.body.data?.length === 1);
  assert('meta.total > limit (tổng số dòng thật, không bị cap)', (gj1.body.meta?.total || 0) > 1);
  const gj2 = await api(headers, '/reports/general-journal?fromDate=2026-01-01&toDate=2026-12-31&page=1&limit=500');
  assert('[B] meta.total giống hệt nhau dù đổi limit (1 -> 500) — total phản ánh bộ lọc ngày, không phụ thuộc limit',
    gj1.body.meta?.total === gj2.body.meta?.total);
  console.log(`  meta.total (limit=1) = ${gj1.body.meta?.total}, meta.total (limit=500) = ${gj2.body.meta?.total}`);

  console.log('[2][A] KHÔNG truyền excludeStatus — xác nhận hành vi CŨ giữ nguyên (không regression)');
  const unfiltered = await api(headers, '/vouchers/PK1?page=1&limit=50');
  assert('GET /vouchers/PK1 (không excludeStatus) vẫn trả về 200 như trước', unfiltered.status === 200);
  const unfilteredItems = unfiltered.body.data?.items || [];
  const hasPostedRows = unfilteredItems.some((v) => v.status === '2');
  assert('Không truyền excludeStatus -> vẫn trả về cả chứng từ ĐÃ ghi sổ (status=2), đúng hành vi cũ, không bị lọc ngoài ý muốn',
    hasPostedRows);
  const unfilteredTotal = unfiltered.body.data?.total;

  console.log('[3][B] excludeStatus=2 — total SAU LỌC nhỏ hơn hẳn total KHÔNG LỌC (chứng minh total phản ánh đúng bộ lọc, không phải tổng bảng gốc)');
  const noAuth = await fetch(`${BASE}/vouchers/PK1?excludeStatus=2`);
  assert('Không token -> 401', noAuth.status === 401);

  const pk1a = await api(headers, '/vouchers/PK1?page=1&limit=200&excludeStatus=2');
  assert('GET /vouchers/PK1?excludeStatus=2 trả về 200', pk1a.status === 200);
  const itemsA = pk1a.body.data?.items || [];
  assert('Mọi dòng trả về đều status khác "2" (kể cả NULL, không có dòng status=2 lọt qua)',
    itemsA.every((v) => v.status !== '2'));
  const filteredTotal = pk1a.body.data?.total;
  assert('[B] total sau lọc (excludeStatus=2) nhỏ hơn hẳn total không lọc — chứng minh total tính TRÊN tập đã lọc, không phải bảng gốc',
    typeof filteredTotal === 'number' && typeof unfilteredTotal === 'number' && filteredTotal < unfilteredTotal);
  console.log(`  total không lọc = ${unfilteredTotal}, total sau excludeStatus=2 = ${filteredTotal}`);

  // Đổi limit, xác nhận total không đổi (giống kiểm tra general-journal ở trên, áp dụng
  // riêng cho vouchers?excludeStatus để chắc chắn cả 2 API sửa trong ticket đều đúng).
  const pk1b = await api(headers, '/vouchers/PK1?page=1&limit=5&excludeStatus=2');
  assert('[B] total giống hệt nhau dù đổi limit (200 -> 5) cho excludeStatus=2',
    pk1a.body.data?.total === pk1b.body.data?.total);

  console.log('[4][C] Phân trang (page/limit) ghép nhiều trang nhỏ = kết quả 1 lần tải lớn — không trùng, không thiếu');
  // "1 lần tải lớn" phải chắc chắn LẤY HẾT filteredTotal dòng — limit cứng 200 (itemsA ở
  // bước [3]) đã trở nên lỗi thời khi filteredTotal vượt 200 do dữ liệu test tích lũy qua
  // nhiều lần chạy (không phải lỗi ORDER BY) — tính limit động theo đúng filteredTotal.
  const bigFetch = await api(headers, `/vouchers/PK1?page=1&limit=${filteredTotal + 10}&excludeStatus=2`);
  const itemsBig = bigFetch.body.data?.items || [];
  assert('[C] "1 lần tải lớn" (limit đủ lớn) lấy đủ filteredTotal dòng',
    itemsBig.length === filteredTotal);
  // Mô phỏng đúng vòng lặp mới trong loadDraftList(): tải từng trang nhỏ (limit=7) cho
  // đến khi đủ total, rồi so với 1 lần tải ở trên.
  let page = 1;
  let pagedItems = [];
  const smallLimit = 7;
  let loopGuard = 0;
  while (loopGuard < 100) {
    const res = await api(headers, `/vouchers/PK1?page=${page}&limit=${smallLimit}&excludeStatus=2`);
    pagedItems = pagedItems.concat(res.body.data.items);
    if (pagedItems.length >= res.body.data.total || res.body.data.items.length === 0) break;
    page++;
    loopGuard++;
  }
  assert('[C] Tải hết nhiều trang nhỏ (limit=7) thu được ĐÚNG tổng số dòng như total báo cáo',
    pagedItems.length === filteredTotal);
  const pagedSttRecs = new Set(pagedItems.map((v) => v.stt_rec.trim()));
  const singleFetchSttRecs = new Set(itemsBig.map((v) => v.stt_rec.trim()));
  const sameSet = pagedSttRecs.size === singleFetchSttRecs.size &&
    [...pagedSttRecs].every((s) => singleFetchSttRecs.has(s));
  assert('[C] Tập hợp chứng từ thu được từ nhiều trang nhỏ GIỐNG HỆT tập hợp từ 1 lần tải lớn (không trùng, không thiếu, không lặp)',
    sameSet);
  assert('[C] Không có mã chứng từ nào bị TRÙNG LẶP giữa các trang (offset/limit không chồng lấn)',
    pagedItems.length === pagedSttRecs.size);
  console.log(`  Số trang cần tải (limit=${smallLimit}): ${page}, tổng số chứng từ ghép được: ${pagedItems.length}`);

  // Xác nhận cụ thể: 2 chứng từ nháp cũ (2023, 2024) từng bị "chôn" ngoài top 200 theo
  // ngay_ct DESC nay đã xuất hiện trong kết quả lọc server-side (ở CẢ 2 cách tải).
  const oldDraftsPresentSingle = singleFetchSttRecs.has('APK10044663') && singleFetchSttRecs.has('APK10011422');
  const oldDraftsPresentPaged = pagedSttRecs.has('APK10044663') && pagedSttRecs.has('APK10011422');
  if (itemsBig.length > 0) {
    assert('2 chứng từ nháp cũ đã biết (APK10044663, APK10011422) có mặt trong kết quả 1 lần tải lớn',
      oldDraftsPresentSingle);
    assert('[C] 2 chứng từ nháp cũ đã biết CŨNG có mặt khi ghép từ nhiều trang nhỏ',
      oldDraftsPresentPaged);
  } else {
    console.log('  (Không có chứng từ PK1 chưa ghi sổ nào trong DEV hiện tại — bỏ qua 2 assertion trên)');
  }

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) { process.exitCode = 1; return; }
  console.log('✅ Audit lỗi limit cứng TEST PASSED.');
  process.exitCode = 0;
}

runTest();
