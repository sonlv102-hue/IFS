/**
 * Migration 008 — Bảng accounting_periods (khóa sổ kỳ kế toán)
 * Chạy: node scripts/migrations/008_create_accounting_periods.js
 *
 * Tạo bảng quản lý kỳ kế toán và seed các kỳ từ 2023 đến 2026.
 * Hỗ trợ hai loại kỳ:
 *   - monthly: tháng (12 kỳ/năm)
 *   - annual:  năm   (1 kỳ/năm — để khóa cả năm)
 *
 * Rollback: DROP TABLE accounting_periods; DROP TABLE period_unlock_log;
 */
import { sql, poolPromise } from '../../src/config/db.js';

async function run() {
  console.log('=== Migration 008: Tạo bảng accounting_periods ===');
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    // 1. Tạo bảng accounting_periods
    await new sql.Request(tx).query(`
      IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'accounting_periods')
      BEGIN
        CREATE TABLE accounting_periods (
          id           INT IDENTITY(1,1) PRIMARY KEY,
          period_year  SMALLINT     NOT NULL,
          period_month TINYINT      NULL,          -- NULL = kỳ năm (annual)
          period_type  VARCHAR(10)  NOT NULL DEFAULT 'monthly',  -- 'monthly' | 'annual'
          from_date    DATE         NOT NULL,
          to_date      DATE         NOT NULL,
          status       VARCHAR(10)  NOT NULL DEFAULT 'open',     -- 'open' | 'locked'
          locked_by    NVARCHAR(50) NULL,
          locked_at    DATETIME     NULL,
          lock_note    NVARCHAR(255) NULL,
          created_at   DATETIME     NOT NULL DEFAULT GETDATE(),
          CONSTRAINT uq_period UNIQUE (period_year, period_month, period_type)
        );
        PRINT 'Created table accounting_periods';
      END
    `);

    // 2. Tạo bảng log mở lại kỳ (audit trail)
    await new sql.Request(tx).query(`
      IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'period_unlock_log')
      BEGIN
        CREATE TABLE period_unlock_log (
          id          INT IDENTITY(1,1) PRIMARY KEY,
          period_id   INT          NOT NULL REFERENCES accounting_periods(id),
          unlocked_by NVARCHAR(50) NOT NULL,
          unlocked_at DATETIME     NOT NULL DEFAULT GETDATE(),
          reason      NVARCHAR(500) NOT NULL
        );
        PRINT 'Created table period_unlock_log';
      END
    `);

    // 3. Seed kỳ tháng từ 2023 đến 2026 (48 kỳ)
    const currentDate = new Date();
    let seeded = 0;
    for (let year = 2023; year <= 2026; year++) {
      for (let month = 1; month <= 12; month++) {
        const fromDate = new Date(year, month - 1, 1);
        const toDate   = new Date(year, month, 0);   // ngày cuối tháng
        // Kỳ trong quá khứ (trước tháng hiện tại 2 tháng) → đánh dấu 'locked' mặc định
        const isPast   = fromDate < new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
        const status   = isPast ? 'locked' : 'open';
        const lockedBy = isPast ? 'system_init' : null;
        const lockedAt = isPast ? new Date() : null;
        const lockNote = isPast ? 'Khóa tự động khi khởi tạo hệ thống' : null;

        const fmt = d => d.toISOString().slice(0,10);
        await new sql.Request(tx)
          .input('year',  sql.SmallInt, year)
          .input('month', sql.TinyInt,  month)
          .input('from',  sql.Date,     fromDate)
          .input('to',    sql.Date,     toDate)
          .input('status',    sql.VarChar,  status)
          .input('lockedBy',  sql.NVarChar, lockedBy)
          .input('lockedAt',  sql.DateTime, lockedAt)
          .input('lockNote',  sql.NVarChar, lockNote)
          .query(`
            IF NOT EXISTS (SELECT 1 FROM accounting_periods WHERE period_year=@year AND period_month=@month AND period_type='monthly')
              INSERT INTO accounting_periods (period_year, period_month, period_type, from_date, to_date, status, locked_by, locked_at, lock_note)
              VALUES (@year, @month, 'monthly', @from, @to, @status, @lockedBy, @lockedAt, @lockNote)
          `);
        seeded++;
      }
    }
    console.log(`  Seeded ${seeded} monthly periods (2023–2026)`);

    await tx.commit();
    console.log('=== Migration 008 hoàn tất! ===');
    process.exit(0);
  } catch (err) {
    await tx.rollback();
    console.error('FAILED:', err.message);
    process.exit(1);
  }
}

run();
