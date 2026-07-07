/**
 * bankReconController.js -- Bank Reconciliation (BK-RECON-T01)
 * Doi chieu dong sao ke voi chung tu ke toan.
 *
 * GET    /api/v1/bank/recon/suggest    -- suggestMatches
 * POST   /api/v1/bank/recon/link       -- createReconLink
 * DELETE /api/v1/bank/recon/link/:id   -- deleteReconLink
 * GET    /api/v1/bank/recon/report     -- getReconReport
 *
 * Phu thuoc: migrations 014 + 015 da chay.
 */
import { sql, poolPromise } from '../config/db.js';

const ok  = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, msg, code = 400) => res.status(code).json({ success: false, error: { code: 'RECON_ERR', message: msg } });
const srv = (res, err) => { console.error('bankReconController error:', err); return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } }); };

/**
 * GET /api/v1/bank/recon/suggest?stmt_line_id=X
 * Tim cac chung tu BC1/BN1 va UNC co so tien ±5% va ngay ±3 ngay voi dong sao ke.
 */
export async function suggestMatches(req, res) {
  const lineId = parseInt(req.query.stmt_line_id, 10);
  if (!lineId || isNaN(lineId)) return bad(res, 'Thieu stmt_line_id hop le.');

  try {
    const pool = await poolPromise;

    // Lay thong tin dong sao ke
    const lineRs = await pool.request().input('id', sql.Int, lineId)
      .query(`SELECT l.*, s.currency FROM bank_statement_lines l
              JOIN bank_statements s ON s.id = l.stmt_id
              WHERE l.id = @id`);
    if (!lineRs.recordset.length) return bad(res, 'Khong tim thay dong sao ke #' + lineId, 404);
    const line = lineRs.recordset[0];

    // So tien can tim: debit > 0 thi tim BC1 (nhan tien), credit > 0 thi tim BN1/UNC (tra tien)
    const amount = parseFloat(line.debit > 0 ? line.debit : line.credit);
    const minAmt = amount * 0.95;
    const maxAmt = amount * 1.05;
    const txnDate = new Date(line.txn_date);
    const fromDate = new Date(txnDate); fromDate.setDate(fromDate.getDate() - 3);
    const toDate   = new Date(txnDate); toDate.setDate(toDate.getDate() + 3);
    // BK-RECON-T01 (2026-07-07): SQL Server không cho phép cộng/trừ trực tiếp 2
    // tham số kiểu `date` (lỗi "Operand data type date is invalid for subtract
    // operator" — xác nhận thật khi gọi API lần đầu). Tính điểm giữa khoảng ngày
    // ở JS, truyền vào như 1 tham số riêng thay vì tính trong SQL.
    const midDate = txnDate;

    const suggestions = [];

    // Tim trong acc_events (BC1 / BN1)
    const maCt = line.debit > 0 ? 'BC1' : 'BN1';
    const evRs = await pool.request()
      .input('maCt',    sql.VarChar,    maCt)
      .input('minAmt',  sql.Numeric(19,4), minAmt)
      .input('maxAmt',  sql.Numeric(19,4), maxAmt)
      .input('fromDt',  sql.Date,       fromDate)
      .input('toDt',    sql.Date,       toDate)
      .input('midDt',   sql.Date,       midDate)
      .query(`SELECT TOP 10 e.id AS event_id, e.stt_rec, e.ma_ct, e.ngay_ct,
                     e.total_amount, e.dien_giai, e.ma_dvcs, e.status
              FROM acc_events e
              WHERE e.ma_ct = @maCt AND e.status = '2'
                AND e.total_amount BETWEEN @minAmt AND @maxAmt
                AND e.ngay_ct BETWEEN @fromDt AND @toDt
                AND NOT EXISTS (
                  SELECT 1 FROM bank_recon_links r WHERE r.stt_rec = e.stt_rec
                )
              ORDER BY ABS(DATEDIFF(day, e.ngay_ct, @midDt)), e.id DESC`);
    evRs.recordset.forEach(r => suggestions.push({ type: 'voucher', ma_ct: r.ma_ct, ...r }));

    // Tim trong bank_payment_orders (UNC -- tra tien)
    if (line.credit > 0) {
      const uncRs = await pool.request()
        .input('minAmt', sql.Numeric(19,4), minAmt)
        .input('maxAmt', sql.Numeric(19,4), maxAmt)
        .input('fromDt', sql.Date,          fromDate)
        .input('toDt',   sql.Date,          toDate)
        .input('midDt',  sql.Date,          midDate)
        .query(`SELECT TOP 10 o.id, o.so_unc, o.ngay_ct, o.so_tien, o.ma_nt,
                       o.beneficiary_name, o.noi_dung, o.status
                FROM bank_payment_orders o
                WHERE o.status IN ('paid','posted')
                  AND o.so_tien BETWEEN @minAmt AND @maxAmt
                  AND o.ngay_ct BETWEEN @fromDt AND @toDt
                  AND NOT EXISTS (
                    SELECT 1 FROM bank_recon_links r WHERE r.unc_id = o.id
                  )
                ORDER BY ABS(DATEDIFF(day, o.ngay_ct, @midDt)), o.id DESC`);
      uncRs.recordset.forEach(r => suggestions.push({ type: 'unc', ...r }));
    }

    return ok(res, { line, amount, suggestions });
  } catch (err) { return srv(res, err); }
}

