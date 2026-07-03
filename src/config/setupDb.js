import bcrypt from 'bcryptjs';
import { sql, poolPromise } from './db.js';

const setupSql = `
-- Create users table
IF OBJECT_ID('users', 'U') IS NULL
CREATE TABLE users (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NULL,
    password_hash VARCHAR(255) NOT NULL,
    status CHAR(1) DEFAULT '1',
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME DEFAULT GETDATE()
);

-- Create roles table
IF OBJECT_ID('roles', 'U') IS NULL
CREATE TABLE roles (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(50) NOT NULL UNIQUE,
    code VARCHAR(50) NOT NULL UNIQUE,
    description NVARCHAR(255) NULL
);

-- Create permissions table
IF OBJECT_ID('permissions', 'U') IS NULL
CREATE TABLE permissions (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    module VARCHAR(50) NOT NULL
);

-- Create role_permissions table
IF OBJECT_ID('role_permissions', 'U') IS NULL
CREATE TABLE role_permissions (
    role_id UNIQUEIDENTIFIER FOREIGN KEY REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UNIQUEIDENTIFIER FOREIGN KEY REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- Create user_roles table
IF OBJECT_ID('user_roles', 'U') IS NULL
CREATE TABLE user_roles (
    user_id UNIQUEIDENTIFIER FOREIGN KEY REFERENCES users(id) ON DELETE CASCADE,
    role_id UNIQUEIDENTIFIER FOREIGN KEY REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

-- Create audit_logs table
IF OBJECT_ID('audit_logs', 'U') IS NULL
CREATE TABLE audit_logs (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    record_id VARCHAR(50) NOT NULL,
    old_values NVARCHAR(MAX) NULL,
    new_values NVARCHAR(MAX) NULL,
    ip_address VARCHAR(45) NULL,
    created_at DATETIME DEFAULT GETDATE()
);
`;

