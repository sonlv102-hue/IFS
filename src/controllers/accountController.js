import { sql, poolPromise } from '../config/db.js';

export async function getAccounts(req, res) {
  const { search } = req.query;

  try {
    const pool = await poolPromise;
    let query = 'SELECT tk, ten_tk, ten_tk2, tk_me, bac_tk, loai_tk, status FROM dmtk';
    
    const request = new sql.Request(pool);
    
    if (search) {
      query += ' WHERE tk LIKE @search OR ten_tk LIKE @search';
      request.input('search', sql.VarChar, `%${search}%`);
    }
    
    query += ' ORDER BY tk';
    const result = await request.query(query);

    return res.json({
      success: true,
      message: 'Lấy danh mục tài khoản thành công',
      data: result.recordset
    });
  } catch (err) {
    console.error('Error in getAccounts:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Không thể lấy danh mục tài khoản.'
      }
    });
  }
}

export async function getAccountByTk(req, res) {
  const { tk } = req.params;

  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool)
      .input('tk', sql.VarChar, tk)
      .query('SELECT tk, ten_tk, ten_tk2, tk_me, bac_tk, loai_tk, status FROM dmtk WHERE tk = @tk');

    const account = result.recordset[0];
    if (!account) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Tài khoản '${tk}' không tồn tại.`
        }
      });
    }

    return res.json({
      success: true,
      data: account
    });
  } catch (err) {
    console.error('Error in getAccountByTk:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy chi tiết tài khoản thất bại.'
      }
    });
  }
}
