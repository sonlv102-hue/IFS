// Audit (READ-ONLY): tìm tài khoản mà cách tính của mẫu TT99 (side/clamp/per_partner)
// làm "đếm" khác với số dư ròng lý thuyết -> nguồn gây lệch TS - NV.
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV',
  options: { encrypt: false, trustServerCertificate: true }
};
if (process.env.DB_USER) { config.user = process.env.DB_USER; config.password = process.env.DB_PASSWORD; }
const pool = await new sql.ConnectionPool(config).connect();

const TO = '2026-06-30';

// Load template leaves (TT99 B01)
const leaves = (await pool.request().query(`
  SELECT l.line_code, l.side, l.tk_prefixes, l.per_partner, l.clamp_positive
  FROM report_lines l
  JOIN report_templates t ON t.id = l.template_id
  JOIN report_frameworks f ON f.id = t.framework_id
  WHERE f.framework_code = 'TT99' AND t.template_code = 'B01_DN' AND l.calc_type = 'balance'
`)).recordset.map(l => ({ ...l, prefixes: l.tk_prefixes.split(',').map(s => s.trim()) }));

// closeMap = cdtk 2026 + movements + virtual closing
const acct = new Map();
for (const r of (await pool.request().query(`
  SELECT RTRIM(tk) tk, SUM(du_no00-du_co00) net FROM cdtk WHERE nam=2026 GROUP BY RTRIM(tk)`)).recordset)
  acct.set(r.tk, parseFloat(r.net));
for (const r of (await pool.request().query(`
  SELECT RTRIM(tk) tk, SUM(ps_no-ps_co) net FROM ct00
  WHERE status='2' AND tk IS NOT NULL AND ngay_ct>='2026-01-01' AND ngay_ct<='${TO}' GROUP BY RTRIM(tk)`)).recordset)
  acct.set(r.tk, (acct.get(r.tk) || 0) + parseFloat(r.net));
let toInv = 0, toProfit = 0;
for (const [tk, net] of acct) {
  if (/^(621|622|627)/.test(tk)) toInv += net;
  else if (/^[5-8]/.test(tk)) toProfit += net;
}
acct.set('154', (acct.get('154') || 0) + toInv);
acct.set('4212', (acct.get('4212') || 0) + toProfit);

// partner-level closing
const kh = new Map();
for (const r of (await pool.request().query(`
  SELECT RTRIM(tk) tk, RTRIM(ISNULL(ma_kh,'')) k, SUM(du_no00-du_co00) net FROM cdkh WHERE nam=2026 GROUP BY RTRIM(tk), RTRIM(ISNULL(ma_kh,''))`)).recordset)
  kh.set(`${r.tk}|${r.k}`, parseFloat(r.net));
for (const r of (await pool.request().query(`
  SELECT RTRIM(tk) tk, RTRIM(ISNULL(ma_kh,'')) k, SUM(ps_no-ps_co) net FROM ct00
  WHERE status='2' AND tk IS NOT NULL AND ngay_ct>='2026-01-01' AND ngay_ct<='${TO}' GROUP BY RTRIM(tk), RTRIM(ISNULL(ma_kh,''))`)).recordset) {
  const key = `${r.tk}|${r.k}`;
  kh.set(key, (kh.get(key) || 0) + parseFloat(r.net));
}
const khTks = new Set([...kh.keys()].map(k => k.split('|')[0]));

// Per-account "counted" contribution to (TS - NV):
// debit-side line counts +x, credit-side line counts -(-x)... define: contribution = value_on_debit_lines - value_on_credit_lines
const counted = new Map();
function add(tk, v) { counted.set(tk, (counted.get(tk) || 0) + v); }

for (const l of leaves) {
  const isDebit = l.side === 'debit';
  const sign = isDebit ? 1 : -1; // credit-side lines add to NV -> subtract in TS-NV terms as -(value)
  if (l.per_partner) {
    for (const [key, net] of kh) {
      const tk = key.split('|')[0];
      if (!l.prefixes.some(p => tk.startsWith(p))) continue;
      const val = isDebit ? Math.max(net, 0) : Math.max(-net, 0);
      add(tk, sign * val * (isDebit ? 1 : -1) * -1 * -1); // value on debit line adds +val; on credit line the NV increases val -> TS-NV -= -?
    }
    for (const [tk, net] of acct) {
      if (!l.prefixes.some(p => tk.startsWith(p)) || khTks.has(tk)) continue;
      const val = isDebit ? Math.max(net, 0) : Math.max(-net, 0);
      add(tk, isDebit ? val : -val);
    }
  } else {
    for (const p of l.prefixes) {
      let s = 0;
      const members = [];
      for (const [tk, net] of acct) if (tk.startsWith(p)) { s += net; members.push([tk, net]); }
      let lineVal = isDebit ? s : -s;
      if (l.clamp_positive && lineVal < 0) lineVal = 0;
      // phân bổ lại theo tỷ lệ net để truy vết tài khoản (xấp xỉ đủ dùng cho chẩn đoán)
      const eff = isDebit ? lineVal : -lineVal;
      for (const [tk, net] of members) add(tk, s !== 0 ? eff * (net / s) : 0);
    }
  }
}
// fix per_partner debit/credit contribution recorded above (đúng dấu)
 // (per_partner: debit line val -> +val; credit line val -> -val) — đã add đúng ở nhánh fallback,
 // nhánh partner add bị viết rối: tính lại sạch:
counted.clear();
for (const l of leaves) {
  const isDebit = l.side === 'debit';
  if (l.per_partner) {
    for (const [key, net] of kh) {
      const tk = key.split('|')[0];
      if (!l.prefixes.some(p => tk.startsWith(p))) continue;
      const val = isDebit ? Math.max(net, 0) : Math.max(-net, 0);
      add(tk, isDebit ? val : -val);
    }
    for (const [tk, net] of acct) {
      if (!l.prefixes.some(p => tk.startsWith(p)) || khTks.has(tk)) continue;
      const val = isDebit ? Math.max(net, 0) : Math.max(-net, 0);
      add(tk, isDebit ? val : -val);
    }
  } else {
    for (const p of l.prefixes) {
      let s = 0;
      const members = [];
      for (const [tk, net] of acct) if (tk.startsWith(p)) { s += net; members.push([tk, net]); }
      let lineVal = isDebit ? s : -s;
      if (l.clamp_positive && lineVal < 0) lineVal = 0;
      const eff = isDebit ? lineVal : -lineVal;
      for (const [tk, net] of members) add(tk, s !== 0 ? eff * (net / s) : 0);
    }
  }
}

// Compare counted vs theoretical net for classes 1-4
const diffs = [];
let totalDiff = 0;
for (const [tk, net] of acct) {
  if (!/^[1-4]/.test(tk) || Math.abs(net) < 1) continue;
  const c = counted.get(tk) || 0;
  const d = c - net;
  if (Math.abs(d) > 1000000) diffs.push({ tk, net, counted: c, diff: d });
  totalDiff += d;
}
diffs.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
console.log('TK bị đếm sai so với số dư ròng (>1 triệu):');
for (const d of diffs.slice(0, 20)) {
  console.log(`  ${d.tk.padEnd(10)} net=${Math.round(d.net).toLocaleString('vi-VN').padStart(20)} counted=${Math.round(d.counted).toLocaleString('vi-VN').padStart(20)} diff=${Math.round(d.diff).toLocaleString('vi-VN')}`);
}
console.log(`Tổng diff = ${Math.round(totalDiff).toLocaleString('vi-VN')} (kỳ vọng ≈ lệch TS-NV = -21,72 tỷ)`);
await pool.close();
