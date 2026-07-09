/**
 * exceptionCenterService.js — Accounting Exception Center (v1)
 *
 * Tổng hợp TỪ DỮ LIỆU THẬT các nghiệp vụ cần con người xử lý — không tự suy đoán,
 * không tự "sửa" số liệu. Nguồn (đúng như đã khảo sát, xem
 * docs/decisions/2026-07-07_automation-strategy.md mục 6):
 *   1. Hóa đơn bán hàng đã xác nhận nhưng chưa hạch toán được (auto-post thất bại
 *      hoặc chưa chạy) — sales_invoices.
 *   2. UNC tồn đọng quá hạn xử lý (chờ duyệt/đã duyệt/đã gửi NH quá N ngày).
 *   3. Dòng sao kê ngân hàng chưa khớp (recon_status='unmatched').
 *   4. Chứng từ PK1/PT1/PC1/BC1/BN1 còn nháp quá N ngày (rủi ro bỏ sót không ghi sổ).
 *   5. Chứng từ đã ghi sổ (status='2') nhưng ngay_ct NULL — DB-DATE-NULL-T01
 *      (docs/project-audit/DB-DATE-NULL-T01.md): 28 chứng từ lịch sử "biến mất"
 *      khỏi mọi báo cáo lọc theo ngày dù tiền vẫn tính vào tổng TK — không tự sửa
 *      ngày, chỉ cảnh báo (Phương án C của ticket đó).
 *
 * KHÔNG bao gồm "thiếu phiếu xuất kho"/"chưa tính giá vốn" — các nguồn đó chưa tồn
 * tại (Kho/Sản xuất còn BLOCKED chờ Blueprint), thêm vào sẽ là hư cấu dữ liệu.
 */
import { sql, poolPromise } from '../config/db.js';
import { getHeaderTableName } from './voucherService.js';

const STALE_UNC_DAYS = 3;   // ngưỡng mặc định minh họa — chưa có SLA chính thức từ kế toán trưởng
const STALE_VOUCHER_DAYS = 5;
const VOUCHER_TYPES = ['PK1', 'PT1', 'PC1', 'BC1', 'BN1'];

async function salesInvoiceExceptions(pool) {
  const rs = await pool.request().query(`
    SELECT i.id, i.so_hd, i.ngay_hd, i.ngay_ct, i.ma_kh, k.ten_kh, i.tong_tien,
           i.last_post_error, i.confirmed_by, i.confirmed_at
    FROM sales_invoices i LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE i.status = 'confirmed' AND i.acc_event_id IS NULL
    ORDER BY i.confirmed_at ASC`);
  return rs.recordset.map((r) => ({
    module: 'SALES_INVOICE',
    source_ref: String(r.id),
    code: r.last_post_error ? 'POSTING_FAILED' : 'NOT_YET_POSTED',
    severity: r.last_post_error ? 'high' : 'medium',
    description: r.last_post_error
      ? `Hóa đơn ${r.so_hd} tự động hạch toán thất bại: ${r.last_post_error}`
      : `Hóa đơn ${r.so_hd} đã xác nhận, đang chờ hạch toán.`,
    missing_data: r.last_post_error || null,
    suggested_action: r.last_post_error
      ? 'Sửa dữ liệu (TK/khách hàng/kỳ kế toán) rồi bấm "Thử lại hạch toán".'
      : 'Bấm "Thử lại hạch toán" hoặc chờ tự động xử lý theo lịch.',
    source_link: 'ar-invoice',
    detail: { so_hd: r.so_hd, ngay_hd: r.ngay_hd, ma_kh: r.ma_kh?.trim(), ten_kh: r.ten_kh, tong_tien: r.tong_tien },
    occurred_at: r.confirmed_at,
  }));
}

async function purchaseInvoiceExceptions(pool) {
  const rs = await pool.request().query(`
    SELECT i.id, i.so_hd_ncc, i.ngay_hd, i.ngay_ct, i.ma_kh, k.ten_kh, i.tong_tien,
           i.last_post_error, i.confirmed_by, i.confirmed_at
    FROM purchase_invoices i LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(i.ma_kh)
    WHERE i.status = 'confirmed' AND i.acc_event_id IS NULL
    ORDER BY i.confirmed_at ASC`);
  return rs.recordset.map((r) => ({
    module: 'PURCHASE_INVOICE',
    source_ref: String(r.id),
    code: r.last_post_error ? 'POSTING_FAILED' : 'NOT_YET_POSTED',
    severity: r.last_post_error ? 'high' : 'medium',
    description: r.last_post_error
      ? `Hóa đơn mua ${r.so_hd_ncc} tự động hạch toán thất bại: ${r.last_post_error}`
      : `Hóa đơn mua ${r.so_hd_ncc} đã xác nhận, đang chờ hạch toán.`,
    missing_data: r.last_post_error || null,
    suggested_action: r.last_post_error
      ? 'Sửa dữ liệu (TK/nhà cung cấp/kho/kỳ kế toán) rồi bấm "Thử lại hạch toán".'
      : 'Bấm "Thử lại hạch toán" hoặc chờ tự động xử lý theo lịch.',
    source_link: 'ap-invoice',
    detail: { so_hd_ncc: r.so_hd_ncc, ngay_hd: r.ngay_hd, ma_kh: r.ma_kh?.trim(), ten_kh: r.ten_kh, tong_tien: r.tong_tien },
    occurred_at: r.confirmed_at,
  }));
}

