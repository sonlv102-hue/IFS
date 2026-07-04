import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'minierp_jwt_secret_key_2026_safe';

// Admin luôn có full quyền — bypass mọi permission check
const isAdmin = (user) => user && user.role === 'admin';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  // Cho phép token qua query param ?token= (dùng cho window.open() print popup)
  const token = (authHeader && authHeader.split(' ')[1]) || req.query.token;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Yêu cầu Token xác thực.'
      }
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token không hợp lệ hoặc đã hết hạn.'
        }
      });
    }
    
    req.user = user;
    next();
  });
}

export function requirePermission(permissionCode) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện hành động này.' }
      });
    }

    // Admin luôn được phép — không cần kiểm tra permissions table
    if (isAdmin(req.user)) return next();

    if (!req.user.permissions || !req.user.permissions.includes(permissionCode)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Không có quyền truy cập: Yêu cầu quyền '${permissionCode}'.`
        }
      });
    }

    next();
  };
}

export function requireVoucherPermission(action) {
  return (req, res, next) => {
    const { type } = req.params;
    if (!req.user) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện hành động này.' }
      });
    }

    // Admin luôn được phép — không cần kiểm tra permissions table
    if (isAdmin(req.user)) return next();

    if (!req.user.permissions) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện hành động này.' }
      });
    }

    const permissions = req.user.permissions;
    let requiredPerm = '';
    
    if (type === 'PK1') {
      if (action === 'view') requiredPerm = 'jv.view';
      else if (action === 'write') requiredPerm = 'jv.create';
      else if (action === 'delete') requiredPerm = 'jv.delete';
      else if (action === 'approve') requiredPerm = 'jv.approve';
      else if (action === 'cancel') requiredPerm = 'jv.cancel';
    } else if (type === 'PC1' || type === 'PT1') {
      if (action === 'view') requiredPerm = 'cash.view';
      else requiredPerm = 'cash.create';
    } else if (type === 'BC1' || type === 'BN1') {
      if (action === 'view') requiredPerm = 'bank.view';
      else requiredPerm = 'bank.create';
    }

    if (requiredPerm && !permissions.includes(requiredPerm)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Không có quyền truy cập: Yêu cầu quyền '${requiredPerm}'.`
        }
      });
    }
    
    next();
  };
}
