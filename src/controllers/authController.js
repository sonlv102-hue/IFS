import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { sql, poolPromise } from '../config/db.js';
import dotenv from 'dotenv';
import { logAudit } from '../utils/logger.js';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'minierp_jwt_secret_key_2026_safe';

export async function login(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'MISSING_FIELDS',
        message: 'Tên đăng nhập và mật khẩu không được để trống.'
      }
    });
  }

  try {
    const pool = await poolPromise;

    // 1. Get user details
    const userResult = await new sql.Request(pool)
      .input('username', sql.VarChar, username)
      .query('SELECT * FROM users WHERE username = @username');

    const user = userResult.recordset[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Tên đăng nhập hoặc mật khẩu không chính xác.'
        }
      });
    }

    if (user.status !== '1') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'USER_INACTIVE',
          message: 'Tài khoản của bạn đã bị khóa hoặc ngừng kích hoạt.'
        }
      });
    }

    // 2. Verify password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Tên đăng nhập hoặc mật khẩu không chính xác.'
        }
      });
    }

    // 3. Get user roles and permissions
    const rolesResult = await new sql.Request(pool)
      .input('userId', sql.UniqueIdentifier, user.id)
      .query(`
        SELECT r.code AS role_code, r.name AS role_name 
        FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = @userId
      `);

    const role = rolesResult.recordset[0];
    const roleCode = role ? role.role_code : 'user';
    const roleName = role ? role.role_name : 'Người dùng';

    const permissionsResult = await new sql.Request(pool)
      .input('userId', sql.UniqueIdentifier, user.id)
      .query(`
        SELECT DISTINCT p.code
        FROM user_roles ur
        JOIN role_permissions rp ON ur.role_id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE ur.user_id = @userId
      `);

    const permissions = permissionsResult.recordset.map(row => row.code);

    // 4. Generate JWT Token
    const payload = {
      userId: user.id,
      username: user.username,
      role: roleCode,
      roleName: roleName,
      permissions: permissions
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    // 5. Log audit trail
    await logAudit(user.username, 'LOGIN', 'users', user.username, null, { action: 'login', time: new Date() }, req.ip);

    return res.json({
      success: true,
      message: 'Đăng nhập thành công',
      data: {
        token: token,
        user: {
          username: user.username,
          email: user.email,
          role: roleCode,
          roleName: roleName,
          permissions: permissions
        }
      }
    });

  } catch (err) {
    console.error('Login error: ', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Đã xảy ra lỗi hệ thống khi đăng nhập.'
      }
    });
  }
}
