/**
 * arApAgingService.js — Tuổi nợ AR (TK 131) / AP (TK 331) và Dự phòng phải thu khó đòi
 *
 * Không có dữ liệu "hạn thanh toán" đáng tin cậy trong hệ thống (dmkh.han_tt toàn 0,
 * purchase_invoices.han_tt chưa từng được nhập — xác nhận 2026-07-10). Tuổi nợ tính từ
 * NGÀY PHÁT SINH (ngay_ct) của khoản nợ gốc, khớp theo phương pháp FIFO trên ct00: phát
 * sinh làm tăng nợ (Nợ 131 / Có 331) cũ nhất bị "trừ dần" bởi phát sinh đối ứng theo đúng
 * thứ tự thời gian — phần còn lại là nợ mở, tuổi = ngày báo cáo trừ ngày phát sinh gốc.
 *
 * Bậc tuổi nợ theo TT48/2019/TT-BTC (xác nhận với người phụ trách 2026-07-10), tỷ lệ trích
 * lập đọc từ company_settings.ar_provision_brackets — KHÔNG hardcode trong JS.
 */
import { sql, poolPromise } from '../config/db.js';

// Cấu trúc bậc tuổi nợ cố định theo định nghĩa TT48 (không đổi theo cấu hình) — chỉ TỶ LỆ
// trích lập (rate) mới đọc từ company_settings, có fallback nếu thiếu cấu hình.
const DEFAULT_BUCKETS = [
  { key: 'under_6m', label: 'Dưới 6 tháng', minDays: 0, maxDays: 179, rate: 0 },
  { key: '6m_1y', label: '6 tháng - dưới 1 năm', minDays: 180, maxDays: 364, rate: 0.30 },
  { key: '1y_2y', label: '1 năm - dưới 2 năm', minDays: 365, maxDays: 729, rate: 0.50 },
  { key: '2y_3y', label: '2 năm - dưới 3 năm', minDays: 730, maxDays: 1094, rate: 0.70 },
  { key: 'over_3y', label: 'Từ 3 năm trở lên', minDays: 1095, maxDays: null, rate: 1.00 },
];

export async function loadProvisionBrackets(pool) {
  const rs = await pool.request()
    .query("SELECT setting_value FROM company_settings WHERE setting_key = 'ar_provision_brackets'");
  if (!rs.recordset.length) return DEFAULT_BUCKETS;
  try {
    const configured = JSON.parse(rs.recordset[0].setting_value);
    // Kế thừa label từ DEFAULT_BUCKETS theo key, chỉ lấy rate từ cấu hình — cấu trúc bậc
    // (minDays/maxDays) là định nghĩa TT48 cố định, không đổi theo config.
    return DEFAULT_BUCKETS.map((b) => {
      const cfg = configured.find((c) => c.key === b.key);
      return cfg ? { ...b, rate: cfg.rate } : b;
    });
  } catch (_) {
    return DEFAULT_BUCKETS; // fallback có kiểm soát nếu setting_value hỏng, không crash
  }
}

function bucketFor(buckets, days) {
  return buckets.find((b) => days >= b.minDays && (b.maxDays === null || days <= b.maxDays))
    || buckets[buckets.length - 1];
}

/**
 * Tính tuổi nợ theo từng đối tác cho TK 131 (phải thu) hoặc 331 (phải trả).
 * @param {object} opts { tk: '131'|'331', ma_kh, ma_dvcs, asOfDate }
 */
