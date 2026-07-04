import bcrypt from 'bcryptjs';
import { sql, poolPromise } from '../config/db.js';
import { logAudit } from '../utils/logger.js';

// Gộp danh sách vai trò cho từng user (tránh STRING_AGG vì SQL Server 2016)
async function attachRoles(pool, users) {
  if (users.length === 0) return users;
  const rolesResult = await new sql.Request(pool).query(`
    SELECT ur.user_id, r.code, r.name
    FROM user_roles ur JOIN roles r ON r.id = ur.role_id
  `);
  const byUser = {};
  for (const r of rolesResult.recordset) {
    (byUser[r.user_id] = byUser[r.user_id] || []).push({ code: r.code, name: r.name });
  }
  return users.map(u => ({ ...u, roles: byUser[u.id] || [] }));
}

// 1. GET /api/v1/users
export async function getUsers(req, res) {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(`
      SELECT id, username, email, status, created_at, updated_at FROM users ORDER BY username
    `);
    const users = await attachRoles(pool, result.recordset);
    return res.json({ success: true, data: users });
  } catch (err) {
    console.error('Error in getUsers:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Truy xuất danh sách người dùng thất bại.' } });
  }
}

// 2. GET /api/v1/roles
export async function getRoles(req, res) {
  try {
    const pool = await poolPromise;
    const roles = await new sql.Request(pool).query(`SELECT id, code, name, description FROM roles ORDER BY name`);
    const perms = await new sql.Request(pool).query(`
      SELECT rp.role_id, p.code, p.name, p.module
      FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
    `);
    const byRole = {};
    for (const p of perms.recordset) {
      (byRole[p.role_id] = byRole[p.role_id] || []).push({ code: p.code, name: p.name, module: p.module });
    }
    return res.json({
      success: true,
      data: roles.recordset.map(r => ({ ...r, permissions: byRole[r.id] || [] }))
    });
  } catch (err) {
    console.error('Error in getRoles:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Truy xuất danh sách vai trò thất bại.' } });
  }
}

// 3. POST /api/v1/users  { username, email, password, role_codes: [] }
export async function createUser(req, res) {
  const { username, email, password, role_codes } = req.body;

  if (!username || !/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Tên đăng nhập 3-50 ký tự, chỉ gồm chữ, số, dấu chấm, gạch.' } });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Mật khẩu tối thiểu 6 ký tự.' } });
  }
  if (!Array.isArray(role_codes) || role_codes.length === 0) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Phải gán ít nhất một vai trò.' } });
  }

  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    const dup = await new sql.Request(transaction)
      .input('u', sql.VarChar, username)
      .query('SELECT id FROM users WHERE username = @u');
    if (dup.recordset.length > 0) {
      await transaction.rollback();
      return res.status(400).json({ success: false, error: { code: 'DUPLICATE', message: 'Tên đăng nhập đã tồn tại.' } });
    }

    const hash = await bcrypt.hash(password, await bcrypt.genSalt(10));
    const created = await new sql.Request(transaction)
      .input('u', sql.VarChar, username)
      .input('e', sql.VarChar, email || null)
      .input('h', sql.VarChar, hash)
      .query(`INSERT INTO users (username, email, password_hash, status) OUTPUT inserted.id VALUES (@u, @e, @h, '1')`);
    const userId = created.recordset[0].id;

    for (const code of role_codes) {
      const linked = await new sql.Request(transaction)
        .input('uId', sql.UniqueIdentifier, userId)
        .input('code', sql.VarChar, code)
        .query(`
          INSERT INTO user_roles (user_id, role_id)
          SELECT @uId, id FROM roles WHERE code = @code
        `);
      if (linked.rowsAffected[0] === 0) throw new Error(`Vai trò không tồn tại: ${code}`);
    }

    await logAudit(req.user.username, 'CREATE', 'users', username, null, { username, email, role_codes }, req.ip);
    await transaction.commit();
    return res.json({ success: true, message: 'Tạo người dùng thành công.', data: { id: userId, username } });
  } catch (err) {
    await transaction.rollback();
    console.error('Error in createUser:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message || 'Tạo người dùng thất bại.' } });
  }
}

// 4. PUT /api/v1/users/:id/status  { status: '0' | '1' }
export async function setUserStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;

  if (!['0', '1'].includes(status)) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: "Trạng thái phải là '0' (khóa) hoặc '1' (hoạt động)." } });
  }
  if (id === req.user.userId) {
    return res.status(400).json({ success: false, error: { code: 'SELF_ACTION', message: 'Không thể tự khóa/mở tài khoản của chính mình.' } });
  }

  try {
    const pool = await poolPromise;
    const current = await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT username, status FROM users WHERE id = @id');
    if (current.recordset.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng.' } });
    }

    await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .input('s', sql.Char(1), status)
      .query('UPDATE users SET status = @s, updated_at = GETDATE() WHERE id = @id');

    await logAudit(req.user.username, 'UPDATE', 'users', current.recordset[0].username,
      { status: current.recordset[0].status }, { status }, req.ip);
    return res.json({ success: true, message: status === '1' ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.' });
  } catch (err) {
    console.error('Error in setUserStatus:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Cập nhật trạng thái thất bại.' } });
  }
}

