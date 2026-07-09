import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'minierp_jwt_secret_key_2026_safe';

// Admin luôn có full quyền — bypass mọi permission check
const isAdmin = (user) => user && user.role === 'admin';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  // Chỉ nhận token qua header Authorization — token trong URL bị lộ qua history/log
  const token = authHeader && authHeader.split(' ')[1];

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
    // NAV-T03: chuẩn hoá hoa/thường giống getHeaderTableName()/getDetailTableName()
    // (voucherService.js) — trước đây so khớp phân biệt hoa/thường bên dưới khiến
    // một type không khớp whitelist (vd chữ thường, hoặc chuỗi lạ) rơi vào nhánh
    // không gán requiredPerm, và request bị lọt qua kiểm tra quyền hoàn toàn.
    const type = (req.params.type || '').toUpperCase();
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
      else if (action === 'update') requiredPerm = 'jv.update';
      else if (action === 'delete') requiredPerm = 'jv.delete';
      else if (action === 'approve') requiredPerm = 'jv.approve';
      else if (action === 'cancel') requiredPerm = 'jv.cancel';
    } else if (type === 'PC1' || type === 'PT1') {
      // IFS-G1-ACTION-PERMISSION-T01: mirror đúng mô hình jv (mỗi hành động 1 quyền riêng) —
      // trước đây write/update/delete/approve/cancel đều dùng chung cash.create, nghĩa là ai
      // tạo được phiếu cũng tự duyệt/tự hủy được, không có phân tách nhiệm vụ.
      if (action === 'view') requiredPerm = 'cash.view';
      else if (action === 'write') requiredPerm = 'cash.create';
      else if (action === 'update') requiredPerm = 'cash.update';
      else if (action === 'delete') requiredPerm = 'cash.delete';
      else if (action === 'approve') requiredPerm = 'cash.approve';
      else if (action === 'cancel') requiredPerm = 'cash.cancel';
    } else if (type === 'BC1' || type === 'BN1') {
      if (action === 'view') requiredPerm = 'bank.view';
      else if (action === 'write') requiredPerm = 'bank.create';
      else if (action === 'update') requiredPerm = 'bank.update';
      else if (action === 'delete') requiredPerm = 'bank.delete';
      else if (action === 'approve') requiredPerm = 'bank.approve';
      else if (action === 'cancel') requiredPerm = 'bank.cancel';
    } else {
      // NAV-T03: loại chứng từ ngoài whitelist — từ chối rõ ràng thay vì để
      // requiredPerm rỗng lọt qua kiểm tra bên dưới (đây chính là lỗ hổng cũ:
      // role không có bất kỳ quyền jv/cash/bank nào vẫn gọi được API nếu type
      // không khớp so sánh phân biệt hoa/thường).
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_VOUCHER_TYPE', message: `Loại chứng từ '${req.params.type}' không được hỗ trợ.` }
      });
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
