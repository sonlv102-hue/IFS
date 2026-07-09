/**
 * reportExportService.js — Xuất báo cáo tài chính TT99 ra Excel (.xlsx)
 *
 * Chuẩn TT99/2025/TT-BTC:
 *   - Header: Đơn vị báo cáo, Địa chỉ, MST | Mẫu số, Ban hành theo TT
 *   - Table: Chỉ tiêu | Mã số | Thuyết minh | Cột 1 | Cột 2
 *   - Footer: Người lập biểu, Kế toán trưởng, Giám đốc (ký, họ tên, đóng dấu)
 */
import ExcelJS from 'exceljs';
import { getCompanyInfoFromDB } from '../controllers/companyController.js';

// ─── Thông tin công ty (đọc từ DB → fallback env) ────────────────────────────
let _companyCache = null;
let _companyCacheTime = 0;
const CACHE_TTL = 60_000; // 1 minute cache

async function getCompanyInfo() {
  const now = Date.now();
  if (_companyCache && (now - _companyCacheTime) < CACHE_TTL) return _companyCache;

  try {
    const info = await getCompanyInfoFromDB();
    _companyCache = {
      tenCty:         info.company_name    || process.env.COMPANY_NAME    || 'CÔNG TY CỔ PHẦN ABC',
      diaChi:         info.address         || process.env.COMPANY_ADDRESS || '123 Đường ABC, Quận 1, TP.HCM',
      mst:            info.tax_code        || process.env.COMPANY_TAX     || '0301234567',
      nguoiLapBieu:   info.preparer        || '',
      keToanTruong:   info.chief_accountant || '',
      giamDoc:        info.legal_rep       || '',
      chucVuGD:       info.legal_rep_title || 'Giám đốc',
    };
    _companyCacheTime = now;
    return _companyCache;
  } catch {
    return {
      tenCty:  process.env.COMPANY_NAME    || 'CÔNG TY CỔ PHẦN ABC',
      diaChi:  process.env.COMPANY_ADDRESS || '123 Đường ABC, Quận 1, TP.HCM',
      mst:     process.env.COMPANY_TAX     || '0301234567',
      nguoiLapBieu: '', keToanTruong: '', giamDoc: '', chucVuGD: 'Giám đốc',
    };
  }
}

// ─── Mapping report type → official TT99 names ──────────────────────────────
const REPORT_META = {
  B01: {
    mauSo:     'B01-DN',
    tenBaoCao: 'BÁO CÁO TÌNH HÌNH TÀI CHÍNH',
    tenPhu:    '(Mẫu áp dụng cho doanh nghiệp đáp ứng giả định hoạt động liên tục)',
    colHeaders: (period_type, cols) => {
      return ['Số cuối kỳ', 'Số đầu năm'];
    },
  },
  B02: {
    mauSo:     'B02-DN',
    tenBaoCao: 'BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH',
    tenPhu:    '',
    colHeaders: (period_type, cols) => cols || ['Kỳ này', 'Kỳ trước'],
  },
  B03: {
    mauSo:     'B03a-DN',
    tenBaoCao: 'BÁO CÁO LƯU CHUYỂN TIỀN TỆ',
    tenPhu:    '(Theo phương pháp trực tiếp)',
    colHeaders: (period_type, cols) => cols || ['Kỳ này', 'Kỳ trước'],
  },
};

// ─── Shared Styles ───────────────────────────────────────────────────────────
const FONT_NORMAL  = { name: 'Times New Roman', size: 11 };
const FONT_BOLD    = { name: 'Times New Roman', size: 11, bold: true };
const FONT_TITLE   = { name: 'Times New Roman', size: 14, bold: true };
const FONT_HEADER  = { name: 'Times New Roman', size: 10, italic: true };
const FONT_SMALL   = { name: 'Times New Roman', size: 10 };
const FONT_SIGN    = { name: 'Times New Roman', size: 11, bold: true };
const FONT_SIGN_IT = { name: 'Times New Roman', size: 10, italic: true };

const BORDER_THIN = {
  top:    { style: 'thin' },
  left:   { style: 'thin' },
  bottom: { style: 'thin' },
  right:  { style: 'thin' },
};

const FILL_HEADER = {
  type: 'pattern', pattern: 'solid',
  fgColor: { argb: 'FFD9E1F2' },
};

