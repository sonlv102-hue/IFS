/**
 * printController.js — Render HTML mẫu chứng từ TT99/2014/TT-BTC để in
 *
 * GET /api/v1/print/:type/:id
 *   → Trả về HTML đầy đủ, browser mở popup in (window.print())
 * GET /api/v1/print/payslip/:runId/:empId
 *   → Phiếu lương — cùng khung in (renderPrintShell/PRINT_CSS) với các chứng từ trên
 *
 * Mẫu áp dụng theo Thông tư 99/2016/TT-BTC và 200/2014/TT-BTC:
 *   PT1, BC1 → Mẫu 01-TT (Phiếu thu)
 *   PC1, BN1 → Mẫu 02-TT (Phiếu chi)
 *   PK1      → Mẫu 03-TT (Phiếu kế toán)
 */
import { sql, poolPromise } from '../config/db.js';
import { getHeaderTableName, getDetailTableName } from '../services/voucherService.js';
import { PayrollService } from '../services/payrollService.js';
import { getCompanyInfoFromDB } from './companyController.js';

// Tên loại chứng từ
const VOUCHER_LABELS = {
  PT1:  { ten: 'PHIẾU THU',          mau: '01-TT', kieu: 'thu'  },
  BC1:  { ten: 'BIÊN LAI THU TIỀN',  mau: '01-TT', kieu: 'thu'  },
  PC1:  { ten: 'PHIẾU CHI',          mau: '02-TT', kieu: 'chi'  },
  BN1:  { ten: 'BIÊN LAI NỘP TIỀN',  mau: '02-TT', kieu: 'chi'  },
  PK1:  { ten: 'PHIẾU KẾ TOÁN',      mau: '03-TT', kieu: 'pk1'  },
};