// 5. PUT /api/v1/users/:id/roles  { role_codes: [] }
export async function setUserRoles(req, res) {
  const { id } = req.params;
  const { role_codes } = req.body;

  if (!Array.isArray(role_codes) || role_codes.length === 0) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Phải gán ít nhất một vai trò.' } });
  }
  if (id === req.user.userId) {
    return res.status(400).json({ success: false, error: { code: 'SELF_ACTION', message: 'Không thể tự thay đổi vai trò của chính mình.' } });
  }

  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    const current = await new sql.Request(transaction)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT username FROM users WHERE id = @id');
    if (current.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng.' } });
    }

    const oldRoles = await new sql.Request(transaction)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = @id');

    await new sql.Request(transaction)
      .input('id', sql.UniqueIdentifier, id)
      .query('DELETE FROM user_roles WHERE user_id = @id');
    for (const code of role_codes) {
      const linked = await new sql.Request(transaction)
        .input('uId', sql.UniqueIdentifier, id)
        .input('code', sql.VarChar, code)
        .query('INSERT INTO user_roles (user_id, role_id) SELECT @uId, id FROM roles WHERE code = @code');
      if (linked.rowsAffected[0] === 0) throw new Error(`Vai trò không tồn tại: ${code}`);
    }

    await logAudit(req.user.username, 'UPDATE', 'user_roles', current.recordset[0].username,
      { roles: oldRoles.recordset.map(r => r.code) }, { roles: role_codes }, req.ip);
    await transaction.commit();
    return res.json({ success: true, message: 'Cập nhật vai trò thành công. Người dùng cần đăng nhập lại để quyền mới có hiệu lực.' });
  } catch (err) {
    await transaction.rollback();
    console.error('Error in setUserRoles:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message || 'Cập nhật vai trò thất bại.' } });
  }
}

// 6. GET /api/v1/permissions — danh sách tất cả quyền trong hệ thống
export async function getPermissions(req, res) {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(
      `SELECT id, code, name, module FROM permissions ORDER BY module, code`
    );
    return res.json({ success: true, data: result.recordset });
  } catch (err) {
    console.error('Error in getPermissions:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Truy xuất quyền thất bại.' } });
  }
}

// 7. POST /api/v1/roles  { code, name, description, permission_codes: [] }
export async function createRole(req, res) {
  const { code, name, description, permission_codes } = req.body;
  if (!code || !/^[a-zA-Z0-9_.]{2,30}$/.test(code)) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Mã vai trò 2-30 ký tự (chữ, số, dấu chấm, gạch dưới).' } });
  }
  if (!name || name.trim().length < 2) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Tên vai trò tối thiểu 2 ký tự.' } });
  }

  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const dup = await new sql.Request(transaction).input('c', sql.VarChar, code).query('SELECT id FROM roles WHERE code = @c');
    if (dup.recordset.length > 0) {
      await transaction.rollback();
      return res.status(400).json({ success: false, error: { code: 'DUPLICATE', message: 'Mã vai trò đã tồn tại.' } });
    }
    const inserted = await new sql.Request(transaction)
      .input('c', sql.VarChar, code)
      .input('n', sql.NVarChar, name.trim())
      .input('d', sql.NVarChar, description || null)
      .query(`INSERT INTO roles (code, name, description) OUTPUT inserted.id VALUES (@c, @n, @d)`);
    const roleId = inserted.recordset[0].id;

    if (Array.isArray(permission_codes) && permission_codes.length > 0) {
      for (const pc of permission_codes) {
        await new sql.Request(transaction)
          .input('rid', sql.UniqueIdentifier, roleId)
          .input('pc', sql.VarChar, pc)
          .query(`INSERT INTO role_permissions (role_id, permission_id) SELECT @rid, id FROM permissions WHERE code = @pc`);
      }
    }
    await logAudit(req.user.username, 'CREATE', 'roles', code, null, { code, name, permission_codes }, req.ip);
    await transaction.commit();
    return res.json({ success: true, message: 'Tạo vai trò thành công.', data: { id: roleId, code, name } });
  } catch (err) {
    await transaction.rollback();
    console.error('Error in createRole:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message || 'Tạo vai trò thất bại.' } });
  }
}

