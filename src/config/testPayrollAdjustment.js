// ============================================================
// PAY-ADJ-T01 — Xác nhận luồng tạo điều chỉnh công đầu-cuối qua API thật.
//
// Bối cảnh: FEATURE_REGISTRY đánh dấu 'payroll-adjustment' là 'partial' vì một
// lượt test thủ công trước đó tạo điều chỉnh công qua UI bị backend từ chối với
// lỗi "Nhân viên ... không tồn tại hoặc đã nghỉ". Điều tra cho thấy: TOÀN BỘ 9
// nhân viên mẫu hiện có trong MinERP_DEV đều có status='0' (nghỉ việc) — không
// phải lỗi code. createAdjustment() chỉ chấp nhận nhân viên status='1' (đang
// làm), đúng theo nghiệp vụ (không gắn điều chỉnh công cho người đã nghỉ).
//
// Test này: (1) xác nhận validation từ chối đúng cho nhân viên đã nghỉ (không
// phải bug — là chủ đích), (2) tạo 1 nhân viên mẫu MỚI ở trạng thái đang làm để
// xác nhận toàn bộ luồng CRUD điều chỉnh công hoạt động đúng đầu-cuối, (3) dọn
// dẹp: đưa nhân viên test về lại trạng thái nghỉ (status='0') để không lẫn vào
// các phiên tính lương thật sau này — nhất quán với quy ước dữ liệu mẫu sẵn có.
// Chạy: node src/config/testPayrollAdjustment.js
// ============================================================
const BASE = 'http://localhost:3000/api/v1';
let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log('  OK: ' + name + (extra ? ' -- ' + extra : '')); }
  else { fail++; console.error('  FAIL: ' + name + (extra ? ' -- ' + extra : '')); }
};
async function api(headers, path, opts) {
  const res = await fetch(BASE + path, Object.assign({ headers }, opts || {}));
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function run() {
  console.log('==================================================');
  console.log('PAY-ADJ-T01: Xác nhận luồng tạo điều chỉnh công');
  console.log('==================================================');

  const loginRes = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const ld = await loginRes.json();
  if (!ld.success) throw new Error('Login failed: ' + (ld.error && ld.error.message));
  const H = { Authorization: 'Bearer ' + ld.data.token, 'Content-Type': 'application/json' };
  console.log('[0] Login OK.\n');

  const period = new Date().toISOString().slice(0, 7).replace('-', '');

  // CASE 1: nhân viên đã nghỉ (status='0', dữ liệu mẫu sẵn có) phải bị từ chối
  console.log('[CASE 1] Tạo điều chỉnh cho nhân viên đã nghỉ (status=0) phải bị từ chối');
  {
    const empsRes = await api(H, '/hr/employees');
    const inactive = (empsRes.body.data || []).find((e) => e.status === '0');
    check('Có ít nhất 1 nhân viên status=0 trong dữ liệu mẫu để test', !!inactive, inactive && inactive.emp_code);
    if (inactive) {
      const r = await api(H, '/payroll/adjustments', {
        method: 'POST',
        body: JSON.stringify({ period, emp_code: inactive.emp_code, adj_type: 'THEM_CONG', adj_days: 1, note: 'test' }),
      });
      check('Bị từ chối 400 (không phải lỗi kỹ thuật — đúng nghiệp vụ)', r.status === 400, r.body.error && r.body.error.message);
      check('Thông báo đúng "không tồn tại hoặc đã nghỉ"', /không tồn tại hoặc đã nghỉ/.test((r.body.error || {}).message || ''));
    }
  }
  console.log('');

  // CASE 2: luồng CRUD đầy đủ với nhân viên đang làm (tạo mới riêng cho test)
  console.log('[CASE 2] Luồng CRUD đầy đủ với nhân viên đang làm (status=1)');
  const empCode = 'TESTADJ' + Date.now().toString().slice(-6);
  let empId = null;
  let adjId = null;
  try {
    const imp = await api(H, '/hr/employees/import', {
      method: 'POST',
      body: JSON.stringify({
        rows: [{
          emp_code: empCode, full_name: 'Test PAY-ADJ-T01', labor_type: 'ADMIN',
          salary: '5000000', tk_cp: '642111',
        }],
      }),
    });
    check('Tạo nhân viên test thành công', imp.status === 200 && imp.body.data && imp.body.data.success === 1, JSON.stringify(imp.body.data));
    empId = imp.body.data && imp.body.data.results && imp.body.data.results[0] && imp.body.data.results[0].id;
    check('Có id nhân viên vừa tạo', !!empId);

    const create = await api(H, '/payroll/adjustments', {
      method: 'POST',
      body: JSON.stringify({ period, emp_code: empCode, adj_type: 'THEM_GIO_OT', adj_days: 2.5, note: 'PAY-ADJ-T01 test' }),
    });
    check('Tạo điều chỉnh công thành công (200)', create.status === 200, JSON.stringify(create.body.error || create.body.data));
    adjId = create.body.data && create.body.data.id;
    check('Trả về id điều chỉnh', !!adjId);
    check('adj_days lưu đúng giá trị', create.body.data && Number(create.body.data.adj_days) === 2.5);

    const list = await api(H, `/payroll/adjustments?period=${period}&employee_id=${empCode}`);
    check('Danh sách lọc theo nhân viên trả về đúng 1 bản ghi', list.body.data && list.body.data.length === 1, list.body.data && list.body.data.length);

    const upd = await api(H, `/payroll/adjustments/${adjId}`, {
      method: 'PUT',
      body: JSON.stringify({ adj_type: 'THEM_GIO_OT', adj_days: 4, note: 'sua lai' }),
    });
    check('Cập nhật điều chỉnh thành công', upd.status === 200, JSON.stringify(upd.body.error));
    check('adj_days sau cập nhật = 4', upd.body.data && Number(upd.body.data.adj_days) === 4);

    const del = await api(H, `/payroll/adjustments/${adjId}`, { method: 'DELETE' });
    check('Xóa điều chỉnh thành công', del.status === 200, JSON.stringify(del.body));
    adjId = null;

    const listAfter = await api(H, `/payroll/adjustments?period=${period}&employee_id=${empCode}`);
    check('Sau khi xóa, danh sách rỗng', listAfter.body.data && listAfter.body.data.length === 0);
  } finally {
    // Dọn dẹp: nếu điều chỉnh chưa xóa được (test fail giữa chừng) thì xóa nốt,
    // và luôn đưa nhân viên test về trạng thái nghỉ để không lẫn vào dữ liệu lương thật.
    if (adjId) { await api(H, `/payroll/adjustments/${adjId}`, { method: 'DELETE' }).catch(() => {}); }
    if (empId) {
      const r = await api(H, `/hr/employees/${empId}/status`, { method: 'PUT', body: JSON.stringify({ status: '0' }) });
      check('Dọn dẹp: đưa nhân viên test về status=0 (nghỉ)', r.status === 200);
    }
  }

  console.log('\n==================================================');
  console.log('PAY-ADJ-T01: ' + pass + ' passed, ' + fail + ' failed');
  console.log('==================================================');
  if (fail > 0) process.exit(1);
}

run().catch((err) => { console.error('FATAL:', err.message); process.exit(1); });