async function salesDiscountExceptions(pool) {
  const rs = await pool.request().query(`
    SELECT d.id, d.so_ct, d.ngay_ct, d.tong_giam, d.last_post_error, d.confirmed_by, d.confirmed_at
    FROM sales_discounts d
    WHERE d.status = 'confirmed' AND d.acc_event_id IS NULL
    ORDER BY d.confirmed_at ASC`);
  return rs.recordset.map((r) => ({
    module: 'SALES_DISCOUNT',
    source_ref: String(r.id),
    code: r.last_post_error ? 'POSTING_FAILED' : 'NOT_YET_POSTED',
    severity: r.last_post_error ? 'high' : 'medium',
    description: r.last_post_error
      ? `Giảm giá hàng bán ${r.so_ct || '#' + r.id} tự động hạch toán thất bại: ${r.last_post_error}`
      : `Giảm giá hàng bán ${r.so_ct || '#' + r.id} đã xác nhận, đang chờ hạch toán.`,
    missing_data: r.last_post_error || null,
    suggested_action: r.last_post_error
      ? 'Sửa dữ liệu (TK/hóa đơn gốc/kỳ kế toán) rồi bấm "Thử lại hạch toán".'
      : 'Bấm "Thử lại hạch toán" hoặc chờ tự động xử lý theo lịch.',
    source_link: 'ar-discount',
    detail: { so_ct: r.so_ct, ngay_ct: r.ngay_ct, tong_giam: r.tong_giam },
    occurred_at: r.confirmed_at,
  }));
}

async function uncExceptions(pool) {
  const rs = await pool.request().input('days', sql.Int, STALE_UNC_DAYS).query(`
    SELECT id, so_unc, status, ngay_lap, so_tien_qd, beneficiary_name, updated_at, created_at
    FROM bank_payment_orders
    WHERE status IN ('pending','approved','sent')
      AND DATEDIFF(day, COALESCE(updated_at, created_at), GETDATE()) >= @days
    ORDER BY created_at ASC`);
  return rs.recordset.map((r) => ({
    module: 'BANK_UNC',
    source_ref: String(r.id),
    code: 'UNC_STALE_PENDING',
    severity: 'medium',
    description: `UNC ${r.so_unc} (${r.beneficiary_name}) đang "${r.status}" quá ${STALE_UNC_DAYS} ngày chưa xử lý tiếp.`,
    missing_data: null,
    suggested_action: 'Kiểm tra và tiếp tục quy trình duyệt/gửi ngân hàng, hoặc hủy nếu không còn hiệu lực.',
    source_link: 'bank-transfer-order',
    detail: { so_unc: r.so_unc, status: r.status, so_tien_qd: r.so_tien_qd },
    occurred_at: r.created_at,
  }));
}

async function bankReconExceptions(pool) {
  const rs = await pool.request().query(`
    SELECT l.id, l.txn_date, l.ref_no, l.description, l.debit, l.credit, b.bank_name, b.account_no
    FROM bank_statement_lines l
    JOIN bank_statements s ON s.id = l.stmt_id
    JOIN dm_bank_accounts b ON b.id = s.bank_account_id
    WHERE l.recon_status = 'unmatched'
    ORDER BY l.txn_date ASC`);
  return rs.recordset.map((r) => ({
    module: 'BANK_RECON',
    source_ref: String(r.id),
    code: 'BANK_LINE_UNMATCHED',
    severity: 'low',
    description: `Dòng sao kê ${r.bank_name} (${(r.account_no || '').trim()}) ngày ${new Date(r.txn_date).toLocaleDateString('vi-VN')} chưa khớp chứng từ.`,
    missing_data: null,
    suggested_action: 'Vào "Đối chiếu sao kê" để gợi ý khớp hoặc khớp thủ công.',
    source_link: 'bank-reconcile',
    detail: { ref_no: r.ref_no, description: r.description, debit: r.debit, credit: r.credit },
    occurred_at: r.txn_date,
  }));
}

const VOUCHER_MENU_ID = { PK1: 'jv', PT1: 'cash-receipt', PC1: 'cash-payment', BC1: 'bank-credit', BN1: 'bank-debit' };

