import { sql, poolPromise } from '../config/db.js';

export async function getSerials(req, res) {
  const { ma_ct } = req.query;

  try {
    const pool = await poolPromise;
    let query = 'SELECT ma_qs, ten_qs, ma_ct, so_linh, status FROM dmqs';
    
    const request = new sql.Request(pool);
    
    if (ma_ct) {
      query += ' WHERE ma_ct = @ma_ct';
      request.input('ma_ct', sql.VarChar, ma_ct);
    }
    
    query += ' ORDER BY ma_qs';
    const result = await request.query(query);

    return res.json({
      success: true,
      message: 'Lấy danh mục quyển số thành công',
      data: result.recordset
    });
  } catch (err) {
    console.error('Error in getSerials:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy danh mục quyển số thất bại.'
      }
    });
  }
}
