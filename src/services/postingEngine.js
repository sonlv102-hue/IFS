import { sql, poolPromise } from '../config/db.js';

/**
 * Accounting Posting Engine tập trung (IFRS.docx chương 6).
 * Mọi phân hệ (TSCĐ, CCDC, Lương, BHXH...) sinh bút toán qua đây, không tự ghi ct00.
 * Luồng: sự kiện kế toán -> kiểm tra posting_rules -> kiểm tra cân đối + TK chi tiết
 *        -> ghi ct00 (cặp dòng Nợ/Có, cùng chuẩn với VoucherService) -> lưu acc_events.
 */

// stt_rec = ma_ct + YYMM + 4 số thứ tự. ma_ct vốn luôn đúng 3 ký tự (PK1, HD1...) nên
// trước đây cắt cứng slice(7) (3+2+2). Từ 2026-07-08 (migration 020) ma_ct có thể dài
// hơn 3 ký tự (HDM1, GB1, CM1...) — PHẢI cắt theo đúng prefix.length, không hardcode 7,
// nếu không sẽ đọc sai số thứ tự cho mọi ma_ct không đúng 3 ký tự.
async function nextSttRec(maCt, ngayCt, transaction) {
  const d = new Date(ngayCt);
  const prefix = `${maCt}${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rs = await new sql.Request(transaction)
    .input('prefix', sql.VarChar, prefix + '%')
    .query('SELECT MAX(stt_rec) AS mx FROM acc_events WHERE stt_rec LIKE @prefix');
  const last = rs.recordset[0].mx;
  const seq = last ? parseInt(last.trim().slice(prefix.length), 10) + 1 : 1;
  return prefix + String(seq).padStart(4, '0');
}

async function loadRule(eventCode, ngayCt, transaction) {
  const rs = await new sql.Request(transaction)
    .input('code', sql.VarChar, eventCode)
    .input('d', sql.Date, ngayCt)
    .query(`SELECT TOP 1 * FROM posting_rules
            WHERE event_code = @code AND status = '1'
              AND effective_from <= @d AND (effective_to IS NULL OR effective_to >= @d)
            ORDER BY effective_from DESC`);
  if (!rs.recordset.length) {
    throw new Error(`Không có posting rule hiệu lực cho sự kiện ${eventCode}`);
  }
  return rs.recordset[0];
}

function matchPrefix(tk, prefixCsv) {
  return prefixCsv.split(',').some((p) => tk.startsWith(p.trim()));
}

// Nguồn kiểm tra tài khoản dùng chung cho toàn hệ thống (IFS-TT99-ACCOUNT-FOUNDATION-T01) —
// mọi service kiểm tra "có phải TK chi tiết được hạch toán không" phải gọi qua đây, không tự
// viết lại truy vấn LIKE-prefix riêng. Ưu tiên đọc cột is_posting_account (đã backfill ở
// migration 030); nếu vì lý do gì đó giá trị NULL (dữ liệu mới thêm ngoài quy trình migration,
// chưa kịp backfill) thì fallback tính trực tiếp bằng LIKE-prefix — không throw lỗi hệ thống.
// executor: pool hoặc transaction (cả hai đều có .request() trong mssql).
export async function checkPostingAccount(executor, tk) {
  const rs = await executor.request()
    .input('tk', sql.VarChar, tk)
    .query(`SELECT
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) = @tk)                                AS found,
              (SELECT TOP 1 is_posting_account FROM dmtk WHERE RTRIM(tk) = @tk)                 AS is_posting_col,
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) <> @tk AND RTRIM(tk) LIKE @tk + '%')   AS children,
              (SELECT TOP 1 ISNULL(RTRIM(status), '1') FROM dmtk WHERE RTRIM(tk) = @tk)         AS tk_status`);
  const row = rs.recordset[0];
  const isPosting = row.is_posting_col !== null && row.is_posting_col !== undefined
    ? !!row.is_posting_col
    : row.children === 0;
  return { found: row.found > 0, isPosting, status: row.tk_status };
}

export async function validateDetailAccount(tk, transaction) {
  // TK hợp lệ để ghi sổ:
  //   1. Phải tồn tại trong dmtk.
  //   2. Không được là TK tổng hợp (có TK con).
  //   3. Không được ở trạng thái ngừng sử dụng (status = '0').
  const { found, isPosting, status } = await checkPostingAccount(transaction, tk);
  if (!found) {
    throw new Error(`Tài khoản '${tk}' không tồn tại trong hệ thống tài khoản`);
  }
  if (!isPosting) {
    throw new Error(`Tài khoản '${tk}' là tài khoản tổng hợp (có TK con) — phải hạch toán vào tài khoản chi tiết`);
  }
  if (status === '0') {
    throw new Error(`Tài khoản '${tk}' đã ngừng sử dụng (status = 0) — không được hạch toán`);
  }
}

export class PostingEngine {
  /**
   * Ghi một sự kiện kế toán vào sổ cái.
   * @param {object} ev { eventCode, sourceModule, sourceRef, maCt, ngayCt, soCt,
   *                      dienGiai, maDvcs, userId,
   *                      lines: [{ tk_no, tk_co, amount, ma_kh, dien_giai }] }
   * @param {object} transaction transaction đang mở (bắt buộc — nghiệp vụ nguồn cùng giao dịch)
   * @returns {object} { sttRec, eventId, totalAmount }
   */
  static async postEvent(ev, transaction) {
    if (!ev.lines || !ev.lines.length) throw new Error('Sự kiện kế toán không có dòng bút toán');

    const rule = await loadRule(ev.eventCode, ev.ngayCt, transaction);
    const maDvcs = (ev.maDvcs && String(ev.maDvcs).trim()) || 'CTY';
    let total = 0;

    // Kiểm tra từng dòng theo rule + hệ thống tài khoản
    const seen = new Set();
    for (const l of ev.lines) {
      const amount = Math.round(parseFloat(l.amount) * 100) / 100;
      if (!(amount > 0)) throw new Error('Số tiền dòng bút toán phải > 0');
      if (!matchPrefix(l.tk_no, rule.dr_prefixes)) {
        throw new Error(`TK Nợ ${l.tk_no} không hợp lệ cho sự kiện ${ev.eventCode} (cho phép: ${rule.dr_prefixes})`);
      }
      if (!matchPrefix(l.tk_co, rule.cr_prefixes)) {
        throw new Error(`TK Có ${l.tk_co} không hợp lệ cho sự kiện ${ev.eventCode} (cho phép: ${rule.cr_prefixes})`);
      }
      for (const tk of [l.tk_no, l.tk_co]) {
        if (!seen.has(tk)) { await validateDetailAccount(tk, transaction); seen.add(tk); }
      }
      total += amount;
    }
    total = Math.round(total * 100) / 100;

    const sttRec = await nextSttRec(ev.maCt, ev.ngayCt, transaction);
    const soCt = ev.soCt || sttRec;

    // Lưu sự kiện trước để giữ chỗ stt_rec (UNIQUE chống trùng khi chạy song song)
    const evRs = await new sql.Request(transaction)
      .input('event_code', sql.VarChar, ev.eventCode)
      .input('source_module', sql.VarChar, ev.sourceModule)
      .input('source_ref', sql.VarChar, String(ev.sourceRef))
      .input('stt_rec', sql.VarChar, sttRec)
      .input('ma_ct', sql.VarChar, ev.maCt)
      .input('ngay_ct', sql.Date, ev.ngayCt)
      .input('ma_dvcs', sql.VarChar, maDvcs)
      .input('dien_giai', sql.NVarChar, ev.dienGiai || '')
      .input('total_amount', sql.Numeric(19, 4), total)
      .input('created_by', sql.VarChar, ev.username || null)
      .query(`INSERT INTO acc_events (event_code, source_module, source_ref, stt_rec, ma_ct,
                ngay_ct, ma_dvcs, dien_giai, total_amount, status, created_by)
              OUTPUT INSERTED.id
              VALUES (@event_code, @source_module, @source_ref, @stt_rec, @ma_ct,
                @ngay_ct, @ma_dvcs, @dien_giai, @total_amount, '2', @created_by)`);
    const eventId = evRs.recordset[0].id;

    // Ghi cặp dòng Nợ/Có vào ct00 — cùng quy ước với VoucherService.postVoucher
    let stt0 = 0;
    for (const l of ev.lines) {
      stt0 += 1;
      const sttRec0 = String(stt0).padStart(4, '0');
      const amount = Math.round(parseFloat(l.amount) * 100) / 100;
      const dienGiai = l.dien_giai || ev.dienGiai || '';
      const maKh = l.ma_kh || '';
      for (const side of ['no', 'co']) {
        await new sql.Request(transaction)
          .input('stt_rec', sql.VarChar, sttRec)
          .input('stt_rec0', sql.VarChar, sttRec0)
          .input('ma_ct', sql.VarChar, ev.maCt)
          .input('ngay_ct', sql.DateTime, ev.ngayCt)
          .input('so_ct', sql.NVarChar, soCt)
          .input('dien_giai', sql.NVarChar, dienGiai)
          .input('tk', sql.VarChar, side === 'no' ? l.tk_no : l.tk_co)
          .input('tk_du', sql.VarChar, side === 'no' ? l.tk_co : l.tk_no)
          .input('ps_no', sql.Numeric(19, 4), side === 'no' ? amount : 0)
          .input('ps_co', sql.Numeric(19, 4), side === 'no' ? 0 : amount)
          .input('ma_kh', sql.VarChar, maKh)
          .input('user_id', sql.Int, 1)
          .input('ma_dvcs', sql.VarChar, maDvcs)
          .query(`INSERT INTO ct00 (stt_rec, stt_rec0, ma_ct, ngay_ct, ngay_lct, so_ct, dien_giai,
                    tk, tk_du, ps_no, ps_co, ma_kh, status, user_id, ma_dvcs, date0, date)
                  VALUES (@stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @ngay_ct, @so_ct, @dien_giai,
                    @tk, @tk_du, @ps_no, @ps_co, @ma_kh, '2', @user_id, @ma_dvcs, GETDATE(), GETDATE())`);
      }
    }

    return { sttRec, eventId, totalAmount: total };
  }

  /**
   * Hoàn tác một sự kiện: xóa dòng ct00 (trigger tự backup sang ct00history), đánh dấu event.
   */
  static async reverseEvent(eventId, username, transaction, reason) {
    const rs = await new sql.Request(transaction)
      .input('id', sql.Int, eventId)
      .query("SELECT id, stt_rec, status FROM acc_events WHERE id = @id");
    if (!rs.recordset.length) throw new Error(`Không tìm thấy sự kiện kế toán #${eventId}`);
    if (rs.recordset[0].status !== '2') throw new Error(`Sự kiện #${eventId} đã được hoàn tác trước đó`);

    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, rs.recordset[0].stt_rec)
      .query('DELETE FROM ct00 WHERE stt_rec = @stt_rec');

    // Cùng cơ chế với VoucherService.unpostVoucher — ct00history vốn chỉ có HOST_NAME(),
    // gán unposted_by/unpost_reason thật ngay sau, trong cùng transaction.
    if (username) {
      await new sql.Request(transaction)
        .input('stt_rec', sql.VarChar, rs.recordset[0].stt_rec)
        .input('by', sql.VarChar, username)
        .input('reason', sql.NVarChar, reason || null)
        .query(`UPDATE ct00history SET unposted_by = @by, unpost_reason = @reason
                WHERE stt_rec = @stt_rec AND unposted_by IS NULL`);
    }

    await new sql.Request(transaction)
      .input('id', sql.Int, eventId)
      .input('uid', sql.VarChar, username || null)
      .query("UPDATE acc_events SET status = '0', reversed_by = @uid, reversed_at = GETDATE() WHERE id = @id");
  }
}

/**
 * Đối chiếu sổ phụ với sổ cái: tổng phát sinh ct00 theo ma_ct của phân hệ trong kỳ.
 */
export async function glTotalsByMaCt(maCt, fromDate, toDate) {
  const pool = await poolPromise;
  const rs = await pool.request()
    .input('ma_ct', sql.VarChar, maCt)
    .input('d1', sql.Date, fromDate)
    .input('d2', sql.Date, toDate)
    .query(`SELECT RTRIM(tk) AS tk, SUM(ps_no) AS ps_no, SUM(ps_co) AS ps_co
            FROM ct00 WHERE ma_ct = @ma_ct AND ngay_ct >= @d1 AND ngay_ct <= @d2
            GROUP BY RTRIM(tk)`);
  return rs.recordset;
}