/**
 * POST /api/v1/bank/recon/link
 * Body: { stmt_line_id, stt_rec?, unc_id?, voucher_type?, match_amount, match_note?, match_type? }
 */
export async function createReconLink(req, res) {
  const { stmt_line_id, stt_rec, unc_id, voucher_type, match_amount, match_note, match_type = 'manual' } = req.body;
  if (!stmt_line_id) return bad(res, 'Thieu stmt_line_id.');
  if (!match_amount || parseFloat(match_amount) <= 0) return bad(res, 'match_amount phai > 0.');
  if (!stt_rec && !unc_id) return bad(res, 'Phai co it nhat stt_rec hoac unc_id.');

  try {
    const pool = await poolPromise;
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const ins = await new sql.Request(tx)
        .input('lid',   sql.Int,           parseInt(stmt_line_id, 10))
        .input('vt',    sql.VarChar(10),   voucher_type || null)
        .input('stt',   sql.VarChar(20),   stt_rec || null)
        .input('uid',   sql.Int,           unc_id ? parseInt(unc_id, 10) : null)
        .input('mt',    sql.VarChar(20),   match_type)
        .input('amt',   sql.Numeric(19,4), parseFloat(match_amount))
        .input('note',  sql.NVarChar(255), match_note || null)
        .input('by',    sql.VarChar(64),   req.user?.username || null)
        .query(`INSERT INTO bank_recon_links
                  (stmt_line_id, voucher_type, stt_rec, unc_id, match_type, match_amount, match_note, matched_by)
                OUTPUT INSERTED.id
                VALUES (@lid, @vt, @stt, @uid, @mt, @amt, @note, @by)`);
      const linkId = ins.recordset[0].id;

      // Tinh tong so tien da doi chieu vs so tien dong sao ke
      const lineSumRs = await new sql.Request(tx).input('lid', sql.Int, parseInt(stmt_line_id, 10))
        .query(`SELECT l.debit, l.credit,
                       ISNULL((SELECT SUM(r.match_amount) FROM bank_recon_links r WHERE r.stmt_line_id = l.id), 0) AS linked_amt
                FROM bank_statement_lines l WHERE l.id = @lid`);
      const row = lineSumRs.recordset[0];
      const lineAmt    = parseFloat(row.debit > 0 ? row.debit : row.credit);
      const linkedAmt  = parseFloat(row.linked_amt);
      const newStatus  = linkedAmt >= lineAmt * 0.999 ? 'matched' : 'partial';

      await new sql.Request(tx).input('lid', sql.Int, parseInt(stmt_line_id, 10)).input('st', sql.VarChar, newStatus)
        .query(`UPDATE bank_statement_lines SET recon_status = @st WHERE id = @lid`);

      await tx.commit();
      return ok(res, { link_id: linkId, stmt_line_id: parseInt(stmt_line_id, 10), recon_status: newStatus }, 201);
    } catch (e) { await tx.rollback(); throw e; }
  } catch (err) { return srv(res, err); }
}

