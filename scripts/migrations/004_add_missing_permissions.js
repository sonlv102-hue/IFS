/**
 * Migration 004 — Them cac permission con thieu vao DB
 * Chay: node scripts/migrations/004_add_missing_permissions.js
 *
 * Van de: MENU_CONFIG trong app.js su dung 5 permission codes chua duoc seed:
 *   - payroll.view    -> menu Tien luong
 *   - insurance.view  -> menu BHXH va Cong doan
 *   - assets.view     -> menu Tai san co dinh / CCDC
 *   - assets.manage   -> Nhap so du dau ky FA/CCDC
 *   - admin.manage    -> Phan quyen ke toan
 *
 * Ket qua: Admin va chief_accountant se thay day du cac menu bi an.
 */

import { sql, poolPromise } from '../../src/config/db.js';

// 5 permissions bi thieu trong DB
const MISSING_PERMS = [
  { name: 'Xem phan he tien luong',          code: 'payroll.view',   module: 'payroll'   },
  { name: 'Xem phan he bao hiem xa hoi',     code: 'insurance.view', module: 'insurance' },
  { name: 'Xem phan he tai san co dinh',     code: 'assets.view',    module: 'assets'    },
  { name: 'Quan ly tai san (nang cao)',       code: 'assets.manage',  module: 'assets'    },
  { name: 'Quan tri nguoi dung va phan quyen', code: 'admin.manage', module: 'system'    },
];

// Cac permission nay cung cap cho chief_accountant
const CHIEF_PERM_CODES = ['payroll.view', 'insurance.view', 'assets.view', 'assets.manage'];

async function run() {
  try {
    console.log('=== Migration 004: Them permission con thieu ===');
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    let added = 0;

    for (const p of MISSING_PERMS) {
      // Kiem tra da ton tai chua
      const check = await new sql.Request(transaction)
        .input('code', sql.VarChar, p.code)
        .query('SELECT id FROM permissions WHERE code = @code');

      let permId;
      if (check.recordset.length > 0) {
        permId = check.recordset[0].id;
        console.log('  skip (exists):', p.code);
      } else {
        const ins = await new sql.Request(transaction)
          .input('pname',  sql.NVarChar, p.name)
          .input('pcode',  sql.VarChar,  p.code)
          .input('pmod',   sql.VarChar,  p.module)
          .query(`
            INSERT INTO permissions (name, code, module)
            OUTPUT inserted.id
            VALUES (@pname, @pcode, @pmod)
          `);
        permId = ins.recordset[0].id;
        console.log('  + Added:', p.code);
        added++;
      }

      // Cap quyen cho admin
      const adminRole = await new sql.Request(transaction)
        .input('rc', sql.VarChar, 'admin')
        .query('SELECT id FROM roles WHERE code = @rc');

      if (adminRole.recordset.length > 0) {
        const rid = adminRole.recordset[0].id;
        const existing = await new sql.Request(transaction)
          .input('rid', sql.UniqueIdentifier, rid)
          .input('pid', sql.UniqueIdentifier, permId)
          .query('SELECT 1 FROM role_permissions WHERE role_id = @rid AND permission_id = @pid');
        if (existing.recordset.length === 0) {
          await new sql.Request(transaction)
            .input('rid', sql.UniqueIdentifier, rid)
            .input('pid', sql.UniqueIdentifier, permId)
            .query('INSERT INTO role_permissions (role_id, permission_id) VALUES (@rid, @pid)');
          console.log('    -> Granted to admin');
        }
      }

      // Cap quyen cho chief_accountant (tru admin.manage)
      if (CHIEF_PERM_CODES.includes(p.code)) {
        const chiefRole = await new sql.Request(transaction)
          .input('rc', sql.VarChar, 'chief_accountant')
          .query('SELECT id FROM roles WHERE code = @rc');

        if (chiefRole.recordset.length > 0) {
          const cid = chiefRole.recordset[0].id;
          const ex2 = await new sql.Request(transaction)
            .input('rid', sql.UniqueIdentifier, cid)
            .input('pid', sql.UniqueIdentifier, permId)
            .query('SELECT 1 FROM role_permissions WHERE role_id = @rid AND permission_id = @pid');
          if (ex2.recordset.length === 0) {
            await new sql.Request(transaction)
              .input('rid', sql.UniqueIdentifier, cid)
              .input('pid', sql.UniqueIdentifier, permId)
              .query('INSERT INTO role_permissions (role_id, permission_id) VALUES (@rid, @pid)');
            console.log('    -> Granted to chief_accountant');
          }
        }
      }
    }

    await transaction.commit();
    console.log('');
    console.log('=== Migration 004 hoan tat! Them', added, 'permission moi ===');
    process.exit(0);
  } catch (err) {
    console.error('Migration 004 that bai:', err.message);
    process.exit(1);
  }
}

run();