async function draftVoucherExceptions(pool) {
  const out = [];
  for (const maCt of VOUCHER_TYPES) {
    const table = getHeaderTableName(maCt);
    const rs = await pool.request().input('days', sql.Int, STALE_VOUCHER_DAYS).query(`
      SELECT stt_rec, so_ct, ngay_ct, t_tien, dien_giai, date0
      FROM ${table}
      WHERE status = '0' AND DATEDIFF(day, COALESCE(date0, ngay_ct), GETDATE()) >= @days
      ORDER BY ngay_ct ASC`);
    for (const r of rs.recordset) {
      out.push({
        module: 'VOUCHER',
        source_ref: String(r.stt_rec).trim(),
        code: 'VOUCHER_STALE_DRAFT',
        severity: 'medium',
        description: `Chứng từ ${maCt} ${(r.so_ct || '').toString().trim()} còn nháp quá ${STALE_VOUCHER_DAYS} ngày, chưa ghi sổ.`,
        missing_data: null,
        suggested_action: 'Kiểm tra và ghi sổ, hoặc xóa nếu chứng từ không còn hiệu lực.',
        source_link: VOUCHER_MENU_ID[maCt],
        detail: { ma_ct: maCt, so_ct: r.so_ct, ngay_ct: r.ngay_ct, t_tien: r.t_tien, dien_giai: r.dien_giai },
        occurred_at: r.date0 || r.ngay_ct,
      });
    }
  }
  return out;
}

/**
 * DB-DATE-NULL-T01: chứng từ đã ghi sổ nhưng ngay_ct NULL — "biến mất" khỏi mọi
 * báo cáo lọc theo ngày. Chỉ cảnh báo (Phương án C), KHÔNG tự suy đoán/sửa ngày —
 * xem docs/project-audit/DB-DATE-NULL-T01.md.
 */
async function nullDateVoucherExceptions(pool) {
  const rs = await pool.request().query(`
    SELECT stt_rec, ma_ct, COUNT(*) AS line_count,
      SUM(ps_no) AS total_no, MAX(dien_giai) AS dien_giai
    FROM ct00 WHERE ngay_ct IS NULL AND status = '2'
    GROUP BY stt_rec, ma_ct
    ORDER BY stt_rec`);
  return rs.recordset.map((r) => ({
    module: 'VOUCHER_DATE_NULL',
    source_ref: r.stt_rec.trim(),
    code: 'NGAY_CT_NULL',
    severity: 'high',
    description: `Chứng từ ${r.ma_ct.trim()} ${r.stt_rec.trim()} đã ghi sổ (${fmtVnd(r.total_no)} đ) nhưng không có ngày chứng từ — không xuất hiện trong Sổ Nhật ký chung/CĐPS/BCTC theo kỳ.`,
    missing_data: 'ngay_ct',
    suggested_action: 'Xem docs/project-audit/DB-DATE-NULL-T01.md — xác nhận ngày đúng qua chứng từ nguồn/hợp đồng trước khi backfill (không tự suy đoán).',
    source_link: null,
    detail: { ma_ct: r.ma_ct.trim(), line_count: r.line_count, total_no: r.total_no, dien_giai: r.dien_giai },
    occurred_at: null,
  }));
}
function fmtVnd(n) { return Math.round(parseFloat(n || 0)).toLocaleString('vi-VN'); }

/** Tổng hợp toàn bộ ngoại lệ, sắp theo mức độ nghiêm trọng rồi thời gian phát sinh. */
export async function listExceptions({ module = null, severity = null, page = 1, limit = 50 } = {}) {
  const pool = await poolPromise;
  const [sales, purchases, discounts, unc, recon, vouchers, nullDates] = await Promise.all([
    salesInvoiceExceptions(pool), purchaseInvoiceExceptions(pool), salesDiscountExceptions(pool),
    uncExceptions(pool), bankReconExceptions(pool), draftVoucherExceptions(pool), nullDateVoucherExceptions(pool),
  ]);
  let all = [...sales, ...purchases, ...discounts, ...unc, ...recon, ...vouchers, ...nullDates];
  if (module) all = all.filter((e) => e.module === module);
  if (severity) all = all.filter((e) => e.severity === severity);

  const severityRank = { high: 0, medium: 1, low: 2 };
  all.sort((a, b) => (severityRank[a.severity] - severityRank[b.severity])
    || (new Date(a.occurred_at) - new Date(b.occurred_at)));

  const total = all.length;
  const offset = (Math.max(1, page) - 1) * limit;
  const items = all.slice(offset, offset + limit);
  const summary = {
    total,
    by_module: Object.fromEntries(['SALES_INVOICE', 'PURCHASE_INVOICE', 'SALES_DISCOUNT', 'BANK_UNC', 'BANK_RECON', 'VOUCHER', 'VOUCHER_DATE_NULL'].map((m) => [m, all.filter((e) => e.module === m).length])),
    by_severity: Object.fromEntries(['high', 'medium', 'low'].map((s) => [s, all.filter((e) => e.severity === s).length])),
  };
  return { items, total, page, limit, summary };
}
