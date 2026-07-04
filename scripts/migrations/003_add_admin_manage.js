// Migration 003 (SEED, idempotent): thêm quyền admin.manage (Quản trị người dùng)
// và gán cho vai trò admin. Rollback: DELETE quyền admin.manage.
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV',
  options: { encrypt: false, trustServerCertificate: true }
};
if (process.env.DB_USER) { config.user = process.env.DB_USER; config.password = process.env.DB_PASSWORD; }

const pool = await new sql.ConnectionPool(config).connect();
await pool.request().query(`
  IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'admin.manage')
    INSERT INTO permissions (name, code, module)
    VALUES (N'Quản trị người dùng và phân quyền', 'admin.manage', 'system');

  DECLARE @pid UNIQUEIDENTIFIER = (SELECT id FROM permissions WHERE code = 'admin.manage');
  DECLARE @rid UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'admin');
  IF @pid IS NOT NULL AND @rid IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM role_permissions WHERE role_id = @rid AND permission_id = @pid)
    INSERT INTO role_permissions (role_id, permission_id) VALUES (@rid, @pid);
`);
console.log('Permission admin.manage created and granted to role admin.');
await pool.close();