/**
 * DELETE /api/v1/bank/recon/link/:id
 * Xoa link doi chieu, reset recon_status ve unmatched.
 */
export async function deleteReconLink(req, res) {
  const linkId = parseInt(req.params.id, 10);
  if (!linkId) return bad(res, 'Thieu link id.');

  try {
    const pool = await poolPromise;
    const lnk = await pool.request().input('id', sql.Int, linkId)
      .query(`SELECT id, stmt_line_id FROM bank_recon_links WHERE id = @id`);
    if (!lnk.recordset.length) return bad(res, 'Khong tim thay link #' + linkId, 404);
    const lineId = lnk.recordset[0].stmt_line_id;

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx).input('id', sql.Int, linkId)
        .query(`DELETE FROM bank_recon_links WHERE id = @id`);

      // Reset status neu khong con link nao
      const cntRs = await new sql.Request(tx).input('lid', sql.Int, lineId)
        .query(`SELECT COUNT(*) AS c FROM bank_recon_links WHERE stmt_line_id = @lid`);
      const newStatus = cntRs.recordset[0].c === 0 ? 'unmatched' : 'partial';
      await new sql.Request(tx).input('lid', sql.Int, lineId).input('st', sql.VarChar, newStatus)
        .query(`UPDATE bank_statement_lines SET recon_status = @st WHERE id = @lid`);

      await tx.commit();
      return ok(res, { deleted: linkId, stmt_line_id: lineId, recon_status: newStatus });
    } catch (e) { await tx.rollback(); throw e; }
  } catch (err) { return srv(res, err); }
}

/**
 * GET /api/v1/bank/recon/report?stmt_id=X
 * Bao cao tong ket doi chieu cho 1 sao ke.
 */
export async function getReconReport(req, res) {
  const stmtId = parseInt(req.query.stmt_id, 10);
  if (!stmtId || isNaN(stmtId)) return bad(res, 'Thieu stmt_id hop le.');

  try {
    const pool = await poolPromise;
    const hdr = await pool.request().input('id', sql.Int, stmtId)
      .query(`SELECT s.*, b.bank_name, RTRIM(b.tk) AS tk FROM bank_statements s
              JOIN dm_bank_accounts b ON b.id = s.bank_account_id WHERE s.id = @id`);
    if (!hdr.recordset.length) return bad(res, 'Khong tim thay sao ke #' + stmtId, 404);

    const stats = await pool.request().input('id', sql.Int, stmtId)
      .query(`SELECT
                COUNT(*) AS total_lines,
                SUM(CASE WHEN recon_status = 'matched'   THEN 1 ELSE 0 END) AS matched_count,
                SUM(CASE WHEN recon_status = 'partial'   THEN 1 ELSE 0 END) AS partial_count,
                SUM(CASE WHEN recon_status = 'unmatched' THEN 1 ELSE 0 END) AS unmatched_count,
                SUM(CASE WHEN recon_status = 'excluded'  THEN 1 ELSE 0 END) AS excluded_count,
                SUM(debit)  AS total_debit,
                SUM(credit) AS total_credit,
                SUM(CASE WHEN recon_status = 'matched'   THEN debit + credit ELSE 0 END) AS matched_amount,
                SUM(CASE WHEN recon_status = 'unmatched' THEN debit + credit ELSE 0 END) AS unmatched_amount
              FROM bank_statement_lines WHERE stmt_id = @id`);

    return ok(res, { stmt: hdr.recordset[0], ...stats.recordset[0] });
  } catch (err) { return srv(res, err); }
}