function fmtDate(d) {
  if (!d) return '____/____/________';
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function fmtMoney(v) {
  if (!v && v !== 0) return '';
  const n = parseFloat(v);
  if (isNaN(n)) return '';
  return n.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function fmtMoneyNT(v) {
  if (!v && v !== 0) return '';
  const n = parseFloat(v);
  if (isNaN(n)) return '';
  return n.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function safeStr(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

export function numberToWords(num) {
  if (!num || isNaN(num)) return '';
  const n = Math.round(Math.abs(parseFloat(num)));
  if (n === 0) return 'Không đồng';

  const units = ['', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const teens = ['mười', 'mười một', 'mười hai', 'mười ba', 'mười bốn', 'mười lăm',
                 'mười sáu', 'mười bảy', 'mười tám', 'mười chín'];

  function readGroup(n) {
    if (n === 0) return '';
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const u = n % 10;
    let result = '';
    if (h > 0) result += units[h] + ' trăm ';
    if (t === 1) { result += teens[u]; return result.trim(); }
    if (t > 1) { result += units[t] + ' mươi '; }
    if (u > 0) result += (t > 1 && u === 5) ? 'lăm' : units[u];
    return result.trim();
  }

  const groups = [];
  let tmp = n;
  while (tmp > 0) { groups.unshift(tmp % 1000); tmp = Math.floor(tmp / 1000); }

  const suffixes = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ', ' triệu tỷ'];
  const len = groups.length;
  let words = '';
  for (let i = 0; i < len; i++) {
    const g = groups[i];
    if (g === 0) continue;
    words += readGroup(g) + suffixes[len - 1 - i] + ' ';
  }
  return words.trim().charAt(0).toUpperCase() + words.trim().slice(1) + ' đồng';
}

// Shared print CSS
export const PRINT_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Be Vietnam Pro', 'Times New Roman', serif;
    font-size: 12pt;
    color: #111;
    background: white;
    padding: 16px;
    max-width: 210mm;
    margin: 0 auto;
  }
  .voucher { page-break-inside: avoid; }
  .header-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px; }
  .company-block { font-size: 10pt; line-height: 1.4; max-width: 60%; }
  .company-name { font-weight: 700; font-size: 11pt; text-transform: uppercase; }
  .mau-block { text-align: right; font-size: 9pt; color: #555; }
  .mau-so { font-size: 9pt; }
  .title-block { text-align: center; margin: 10px 0 6px; }
  .title-block h1 { font-size: 16pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
  .title-block .so-ct { font-size: 11pt; margin-top: 2px; }
  .title-block .ngay { font-size: 10pt; color: #444; }
  .info-grid { margin: 8px 0; }
  .info-row { display: flex; align-items: baseline; gap: 4px; margin-bottom: 4px; font-size: 11pt; }
  .info-label { white-space: nowrap; font-weight: 600; min-width: 110px; }
  .info-val { border-bottom: 1px dotted #999; flex: 1; padding-bottom: 1px; }
  table.detail-table {
    width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 10.5pt;
  }
  table.detail-table th {
    background: #1a1a2e; color: white; font-weight: 600;
    padding: 5px 6px; border: 1px solid #333; text-align: center;
  }
  table.detail-table td {
    padding: 4px 6px; border: 1px solid #aaa; vertical-align: top;
  }
  table.detail-table tr:nth-child(even) td { background: #f8f8fc; }
  table.detail-table .num { text-align: right; }
  table.detail-table tfoot td { font-weight: 700; background: #f0f0f8; }
  .words-row { margin: 6px 0; font-size: 11pt; }
  .words-label { font-weight: 600; margin-right: 4px; }
  .sign-block {
    display: flex; justify-content: space-between; margin-top: 20px; text-align: center;
  }
  .sign-col { flex: 1; }
  .sign-title { font-weight: 700; font-size: 10.5pt; }
  .sign-note { font-size: 9pt; color: #666; font-style: italic; margin-bottom: 2px; }
  .sign-line { margin-top: 56px; border-top: 1px solid #333; padding-top: 2px; font-size: 10pt; }
  .footer-note { margin-top: 8px; font-size: 9pt; color: #666; border-top: 1px dotted #ccc; padding-top: 4px; }
  .stamp-area { font-size: 9pt; color: #999; font-style: italic; }
  .badge { display:inline-block; padding:1px 6px; border-radius:3px; font-size:9pt; font-weight:600; }
  .badge-posted { background:#d1fae5; color:#065f46; border:1px solid #6ee7b7; }
  .badge-draft  { background:#fef3c7; color:#92400e; border:1px solid #fcd34d; }
  .text-center { text-align: center; }
  .text-center-muted { text-align: center; color: #999; }
  .text-right-bold { text-align: right; font-weight: 700; }
  .col-w-30 { width: 30px; }
  .col-w-34 { width: 34px; }
  .col-w-70 { width: 70px; }
  .col-w-80 { width: 80px; }
  .col-w-90 { width: 90px; }
  .col-w-100 { width: 100px; }
  .col-w-110 { width: 110px; }
  .col-w-120 { width: 120px; }
  .print-toolbar {
    background: #1a1a2e;
    color: #e2e8f0;
    padding: 10px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
    border-radius: 0 0 8px 8px;
    position: sticky;
    top: 0;
    z-index: 99;
  }
  .print-btn-primary {
    background: #6366f1;
    color: white;
    border: none;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 13px;
    cursor: pointer;
    font-weight: 600;
  }
  .print-btn-secondary {
    background: transparent;
    color: #94a3b8;
    border: 1px solid #475569;
    padding: 8px 14px;
    border-radius: 6px;
    font-size: 13px;
    cursor: pointer;
  }
  .print-hint {
    font-size: 12px;
    color: #94a3b8;
  }
  .mt-6 {
    margin-top: 6px;
  }
  .print-accounting-hint {
    margin-top: 6px;
    font-size: 10pt;
    color: #444;
  }

  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    @page { size: A4; margin: 15mm 15mm 15mm 20mm; }
  }
`;

// ── Khung trang in dùng chung (IFS-G1-EXPORT-PRINT-FOUNDATION-T01) ──────────
// Mọi trang in (chứng từ, UNC, phiếu lương...) đều dùng chung khung này thay vì
// tự viết lại <!DOCTYPE html>/toolbar/script autoprint — chỉ khác nhau ở
// bodyContent + extraCss + nhãn nút.
export function renderPrintShell({ title, bodyContent, extraCss = '', toolbarLabel = 'In', hint = '', autoPrint = true }) {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>${PRINT_CSS}${extraCss}</style>
</head>
<body>
  <div class="no-print print-toolbar">
    <button onclick="window.print()" class="print-btn-primary">🖨️ ${toolbarLabel}</button>
    <button onclick="window.close()" class="print-btn-secondary">✕ Đóng</button>
    ${hint ? `<span class="print-hint">${hint}</span>` : ''}
  </div>
  <div class="voucher">
    ${bodyContent}
  </div>
  ${autoPrint ? `<script>
    if (new URLSearchParams(location.search).get('autoprint') === '1') {
      window.onload = () => setTimeout(() => window.print(), 300);
    }
  </script>` : ''}
</body>
</html>`;
}

// ── Template: Phiếu thu / chi (PT1, PC1, BC1, BN1) ───────────────────────────
function renderPhieuThuChi(h, details, label, companyName, companyAddress) {
  const isThu = label.kieu === 'thu';
  const isNT  = safeStr(h.ma_nt) !== 'VND' && safeStr(h.ma_nt) !== '';
  const tTien = parseFloat(h.t_tien || 0);
  const tTienNT = parseFloat(h.t_tien_nt || 0);

  const detailRows = details.map((d, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>${safeStr(d.dien_giaii) || safeStr(h.dien_giai)}</td>
      <td class="text-center">${safeStr(d.tk_i)}</td>
      <td class="num">${fmtMoney(d.tien)}</td>
      ${isNT ? `<td class="num">${fmtMoneyNT(d.tien_nt)}</td>` : ''}
    </tr>`).join('');

  return `
    <div class="header-row">
      <div class="company-block">
        <div class="company-name">${companyName}</div>
        <div>${companyAddress}</div>
      </div>
      <div class="mau-block">
        <div>Mẫu số: <strong>${label.mau}</strong></div>
        <div class="mau-so">(Ban hành theo TT số 99/2016/TT-BTC)</div>
      </div>
    </div>

    <div class="title-block">
      <h1>${label.ten}</h1>
      <div class="so-ct">Số: <strong>${safeStr(h.so_ct)}</strong>
        &emsp;
        <span class="badge ${safeStr(h.status) === '2' ? 'badge-posted' : 'badge-draft'}">
          ${safeStr(h.status) === '2' ? 'Đã ghi sổ' : 'Nháp'}
        </span>
      </div>
      <div class="ngay">Ngày ${fmtDate(h.ngay_ct)}</div>
    </div>

    <div class="info-grid">
      <div class="info-row">
        <span class="info-label">${isThu ? 'Người nộp tiền' : 'Người nhận tiền'}:</span>
        <span class="info-val">${safeStr(h.ong_ba) || safeStr(h.ma_kh)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Địa chỉ:</span>
        <span class="info-val">${safeStr(h.dia_chi)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Lý do:</span>
        <span class="info-val">${safeStr(h.dien_giai)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Tài khoản:</span>
        <span class="info-val">${safeStr(h.tk).trim()}</span>
        ${safeStr(h.ma_nt) !== 'VND' ? `<span>&emsp;Ngoại tệ: <strong>${safeStr(h.ma_nt)}</strong> — Tỷ giá: ${fmtMoney(h.ty_gia)}</span>` : ''}
      </div>
    </div>

    <table class="detail-table">
      <thead>
        <tr>
          <th class="col-w-30">STT</th>
          <th>Diễn giải</th>
          <th class="col-w-80">TK đối ứng</th>
          <th class="col-w-100">Số tiền (VND)</th>
          ${isNT ? `<th class="col-w-90">Số NT (${safeStr(h.ma_nt)})</th>` : ''}
        </tr>
      </thead>
      <tbody>
        ${detailRows || `<tr><td colspan="${isNT ? 5 : 4}" class="text-center-muted">— Không có dòng chi tiết —</td></tr>`}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="${isNT ? 3 : 3}" class="text-right-bold">Tổng cộng:</td>
          <td class="num">${fmtMoney(tTien)}</td>
          ${isNT ? `<td class="num">${fmtMoneyNT(tTienNT)}</td>` : ''}
        </tr>
      </tfoot>
    </table>

    <div class="words-row">
      <span class="words-label">Số tiền bằng chữ:</span>
      <em>${numberToWords(tTien)}</em>
    </div>

    <div class="sign-block">
      <div class="sign-col">
        <div class="sign-title">GIÁM ĐỐC</div>
        <div class="sign-note">(Ký, họ tên, đóng dấu)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
      <div class="sign-col">
        <div class="sign-title">KẾ TOÁN TRƯỞNG</div>
        <div class="sign-note">(Ký, họ tên)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
      <div class="sign-col">
        <div class="sign-title">THỦ QUỸ</div>
        <div class="sign-note">(Ký, họ tên)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
      <div class="sign-col">
        <div class="sign-title">${isThu ? 'NGƯỜI NỘP' : 'NGƯỜI NHẬN'}</div>
        <div class="sign-note">(Ký, họ tên)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
    </div>

    <div class="footer-note">
      <div>Chứng từ gốc kèm theo: ........ chứng từ &emsp; | &emsp; In lúc: ${new Date().toLocaleString('vi-VN')} &emsp; | &emsp; <span class="stamp-area">stt_rec: ${safeStr(h.stt_rec)}</span></div>
    </div>`;
}

// ── Template: Phiếu kế toán PK1 ──────────────────────────────────────────────
function renderPhieuKeToan(h, details, companyName, companyAddress) {
  const tNo = details.reduce((s, d) => s + parseFloat(d.ps_no || 0), 0);
  const tCo = details.reduce((s, d) => s + parseFloat(d.ps_co || 0), 0);

  const rows = details.map((d, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>${safeStr(d.dien_giaii) || safeStr(h.dien_giai)}</td>
      <td class="text-center">${safeStr(d.tk_i)}</td>
      <td class="text-center">${safeStr(d.tk_doi_ung) || ''}</td>
      <td class="num">${parseFloat(d.ps_no || 0) > 0 ? fmtMoney(d.ps_no) : ''}</td>
      <td class="num">${parseFloat(d.ps_co || 0) > 0 ? fmtMoney(d.ps_co) : ''}</td>
    </tr>`).join('');

  return `
    <div class="header-row">
      <div class="company-block">
        <div class="company-name">${companyName}</div>
        <div>${companyAddress}</div>
      </div>
      <div class="mau-block">
        <div>Mẫu số: <strong>03-TT</strong></div>
        <div class="mau-so">(Ban hành theo TT số 99/2016/TT-BTC)</div>
      </div>
    </div>

    <div class="title-block">
      <h1>PHIẾU KẾ TOÁN</h1>
      <div class="so-ct">Số: <strong>${safeStr(h.so_ct)}</strong>
        &emsp;
        <span class="badge ${safeStr(h.status) === '2' ? 'badge-posted' : 'badge-draft'}">
          ${safeStr(h.status) === '2' ? 'Đã ghi sổ' : 'Nháp'}
        </span>
      </div>
      <div class="ngay">Ngày ${fmtDate(h.ngay_ct)}</div>
    </div>

    <div class="info-grid">
      <div class="info-row">
        <span class="info-label">Diễn giải:</span>
        <span class="info-val">${safeStr(h.dien_giai)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Chứng từ gốc:</span>
        <span class="info-val">${safeStr(h.so_ct_tt) || safeStr(h.ma_hd)}</span>
        ${h.ngay_td1 ? `<span>&emsp;Ngày: ${fmtDate(h.ngay_td1)}</span>` : ''}
      </div>
      ${safeStr(h.ma_nt) !== 'VND' ? `
      <div class="info-row">
        <span class="info-label">Ngoại tệ:</span>
        <span class="info-val">${safeStr(h.ma_nt)} — Tỷ giá: ${fmtMoney(h.ty_gia)}</span>
      </div>` : ''}
    </div>

    <table class="detail-table">
      <thead>
        <tr>
          <th class="col-w-30">STT</th>
          <th>Diễn giải</th>
          <th class="col-w-70">TK Nợ</th>
          <th class="col-w-70">TK Có</th>
          <th class="col-w-110">Số tiền Nợ</th>
          <th class="col-w-110">Số tiền Có</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="6" class="text-center-muted">— Không có dòng chi tiết —</td></tr>'}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="text-right-bold">Tổng cộng:</td>
          <td class="num">${fmtMoney(tNo)}</td>
          <td class="num">${fmtMoney(tCo)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="words-row">
      <span class="words-label">Số tiền bằng chữ:</span>
      <em>${numberToWords(tNo)}</em>
    </div>

    <div class="sign-block">
      <div class="sign-col">
        <div class="sign-title">GIÁM ĐỐC</div>
        <div class="sign-note">(Ký, họ tên, đóng dấu)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
      <div class="sign-col">
        <div class="sign-title">KẾ TOÁN TRƯỞNG</div>
        <div class="sign-note">(Ký, họ tên)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
      <div class="sign-col">
        <div class="sign-title">NGƯỜI LẬP</div>
        <div class="sign-note">(Ký, họ tên)</div>
        <div class="sign-line">&nbsp;</div>
      </div>
    </div>

    <div class="footer-note">
      <div>Chứng từ gốc kèm theo: ........ chứng từ &emsp; | &emsp; In lúc: ${new Date().toLocaleString('vi-VN')} &emsp; | &emsp; <span class="stamp-area">stt_rec: ${safeStr(h.stt_rec)}</span></div>
    </div>`;
}

// ── Main controller ───────────────────────────────────────────────────────────
export async function printVoucher(req, res) {
  const { type, id } = req.params;
  const maCt = type.toUpperCase();
  const label = VOUCHER_LABELS[maCt];

  if (!label) {
    return res.status(400).send(`<h3>Loại chứng từ '${type}' không được hỗ trợ in.</h3>`);
  }

  try {
    const pool        = await poolPromise;
    const headerTable = getHeaderTableName(maCt);
    const detailTable = getDetailTableName(maCt);

    const hRes = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT * FROM ${headerTable} WHERE stt_rec = @stt_rec`);
    if (!hRes.recordset.length) {
      return res.status(404).send(`<h3>Không tìm thấy chứng từ '${id}'</h3>`);
    }
    const h = hRes.recordset[0];

    const dRes = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT * FROM ${detailTable} WHERE stt_rec = @stt_rec ORDER BY stt_rec0`);
    const details = dRes.recordset;

    // Lấy tên công ty từ DB (bảng cấu hình nếu có, fallback)
    let companyName    = 'CÔNG TY CỔ PHẦN MINITECH';
    let companyAddress = '';
    try {
      const cfgRes = await new sql.Request(pool).query(
        "SELECT TOP 1 ten_cty, dia_chi FROM dm_dvcs WHERE ma_dvcs = 'CTY'"
      );
      if (cfgRes.recordset.length) {
        companyName    = cfgRes.recordset[0].ten_cty?.trim() || companyName;
        companyAddress = cfgRes.recordset[0].dia_chi?.trim() || '';
      }
    } catch (_) { /* fallback */ }

    let bodyContent = '';
    if (maCt === 'PK1') {
      bodyContent = renderPhieuKeToan(h, details, companyName, companyAddress);
    } else {
      bodyContent = renderPhieuThuChi(h, details, label, companyName, companyAddress);
    }

    const html = renderPrintShell({
      title: `${label.ten} — ${safeStr(h.so_ct).trim()}`,
      bodyContent,
      toolbarLabel: 'In chứng từ',
      hint: 'Nhấn <strong>Ctrl+P</strong> hoặc nút In để in / lưu PDF',
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);

  } catch (err) {
    console.error('printVoucher error:', err);
    return res.status(500).send(`<h3>Lỗi in chứng từ: ${err.message}</h3>`);
  }
}

// ── Phiếu lương (IFS-G1-EXPORT-PRINT-FOUNDATION-T01) ────────────────────────
export async function printPayslip(req, res) {
  const runId = parseInt(req.params.runId, 10);
  const empId = parseInt(req.params.empId, 10);
  try {
    const d = await PayrollService.getSlipDetail(runId, empId);
    const info = await getCompanyInfoFromDB();
    const em = d.emp;
    const periodStr = em.period ? `${String(em.period).slice(4, 6)}/${String(em.period).slice(0, 4)}` : '';

    const compRow = (l) => `
      <tr>
        <td>${safeStr(l.comp_code)}</td>
        <td>${safeStr(l.trace)}</td>
        <td class="num">${fmtMoney(parseFloat(l.amount || 0) + parseFloat(l.adjustment || 0))}</td>
      </tr>`;
    const earningRows = d.earnings.map(compRow).join('');
    const deductRows = d.deductions.map(compRow).join('');

    const bodyContent = `
      <div class="header-row">
        <div class="company-block">
          <div class="company-name">${safeStr(info.company_name)}</div>
          <div>${safeStr(info.address)}</div>
        </div>
      </div>
      <div class="title-block">
        <h1>PHIẾU LƯƠNG THÁNG ${periodStr}</h1>
      </div>
      <div class="info-grid">
        <div class="info-row">
          <span class="info-label">Nhân viên:</span>
          <span class="info-val"><strong>${safeStr(em.emp_code)}</strong> — ${safeStr(em.full_name)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Phòng ban:</span>
          <span class="info-val">${safeStr(em.dept_code)}${em.position ? ' — ' + safeStr(em.position) : ''}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Ngày công tiêu chuẩn:</span>
          <span class="info-val">${safeStr(em.std_workdays)} ngày</span>
        </div>
      </div>
      <table class="detail-table">
        <thead><tr><th>Khoản mục</th><th>Diễn giải</th><th class="col-w-120">Số tiền</th></tr></thead>
        <tbody>
          ${d.earnings.length ? `<tr><td colspan="3" class="text-right-bold">THU NHẬP</td></tr>${earningRows}` : ''}
          ${d.deductions.length ? `<tr><td colspan="3" class="text-right-bold">KHẤU TRỪ</td></tr>${deductRows}` : ''}
        </tbody>
        <tfoot>
          <tr><td colspan="2" class="text-right-bold">Tổng thu nhập</td><td class="num">${fmtMoney(d.totalEarning)}</td></tr>
          <tr><td colspan="2" class="text-right-bold">Tổng khấu trừ</td><td class="num">${fmtMoney(d.totalDeduction)}</td></tr>
          <tr><td colspan="2" class="text-right-bold">THỰC LĨNH</td><td class="num">${fmtMoney(d.netPay)}</td></tr>
        </tfoot>
      </table>
      <div class="words-row">
        <span class="words-label">Số tiền bằng chữ:</span>
        <em>${numberToWords(d.netPay)}</em>
      </div>
      <div class="sign-block">
        <div class="sign-col"><div class="sign-title">NGƯỜI LẬP</div><div class="sign-note">(Ký, họ tên)</div><div class="sign-line">&nbsp;</div></div>
        <div class="sign-col"><div class="sign-title">KẾ TOÁN TRƯỞNG</div><div class="sign-note">(Ký, họ tên)</div><div class="sign-line">&nbsp;</div></div>
        <div class="sign-col"><div class="sign-title">NGƯỜI NHẬN</div><div class="sign-note">(Ký, họ tên)</div><div class="sign-line">&nbsp;</div></div>
      </div>
      <div class="footer-note">
        <div>In lúc: ${new Date().toLocaleString('vi-VN')}</div>
      </div>`;

    const html = renderPrintShell({
      title: `Phiếu lương — ${safeStr(em.emp_code)}`,
      bodyContent,
      toolbarLabel: 'In phiếu lương',
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (err) {
    console.error('printPayslip error:', err);
    const status = err.message === 'Không tìm thấy phiếu lương' ? 404 : 500;
    return res.status(status).send(`<h3>Lỗi in phiếu lương: ${err.message}</h3>`);
  }
}
