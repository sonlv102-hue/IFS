// ============================================================
// Acceptance Test BK-T01: Kiểm tra nghiệm thu nâng cao
// Kiểm tra: insert thực tế, constraint enforcement, FK cascade,
// default values, duplicate rejection, data type validation
// Chạy: node src/config/testBankMigrationAcceptance.js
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
const cleanupIds = { bankAccountId: null, uncId: null };

function assert(label, condition) {
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else { console.error(`  ❌ ${label}`); failed++; }
}

async function assertThrows(label, fn) {
  try { await fn(); console.error(`  ❌ ${label} (no error thrown)`); failed++; }
  catch (e) { console.log(`  ✅ ${label} (error: ${e.message.substring(0, 80)})`); passed++; }
}

try {
  pool = await new sql.ConnectionPool(config).connect();
  console.log('=== Acceptance Test BK-T01 ===\n');

  // ============================
  // TIÊU CHÍ 9: Dữ liệu database — INSERT thực tế
  // ============================
  console.log('--- Tiêu chí 9: Dữ liệu Database ---');
  
  console.log('TC9-1: Insert dm_bank_accounts với default values');
  const ins1 = await pool.request().query(`
    INSERT INTO dm_bank_accounts (account_no, bank_name, tk)
    OUTPUT INSERTED.id, INSERTED.ma_nt, INSERTED.ma_dvcs, INSERTED.is_default, INSERTED.status, INSERTED.created_at
    VALUES ('TEST_ACC_001', N'Ngân hàng Test', '1121')
  `);
  cleanupIds.bankAccountId = ins1.recordset[0].id;
  assert('Insert success, ID generated', ins1.recordset[0].id > 0);
  assert('Default ma_nt = VND', ins1.recordset[0].ma_nt === 'VND');
  assert('Default ma_dvcs = CTY', ins1.recordset[0].ma_dvcs === 'CTY');
  assert('Default is_default = 0', ins1.recordset[0].is_default === '0');
  assert('Default status = 1', ins1.recordset[0].status === '1');
  assert('Default created_at populated', ins1.recordset[0].created_at instanceof Date);

  // ============================
  // TIÊU CHÍ 15: Dữ liệu trùng — UNIQUE constraint
  // ============================
  console.log('\n--- Tiêu chí 15: Dữ liệu trùng ---');

  console.log('TC15-1: Insert dm_bank_accounts trùng (account_no, bank_name) → lỗi');
  await assertThrows('Duplicate (account_no, bank_name) rejected', async () => {
    await pool.request().query(`
      INSERT INTO dm_bank_accounts (account_no, bank_name, tk)
      VALUES ('TEST_ACC_001', N'Ngân hàng Test', '1122')
    `);
  });

  console.log('TC15-2: Insert cùng account_no khác bank_name → OK');
  const ins2 = await pool.request().query(`
    INSERT INTO dm_bank_accounts (account_no, bank_name, tk)
    OUTPUT INSERTED.id
    VALUES ('TEST_ACC_001', N'Ngân hàng Test 2', '1122')
  `);
  const bankAccId2 = ins2.recordset[0].id;
  assert('Same account_no, different bank_name accepted', bankAccId2 > 0);

  // ============================
  // TIÊU CHÍ 9: bank_payment_orders — INSERT + FK + CHECK
  // ============================
  console.log('\n--- Tiêu chí 9: bank_payment_orders INSERT ---');

  console.log('TC9-2: Insert UNC hợp lệ');
  const insUNC = await pool.request().query(`
    INSERT INTO bank_payment_orders 
      (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no)
    OUTPUT INSERTED.id, INSERTED.status, INSERTED.ma_nt, INSERTED.ty_gia, INSERTED.ma_dvcs
    VALUES ('UNC_TEST_001', '2026-07-05', '2026-07-05', ${cleanupIds.bankAccountId}, 
            N'Nhà cung cấp Test', N'Thanh toán test', 1000000, 1000000, '331')
  `);
  cleanupIds.uncId = insUNC.recordset[0].id;
  assert('UNC inserted, ID generated', insUNC.recordset[0].id > 0);
  assert('Default status = draft', insUNC.recordset[0].status === 'draft');
  assert('Default ma_nt = VND', insUNC.recordset[0].ma_nt === 'VND');
  assert('Default ty_gia = 1', Number(insUNC.recordset[0].ty_gia) === 1);

  console.log('TC9-3: Insert UNC trùng so_unc → lỗi (UNIQUE)');
  await assertThrows('Duplicate so_unc rejected', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_orders 
        (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no)
      VALUES ('UNC_TEST_001', '2026-07-05', '2026-07-05', ${cleanupIds.bankAccountId},
              N'Khác', N'Khác', 500000, 500000, '331')
    `);
  });

  // ============================
  // TIÊU CHÍ 7: Validation — CHECK constraints
  // ============================
  console.log('\n--- Tiêu chí 7: Validation (CHECK constraints) ---');

  console.log('TC7-1: Insert UNC so_tien <= 0 → lỗi');
  await assertThrows('so_tien <= 0 rejected by CHECK', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_orders 
        (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no)
      VALUES ('UNC_TEST_NEG', '2026-07-05', '2026-07-05', ${cleanupIds.bankAccountId},
              N'Test', N'Test', -100, -100, '331')
    `);
  });

  console.log('TC7-2: Insert UNC status không hợp lệ → lỗi');
  await assertThrows('Invalid status rejected by CHECK', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_orders 
        (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no, status)
      VALUES ('UNC_TEST_BAD', '2026-07-05', '2026-07-05', ${cleanupIds.bankAccountId},
              N'Test', N'Test', 100, 100, '331', 'INVALID')
    `);
  });

  console.log('TC7-3: Insert UNC với bank_account_id không tồn tại → lỗi (FK)');
  await assertThrows('FK violation: invalid bank_account_id rejected', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_orders 
        (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no)
      VALUES ('UNC_TEST_FK', '2026-07-05', '2026-07-05', 999999,
              N'Test', N'Test', 100, 100, '331')
    `);
  });

  // ============================
  // TIÊU CHÍ 9: bank_payment_order_refs — FK + CASCADE DELETE
  // ============================
  console.log('\n--- Tiêu chí 9: bank_payment_order_refs ---');

  console.log('TC9-4: Insert ref hợp lệ');
  const insRef = await pool.request().query(`
    INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount)
    OUTPUT INSERTED.id
    VALUES (${cleanupIds.uncId}, 'invoice', 'INV-001', 500000)
  `);
  assert('Ref inserted', insRef.recordset[0].id > 0);

  console.log('TC9-5: Insert ref trùng (unc_id, ref_type, ref_no) → lỗi');
  await assertThrows('Duplicate ref rejected (UNIQUE)', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount)
      VALUES (${cleanupIds.uncId}, 'invoice', 'INV-001', 300000)
    `);
  });

  console.log('TC9-6: Insert ref với ref_type không hợp lệ → lỗi');
  await assertThrows('Invalid ref_type rejected (CHECK)', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount)
      VALUES (${cleanupIds.uncId}, 'INVALID_TYPE', 'INV-002', 100000)
    `);
  });

  console.log('TC9-7: Insert ref với ref_amount <= 0 → lỗi');
  await assertThrows('ref_amount <= 0 rejected (CHECK)', async () => {
    await pool.request().query(`
      INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount)
      VALUES (${cleanupIds.uncId}, 'invoice', 'INV-003', -1)
    `);
  });

  console.log('TC9-8: CASCADE DELETE — xóa UNC → refs cũng bị xóa');
  // Insert thêm 1 UNC + ref để test cascade
  const cascUNC = await pool.request().query(`
    INSERT INTO bank_payment_orders 
      (so_unc, ngay_lap, ngay_ct, bank_account_id, beneficiary_name, noi_dung, so_tien, so_tien_qd, tk_no)
    OUTPUT INSERTED.id
    VALUES ('UNC_CASC_TEST', '2026-07-05', '2026-07-05', ${cleanupIds.bankAccountId}, 
            N'Cascade Test', N'Test cascade', 200000, 200000, '331')
  `);
  const cascId = cascUNC.recordset[0].id;
  await pool.request().query(`
    INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount)
    VALUES (${cascId}, 'debt', 'DEBT-001', 200000)
  `);
  // Now delete UNC → refs should cascade
  await pool.request().query(`DELETE FROM bank_payment_orders WHERE id = ${cascId}`);
  const refCheck = await pool.request().query(`
    SELECT COUNT(*) AS cnt FROM bank_payment_order_refs WHERE unc_id = ${cascId}
  `);
  assert('CASCADE DELETE: refs deleted when UNC deleted', refCheck.recordset[0].cnt === 0);

  // ============================
  // TIÊU CHÍ 9: Posting rules — verify content
  // ============================
  console.log('\n--- Tiêu chí 9: Posting rules content ---');

  const prUNC = await pool.request().query(`
    SELECT dr_prefixes, cr_prefixes, status FROM posting_rules WHERE event_code = 'UNC_PAID'
  `);
  assert('UNC_PAID dr_prefixes contains 331', prUNC.recordset[0].dr_prefixes.includes('331'));
  assert('UNC_PAID cr_prefixes = 112', prUNC.recordset[0].cr_prefixes.includes('112'));
  assert('UNC_PAID status = 1 (active)', prUNC.recordset[0].status === '1');

  const prFee = await pool.request().query(`
    SELECT dr_prefixes, cr_prefixes, status FROM posting_rules WHERE event_code = 'BANK_FEE'
  `);
  assert('BANK_FEE dr_prefixes contains 635', prFee.recordset[0].dr_prefixes.includes('635'));
  assert('BANK_FEE cr_prefixes = 112', prFee.recordset[0].cr_prefixes.includes('112'));
  assert('BANK_FEE status = 1 (active)', prFee.recordset[0].status === '1');

  // ============================
  // CLEANUP
  // ============================
  console.log('\n--- Cleanup test data ---');
  if (cleanupIds.uncId) {
    await pool.request().query(`DELETE FROM bank_payment_order_refs WHERE unc_id = ${cleanupIds.uncId}`);
    await pool.request().query(`DELETE FROM bank_payment_orders WHERE id = ${cleanupIds.uncId}`);
  }
  if (cleanupIds.bankAccountId) {
    await pool.request().query(`DELETE FROM bank_payment_orders WHERE bank_account_id = ${cleanupIds.bankAccountId}`);
    await pool.request().query(`DELETE FROM dm_bank_accounts WHERE id = ${cleanupIds.bankAccountId}`);
  }
  if (bankAccId2) {
    await pool.request().query(`DELETE FROM dm_bank_accounts WHERE id = ${bankAccId2}`);
  }
  console.log('  Cleanup done.');

  // Summary
  console.log(`\n=== Acceptance Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
  if (failed > 0) {
    console.error('❌ ACCEPTANCE FAILED.');
    process.exit(1);
  } else {
    console.log('✅ ACCEPTANCE PASSED — BK-T01 is DONE.');
  }

} catch (err) {
  console.error('❌ Acceptance test error:', err.message);
  process.exit(1);
} finally {
  if (pool) await pool.close();
}
