// ============================================================
// BK-STMT-T01 + BK-RECON-T01 — Test API thật cho luồng nhập sao kê ngân hàng
// và đối chiếu (dùng bởi UI mới: loadBankStmtView/loadBankReconView, app.js).
// Backend + migration 014/015 đã DONE từ trước; test này xác nhận đúng hợp
// đồng API mà UI mới dựa vào — không mock.
// Chạy: node src/config/testBankStmtRecon.js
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
  console.log('BK-STMT-T01 + BK-RECON-T01: API thật cho UI sao kê/đối chiếu');
  console.log('==================================================');

  const loginRes = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const ld = await loginRes.json();
  if (!ld.success) throw new Error('Login failed: ' + (ld.error && ld.error.message));
  const H = { Authorization: 'Bearer ' + ld.data.token, 'Content-Type': 'application/json' };
  console.log('[0] Login OK.\n');

  const baRes = await api(H, '/bank-accounts');
  const account = (baRes.body.data.items || []).find((b) => (b.tk || '').trim() === '11212');
  check('Có tài khoản ngân hàng TK 11212 để test', !!account, account && account.id);
  const bankAccountId = account.id;

  // Tạo 1 UNC ở trạng thái 'paid' để có ứng viên gợi ý khớp thật (suggestMatches
  // chấp nhận UNC status IN ('paid','posted') — không cần ghi sổ đầy đủ).
  console.log('[CASE 0] Chuẩn bị 1 UNC trạng thái paid để test gợi ý khớp');
  const today = new Date().toISOString().slice(0, 10);
  const amount = 2000000 + Math.floor(Math.random() * 1000);
  let uncId = null, uncSoUnc = null;
  {
    const p = {
      ngay_lap: today, ngay_ct: today, ma_dvcs: 'CTY', bank_account_id: bankAccountId,
      beneficiary_name: 'TEST BK-STMT-RECON', beneficiary_bank: 'VCB', beneficiary_account: '999888777',
      noi_dung: 'bk-stmt-recon-' + Date.now(), ma_nt: 'VND', ty_gia: 1, so_tien: amount, tk_no: '33111', refs: [],
    };
    const c = await api(H, '/unc', { method: 'POST', body: JSON.stringify(p) });
    check('Tạo UNC thành công', c.status === 201, c.body.data && c.body.data.so_unc);
    uncId = c.body.data && c.body.data.id;
    uncSoUnc = c.body.data && c.body.data.so_unc;
    for (const step of ['submit', 'approve', 'send', 'paid']) {
      const r = await api(H, `/unc/${uncId}/${step}`, { method: 'POST' });
      check(`UNC chuyển trạng thái ${step} OK`, r.status === 200);
    }
  }
  console.log('');

  let stmtId = null;
  console.log('[CASE 1] Import sao kê + chống trùng khi import lần 2');
  {
    const lines = [{ txn_date: today, ref_no: uncSoUnc, description: 'Thanh toan ' + uncSoUnc, debit: 0, credit: amount, balance: 100000000 }];
    const payload = {
      bank_account_id: bankAccountId, stmt_date_from: today, stmt_date_to: today,
      opening_balance: 100000000 + amount, closing_balance: 100000000, lines,
    };
    const imp1 = await api(H, '/bank/statements/import', { method: 'POST', body: JSON.stringify(payload) });
    check('Import lần 1 thành công', imp1.status === 201, JSON.stringify(imp1.body.data || imp1.body.error));
    stmtId = imp1.body.data && imp1.body.data.stmt_id;
    check('inserted=1, skipped=0 (lần 1)', imp1.body.data && imp1.body.data.inserted === 1 && imp1.body.data.skipped === 0);

    // Import lại đúng payload (cùng stmt mới thì line_hash khác vì stmt_id khác —
    // test chống trùng đúng nghĩa: import lại CÙNG stmt_id bằng cách gọi lại với
    // cùng bank_account_id/date nhưng thực chất backend luôn tạo statement mới.
    // Chống trùng hoạt động trong PHẠM VI 1 stmt_id (xem UNIQUE(stmt_id, line_hash))
    // — mô phỏng đúng: import 2 dòng giống hệt nhau trong CÙNG 1 lần import.
    const dupPayload = {
      bank_account_id: bankAccountId, stmt_date_from: today, stmt_date_to: today,
      opening_balance: 100000000 + amount, closing_balance: 100000000, lines: [...lines, ...lines],
    };
    const imp2 = await api(H, '/bank/statements/import', { method: 'POST', body: JSON.stringify(dupPayload) });
    check('Import 2 dòng giống hệt nhau trong 1 lần → chỉ nhận 1, bỏ qua 1 trùng', imp2.status === 201 && imp2.body.data.inserted === 1 && imp2.body.data.skipped === 1, JSON.stringify(imp2.body.data));
  }
  console.log('');

  console.log('[CASE 2] Danh sách sao kê + chi tiết dòng (đúng hợp đồng UI dùng)');
  {
    const list = await api(H, `/bank/statements?bank_account_id=${bankAccountId}`);
    check('GET /bank/statements trả về items có stmt vừa tạo', list.body.data.items.some((s) => s.id === stmtId));
    const found = list.body.data.items.find((s) => s.id === stmtId);
    check('line_count=1, matched_count=0 trước khi đối chiếu', found.line_count === 1 && found.matched_count === 0);

    const lines = await api(H, `/bank/statements/${stmtId}/lines`);
    check('GET .../lines trả về đúng 1 dòng', lines.body.data.lines.length === 1);
    const line = lines.body.data.lines[0];
    check('Dòng có recon_status=unmatched và links=[] (UI dựa vào field này để hiện nút Bỏ khớp)', line.recon_status === 'unmatched' && Array.isArray(line.links) && line.links.length === 0);
  }
  console.log('');

  console.log('[CASE 3] Xác nhận sao kê (draft → confirmed)');
  {
    const conf = await api(H, `/bank/statements/${stmtId}/confirm`, { method: 'POST' });
    check('Xác nhận sao kê thành công', conf.status === 200 && conf.body.data.status === 'confirmed');
    const conf2 = await api(H, `/bank/statements/${stmtId}/confirm`, { method: 'POST' });
    check('Xác nhận lần 2 bị từ chối (đã xác nhận trước đó)', conf2.status === 400);
  }
  console.log('');

  console.log('[CASE 4] Gợi ý khớp → tìm thấy UNC vừa tạo');
  let lineId;
  {
    const linesRes = await api(H, `/bank/statements/${stmtId}/lines`);
    lineId = linesRes.body.data.lines[0].id;
    const sugg = await api(H, `/bank/recon/suggest?stmt_line_id=${lineId}`);
    check('Có gợi ý trả về', sugg.status === 200 && Array.isArray(sugg.body.data.suggestions));
    const match = sugg.body.data.suggestions.find((s) => s.type === 'unc' && s.id === uncId);
    check('Gợi ý chứa đúng UNC vừa tạo (paid, cùng số tiền/ngày)', !!match, JSON.stringify(sugg.body.data.suggestions.map((s) => s.type + ':' + (s.so_unc || s.stt_rec))));
  }
  console.log('');

  console.log('[CASE 5] Khớp thủ công + xác nhận UI hiển thị đúng link');
  let linkId;
  {
    const link = await api(H, '/bank/recon/link', {
      method: 'POST',
      body: JSON.stringify({ stmt_line_id: lineId, unc_id: uncId, match_amount: amount, match_type: 'suggested' }),
    });
    check('Tạo link đối chiếu thành công', link.status === 201 && link.body.data.recon_status === 'matched', JSON.stringify(link.body));
    linkId = link.body.data.link_id;

    const linesAfter = await api(H, `/bank/statements/${stmtId}/lines`);
    const lineAfter = linesAfter.body.data.lines[0];
    check('Dòng sau khi khớp: recon_status=matched', lineAfter.recon_status === 'matched');
    check('Dòng sau khi khớp: links[0] đúng unc_id/match_amount (UI hiện được nút Bỏ khớp)',
      lineAfter.links.length === 1 && lineAfter.links[0].unc_id === uncId && Number(lineAfter.links[0].match_amount) === amount);

    const list2 = await api(H, `/bank/statements?bank_account_id=${bankAccountId}`);
    const found2 = list2.body.data.items.find((s) => s.id === stmtId);
    check('Danh sách sao kê: matched_count=1 sau khi khớp', found2.matched_count === 1);
  }
  console.log('');

  console.log('[CASE 6] Báo cáo đối chiếu (recon/report)');
  {
    const rep = await api(H, `/bank/recon/report?stmt_id=${stmtId}`);
    check('Report: total_lines=1, matched_count=1, unmatched_count=0', rep.body.data.total_lines === 1 && rep.body.data.matched_count === 1 && rep.body.data.unmatched_count === 0);
  }
  console.log('');

  console.log('[CASE 7] Bỏ khớp (unlink) → quay về unmatched');
  {
    const del = await api(H, `/bank/recon/link/${linkId}`, { method: 'DELETE' });
    check('Xóa link thành công, recon_status=unmatched', del.status === 200 && del.body.data.recon_status === 'unmatched');
    const linesAfter = await api(H, `/bank/statements/${stmtId}/lines`);
    check('Dòng sau khi bỏ khớp: links=[] rỗng trở lại', linesAfter.body.data.lines[0].links.length === 0);
  }

  console.log('\n==================================================');
  console.log('BK-STMT-T01 + BK-RECON-T01: ' + pass + ' passed, ' + fail + ' failed');
  console.log('==================================================');
  if (fail > 0) process.exit(1);
}

run().catch((err) => { console.error('FATAL:', err.message); process.exit(1); });
