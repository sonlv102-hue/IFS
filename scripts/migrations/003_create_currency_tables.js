/**
 * Migration 003 — Tạo bảng Loại tiền & Tỷ giá
 * Chạy: node scripts/migrations/003_create_currency_tables.js
 *
 * Tạo 2 bảng:
 *   - currencies     : Danh mục loại tiền tệ (VND, USD, EUR, ...)
 *   - exchange_rates : Lịch sử tỷ giá theo ngày hiệu lực
 */

import { sql, poolPromise } from '../../src/config/db.js';

const migrationSql = `
-- =============================================
-- Bảng danh mục loại tiền tệ
-- =============================================
IF OBJECT_ID('currencies', 'U') IS NULL
CREATE TABLE currencies (
    ma_nt       VARCHAR(10)      NOT NULL PRIMARY KEY,   -- Mã ngoại tệ: USD, EUR, JPY...
    ten_nt      NVARCHAR(100)    NOT NULL,               -- Tên đầy đủ: Đô la Mỹ
    ky_hieu     NVARCHAR(10)     NULL,                   -- Ký hiệu: $, €, ¥
    so_chu_so   TINYINT          DEFAULT 2,              -- Số chữ số thập phân
    is_base     BIT              DEFAULT 0,              -- 1 nếu là tiền tệ gốc (VND)
    status      CHAR(1)          DEFAULT '1',            -- 1=Active, 0=Inactive
    created_at  DATETIME         DEFAULT GETDATE(),
    updated_at  DATETIME         DEFAULT GETDATE()
);

-- =============================================
-- Bảng lịch sử tỷ giá
-- =============================================
IF OBJECT_ID('exchange_rates', 'U') IS NULL
CREATE TABLE exchange_rates (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    ma_nt       VARCHAR(10)      NOT NULL REFERENCES currencies(ma_nt),
    ngay_hl     DATE             NOT NULL,               -- Ngày hiệu lực
    ty_gia_mua  DECIMAL(18,6)    NOT NULL DEFAULT 0,    -- Tỷ giá mua vào
    ty_gia_ban  DECIMAL(18,6)    NOT NULL DEFAULT 0,    -- Tỷ giá bán ra
    ty_gia_ck   DECIMAL(18,6)    NOT NULL DEFAULT 0,    -- Tỷ giá chuyển khoản (dùng để hạch toán)
    ghi_chu     NVARCHAR(255)    NULL,
    created_by  VARCHAR(50)      NULL,
    created_at  DATETIME         DEFAULT GETDATE(),
    updated_at  DATETIME         DEFAULT GETDATE(),
    CONSTRAINT UQ_exchange_rates_currency_date UNIQUE (ma_nt, ngay_hl)
);
`;

