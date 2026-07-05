// ============================================================
// Migration Runner — chạy file .sql chỉ định qua mssql
// Usage: node scripts/run_migration.js 010_bank_accounts_up.sql 011_unc_up.sql
// ============================================================
import sql from 'mssql';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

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

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node scripts/run_migration.js <file1.sql> [file2.sql] ...');
  process.exit(1);
}

let pool;
try {
  pool = await new sql.ConnectionPool(config).connect();
  console.log(`Connected to ${config.server}/${config.database}`);

  for (const file of files) {
    const fullPath = path.resolve(__dirname, 'migrations', file);
    if (!fs.existsSync(fullPath)) {
      console.error(`File not found: ${fullPath}`);
      process.exit(1);
    }
    const script = fs.readFileSync(fullPath, 'utf-8');
    console.log(`\n--- Running: ${file} ---`);
    await pool.request().batch(script);
    console.log(`--- Done: ${file} ---`);
  }

  // Verify tables exist
  console.log('\n=== Verification ===');
  const result = await pool.request().query(`
    SELECT TABLE_NAME 
    FROM INFORMATION_SCHEMA.TABLES 
    WHERE TABLE_NAME IN ('dm_bank_accounts','bank_payment_orders','bank_payment_order_refs')
    ORDER BY TABLE_NAME
  `);
  console.log('Tables found:', result.recordset.map(r => r.TABLE_NAME));

  // Verify permissions
  const permsResult = await pool.request().query(`
    SELECT code FROM permissions WHERE code IN ('bank.manage') ORDER BY code
  `);
  console.log('Permissions found:', permsResult.recordset.map(r => r.code));

  // Verify posting rules
  const rulesResult = await pool.request().query(`
    SELECT event_code FROM posting_rules WHERE event_code IN ('UNC_PAID','BANK_FEE') ORDER BY event_code
  `);
  console.log('Posting rules found:', rulesResult.recordset.map(r => r.event_code));

  // Verify column structure of dm_bank_accounts
  const colsBA = await pool.request().query(`
    SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'dm_bank_accounts'
    ORDER BY ORDINAL_POSITION
  `);
  console.log('\ndm_bank_accounts columns:', colsBA.recordset.length);
  colsBA.recordset.forEach(c => console.log(`  ${c.COLUMN_NAME} (${c.DATA_TYPE}${c.CHARACTER_MAXIMUM_LENGTH ? '('+c.CHARACTER_MAXIMUM_LENGTH+')' : ''}) ${c.IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL'}`));

  // Verify column structure of bank_payment_orders
  const colsBPO = await pool.request().query(`
    SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'bank_payment_orders'
    ORDER BY ORDINAL_POSITION
  `);
  console.log('\nbank_payment_orders columns:', colsBPO.recordset.length);
  colsBPO.recordset.forEach(c => console.log(`  ${c.COLUMN_NAME} (${c.DATA_TYPE}${c.CHARACTER_MAXIMUM_LENGTH ? '('+c.CHARACTER_MAXIMUM_LENGTH+')' : ''}) ${c.IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL'}`));

  // Verify column structure of bank_payment_order_refs
  const colsRef = await pool.request().query(`
    SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'bank_payment_order_refs'
    ORDER BY ORDINAL_POSITION
  `);
  console.log('\nbank_payment_order_refs columns:', colsRef.recordset.length);
  colsRef.recordset.forEach(c => console.log(`  ${c.COLUMN_NAME} (${c.DATA_TYPE}${c.CHARACTER_MAXIMUM_LENGTH ? '('+c.CHARACTER_MAXIMUM_LENGTH+')' : ''}) ${c.IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL'}`));

  console.log('\n✅ Migration BK-T01 complete.');
} catch (err) {
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
} finally {
  if (pool) await pool.close();
}
