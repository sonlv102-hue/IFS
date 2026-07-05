/**
 * periodService.js — Dịch vụ quản lý kỳ kế toán (khóa sổ)
 *
 * Cung cấp:
 *  - getPeriods()          : Lấy danh sách kỳ
 *  - lockPeriod()          : Khóa kỳ
 *  - unlockPeriod()        : Mở lại kỳ (có ghi log)
 *  - checkDateLocked()     : Kiểm tra ngày có thuộc kỳ đã khóa không (dùng trong middleware)
 */
import { sql } from '../config/db.js';

export async function getPeriods(pool, { year, type } = {}) {
  let query = `
    SELECT id, period_year, period_month, period_type, from_date, to_date,
           status, locked_by, locked_at, lock_note, created_at
    FROM accounting_periods
    WHERE 1=1
  `;
  const req = new sql.Request(pool);
  if (year) {
    query += ' AND period_year = @year';
    req.input('year', sql.SmallInt, parseInt(year));
  }
  if (type) {
    query += ' AND period_type = @type';
    req.input('type', sql.VarChar, type);
  }
  query += ' ORDER BY period_year DESC, COALESCE(period_month, 13) DESC';
  const res = await req.query(query);
  return res.recordset;
}

export async function lockPeriod(pool, id, username, note) {
  const check = await new sql.Request(pool)
    .input('id', sql.Int, id)
    .query('SELECT id, status, period_year, period_month FROM accounting_periods WHERE id = @id');

  if (!check.recordset.length) throw Object.assign(new Error('Kỳ kế toán không tồn tại.'), { status: 404 });
  if (check.recordset[0].status === 'locked') {
    const p = check.recordset[0];
    throw Object.assign(new Error(`Kỳ ${p.period_year}/${String(p.period_month).padStart(2,'0')} đã được khóa.`), { status: 409 });
  }

  await new sql.Request(pool)
    .input('id',       sql.Int,      id)
    .input('by',       sql.NVarChar, username)
    .input('at',       sql.DateTime, new Date())
    .input('note',     sql.NVarChar, note || null)
    .query(`
      UPDATE accounting_periods
      SET status='locked', locked_by=@by, locked_at=@at, lock_note=@note
      WHERE id=@id
    `);

  const updated = await new sql.Request(pool)
    .input('id', sql.Int, id)
    .query('SELECT * FROM accounting_periods WHERE id=@id');
  return updated.recordset[0];
}

export async function unlockPeriod(pool, id, username, reason) {
  if (!reason || reason.trim().length < 5) {
    throw Object.assign(new Error('Lý do mở lại kỳ phải có ít nhất 5 ký tự.'), { status: 400 });
  }

  const check = await new sql.Request(pool)
    .input('id', sql.Int, id)
    .query('SELECT id, status FROM accounting_periods WHERE id = @id');

  if (!check.recordset.length) throw Object.assign(new Error('Kỳ kế toán không tồn tại.'), { status: 404 });
  if (check.recordset[0].status === 'open') {
    throw Object.assign(new Error('Kỳ kế toán chưa bị khóa.'), { status: 409 });
  }

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .query("UPDATE accounting_periods SET status='open', locked_by=NULL, locked_at=NULL, lock_note=NULL WHERE id=@id");

    await new sql.Request(tx)
      .input('pid',    sql.Int,      id)
      .input('by',     sql.NVarChar, username)
      .input('reason', sql.NVarChar, reason)
      .query(`
        INSERT INTO period_unlock_log (period_id, unlocked_by, reason)
        VALUES (@pid, @by, @reason)
      `);

    await tx.commit();
    const updated = await new sql.Request(pool)
      .input('id', sql.Int, id)
      .query('SELECT * FROM accounting_periods WHERE id=@id');
    return updated.recordset[0];
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/**
 * Kiểm tra kỳ khóa cho một ngày hạch toán, ném lỗi nếu bị khóa — dùng ở đầu mọi thao
 * tác Sửa/Xóa/Ghi sổ/Hủy ghi sổ của MỌI phân hệ (chứng từ, TSCĐ, CCDC, lương, BHXH,
 * kết chuyển, UNC...). Áp dụng cho MỌI người dùng, kể cả admin: khóa kỳ là ràng buộc
 * toàn vẹn dữ liệu (không phải permission RBAC) — muốn sửa dữ liệu trong kỳ đã khóa
 * phải Mở lại kỳ trước (có audit trail tại period_unlock_log), không âm thầm ghi đè.
 */
export async function assertPeriodOpen(pool, date) {
  const { locked, period } = await checkDateLocked(pool, date);
  if (locked) {
    const p = period;
    const err = new Error(
      `Kỳ ${p.period_year}/${String(p.period_month).padStart(2, '0')} đã bị khóa (khóa bởi ${p.locked_by}). ` +
      `Vui lòng mở lại kỳ kế toán (có ghi lý do) trước khi thao tác trên dữ liệu thuộc kỳ này.`
    );
    err.status = 409;
    err.code = 'PERIOD_LOCKED';
    throw err;
  }
}

/**
 * Kiểm tra ngày chứng từ có rơi vào kỳ đang khóa không.
 * @returns {{ locked: boolean, period?: object }}
 */
export async function checkDateLocked(pool, date) {
  const d = new Date(date);
  const res = await new sql.Request(pool)
    .input('d', sql.Date, d)
    .query(`
      SELECT TOP 1 id, period_year, period_month, status, locked_by, locked_at
      FROM accounting_periods
      WHERE @d BETWEEN from_date AND to_date
        AND period_type = 'monthly'
        AND status = 'locked'
    `);

  if (!res.recordset.length) return { locked: false };
  return { locked: true, period: res.recordset[0] };
}