// Seed dữ liệu mặc định
const seedData = async (pool) => {
  // Seed currencies mặc định
  const currencies = [
    { ma: 'VND', ten: 'Việt Nam Đồng',    ky: '₫',  cs: 0, base: 1 },
    { ma: 'USD', ten: 'Đô la Mỹ',         ky: '$',  cs: 2, base: 0 },
    { ma: 'EUR', ten: 'Euro',             ky: '€',  cs: 2, base: 0 },
    { ma: 'JPY', ten: 'Yên Nhật',         ky: '¥',  cs: 0, base: 0 },
    { ma: 'CNY', ten: 'Nhân dân tệ',      ky: '¥',  cs: 2, base: 0 },
    { ma: 'KRW', ten: 'Won Hàn Quốc',     ky: '₩',  cs: 0, base: 0 },
    { ma: 'GBP', ten: 'Bảng Anh',         ky: '£',  cs: 2, base: 0 },
    { ma: 'SGD', ten: 'Đô la Singapore',  ky: 'S$', cs: 2, base: 0 },
    { ma: 'AUD', ten: 'Đô la Úc',         ky: 'A$', cs: 2, base: 0 },
    { ma: 'HKD', ten: 'Đô la Hồng Kông', ky: 'HK$',cs: 2, base: 0 },
  ];

  for (const c of currencies) {
    const check = await new sql.Request(pool)
      .input('ma', sql.VarChar, c.ma)
      .query('SELECT COUNT(*) AS cnt FROM currencies WHERE ma_nt = @ma');

    if (check.recordset[0].cnt === 0) {
      await new sql.Request(pool)
        .input('ma',   sql.VarChar,  c.ma)
        .input('ten',  sql.NVarChar, c.ten)
        .input('ky',   sql.NVarChar, c.ky)
        .input('cs',   sql.TinyInt,  c.cs)
        .input('base', sql.Bit,      c.base)
        .query(`
          INSERT INTO currencies (ma_nt, ten_nt, ky_hieu, so_chu_so, is_base, status)
          VALUES (@ma, @ten, @ky, @cs, @base, '1')
        `);
      console.log(`  ✓ Seeded currency: ${c.ma} - ${c.ten}`);
    }
  }

  // Seed tỷ giá mẫu (ngày hôm nay) cho các ngoại tệ phổ biến
  const today = new Date().toISOString().slice(0, 10);
  const rates = [
    { ma: 'USD', mua: 25150, ban: 25450, ck: 25300 },
    { ma: 'EUR', mua: 27500, ban: 27900, ck: 27700 },
    { ma: 'JPY', mua: 163,   ban: 168,   ck: 165   },
    { ma: 'CNY', mua: 3450,  ban: 3520,  ck: 3485  },
    { ma: 'KRW', mua: 17.5,  ban: 18.5,  ck: 18.0  },
    { ma: 'GBP', mua: 31500, ban: 31900, ck: 31700 },
    { ma: 'SGD', mua: 18700, ban: 19100, ck: 18900 },
    { ma: 'AUD', mua: 16200, ban: 16600, ck: 16400 },
    { ma: 'HKD', mua: 3200,  ban: 3280,  ck: 3240  },
  ];

  for (const r of rates) {
    const check = await new sql.Request(pool)
      .input('ma',   sql.VarChar, r.ma)
      .input('ngay', sql.Date,    today)
      .query('SELECT COUNT(*) AS cnt FROM exchange_rates WHERE ma_nt = @ma AND ngay_hl = @ngay');

    if (check.recordset[0].cnt === 0) {
      await new sql.Request(pool)
        .input('ma',   sql.VarChar,         r.ma)
        .input('ngay', sql.Date,            today)
        .input('mua',  sql.Decimal(18, 6),  r.mua)
        .input('ban',  sql.Decimal(18, 6),  r.ban)
        .input('ck',   sql.Decimal(18, 6),  r.ck)
        .input('by',   sql.VarChar,         'system')
        .query(`
          INSERT INTO exchange_rates (ma_nt, ngay_hl, ty_gia_mua, ty_gia_ban, ty_gia_ck, ghi_chu, created_by)
          VALUES (@ma, @ngay, @mua, @ban, @ck, N'Tỷ giá tham chiếu ban đầu', @by)
        `);
      console.log(`  ✓ Seeded rate: ${r.ma} @ ${today} — Mua: ${r.mua}, Bán: ${r.ban}, CK: ${r.ck}`);
    }
  }
};

async function run() {
  try {
    console.log('=== Migration 003: Tạo bảng Loại tiền & Tỷ giá ===');
    const pool = await poolPromise;

    console.log('Tạo bảng currencies và exchange_rates...');
    await new sql.Request(pool).query(migrationSql);
    console.log('✓ Bảng tạo thành công.');

    console.log('Seed dữ liệu mặc định...');
    await seedData(pool);

    console.log('=== Migration 003 hoàn tất! ===');
    process.exit(0);
  } catch (err) {
    console.error('Migration 003 thất bại:', err);
    process.exit(1);
  }
}

run();
