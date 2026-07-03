import { sql, poolPromise } from '../config/db.js';
import { logAudit } from '../utils/logger.js';

export async function getPartners(req, res) {
  const { search, type, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const pool = await poolPromise;
    let queryConditions = [];
    const request = new sql.Request(pool);

    if (search) {
      queryConditions.push('(ma_kh LIKE @search OR ten_kh LIKE @search OR ma_so_thue LIKE @search)');
      request.input('search', sql.NVarChar, `%${search}%`);
    }

    if (type) {
      if (type === 'customer') {
        queryConditions.push('kh_yn = 1');
      } else if (type === 'supplier') {
        queryConditions.push('cc_yn = 1');
      } else if (type === 'employee') {
        queryConditions.push('nvbp_yn = 1');
      }
    }

    let whereClause = queryConditions.length > 0 ? ' WHERE ' + queryConditions.join(' AND ') : '';
    
    // Count total rows for pagination
    const countResult = await request.query(`SELECT COUNT(*) AS total FROM dmkh ${whereClause}`);
    const totalCount = countResult.recordset[0].total;

    // Get paginated rows (SQL Server OFFSET FETCH syntax)
    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parseInt(limit));
    
    const rowsResult = await request.query(`
      SELECT ma_kh, ten_kh, ma_so_thue, dia_chi, dien_thoai, e_mail, kh_yn, cc_yn, nvbp_yn, status 
      FROM dmkh 
      ${whereClause}
      ORDER BY ma_kh
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return res.json({
      success: true,
      message: 'Lấy danh mục khách hàng thành công',
      data: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        items: rowsResult.recordset
      }
    });
  } catch (err) {
    console.error('Error in getPartners:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy danh sách khách hàng thất bại.'
      }
    });
  }
}

export async function getPartnerByMa(req, res) {
  const { ma } = req.params;

  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool)
      .input('ma_kh', sql.VarChar, ma)
      .query(`
        SELECT ma_kh, ten_kh, ma_so_thue, dia_chi, dien_thoai, e_mail, kh_yn, cc_yn, nvbp_yn, status 
        FROM dmkh 
        WHERE ma_kh = @ma_kh
      `);

    const partner = result.recordset[0];
    if (!partner) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Đối tác '${ma}' không tồn tại.`
        }
      });
    }

    return res.json({
      success: true,
      data: partner
    });
  } catch (err) {
    console.error('Error in getPartnerByMa:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy chi tiết đối tác thất bại.'
      }
    });
  }
}

export async function createPartner(req, res) {
  const { ma_kh, ten_kh, ma_so_thue, dia_chi, dien_thoai, e_mail, kh_yn = 0, cc_yn = 0, nvbp_yn = 0 } = req.body;

  if (!ma_kh || !ten_kh) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Mã đối tác và tên đối tác không được để trống.'
      }
    });
  }

  try {
    const pool = await poolPromise;

    // Check if ma_kh already exists
    const checkResult = await new sql.Request(pool)
      .input('ma_kh', sql.VarChar, ma_kh)
      .query('SELECT COUNT(*) AS cnt FROM dmkh WHERE ma_kh = @ma_kh');
    
    if (checkResult.recordset[0].cnt > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'DUPLICATE_KEY',
          message: `Mã đối tác '${ma_kh}' đã tồn tại trong hệ thống.`
        }
      });
    }

    // Insert new partner
    await new sql.Request(pool)
      .input('ma_kh', sql.VarChar, ma_kh)
      .input('ten_kh', sql.NVarChar, ten_kh)
      .input('mst', sql.VarChar, ma_so_thue || '')
      .input('dc', sql.NVarChar, dia_chi || '')
      .input('dt', sql.VarChar, dien_thoai || '')
      .input('email', sql.VarChar, e_mail || '')
      .input('kh', sql.Numeric(5,0), kh_yn)
      .input('cc', sql.Numeric(5,0), cc_yn)
      .input('nv', sql.Numeric(5,0), nvbp_yn)
      .query(`
        INSERT INTO dmkh (ma_kh, ten_kh, ma_so_thue, dia_chi, dien_thoai, e_mail, kh_yn, cc_yn, nvbp_yn, status)
        VALUES (@ma_kh, @ten_kh, @mst, @dc, @dt, @email, @kh, @cc, @nv, '1')
      `);

    // Log audit log
    await logAudit(
      req.user.username, 
      'CREATE', 
      'dmkh', 
      ma_kh, 
      null, 
      { ma_kh, ten_kh, ma_so_thue, kh_yn, cc_yn, nvbp_yn }, 
      req.ip
    );

    return res.json({
      success: true,
      message: 'Tạo đối tác mới thành công',
      data: { ma_kh, ten_kh }
    });

  } catch (err) {
    console.error('Error in createPartner:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lập danh mục đối tác thất bại.'
      }
    });
  }
}