// 8. PUT /api/v1/roles/:id  { name, description }
export async function updateRole(req, res) {
  const { id } = req.params;
  const { name, description } = req.body;
  if (!name || name.trim().length < 2) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Tên vai trò tối thiểu 2 ký tự.' } });
  }
  try {
    const pool = await poolPromise;
    const current = await new sql.Request(pool).input('id', sql.UniqueIdentifier, id).query('SELECT code, name FROM roles WHERE id = @id');
    if (current.recordset.length === 0) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vai trò không tồn tại.' } });
    // Không cho sửa vai trò system
    if (['admin', 'viewer'].includes(current.recordset[0].code)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Không thể sửa vai trò hệ thống mặc định.' } });
    }
    await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .input('n', sql.NVarChar, name.trim())
      .input('d', sql.NVarChar, description || null)
      .query('UPDATE roles SET name = @n, description = @d WHERE id = @id');
    await logAudit(req.user.username, 'UPDATE', 'roles', current.recordset[0].code,
      { name: current.recordset[0].name }, { name }, req.ip);
    return res.json({ success: true, message: 'Cập nhật vai trò thành công.' });
  } catch (err) {
    console.error('Error in updateRole:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Cập nhật vai trò thất bại.' } });
  }
}

// 9. DELETE /api/v1/roles/:id
export async function deleteRole(req, res) {
  const { id } = req.params;
  try {
    const pool = await poolPromise;
    const current = await new sql.Request(pool).input('id', sql.UniqueIdentifier, id).query('SELECT code FROM roles WHERE id = @id');
    if (current.recordset.length === 0) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vai trò không tồn tại.' } });
    if (['admin', 'viewer'].includes(current.recordset[0].code)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Không thể xóa vai trò hệ thống mặc định.' } });
    }
    const inUse = await new sql.Request(pool).input('id', sql.UniqueIdentifier, id).query('SELECT COUNT(*) as cnt FROM user_roles WHERE role_id = @id');
    if (inUse.recordset[0].cnt > 0) {
      return res.status(400).json({ success: false, error: { code: 'IN_USE', message: `Vai trò đang được gán cho ${inUse.recordset[0].cnt} người dùng. Gỡ vai trò trước khi xóa.` } });
    }
    const pool2 = await poolPromise;
    await new sql.Request(pool2).input('id', sql.UniqueIdentifier, id).query('DELETE FROM role_permissions WHERE role_id = @id');
    await new sql.Request(pool2).input('id', sql.UniqueIdentifier, id).query('DELETE FROM roles WHERE id = @id');
    await logAudit(req.user.username, 'DELETE', 'roles', current.recordset[0].code, null, null, req.ip);
    return res.json({ success: true, message: 'Đã xóa vai trò.' });
  } catch (err) {
    console.error('Error in deleteRole:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Xóa vai trò thất bại.' } });
  }
}

// 10. PUT /api/v1/roles/:id/permissions  { permission_codes: [] }
export async function setRolePermissions(req, res) {
  const { id } = req.params;
  const { permission_codes } = req.body;
  if (!Array.isArray(permission_codes)) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'permission_codes phải là mảng.' } });
  }
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const current = await new sql.Request(transaction).input('id', sql.UniqueIdentifier, id).query('SELECT code FROM roles WHERE id = @id');
    if (current.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vai trò không tồn tại.' } });
    }
    const oldPerms = await new sql.Request(transaction).input('id', sql.UniqueIdentifier, id)
      .query('SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = @id');

    await new sql.Request(transaction).input('id', sql.UniqueIdentifier, id).query('DELETE FROM role_permissions WHERE role_id = @id');
    for (const pc of permission_codes) {
      await new sql.Request(transaction)
        .input('rid', sql.UniqueIdentifier, id)
        .input('pc', sql.VarChar, pc)
        .query('INSERT INTO role_permissions (role_id, permission_id) SELECT @rid, id FROM permissions WHERE code = @pc');
    }
    await logAudit(req.user.username, 'UPDATE', 'role_permissions', current.recordset[0].code,
      { permissions: oldPerms.recordset.map(p => p.code) }, { permissions: permission_codes }, req.ip);
    await transaction.commit();
    return res.json({ success: true, message: 'Cập nhật quyền cho vai trò thành công. Người dùng cần đăng nhập lại để thay đổi có hiệu lực.' });
  } catch (err) {
    await transaction.rollback();
    console.error('Error in setRolePermissions:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message || 'Cập nhật quyền thất bại.' } });
  }
}

// 6. POST /api/v1/users/:id/reset-password  { new_password }
export async function resetPassword(req, res) {
  const { id } = req.params;
  const { new_password } = req.body;

  if (!new_password || new_password.length < 6) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Mật khẩu mới tối thiểu 6 ký tự.' } });
  }

  try {
    const pool = await poolPromise;
    const current = await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT username FROM users WHERE id = @id');
    if (current.recordset.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng.' } });
    }

    const hash = await bcrypt.hash(new_password, await bcrypt.genSalt(10));
    await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .input('h', sql.VarChar, hash)
      .query('UPDATE users SET password_hash = @h, updated_at = GETDATE() WHERE id = @id');

    await logAudit(req.user.username, 'UPDATE', 'users', current.recordset[0].username,
      null, { action: 'reset_password' }, req.ip);
    return res.json({ success: true, message: 'Đặt lại mật khẩu thành công.' });
  } catch (err) {
    console.error('Error in resetPassword:', err);
    return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Đặt lại mật khẩu thất bại.' } });
  }
}