export async function computeAging({ tk, ma_kh, ma_dvcs, asOfDate } = {}) {
  const tkPrefix = String(tk || '').substring(0, 3);
  if (!['131', '331'].includes(tkPrefix)) throw new Error('tk phải là 131 hoặc 331');
  const asOf = asOfDate ? new Date(asOfDate) : new Date();
  const pool = await poolPromise;
  const buckets = await loadProvisionBrackets(pool);

  // ct00 là bảng HEAP (không có clustered index, xác nhận qua sys.indexes) — (stt_rec,
  // stt_rec0) KHÔNG duy nhất tuyệt đối (đã xác nhận có dòng trùng cả 2 cột, cùng dạng lỗi
  // ACC-PAGINATION-TIEBREAK-T01), khiến kết quả FIFO không ổn định giữa các lần gọi nếu
  // không có tie-breaker duy nhất. Cột `id` (numeric) là duy nhất tuyệt đối toàn bảng — thêm
  // làm tie-breaker cuối cùng để đảm bảo thứ tự khớp FIFO luôn ổn định, tái lập được.
  const rs = await pool.request()
    .input('tkPrefix', sql.VarChar, tkPrefix + '%')
    .input('ma_kh', sql.VarChar, ma_kh || null)
    .input('branch', sql.VarChar, ma_dvcs || null)
    .input('asOf', sql.DateTime, asOf)
    .query(`
      SELECT RTRIM(ma_kh) AS ma_kh, ngay_ct, ps_no, ps_co, RTRIM(stt_rec) AS stt_rec, stt_rec0, id
      FROM ct00
      WHERE tk LIKE @tkPrefix
        AND status = '2'
        AND ngay_ct <= @asOf
        AND ma_kh IS NOT NULL AND RTRIM(ma_kh) <> ''
        AND (@ma_kh IS NULL OR RTRIM(ma_kh) = @ma_kh)
        AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)
      ORDER BY RTRIM(ma_kh), ngay_ct, stt_rec, stt_rec0, id
    `);

  // TK 131: Nợ = phát sinh tăng nợ phải thu; Có = thu tiền (giảm nợ).
  // TK 331: Có = phát sinh tăng nợ phải trả; Nợ = trả tiền (giảm nợ).
  const increaseField = tkPrefix === '131' ? 'ps_no' : 'ps_co';
  const decreaseField = tkPrefix === '131' ? 'ps_co' : 'ps_no';

  const byPartner = new Map();
  for (const row of rs.recordset) {
    if (!byPartner.has(row.ma_kh)) byPartner.set(row.ma_kh, []);
    byPartner.get(row.ma_kh).push(row);
  }

  const partners = [];
  for (const [partnerCode, rows] of byPartner) {
    const openLots = []; // { date, remaining }
    for (const row of rows) {
      const increase = parseFloat(row[increaseField] || 0);
      const decrease = parseFloat(row[decreaseField] || 0);
      if (increase > 0) openLots.push({ date: row.ngay_ct, remaining: increase });
      if (decrease > 0) {
        let toConsume = decrease;
        for (const lot of openLots) {
          if (toConsume <= 0.005) break;
          const consume = Math.min(lot.remaining, toConsume);
          lot.remaining -= consume;
          toConsume -= consume;
        }
        // Phần dư sau khi trừ hết các lot mở (khách ứng trước/trả thừa) không phải nợ quá
        // hạn — bỏ qua, không tạo lot âm.
      }
    }

    const bucketTotals = {};
    for (const b of buckets) bucketTotals[b.key] = 0;
    let total = 0;
    for (const lot of openLots) {
      if (lot.remaining <= 0.005) continue;
      const days = Math.floor((asOf - new Date(lot.date)) / 86400000);
      const bucket = bucketFor(buckets, days);
      bucketTotals[bucket.key] += lot.remaining;
      total += lot.remaining;
    }
    if (total > 0.005) partners.push({ ma_kh: partnerCode, total, buckets: bucketTotals });
  }

  partners.sort((a, b) => b.total - a.total);

  const grandTotal = { total: 0, buckets: {} };
  for (const b of buckets) grandTotal.buckets[b.key] = 0;
  for (const p of partners) {
    grandTotal.total += p.total;
    for (const b of buckets) grandTotal.buckets[b.key] += p.buckets[b.key];
  }

  return {
    tk: tkPrefix,
    asOfDate: asOf,
    buckets: buckets.map((b) => ({ key: b.key, label: b.label, rate: b.rate })),
    partners,
    grandTotal,
  };
}

/** Tổng dự phòng CẦN trích theo tuổi nợ TK 131 hiện tại (không áp dụng TK 331). */
export function computeRequiredProvision(aging131) {
  let required = 0;
  for (const b of aging131.buckets) {
    required += (aging131.grandTotal.buckets[b.key] || 0) * b.rate;
  }
  return Math.round(required);
}