async function run() {
  try {
    console.log('Connecting to database...');
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    
    await transaction.begin();
    console.log('Executing tables creation schema...');
    
    // 1. Create tables
    await new sql.Request(transaction).query(setupSql);
    console.log('Tables schema created successfully.');

    // 2. Clear existing auth data if any to ensure clean seed
    await new sql.Request(transaction).query(`
      DELETE FROM user_roles;
      DELETE FROM role_permissions;
      DELETE FROM permissions;
      DELETE FROM roles;
      DELETE FROM users;
    `);

    // 3. Insert Permissions
    console.log('Seeding permissions...');
    const permissions = [
      { name: 'Xem Dashboard', code: 'dashboard.view', module: 'dashboard' },
      { name: 'Xem danh mục tài khoản', code: 'accounts.view', module: 'accounts' },
      { name: 'Sửa danh mục tài khoản', code: 'accounts.update', module: 'accounts' },
      { name: 'Xem danh mục đối tác', code: 'partners.view', module: 'partners' },
      { name: 'Tạo danh mục đối tác', code: 'partners.create', module: 'partners' },
      { name: 'Sửa danh mục đối tác', code: 'partners.update', module: 'partners' },
      { name: 'Xem phiếu kế toán', code: 'jv.view', module: 'jv' },
      { name: 'Tạo phiếu kế toán', code: 'jv.create', module: 'jv' },
      { name: 'Sửa phiếu kế toán', code: 'jv.update', module: 'jv' },
      { name: 'Xóa phiếu kế toán', code: 'jv.delete', module: 'jv' },
      { name: 'Duyệt phiếu kế toán', code: 'jv.approve', module: 'jv' },
      { name: 'Hủy phiếu kế toán', code: 'jv.cancel', module: 'jv' },
      { name: 'Xem phiếu thu chi tiền mặt', code: 'cash.view', module: 'cash' },
      { name: 'Tạo phiếu thu chi tiền mặt', code: 'cash.create', module: 'cash' },
      { name: 'Xem phiếu thu chi ngân hàng', code: 'bank.view', module: 'bank' },
      { name: 'Tạo phiếu thu chi ngân hàng', code: 'bank.create', module: 'bank' },
      { name: 'Xem báo cáo tài chính', code: 'reports.view', module: 'reports' },
      { name: 'Quản trị hệ thống', code: 'admin.view', module: 'system' }
    ];

    const permMap = {};
    for (const p of permissions) {
      const result = await new sql.Request(transaction)
        .input('name', sql.NVarChar, p.name)
        .input('code', sql.VarChar, p.code)
        .input('module', sql.VarChar, p.module)
        .query(`
          INSERT INTO permissions (name, code, module) 
          OUTPUT inserted.id, inserted.code 
          VALUES (@name, @code, @module)
        `);
      const inserted = result.recordset[0];
      permMap[inserted.code] = inserted.id;
    }
    console.log(`Inserted ${permissions.length} permissions.`);

    // 4. Insert Roles
    console.log('Seeding roles...');
    const roles = [
      { name: 'Quản trị hệ thống', code: 'admin', desc: 'Quản trị toàn bộ hệ thống' },
      { name: 'Kế toán trưởng', code: 'chief_accountant', desc: 'Duyệt và hủy ghi sổ chứng từ, xem báo cáo' },
      { name: 'Kế toán viên', code: 'accountant', desc: 'Lập chứng từ thu chi, phiếu kế toán' },
      { name: 'Thủ quỹ', code: 'treasurer', desc: 'Xem số dư quỹ tiền mặt và ngân hàng' }
    ];

    const roleMap = {};
    for (const r of roles) {
      const result = await new sql.Request(transaction)
        .input('name', sql.NVarChar, r.name)
        .input('code', sql.VarChar, r.code)
        .input('desc', sql.NVarChar, r.desc)
        .query(`
          INSERT INTO roles (name, code, description)
          OUTPUT inserted.id, inserted.code
          VALUES (@name, @code, @desc)
        `);
      const inserted = result.recordset[0];
      roleMap[inserted.code] = inserted.id;
    }
    console.log(`Inserted ${roles.length} roles.`);

    // 5. Map Permissions to Roles
    console.log('Mapping permissions to roles...');
    
    // Helper function to link permissions to a role
    const linkPermissions = async (roleCode, permCodes) => {
      const rId = roleMap[roleCode];
      for (const pCode of permCodes) {
        const pId = permMap[pCode];
        await new sql.Request(transaction)
          .input('rId', sql.UniqueIdentifier, rId)
          .input('pId', sql.UniqueIdentifier, pId)
          .query('INSERT INTO role_permissions (role_id, permission_id) VALUES (@rId, @pId)');
      }
    };

    // Admin: gets all permissions
    await linkPermissions('admin', Object.keys(permMap));

    // Chief Accountant: gets everything except admin.view
    const chiefPerms = Object.keys(permMap).filter(c => c !== 'admin.view');
    await linkPermissions('chief_accountant', chiefPerms);

    // Accountant: can view, create, update, delete vouchers/partners, but cannot jv.approve or jv.cancel or admin.view
    const accountantPerms = [
      'dashboard.view', 'accounts.view', 'partners.view', 'partners.create', 'partners.update',
      'jv.view', 'jv.create', 'jv.update', 'jv.delete',
      'cash.view', 'cash.create', 'bank.view', 'bank.create', 'reports.view'
    ];
    await linkPermissions('accountant', accountantPerms);

    // Treasurer: can only view cash, bank and dashboard
    const treasurerPerms = ['dashboard.view', 'accounts.view', 'partners.view', 'cash.view', 'bank.view'];
    await linkPermissions('treasurer', treasurerPerms);

    // 6. Insert Users
    console.log('Seeding users...');
    const users = [
      { username: 'admin', email: 'admin@minierp.vn', pass: 'admin123', role: 'admin' },
      { username: 'kttruong', email: 'kttruong@minierp.vn', pass: 'kttruong123', role: 'chief_accountant' },
      { username: 'ktvien', email: 'ktvien@minierp.vn', pass: 'ktvien123', role: 'accountant' },
      { username: 'thuquy', email: 'thuquy@minierp.vn', pass: 'thuquy123', role: 'treasurer' }
    ];

    for (const u of users) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(u.pass, salt);
      
      const result = await new sql.Request(transaction)
        .input('username', sql.VarChar, u.username)
        .input('email', sql.VarChar, u.email)
        .input('hash', sql.VarChar, hash)
        .query(`
          INSERT INTO users (username, email, password_hash, status)
          OUTPUT inserted.id
          VALUES (@username, @email, @hash, '1')
        `);
      const uId = result.recordset[0].id;
      const rId = roleMap[u.role];
      
      await new sql.Request(transaction)
        .input('uId', sql.UniqueIdentifier, uId)
        .input('rId', sql.UniqueIdentifier, rId)
        .query('INSERT INTO user_roles (user_id, role_id) VALUES (@uId, @rId)');
    }
    console.log('Users seeded successfully.');

    await transaction.commit();
    console.log('Database Auth setup completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Setup failed, rolling back Transaction. Error details: ', err);
    process.exit(1);
  }
}

run();
