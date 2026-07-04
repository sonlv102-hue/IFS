// Audit (READ-ONLY): tìm tài khoản có số dư đầu năm 2026 (cdtk - đã cân)
// nhưng KHÔNG được bất kỳ dòng lá nào của mẫu Bảng CĐKT GLTCB2004 phủ (theo tiền tố tk).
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

const tpl = await pool.request().query(`
  SELECT RTRIM(ISNULL(tk,'')) AS tk, ts_nv, cong_no
  FROM dmmaubcct
  WHERE RTRIM(mau_bc)='GLTCB2004' AND RTRIM(ISNULL(cach_tinh,''))='' AND RTRIM(ISNULL(tk,'')) <> ''
`);
const leaves = tpl.recordset;

const bal = await pool.request().query(`
  SELECT RTRIM(tk) AS tk, SUM(du_no00 - du_co00) AS net, SUM(du_no00) AS no, SUM(du_co00) AS co
  FROM cdtk WHERE nam = 2026 GROUP BY RTRIM(tk)
`);

let uncoveredTotal = 0;
const uncovered = [];
for (const r of bal.recordset) {
  const acct = r.tk;
  if (!/^[1-4]/.test(acct)) continue; // chỉ xét tài khoản trong bảng CĐKT
  const net = parseFloat(r.net);
  if (Math.abs(net) < 1) continue;
  const covered = leaves.some(l => acct.startsWith(l.tk));
  if (!covered) {
    uncovered.push({ acct, net });
    uncoveredTotal += net;
  }
}
uncovered.sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
console.log('Tài khoản có số dư nhưng KHÔNG được mẫu GLTCB2004 phủ:');
for (const u of uncovered.slice(0, 20)) {
  console.log(`  ${u.acct.padEnd(12)} net(Nợ-Có) = ${Math.round(u.net).toLocaleString('vi-VN')}`);
}
console.log(`Tổng cộng ${uncovered.length} tài khoản, net = ${Math.round(uncoveredTotal).toLocaleString('vi-VN')}`);

// Đối chiếu thêm: leaf nào trùng phủ (một tài khoản khớp nhiều leaf cùng phía) gây đếm đôi?
const sideMap = { 1: [], 2: [] };
for (const l of leaves) sideMap[Number(l.ts_nv)]?.push(l);
for (const side of [1, 2]) {
  const ls = sideMap[side];
  const dups = [];
  for (let i = 0; i < ls.length; i++) {
    for (let j = 0; j < ls.length; j++) {
      if (i !== j && ls[i].tk !== ls[j].tk && ls[i].tk.startsWith(ls[j].tk)) {
        dups.push(`${ls[i].tk} nằm trong ${ls[j].tk}`);
      }
    }
  }
  if (dups.length) console.log(`\nCảnh báo đếm đôi phía ts_nv=${side}:\n  ` + [...new Set(dups)].join('\n  '));
}

await pool.close();
