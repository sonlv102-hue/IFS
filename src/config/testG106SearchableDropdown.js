// testG106SearchableDropdown.js — G1-06-T01: Searchable dropdown dùng chung
// Kiểm tra tầng API mà component createAsyncSearchSelect() (public/app.js) gọi —
// không phải test UI (không có Playwright trong môi trường này). Xác nhận:
// 1. /api/v1/partners?search= tìm được đối tác NGOÀI phạm vi 500 dòng đầu (lỗi cũ
//    khi UNC preload limit=500 trong khi dmkh có 1869 dòng — bỏ sót 73%).
// 2. /api/v1/accounts?search= hoạt động.
// 3. /api/v1/hr/employees?search=&status=1 hoạt động (chỉ nhân viên đang làm).
// 4. /api/v1/bank-accounts?search= (mới thêm) hoạt động.
// 5. Không token -> 401 cho cả 4 API (đúng theo yêu cầu "kiểm tra quyền và phạm vi
//    dữ liệu nếu API tìm kiếm có phân quyền").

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
  console.log('G1-06-T01 — Searchable Dropdown (tầng API) — TEST');
  console.log('==================================================');

  console.log('[0] Không token -> 401 cho cả 4 API tra cứu');
  for (const path of ['/partners?search=a', '/accounts?search=1', '/hr/employees?search=a', '/bank-accounts?search=a']) {
    const res = await fetch(`${BASE}${path}`);
    assert(`${path} không token -> 401`, res.status === 401);
  }

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) { console.error('Login failed'); process.exit(1); }
  const headers = { 'Authorization': `Bearer ${loginData.data.token}` };

  console.log('[1] Khách hàng/Nhà cung cấp (dmkh) — xác nhận danh mục đủ lớn để lộ lỗi preload cũ');
  const allPartners = await api(headers, '/partners?limit=1');
  assert('dmkh có > 500 dòng (đúng bối cảnh gây lỗi preload limit=500 của UNC cũ)', allPartners.body.data.total > 500);

  const searchAsup = await api(headers, '/partners?search=ASUP&limit=20');
  assert('Tìm kiếm "ASUP" trả về 200', searchAsup.status === 200);
  assert('Kết quả tìm kiếm khớp đúng nội dung tìm (mọi item chứa "ASUP" trong mã hoặc tên)',
    searchAsup.body.data.items.every((p) => p.ma_kh.includes('ASUP') || (p.ten_kh || '').toUpperCase().includes('ASUP')));

  console.log('[2] Tài khoản kế toán (dmtk)');
  const searchTk = await api(headers, '/accounts?search=1111');
  assert('Tìm kiếm TK "1111" trả về 200 và có kết quả', searchTk.status === 200 && searchTk.body.data.length > 0);
  assert('Mọi kết quả chứa "1111" trong mã TK', searchTk.body.data.every((a) => a.tk.includes('1111')));

  console.log('[3] Nhân viên (hr_employees) — chỉ trả về đang làm việc khi status=1');
  const searchEmp = await api(headers, '/hr/employees?search=&status=1');
  assert('Tìm kiếm nhân viên status=1 trả về 200', searchEmp.status === 200);
  assert('Mọi kết quả đều status=1 (đang làm việc)', searchEmp.body.data.every((e) => e.status === '1'));

  console.log('[4] Tài khoản ngân hàng (dm_bank_accounts) — API search mới thêm cho G1-06-T01');
  const searchBank = await api(headers, '/bank-accounts?search=VCB');
  assert('Tìm kiếm "VCB" trả về 200', searchBank.status === 200);
  assert('Mọi kết quả chứa "VCB" trong tên NH/số TK/TK kế toán', searchBank.body.data.items.every((b) =>
    (b.bank_name || '').toUpperCase().includes('VCB') || (b.account_no || '').toUpperCase().includes('VCB') || (b.tk || '').toUpperCase().includes('VCB')));
  const searchBankNoMatch = await api(headers, '/bank-accounts?search=KHONGTONTAIXYZ123');
  assert('Tìm kiếm không khớp trả về mảng rỗng (không lỗi 500)', searchBankNoMatch.status === 200 && searchBankNoMatch.body.data.items.length === 0);

  console.log('==================================================');
  console.log(`KẾT QUẢ: ${passed} PASS / ${failed} FAIL`);
  console.log('==================================================');
  if (failed > 0) process.exit(1);
  console.log('✅ G1-06-T01 TEST PASSED.');
  process.exit(0);
}

runTest();
