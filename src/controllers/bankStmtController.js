/**
 * bankStmtController.js -- Bank Statement Import (BK-STMT-T01)
 * Quan ly nhap va xem sao ke ngan hang.
 *
 * POST /api/v1/bank/statements/import     -- importBankStatement
 * GET  /api/v1/bank/statements            -- listBankStatements
 * GET  /api/v1/bank/statements/:id/lines  -- getBankStatementLines
 * POST /api/v1/bank/statements/:id/confirm -- confirmBankStatement
 *
 * Phu thuoc: migration 014_bank_stmt_up.sql da chay.
 */
import { sql, poolPromise } from '../config/db.js';

const ok  = (res, data, code = 200) => res.status(code).json({ success: true, data });
const bad = (res, msg, code = 400) => res.status(code).json({ success: false, error: { code: 'BANK_STMT_ERR', message: msg } });
const srv = (res, err) => { console.error('bankStmtController error:', err); return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } }); };

/**
 * POST /api/v1/bank/statements/import
 * Body: { bank_account_id, stmt_date_from, stmt_date_to, currency, opening_balance, closing_balance, import_note?,
 *         lines: [{txn_date, value_date?, description?, ref_no?, debit, credit, balance?}] }
 * Chong trung: neu line_hash da ton tai trong stmt nay -> skip (khong loi).
 */
export async function importBankStatement(req, res) {
  const { bank_account_id, stmt_date_from, stmt_date_to, currency = 'VND',
          opening_balance = 0, closing_balance = 0, import_note, lines = [], source_file } = req.body;

  if (!bank_account_id) return bad(res, 'Thieu bank_account_id.');
  if (!stmt_date_from || !stmt_date_to) return bad(res, 'Thieu stmt_date_from/to.');
  if (!Array.isArray(lines) || lines.length === 0) return bad(res, 'Khong co dong giao dich nao.');

  try {
    const pool = await poolPromise;
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      // Tinh tong debit / credit
      const totalDebit  = lines.reduce((s, l) => s + (parseFloat(l.debit  || 0)), 0);
      const totalCredit = lines.reduce((s, l) => s + (parseFloat(l.credit || 0)), 0);

      // Insert header
      const hdr = await new sql.Request(tx)
        .input('ba_id',   sql.Int,          parseInt(bank_account_id, 10))
        .input('df',      sql.Date,         stmt_date_from)
        .input('dt',      sql.Date,         stmt_date_to)
        .input('cur',     sql.Char(3),      currency)
        .input('ob',      sql.Numeric(19,4), parseFloat(opening_balance))
        .input('cb',      sql.Numeric(19,4), parseFloat(closing_balance))
        .input('td',      sql.Numeric(19,4), totalDebit)
        .input('tc',      sql.Numeric(19,4), totalCredit)
        .input('sf',      sql.NVarChar(255), source_file || null)
        .input('note',    sql.NVarChar(500), import_note || null)
        .input('by',      sql.VarChar(64),   req.user?.username || null)
        .query(`INSERT INTO bank_statements
                  (bank_account_id, stmt_date_from, stmt_date_to, currency,
                   opening_balance, closing_balance, total_debit, total_credit,
                   source_file, import_note, created_by)
                OUTPUT INSERTED.id
                VALUES (@ba_id, @df, @dt, @cur, @ob, @cb, @td, @tc, @sf, @note, @by)`);
      const stmtId = hdr.recordset[0].id;

      let inserted = 0, skipped = 0;
      for (const line of lines) {
        const txnDate = line.txn_date;
        const refNo   = line.ref_no   || null;
        const debit   = parseFloat(line.debit  || 0);
        const credit  = parseFloat(line.credit || 0);
        const balance = line.balance != null ? parseFloat(line.balance) : null;
        const desc    = line.description || null;
        const valDate = line.value_date  || null;

        // Tinh hash truoc de kiem tra trung
        const hashQ = await new sql.Request(tx)
          .input('sid',    sql.Int,           stmtId)
          .input('td',     sql.Date,          txnDate)
          .input('rn',     sql.NVarChar(100), refNo)
          .input('deb',    sql.Numeric(19,4), debit)
          .input('crd',    sql.Numeric(19,4), credit)
          .query(`SELECT COUNT(*) AS cnt FROM bank_statement_lines
                  WHERE stmt_id = @sid
                    AND CONVERT(VARCHAR(10), txn_date, 120) + '|' +
                        ISNULL(CONVERT(VARCHAR(100), ref_no), '') + '|' +
                        CONVERT(VARCHAR(25), ISNULL(debit, 0)) + '|' +
                        CONVERT(VARCHAR(25), ISNULL(credit, 0))
                      = CONVERT(VARCHAR(10), @td, 120) + '|' +
                        ISNULL(CONVERT(VARCHAR(100), @rn), '') + '|' +
                        CONVERT(VARCHAR(25), @deb) + '|' +
                        CONVERT(VARCHAR(25), @crd)`);
        if (hashQ.recordset[0].cnt > 0) { skipped++; continue; }

        await new sql.Request(tx)
          .input('sid', sql.Int,           stmtId)
          .input('td',  sql.Date,          txnDate)
          .input('vd',  sql.Date,          valDate)
          .input('ds',  sql.NVarChar(500), desc)
          .input('rn',  sql.NVarChar(100), refNo)
          .input('db',  sql.Numeric(19,4), debit)
          .input('cr',  sql.Numeric(19,4), credit)
          .input('bl',  sql.Numeric(19,4), balance)
          .query(`INSERT INTO bank_statement_lines
                    (stmt_id, txn_date, value_date, description, ref_no, debit, credit, balance)
                  VALUES (@sid, @td, @vd, @ds, @rn, @db, @cr, @bl)`);
        inserted++;
      }

      await tx.commit();
      return ok(res, { stmt_id: stmtId, inserted, skipped, total: lines.length }, 201);
    } catch (e) { await tx.rollback(); throw e; }
  } catch (err) { return srv(res, err); }
}

