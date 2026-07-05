// ============================================================
// Test BK-T01: Xác nhận migration 010 + 011 đã tạo đúng schema
// Chạy: node src/config/testBankMigration.js
// ============================================================
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const config = {
  server:   process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV', // KHÔNG dùng "MiniERP_DEV" — bản cũ trùng tên, xem CLAUDE.md §2
  options:  { encrypt: false, trustServerCertificate: true }
};
if (process.env.DB_USER && process.env.DB_USER.trim() !== '') {
  config.user     = process.env.DB_USER;
  config.password = process.env.DB_PASSWORD;
} else {
  config.options.trustedConnection = true;
}

let pool;
let passed = 0;
let failed = 0;

function assert(label, condition) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ ${label}`);
    failed++;
  }
}

try {
  pool = await new sql.ConnectionPool(config).connect();
  console.log('=== Test BK-T01: Bank Migration Verification ===\n');

  // --- Test 1: Bảng dm_bank_accounts tồn tại ---
  console.log('Test 1: Bảng dm_bank_accounts tồn tại');
  const t1 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES 
    WHERE TABLE_NAME = 'dm_bank_accounts'
  `);
  assert('dm_bank_accounts exists', t1.recordset[0].cnt === 1);

  // --- Test 2: Bảng bank_payment_orders tồn tại ---
  console.log('Test 2: Bảng bank_payment_orders tồn tại');
  const t2 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES 
    WHERE TABLE_NAME = 'bank_payment_orders'
  `);
  assert('bank_payment_orders exists', t2.recordset[0].cnt === 1);

  // --- Test 3: Bảng bank_payment_order_refs tồn tại ---
  console.log('Test 3: Bảng bank_payment_order_refs tồn tại');
  const t3 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES 
    WHERE TABLE_NAME = 'bank_payment_order_refs'
  `);
  assert('bank_payment_order_refs exists', t3.recordset[0].cnt === 1);

  // --- Test 4: dm_bank_accounts có đủ 15 cột ---
  console.log('Test 4: dm_bank_accounts có đủ cột');
  const t4 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'dm_bank_accounts'
  `);
  assert(`dm_bank_accounts has 15 columns (got ${t4.recordset[0].cnt})`, t4.recordset[0].cnt === 15);

  // --- Test 5: bank_payment_orders có đủ 26 cột ---
  console.log('Test 5: bank_payment_orders có đủ cột');
  const t5 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'bank_payment_orders'
  `);
  assert(`bank_payment_orders has 26 columns (got ${t5.recordset[0].cnt})`, t5.recordset[0].cnt === 26);

  // --- Test 6: bank_payment_order_refs có đủ 6 cột ---
  console.log('Test 6: bank_payment_order_refs có đủ cột');
  const t6 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'bank_payment_order_refs'
  `);
  assert(`bank_payment_order_refs has 6 columns (got ${t6.recordset[0].cnt})`, t6.recordset[0].cnt === 6);

  // --- Test 7: Primary Key trên dm_bank_accounts.id ---
  console.log('Test 7: Primary Key trên dm_bank_accounts.id');
  const t7 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
    WHERE TABLE_NAME = 'dm_bank_accounts' AND CONSTRAINT_TYPE = 'PRIMARY KEY'
  `);
  assert('dm_bank_accounts has PK', t7.recordset[0].cnt === 1);

  // --- Test 8: UNIQUE constraint trên dm_bank_accounts(account_no, bank_name) ---
  console.log('Test 8: UNIQUE constraint UQ_dmba_account');
  const t8 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
    WHERE TABLE_NAME = 'dm_bank_accounts' AND CONSTRAINT_TYPE = 'UNIQUE'
  `);
  assert('dm_bank_accounts has UNIQUE constraint', t8.recordset[0].cnt >= 1);

  // --- Test 9: FK từ bank_payment_orders → dm_bank_accounts ---
  console.log('Test 9: FK bank_payment_orders → dm_bank_accounts');
  const t9 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
    JOIN INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc ON rc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
    WHERE tc.TABLE_NAME = 'bank_payment_orders'
  `);
  assert('bank_payment_orders has FK to dm_bank_accounts', t9.recordset[0].cnt >= 1);

  // --- Test 10: FK từ bank_payment_order_refs → bank_payment_orders ---
  console.log('Test 10: FK bank_payment_order_refs → bank_payment_orders');
  const t10 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
    JOIN INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc ON rc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
    WHERE tc.TABLE_NAME = 'bank_payment_order_refs'
  `);
  assert('bank_payment_order_refs has FK to bank_payment_orders', t10.recordset[0].cnt >= 1);

  // --- Test 11: CHECK constraint trên status ---
  console.log('Test 11: CHECK constraints trên bank_payment_orders');
  const t11 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
    WHERE TABLE_NAME = 'bank_payment_orders' AND CONSTRAINT_TYPE = 'CHECK'
  `);
  assert(`bank_payment_orders has CHECK constraints (got ${t11.recordset[0].cnt})`, t11.recordset[0].cnt >= 2);

  // --- Test 12: Permission bank.manage tồn tại ---
  console.log('Test 12: Permission bank.manage tồn tại');
  const t12 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM permissions WHERE code = 'bank.manage'
  `);
  assert('Permission bank.manage exists', t12.recordset[0].cnt === 1);

  // --- Test 13: Posting rule UNC_PAID tồn tại ---
  console.log('Test 13: Posting rule UNC_PAID tồn tại');
  const t13 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM posting_rules WHERE event_code = 'UNC_PAID'
  `);
  assert('Posting rule UNC_PAID exists', t13.recordset[0].cnt === 1);

  // --- Test 14: Posting rule BANK_FEE tồn tại ---
  console.log('Test 14: Posting rule BANK_FEE tồn tại');
  const t14 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM posting_rules WHERE event_code = 'BANK_FEE'
  `);
  assert('Posting rule BANK_FEE exists', t14.recordset[0].cnt === 1);

  // --- Test 15: Indexes tồn tại ---
  console.log('Test 15: Indexes trên bảng BANK');
  const t15 = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM sys.indexes 
    WHERE object_id IN (
      OBJECT_ID('dm_bank_accounts'), 
      OBJECT_ID('bank_payment_orders'),
      OBJECT_ID('bank_payment_order_refs')
    ) AND name IS NOT NULL AND type > 0
  `);
  assert(`Bank tables have indexes (got ${t15.recordset[0].cnt})`, t15.recordset[0].cnt >= 5);

  // --- Test 16: Idempotent — chạy lại migration không lỗi ---
  console.log('Test 16: Idempotent (chạy lại không lỗi)');
  try {
    const fs = await import('fs');
    const path = await import('path');
    const { fileURLToPath } = await import('url');
    const __fn = fileURLToPath(import.meta.url);
    const __dn = path.dirname(__fn);
    const migDir = path.resolve(__dn, '../../scripts/migrations');
    
    const sql010 = fs.readFileSync(path.join(migDir, '010_bank_accounts_up.sql'), 'utf-8');
    await pool.request().batch(sql010);
    const sql011 = fs.readFileSync(path.join(migDir, '011_unc_up.sql'), 'utf-8');
    await pool.request().batch(sql011);
    assert('Re-running migrations does not throw', true);
  } catch (e) {
    assert(`Re-running migrations does not throw (error: ${e.message})`, false);
  }

  // Summary
  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
  if (failed > 0) {
    console.error('❌ Some tests FAILED.');
    process.exit(1);
  } else {
    console.log('✅ All tests PASSED.');
  }

} catch (err) {
  console.error('❌ Test setup failed:', err.message);
  process.exit(1);
} finally {
  if (pool) await pool.close();
}