const FILL_BOLD_ROW = {
  type: 'pattern', pattern: 'solid',
  fgColor: { argb: 'FFF2F4F8' },
};

const NUM_FORMAT_VND = '#,##0';

// ─── Main Export Function ────────────────────────────────────────────────────

/**
 * Tạo file Excel cho báo cáo tài chính TT99
 * @param {Object} reportData — JSON data from /api/v1/reports/fs
 * @param {string} reportType — 'B01' | 'B02' | 'B03'
 * @param {Object} options — { fromDate, toDate, date, period_type }
 * @returns {Buffer} — Excel file buffer
 */
export async function exportReportToExcel(reportData, reportType, options = {}) {
  const meta = REPORT_META[reportType];
  if (!meta) throw new Error(`Report type "${reportType}" không được hỗ trợ.`);

  const company = await getCompanyInfo();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MiniERP';
  wb.created = new Date();

  const ws = wb.addWorksheet(meta.mauSo, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.7, right: 0.5,
        top: 0.75, bottom: 0.75,
        header: 0.3, footer: 0.3,
      },
    },
    properties: { defaultColWidth: 12 },
  });

  // Column widths: A=Chỉ tiêu(40), B=Mã số(8), C=Thuyết minh(10), D=Cột 1(18), E=Cột 2(18)
  ws.columns = [
    { width: 45 }, // A: Chỉ tiêu
    { width: 9 },  // B: Mã số
    { width: 11 }, // C: Thuyết minh
    { width: 20 }, // D: Cột 1 (số cuối kỳ / kỳ này)
    { width: 20 }, // E: Cột 2 (số đầu năm / kỳ trước)
  ];

  let row = 1;

  // ═══════════════════════════════════════════════════════════════════════════
  //  PHẦN HEADER — Đơn vị + Mẫu số
  // ═══════════════════════════════════════════════════════════════════════════

  // Row 1: Đơn vị báo cáo | Mẫu số
  ws.mergeCells(`A${row}:C${row}`);
  const cellDV = ws.getCell(`A${row}`);
  cellDV.value = `Đơn vị báo cáo: ${company.tenCty}`;
  cellDV.font = { ...FONT_BOLD, size: 10 };

  ws.mergeCells(`D${row}:E${row}`);
  const cellMS = ws.getCell(`D${row}`);
  cellMS.value = `Mẫu số ${meta.mauSo}`;
  cellMS.font = { ...FONT_BOLD, size: 10 };
  cellMS.alignment = { horizontal: 'right' };
  row++;

  // Row 2: Địa chỉ | Ban hành
  ws.mergeCells(`A${row}:C${row}`);
  ws.getCell(`A${row}`).value = `Địa chỉ: ${company.diaChi}`;
  ws.getCell(`A${row}`).font = FONT_SMALL;

  ws.mergeCells(`D${row}:E${row}`);
  const cellBH = ws.getCell(`D${row}`);
  cellBH.value = '(Ban hành theo Thông tư số 99/2025/TT-BTC';
  cellBH.font = { ...FONT_SMALL, italic: true };
  cellBH.alignment = { horizontal: 'right' };
  row++;

  // Row 3: MST | ngày ban hành
  ws.mergeCells(`A${row}:C${row}`);
  ws.getCell(`A${row}`).value = `MST: ${company.mst}`;
  ws.getCell(`A${row}`).font = FONT_SMALL;

  ws.mergeCells(`D${row}:E${row}`);
  const cellNBH = ws.getCell(`D${row}`);
  cellNBH.value = 'ngày 27/10/2025 của Bộ Tài chính)';
  cellNBH.font = { ...FONT_SMALL, italic: true };
  cellNBH.alignment = { horizontal: 'right' };
  row++;

  // Row 4: blank
  row++;

  // ═══════════════════════════════════════════════════════════════════════════
  //  PHẦN TIÊU ĐỀ
  // ═══════════════════════════════════════════════════════════════════════════

  // Row 5: Tên báo cáo (centered, bold, 14pt)
  ws.mergeCells(`A${row}:E${row}`);
  const cellTitle = ws.getCell(`A${row}`);
  cellTitle.value = meta.tenBaoCao;
  cellTitle.font = FONT_TITLE;
  cellTitle.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(row).height = 24;
  row++;

  // Row 6: Tên phụ (nếu có)
  if (meta.tenPhu) {
    ws.mergeCells(`A${row}:E${row}`);
    const cellSub = ws.getCell(`A${row}`);
    cellSub.value = meta.tenPhu;
    cellSub.font = { ...FONT_SMALL, italic: true };
    cellSub.alignment = { horizontal: 'center' };
    row++;
  }

  // Row 7: Kỳ báo cáo
  const periodText = buildPeriodText(reportType, options);
  ws.mergeCells(`A${row}:E${row}`);
  const cellPeriod = ws.getCell(`A${row}`);
  cellPeriod.value = periodText;
  cellPeriod.font = { ...FONT_SMALL, italic: true };
  cellPeriod.alignment = { horizontal: 'center' };
  row++;

  // Row 8: Đơn vị tính
  ws.mergeCells(`A${row}:E${row}`);
  const cellUnit = ws.getCell(`A${row}`);
  cellUnit.value = 'Đơn vị tính: Việt Nam Đồng (VND)';
  cellUnit.font = FONT_SMALL;
  cellUnit.alignment = { horizontal: 'right' };
  row++;

  // Row 9: blank
  row++;

  // ═══════════════════════════════════════════════════════════════════════════
  //  PHẦN BẢNG SỐ LIỆU
  // ═══════════════════════════════════════════════════════════════════════════

  const colLabels = meta.colHeaders(options.period_type, reportData.columns);
  const headerRow = row;

  // Table header
  const headers = ['CHỈ TIÊU', 'Mã số', 'Thuyết minh', colLabels[0], colLabels[1]];
  const hRow = ws.getRow(row);
  headers.forEach((h, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = h;
    cell.font = FONT_BOLD;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = FILL_HEADER;
    cell.border = BORDER_THIN;
  });
  ws.getRow(row).height = 28;
  row++;

  // Sub-header row (column numbers 1-5)
  const subHeaders = ['1', '2', '3', '4', '5'];
  const shRow = ws.getRow(row);
  subHeaders.forEach((h, i) => {
    const cell = shRow.getCell(i + 1);
    cell.value = h;
    cell.font = { ...FONT_SMALL, italic: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = FILL_HEADER;
    cell.border = BORDER_THIN;
  });
  row++;

  // Data rows
  const rows = (reportData.rows || []).filter(r => !r.is_detail);
  for (const r of rows) {
    const dRow = ws.getRow(row);

    // Col A: Chỉ tiêu (indent by level-like prefix spaces)
    const indent = r.bold ? '' : '    ';
    const cellA = dRow.getCell(1);
    cellA.value = indent + (r.line_name || '');
    cellA.font = r.bold ? FONT_BOLD : FONT_NORMAL;
    cellA.alignment = { vertical: 'middle', wrapText: true };
    cellA.border = BORDER_THIN;

    // Col B: Mã số
    const cellB = dRow.getCell(2);
    cellB.value = r.line_code || '';
    cellB.font = r.bold ? FONT_BOLD : FONT_NORMAL;
    cellB.alignment = { horizontal: 'center', vertical: 'middle' };
    cellB.border = BORDER_THIN;

    // Col C: Thuyết minh
    const cellC = dRow.getCell(3);
    cellC.value = r.note_reference || '';
    cellC.font = FONT_SMALL;
    cellC.alignment = { horizontal: 'center', vertical: 'middle' };
    cellC.border = BORDER_THIN;

    // Col D: Giá trị cột 1
    // B01: col2 hiển thị trước (Số cuối kỳ), col1 hiển thị sau (Số đầu năm) — theo research
    const val1 = reportType === 'B01' ? r.col2 : r.col1;
    const val2 = reportType === 'B01' ? r.col1 : r.col2;

    const cellD = dRow.getCell(4);
    cellD.value = (val1 && Math.abs(val1) > 0.005) ? Math.round(val1) : null;
    cellD.font = r.bold ? FONT_BOLD : FONT_NORMAL;
    cellD.numFmt = NUM_FORMAT_VND;
    cellD.alignment = { horizontal: 'right', vertical: 'middle' };
    cellD.border = BORDER_THIN;

    // Col E: Giá trị cột 2
    const cellE = dRow.getCell(5);
    cellE.value = (val2 && Math.abs(val2) > 0.005) ? Math.round(val2) : null;
    cellE.font = r.bold ? FONT_BOLD : FONT_NORMAL;
    cellE.numFmt = NUM_FORMAT_VND;
    cellE.alignment = { horizontal: 'right', vertical: 'middle' };
    cellE.border = BORDER_THIN;

    // Bold row background
    if (r.bold) {
      for (let c = 1; c <= 5; c++) {
        dRow.getCell(c).fill = FILL_BOLD_ROW;
      }
    }

    row++;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PHẦN CHỮ KÝ — Theo chuẩn TT99
  // ═══════════════════════════════════════════════════════════════════════════

  row++; // blank row

  // Dòng ngày lập
  const today = new Date();
  const ngayLap = `Lập, ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
  ws.mergeCells(`C${row}:E${row}`);
  const cellDate = ws.getCell(`C${row}`);
  cellDate.value = ngayLap;
  cellDate.font = { ...FONT_SMALL, italic: true };
  cellDate.alignment = { horizontal: 'center' };
  row++;

  // Dòng chức danh (bold)
  // 3 cột ký: A=Người lập biểu, B-C=Kế toán trưởng, D-E=Giám đốc
  const gdTitle = (company.chucVuGD || 'GIÁM ĐỐC').toUpperCase();

  const cellNLB = ws.getCell(`A${row}`);
  cellNLB.value = 'NGƯỜI LẬP BIỂU';
  cellNLB.font = FONT_SIGN;
  cellNLB.alignment = { horizontal: 'center' };

  ws.mergeCells(`B${row}:C${row}`);
  const cellKTT = ws.getCell(`B${row}`);
  cellKTT.value = 'KẾ TOÁN TRƯỞNG';
  cellKTT.font = FONT_SIGN;
  cellKTT.alignment = { horizontal: 'center' };

  ws.mergeCells(`D${row}:E${row}`);
  const cellGD = ws.getCell(`D${row}`);
  cellGD.value = gdTitle;
  cellGD.font = FONT_SIGN;
  cellGD.alignment = { horizontal: 'center' };
  row++;

  // Dòng hướng dẫn ký (italic)
  const cellNLBi = ws.getCell(`A${row}`);
  cellNLBi.value = '(Ký, họ tên)';
  cellNLBi.font = FONT_SIGN_IT;
  cellNLBi.alignment = { horizontal: 'center' };

  ws.mergeCells(`B${row}:C${row}`);
  const cellKTTi = ws.getCell(`B${row}`);
  cellKTTi.value = '(Ký, họ tên)';
  cellKTTi.font = FONT_SIGN_IT;
  cellKTTi.alignment = { horizontal: 'center' };

  ws.mergeCells(`D${row}:E${row}`);
  const cellGDi = ws.getCell(`D${row}`);
  cellGDi.value = '(Ký, họ tên, đóng dấu)';
  cellGDi.font = FONT_SIGN_IT;
  cellGDi.alignment = { horizontal: 'center' };
  row++;

  // 5 dòng trống cho ký tên
  row += 5;

  // Dòng tên ký (từ DB company_settings)
  const cellNLBn = ws.getCell(`A${row}`);
  cellNLBn.value = company.nguoiLapBieu || '';
  cellNLBn.font = FONT_BOLD;
  cellNLBn.alignment = { horizontal: 'center' };

  ws.mergeCells(`B${row}:C${row}`);
  const cellKTTn = ws.getCell(`B${row}`);
  cellKTTn.value = company.keToanTruong || '';
  cellKTTn.font = FONT_BOLD;
  cellKTTn.alignment = { horizontal: 'center' };

  ws.mergeCells(`D${row}:E${row}`);
  const cellGDn = ws.getCell(`D${row}`);
  cellGDn.value = company.giamDoc || '';
  cellGDn.font = FONT_BOLD;
  cellGDn.alignment = { horizontal: 'center' };

  // ═══════════════════════════════════════════════════════════════════════════
  //  PRINT SETUP
  // ═══════════════════════════════════════════════════════════════════════════

  ws.headerFooter.oddFooter = '&C&8Trang &P / &N';

  // Freeze header row
  ws.views = [
    { state: 'frozen', ySplit: headerRow, xSplit: 0, activeCell: 'A1' }
  ];

  // Auto filter
  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to:   { row: headerRow, column: 5 },
  };

  // Print area
  ws.pageSetup.printArea = `A1:E${row}`;
  ws.pageSetup.printTitlesRow = `${headerRow}:${headerRow + 1}`;

  return wb;
}

// ─── Helper: Build period description text ───────────────────────────────────

function buildPeriodText(reportType, options) {
  const { fromDate, toDate, date, period_type } = options;
  if (reportType === 'B01') {
    const d = date ? new Date(date) : new Date();
    if (period_type && period_type.startsWith('interim')) {
      return `Tại ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()} (Giữa niên độ)`;
    }
    return `Tại ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
  }

  const from = fromDate ? new Date(fromDate) : null;
  const to   = toDate ? new Date(toDate) : null;
  if (from && to) {
    if (period_type && period_type.startsWith('interim')) {
      return `Cho kỳ kế toán từ ${from.getDate()}/${from.getMonth()+1}/${from.getFullYear()} đến ${to.getDate()}/${to.getMonth()+1}/${to.getFullYear()} (Giữa niên độ)`;
    }
    return `Cho năm tài chính kết thúc ngày ${to.getDate()} tháng ${to.getMonth()+1} năm ${to.getFullYear()}`;
  }
  return '';
}

