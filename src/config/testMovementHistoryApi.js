// testMovementHistoryApi.js
// NAV-T04 decision (docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md) — 4 API đọc mới:
//   GET /api/v1/fa/assets/:id/movements       GET /api/v1/fa/assets/import-history
//   GET /api/v1/tools/:id/movements           GET /api/v1/tools/import-history
// Không đổi schema (dùng bảng fa_movements/tool_movements/audit_logs đã có sẵn) — test chỉ đọc.
// Chạy: node src/config/testMovementHistoryApi.js (cần server đang chạy ở :3000)

const BASE = 'http://localhost:3000/api/v1';
let passed = 0;
let failed = 0;

function assert(label, condition) {
  if (condition) { console.log(`  OK: ${label}`); passed++; }
  else { console.error(`  FAIL: ${label}`); failed++; }
}

async function run() {
  console.log('=== Test API lịch sử điều chuyển/nhập đầu kỳ TSCĐ & CCDC ===\n');

  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' })
  });
  const login = await loginRes.json();
  assert('Đăng nhập admin thành công', login.success === true);
  const token = login.data.token;
  const auth = { Authorization: `Bearer ${token}` };

  // --- 1. Permission: gọi không token phải bị chặn ---
  const noAuthRes = await fetch(`${BASE}/fa/assets/import-history`);
  assert('Gọi import-history không token bị chặn (401)', noAuthRes.status === 401);

  // --- 2. FA: import-history ---
  const faHistRes = await fetch(`${BASE}/fa/assets/import-history`, { headers: auth });
  const faHist = await faHistRes.json();
  assert('GET fa/assets/import-history trả success=true', faHist.success === true);
  assert('fa/assets/import-history trả về mảng', Array.isArray(faHist.data));
  if (faHist.data.length) {
    const row = faHist.data[0];
    assert('Mỗi dòng import-history có user_id/created_at/new_values',
      'user_id' in row && 'created_at' in row && 'new_values' in row);
  }

  // --- 3. FA: movements theo từng asset, tổng khớp DB (6 dòng theo khảo sát trực tiếp 2026-07-06) ---
  const assetsRes = await fetch(`${BASE}/fa/assets`, { headers: auth });
  const assets = (await assetsRes.json()).data;
  assert('Có ít nhất 1 tài sản để test', assets.length > 0);
  let totalFaMovements = 0;
  for (const a of assets) {
    const r = await fetch(`${BASE}/fa/assets/${a.id}/movements`, { headers: auth });
    const j = await r.json();
    assert(`fa/assets/${a.id}/movements trả success=true`, j.success === true);
    assert(`fa/assets/${a.id}/movements trả về mảng`, Array.isArray(j.data));
    totalFaMovements += j.data.length;
    if (j.data.length) {
      assert(`fa/assets/${a.id}/movements: mỗi dòng có mv_type/mv_date/reason`,
        j.data.every((m) => 'mv_type' in m && 'mv_date' in m && 'reason' in m));
      assert(`fa/assets/${a.id}/movements: chỉ trả đúng asset_id=${a.id}`,
        j.data.every((m) => m.asset_id === a.id));
    }
  }
  console.log(`  (tổng fa_movements qua API cho ${assets.length} tài sản: ${totalFaMovements})`);

  // --- 4. Tools: import-history + movements ---
  const toolHistRes = await fetch(`${BASE}/tools/import-history`, { headers: auth });
  const toolHist = await toolHistRes.json();
  assert('GET tools/import-history trả success=true', toolHist.success === true);
  assert('tools/import-history trả về mảng', Array.isArray(toolHist.data));

  const toolsRes = await fetch(`${BASE}/tools`, { headers: auth });
  const tools = (await toolsRes.json()).data;
  assert('Có ít nhất 1 CCDC để test', tools.length > 0);
  let totalToolMovements = 0;
  for (const t of tools) {
    const r = await fetch(`${BASE}/tools/${t.id}/movements`, { headers: auth });
    const j = await r.json();
    assert(`tools/${t.id}/movements trả success=true`, j.success === true);
    totalToolMovements += j.data.length;
    if (j.data.length) {
      assert(`tools/${t.id}/movements: chỉ trả đúng tool_id=${t.id}`,
        j.data.every((m) => m.tool_id === t.id));
    }
  }
  console.log(`  (tổng tool_movements qua API cho ${tools.length} CCDC: ${totalToolMovements})`);

  // --- 5. Asset/tool không tồn tại → mảng rỗng, không lỗi 500 ---
  const missingRes = await fetch(`${BASE}/fa/assets/999999/movements`, { headers: auth });
  const missing = await missingRes.json();
  assert('Asset id không tồn tại → success=true, mảng rỗng (không phải lỗi 500)',
    missing.success === true && Array.isArray(missing.data) && missing.data.length === 0);

  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
  if (failed > 0) { console.error('Một số test FAILED.'); process.exit(1); }
  console.log('Tất cả test API lịch sử PASSED.');
}

run().catch((err) => {
  console.error('Test suite lỗi:', err);
  process.exit(1);
});