/**
 * GET /api/v1/bank/statements
 * Query: bank_account_id?, page?, limit?
 */
export async function listBankStatements(req, res) {
  try {
    const pool = await poolPromise;
    const page  = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit = Math.min(100, parseInt(req.query.limit || '50', 10));
    const baId  = req.query.bank_account_id ? parseInt(req.query.bank_account_id, 10) : null;

    const rq = pool.request()
      .input('baId',   sql.Int, baId)
      .input('offset', sql.Int, (page - 1) * limit)
      .input('lim',    sql.Int, limit);

    const rs = await rq.query(`
      SELECT s.*,
             b.bank_name, RTRIM(b.tk) AS tk, b.account_no,
             (SELECT COUNT(*) FROM bank_statement_lines l WHERE l.stmt_id = s.id) AS line_count,
             (SELECT COUNT(*) FROM bank_statement_lines l WHERE l.stmt_id = s.id AND l.recon_status = 'matched') AS matched_count
      FROM bank_statements s
      JOIN dm_bank_accounts b ON b.id = s.bank_account_id
      WHERE (@baId IS NULL OR s.bank_account_id = @baId)
      ORDER BY s.id DESC
      OFFSET @offset ROWS FETCH NEXT @lim ROWS ONLY`);

    const tot = await pool.request().input('baId', sql.Int, baId)
      .query(`SELECT COUNT(*) AS c FROM bank_statements WHERE (@baId IS NULL OR bank_account_id = @baId)`);

    return ok(res, { total: tot.recordset[0].c, page, limit, items: rs.recordset });
  } catch (err) { return srv(res, err); }
}

/**
 * GET /api/v1/bank/statements/:id/lines
 * Query: recon_status?
 */
export async function getBankStatementLines(req, res) {
  try {
    const pool   = await poolPromise;
    const stmtId = parseInt(req.params.id, 10);
    const status = req.query.recon_status || null;

    const hdr = await pool.request().input('id', sql.Int, stmtId)
      .query(`SELECT s.*, b.bank_name, RTRIM(b.tk) AS tk, b.account_no
              FROM bank_statements s JOIN dm_bank_accounts b ON b.id = s.bank_account_id
              WHERE s.id = @id`);
    if (!hdr.recordset.length) return bad(res, 'Khong tim thay sao ke #' + stmtId, 404);

    const lines = await pool.request()
      .input('id',  sql.Int,    stmtId)
      .input('st',  sql.VarChar, status)
      .query(`SELECT l.*
              FROM bank_statement_lines l
              WHERE l.stmt_id = @id AND (@st IS NULL OR l.recon_status = @st)
              ORDER BY l.txn_date, l.id`);

    // BK-RECON-T01 (UI): nạp kèm link đối chiếu của từng dòng để UI có thể hiện
    // "Bỏ khớp" (DELETE /bank/recon/link/:id) mà không cần route mới — đọc thêm
    // từ bank_recon_links (bảng đã có sẵn từ migration 015), không đổi schema.
    const lineIds = lines.recordset.map((l) => l.id);
    let linksByLine = {};
    if (lineIds.length) {
      const linkRs = await pool.request().input('sid', sql.Int, stmtId)
        .query(`SELECT r.id AS link_id, r.stmt_line_id, r.voucher_type, r.stt_rec, r.unc_id,
                       r.match_type, r.match_amount, r.match_note
                FROM bank_recon_links r
                JOIN bank_statement_lines l ON l.id = r.stmt_line_id
                WHERE l.stmt_id = @sid`);
      linksByLine = linkRs.recordset.reduce((acc, r) => {
        (acc[r.stmt_line_id] = acc[r.stmt_line_id] || []).push(r);
        return acc;
      }, {});
    }
    const linesWithLinks = lines.recordset.map((l) => ({ ...l, links: linksByLine[l.id] || [] }));

    return ok(res, { stmt: hdr.recordset[0], lines: linesWithLinks });
  } catch (err) { return srv(res, err); }
}

/**
 * POST /api/v1/bank/statements/:id/confirm
 * Chuyen status tu draft -> confirmed.
 */
export async function confirmBankStatement(req, res) {
  try {
    const pool   = await poolPromise;
    const stmtId = parseInt(req.params.id, 10);

    const hdr = await pool.request().input('id', sql.Int, stmtId)
      .query(`SELECT id, status FROM bank_statements WHERE id = @id`);
    if (!hdr.recordset.length) return bad(res, 'Khong tim thay sao ke #' + stmtId, 404);
    if (hdr.recordset[0].status === 'confirmed') return bad(res, 'Sao ke da duoc xac nhan truoc do.');

    await pool.request().input('id', sql.Int, stmtId)
      .query(`UPDATE bank_statements SET status = 'confirmed', updated_at = GETDATE() WHERE id = @id`);

    return ok(res, { id: stmtId, status: 'confirmed', message: 'Da xac nhan sao ke #' + stmtId + '.' });
  } catch (err) { return srv(res, err); }
}
