import { sql, poolPromise } from '../config/db.js';

// GET /api/v1/branches - Danh mục đơn vị cơ sở (dmdvcs: CTY + các chi nhánh)
export async function getBranches(req, res) {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(`
      SELECT RTRIM(ma_dvcs) AS ma_dvcs, ten_dvcs
      FROM dmdvcs
      ORDER BY CASE WHEN RTRIM(ma_dvcs) = 'CTY' THEN 0 ELSE 1 END, ma_dvcs
    `);

    return res.json({ success: true, data: result.recordset });
  } catch (err) {
    console.error('Error in getBranches:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Truy xuất danh mục đơn vị cơ sở thất bại.' }
    });
  }
}