// ─── Sổ kế toán: Sổ cái / Nhật ký chung / Bảng cân đối phát sinh ───────────

/**
 * Export Bảng cân đối phát sinh (Trial Balance) ra Excel
 */
export async function exportTrialBalanceToExcel(trialData, options = {}) {
  const company = await getCompanyInfo();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MiniERP';
  wb.created = new Date();

  const ws = wb.addWorksheet('CDPS', {
    pageSetup: {
      paperSize: 9, orientation: 'landscape',
      fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
  });

  // Columns: TK(12) | Tên TK(35) | Dư đầu Nợ(16) | Dư đầu Có(16) | PS Nợ(16) | PS Có(16) | Dư cuối Nợ(16) | Dư cuối Có(16)
  ws.columns = [
    { width: 12 }, { width: 38 },
    { width: 17 }, { width: 17 },
    { width: 17 }, { width: 17 },
    { width: 17 }, { width: 17 },
  ];

  let row = 1;

  // Header
  ws.mergeCells(`A${row}:B${row}`);
  ws.getCell(`A${row}`).value = `Đơn vị: ${company.tenCty}`;
  ws.getCell(`A${row}`).font = { ...FONT_BOLD, size: 10 };
  row++;

  ws.mergeCells(`A${row}:B${row}`);
  ws.getCell(`A${row}`).value = `Địa chỉ: ${company.diaChi}`;
  ws.getCell(`A${row}`).font = FONT_SMALL;
  row++;
  row++;

  // Title
  ws.mergeCells(`A${row}:H${row}`);
  const cellT = ws.getCell(`A${row}`);
  cellT.value = 'BẢNG CÂN ĐỐI SỐ PHÁT SINH';
  cellT.font = FONT_TITLE;
  cellT.alignment = { horizontal: 'center' };
  ws.getRow(row).height = 24;
  row++;

  // Period
  const periodText = options.fromDate && options.toDate
    ? `Từ ngày ${options.fromDate} đến ngày ${options.toDate}`
    : `Năm ${options.year || new Date().getFullYear()}`;
  ws.mergeCells(`A${row}:H${row}`);
  ws.getCell(`A${row}`).value = periodText;
  ws.getCell(`A${row}`).font = { ...FONT_SMALL, italic: true };
  ws.getCell(`A${row}`).alignment = { horizontal: 'center' };
  row++;

  ws.mergeCells(`A${row}:H${row}`);
  ws.getCell(`A${row}`).value = 'Đơn vị tính: VND';
  ws.getCell(`A${row}`).font = FONT_SMALL;
  ws.getCell(`A${row}`).alignment = { horizontal: 'right' };
  row++;
  row++;

  // Table header (2 tầng)
  const headerRow = row;
  // Tầng 1
  ws.mergeCells(`A${row}:A${row+1}`);
  ws.mergeCells(`B${row}:B${row+1}`);
  ws.mergeCells(`C${row}:D${row}`);
  ws.mergeCells(`E${row}:F${row}`);
  ws.mergeCells(`G${row}:H${row}`);

  const h1 = ['Số hiệu TK', 'Tên tài khoản', 'Số dư đầu kỳ', '', 'Số phát sinh trong kỳ', '', 'Số dư cuối kỳ', ''];
  h1.forEach((v, i) => {
    const cell = ws.getRow(row).getCell(i + 1);
    cell.value = v;
    cell.font = FONT_BOLD;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = FILL_HEADER;
    cell.border = BORDER_THIN;
  });
  ws.getRow(row).height = 22;
  row++;

  // Tầng 2
  const h2 = ['', '', 'Nợ', 'Có', 'Nợ', 'Có', 'Nợ', 'Có'];
  h2.forEach((v, i) => {
    const cell = ws.getRow(row).getCell(i + 1);
    cell.value = v;
    cell.font = FONT_BOLD;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = FILL_HEADER;
    cell.border = BORDER_THIN;
  });
  row++;

  // Data
  const tbRows = trialData.rows || trialData || [];
  for (const r of tbRows) {
    const dRow = ws.getRow(row);
    const isBold = r.is_parent || r.cap_tk === 1 || (r.tk && r.tk.length <= 3);

    dRow.getCell(1).value = r.tk || r.ma_tk || '';
    dRow.getCell(2).value = r.ten_tk || '';
    dRow.getCell(3).value = r.du_dau_no || 0;
    dRow.getCell(4).value = r.du_dau_co || 0;
    dRow.getCell(5).value = r.ps_no || 0;
    dRow.getCell(6).value = r.ps_co || 0;
    dRow.getCell(7).value = r.du_cuoi_no || 0;
    dRow.getCell(8).value = r.du_cuoi_co || 0;

    for (let c = 1; c <= 8; c++) {
      const cell = dRow.getCell(c);
      cell.font = isBold ? FONT_BOLD : FONT_NORMAL;
      cell.border = BORDER_THIN;
      if (c >= 3) {
        cell.numFmt = NUM_FORMAT_VND;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        if (cell.value === 0) cell.value = null;
      }
      if (isBold) cell.fill = FILL_BOLD_ROW;
    }
    row++;
  }

  // Dòng tổng cộng
  row++;

  // Chữ ký
  addSignatureBlock(ws, row, 8);

  ws.headerFooter.oddFooter = '&C&8Trang &P / &N';
  ws.views = [{ state: 'frozen', ySplit: headerRow + 1, xSplit: 0 }];

  return wb;
}

// ─── Shared: Signature Block ─────────────────────────────────────────────────

function addSignatureBlock(ws, startRow, totalCols) {
  let row = startRow;
  const today = new Date();
  const ngayLap = `Lập, ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;

  // Merge right columns for date
  if (totalCols >= 5) {
    ws.mergeCells(row, totalCols - 2, row, totalCols);
    const cellD = ws.getCell(row, totalCols - 2);
    cellD.value = ngayLap;
    cellD.font = FONT_SIGN_IT;
    cellD.alignment = { horizontal: 'center' };
  }
  row++;

  // Chức danh
  const positions = [
    { label: 'NGƯỜI LẬP BIỂU', sub: '(Ký, họ tên)' },
    { label: 'KẾ TOÁN TRƯỞNG', sub: '(Ký, họ tên)' },
    { label: 'GIÁM ĐỐC',       sub: '(Ký, họ tên, đóng dấu)' },
  ];

  const colsPerPos = Math.floor(totalCols / 3);
  positions.forEach((pos, idx) => {
    const startCol = idx * colsPerPos + 1;
    const endCol   = Math.min(startCol + colsPerPos - 1, totalCols);

    ws.mergeCells(row, startCol, row, endCol);
    const cell = ws.getCell(row, startCol);
    cell.value = pos.label;
    cell.font = FONT_SIGN;
    cell.alignment = { horizontal: 'center' };

    ws.mergeCells(row + 1, startCol, row + 1, endCol);
    const cellSub = ws.getCell(row + 1, startCol);
    cellSub.value = pos.sub;
    cellSub.font = FONT_SIGN_IT;
    cellSub.alignment = { horizontal: 'center' };
  });

  return row + 7; // return next available row after signature space
}

// ─── Shared: gửi workbook Excel về client (IFS-G1-EXPORT-PRINT-FOUNDATION-T01) ──
// Dùng chung cho mọi API export — tránh mỗi route tự lặp lại set header/write/end.
export async function sendExcelWorkbook(res, workbook, fileName) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
}
