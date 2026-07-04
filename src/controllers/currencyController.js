/**
 * currencyController.js
 * Quản lý Loại tiền & Tỷ giá
 *
 * APIs:
 *   GET    /api/v1/currencies              — Danh mục loại tiền
 *   POST   /api/v1/currencies              — Thêm loại tiền mới
 *   PUT    /api/v1/currencies/:ma          — Sửa thông tin loại tiền
 *   DELETE /api/v1/currencies/:ma          — Xóa loại tiền (khi không có tỷ giá)
 *
 *   GET    /api/v1/exchange-rates          — Danh sách tỷ giá (filter: ma_nt, from, to)
 *   POST   /api/v1/exchange-rates          — Nhập tỷ giá mới
 *   PUT    /api/v1/exchange-rates/:id      — Sửa tỷ giá
 *   DELETE /api/v1/exchange-rates/:id      — Xóa tỷ giá
 *   GET    /api/v1/exchange-rates/current  — Tỷ giá hiệu lực hiện tại (dùng cho chứng từ)
 */

import { sql, poolPromise } from '../config/db.js';
import { logAudit } from '../utils/logger.js';

// ============================================================
// CURRENCIES — Danh mục loại tiền
// ============================================================

export async function getCurrencies(req, res) {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(`
      SELECT 
        ma_nt, ten_nt, ky_hieu, so_chu_so, is_base, status,
        created_at, updated_at
      FROM currencies
      ORDER BY is_base DESC, ma_nt ASC
    `);

    return res.json({
      success: true,
      data: result.recordset
    });
  } catch (err) {
    console.error('Error in getCurrencies:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lấy danh mục loại tiền thất bại.' }
    });
  }
}

export async function createCurrency(req, res) {
  const { ma_nt, ten_nt, ky_hieu = '', so_chu_so = 2, is_base = 0 } = req.body;

  if (!ma_nt || !ten_nt) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Mã loại tiền và tên loại tiền không được để trống.' }
    });
  }

  const maUpper = ma_nt.trim().toUpperCase();

  try {
    const pool = await poolPromise;

    const check = await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('SELECT COUNT(*) AS cnt FROM currencies WHERE ma_nt = @ma');

    if (check.recordset[0].cnt > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'DUPLICATE_KEY', message: `Mã loại tiền '${maUpper}' đã tồn tại.` }
      });
    }

    await new sql.Request(pool)
      .input('ma',  sql.VarChar,  maUpper)
      .input('ten', sql.NVarChar, ten_nt.trim())
      .input('ky',  sql.NVarChar, ky_hieu.trim())
      .input('cs',  sql.TinyInt,  parseInt(so_chu_so) || 2)
      .input('base',sql.Bit,      is_base ? 1 : 0)
      .query(`
        INSERT INTO currencies (ma_nt, ten_nt, ky_hieu, so_chu_so, is_base, status)
        VALUES (@ma, @ten, @ky, @cs, @base, '1')
      `);

    await logAudit(req.user.username, 'CREATE', 'currencies', maUpper, null,
      { ma_nt: maUpper, ten_nt, ky_hieu, so_chu_so, is_base }, req.ip);

    return res.json({
      success: true,
      message: `Thêm loại tiền '${maUpper}' thành công.`,
      data: { ma_nt: maUpper, ten_nt }
    });
  } catch (err) {
    console.error('Error in createCurrency:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Thêm loại tiền thất bại.' }
    });
  }
}

export async function updateCurrency(req, res) {
  const { ma } = req.params;
  const { ten_nt, ky_hieu, so_chu_so, status } = req.body;
  const maUpper = ma.trim().toUpperCase();

  try {
    const pool = await poolPromise;

    const existing = await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('SELECT * FROM currencies WHERE ma_nt = @ma');

    if (existing.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: `Loại tiền '${maUpper}' không tồn tại.` }
      });
    }

    const old = existing.recordset[0];

    if (old.is_base && status === '0') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Không thể vô hiệu hóa tiền tệ gốc của hệ thống.' }
      });
    }

    await new sql.Request(pool)
      .input('ma',   sql.VarChar,  maUpper)
      .input('ten',  sql.NVarChar, ten_nt  !== undefined ? ten_nt  : old.ten_nt)
      .input('ky',   sql.NVarChar, ky_hieu !== undefined ? ky_hieu : old.ky_hieu)
      .input('cs',   sql.TinyInt,  so_chu_so !== undefined ? parseInt(so_chu_so) : old.so_chu_so)
      .input('st',   sql.Char,     status    !== undefined ? status  : old.status)
      .query(`
        UPDATE currencies
        SET ten_nt = @ten, ky_hieu = @ky, so_chu_so = @cs, status = @st, updated_at = GETDATE()
        WHERE ma_nt = @ma
      `);

    await logAudit(req.user.username, 'UPDATE', 'currencies', maUpper, old,
      { ten_nt, ky_hieu, so_chu_so, status }, req.ip);

    return res.json({ success: true, message: `Cập nhật loại tiền '${maUpper}' thành công.` });
  } catch (err) {
    console.error('Error in updateCurrency:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Cập nhật loại tiền thất bại.' }
    });
  }
}

export async function deleteCurrency(req, res) {
  const { ma } = req.params;
  const maUpper = ma.trim().toUpperCase();

  try {
    const pool = await poolPromise;

    // Không cho xóa nếu là tiền tệ gốc
    const check = await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('SELECT is_base FROM currencies WHERE ma_nt = @ma');

    if (check.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: `Loại tiền '${maUpper}' không tồn tại.` }
      });
    }

    if (check.recordset[0].is_base) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Không thể xóa tiền tệ gốc của hệ thống.' }
      });
    }

    // Kiểm tra có tỷ giá không — xóa tất cả tỷ giá trước
    const ratesCount = await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('SELECT COUNT(*) AS cnt FROM exchange_rates WHERE ma_nt = @ma');

    if (ratesCount.recordset[0].cnt > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONSTRAINT_VIOLATION',
          message: `Không thể xóa loại tiền '${maUpper}' vì đã có ${ratesCount.recordset[0].cnt} bản ghi tỷ giá liên quan. Hãy xóa tỷ giá trước.`
        }
      });
    }

    await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('DELETE FROM currencies WHERE ma_nt = @ma');

    await logAudit(req.user.username, 'DELETE', 'currencies', maUpper, { ma_nt: maUpper }, null, req.ip);

    return res.json({ success: true, message: `Đã xóa loại tiền '${maUpper}'.` });
  } catch (err) {
    console.error('Error in deleteCurrency:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Xóa loại tiền thất bại.' }
    });
  }
}

// ============================================================
// EXCHANGE RATES — Tỷ giá
// ============================================================

export async function getExchangeRates(req, res) {
  const { ma_nt, from, to, page = 1, limit = 30 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const pool = await poolPromise;
    const request = new sql.Request(pool);
    const conditions = [];

    if (ma_nt) {
      conditions.push('er.ma_nt = @ma_nt');
      request.input('ma_nt', sql.VarChar, ma_nt.toUpperCase());
    }
    if (from) {
      conditions.push('er.ngay_hl >= @from');
      request.input('from', sql.Date, from);
    }
    if (to) {
      conditions.push('er.ngay_hl <= @to');
      request.input('to', sql.Date, to);
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const countResult = await request.query(`
      SELECT COUNT(*) AS total FROM exchange_rates er ${whereClause}
    `);
    const totalCount = countResult.recordset[0].total;

    request.input('offset', sql.Int, offset);
    request.input('limit',  sql.Int, parseInt(limit));

    const dataResult = await request.query(`
      SELECT 
        er.id, er.ma_nt, c.ten_nt, c.ky_hieu,
        er.ngay_hl, er.ty_gia_mua, er.ty_gia_ban, er.ty_gia_ck,
        er.ghi_chu, er.created_by, er.created_at, er.updated_at
      FROM exchange_rates er
      INNER JOIN currencies c ON c.ma_nt = er.ma_nt
      ${whereClause}
      ORDER BY er.ngay_hl DESC, er.ma_nt ASC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return res.json({
      success: true,
      data: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        items: dataResult.recordset
      }
    });
  } catch (err) {
    console.error('Error in getExchangeRates:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lấy danh sách tỷ giá thất bại.' }
    });
  }
}

/**
 * Lấy tỷ giá hiệu lực gần nhất cho mỗi loại tiền tại hoặc trước ngày chỉ định.
 * Dùng trong chứng từ để tự động điền tỷ giá.
 */
export async function getCurrentRates(req, res) {
  const { date, ma_nt } = req.query;
  const refDate = date || new Date().toISOString().slice(0, 10);

  try {
    const pool = await poolPromise;
    const request = new sql.Request(pool);
    request.input('refDate', sql.Date, refDate);

    let currencyFilter = '';
    if (ma_nt) {
      currencyFilter = 'AND er.ma_nt = @ma_nt';
      request.input('ma_nt', sql.VarChar, ma_nt.toUpperCase());
    }

    // Lấy tỷ giá mới nhất <= ngày chỉ định cho mỗi loại tiền
    const result = await request.query(`
      SELECT er.ma_nt, c.ten_nt, c.ky_hieu, c.so_chu_so,
             er.ngay_hl, er.ty_gia_mua, er.ty_gia_ban, er.ty_gia_ck
      FROM exchange_rates er
      INNER JOIN currencies c ON c.ma_nt = er.ma_nt
      WHERE c.status = '1' AND c.is_base = 0 ${currencyFilter}
        AND er.ngay_hl = (
          SELECT MAX(er2.ngay_hl)
          FROM exchange_rates er2
          WHERE er2.ma_nt = er.ma_nt
            AND er2.ngay_hl <= @refDate
        )
      ORDER BY er.ma_nt
    `);

    return res.json({
      success: true,
      data: result.recordset,
      as_of_date: refDate
    });
  } catch (err) {
    console.error('Error in getCurrentRates:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lấy tỷ giá hiện hành thất bại.' }
    });
  }
}

export async function createExchangeRate(req, res) {
  const { ma_nt, ngay_hl, ty_gia_mua, ty_gia_ban, ty_gia_ck, ghi_chu = '' } = req.body;

  if (!ma_nt || !ngay_hl || ty_gia_ck === undefined) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Mã loại tiền, ngày hiệu lực và tỷ giá chuyển khoản là bắt buộc.' }
    });
  }

  const maUpper = ma_nt.toUpperCase();

  if (parseFloat(ty_gia_ck) <= 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Tỷ giá phải lớn hơn 0.' }
    });
  }

  try {
    const pool = await poolPromise;

    // Kiểm tra loại tiền tồn tại
    const currCheck = await new sql.Request(pool)
      .input('ma', sql.VarChar, maUpper)
      .query('SELECT is_base FROM currencies WHERE ma_nt = @ma AND status = \'1\'');

    if (currCheck.recordset.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NOT_FOUND', message: `Loại tiền '${maUpper}' không tồn tại hoặc đã bị vô hiệu.` }
      });
    }

    if (currCheck.recordset[0].is_base) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Không cần nhập tỷ giá cho tiền tệ gốc (VND).' }
      });
    }

    // Kiểm tra trùng (cùng loại tiền + cùng ngày)
    const dupCheck = await new sql.Request(pool)
      .input('ma',   sql.VarChar, maUpper)
      .input('ngay', sql.Date,    ngay_hl)
      .query('SELECT COUNT(*) AS cnt FROM exchange_rates WHERE ma_nt = @ma AND ngay_hl = @ngay');

    if (dupCheck.recordset[0].cnt > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'DUPLICATE_KEY',
          message: `Tỷ giá ${maUpper} ngày ${ngay_hl} đã tồn tại. Hãy sửa bản ghi hiện có.`
        }
      });
    }

    const mua = parseFloat(ty_gia_mua) || parseFloat(ty_gia_ck);
    const ban = parseFloat(ty_gia_ban) || parseFloat(ty_gia_ck);
    const ck  = parseFloat(ty_gia_ck);

    const insertResult = await new sql.Request(pool)
      .input('ma',   sql.VarChar,        maUpper)
      .input('ngay', sql.Date,           ngay_hl)
      .input('mua',  sql.Decimal(18, 6), mua)
      .input('ban',  sql.Decimal(18, 6), ban)
      .input('ck',   sql.Decimal(18, 6), ck)
      .input('note', sql.NVarChar,       ghi_chu)
      .input('by',   sql.VarChar,        req.user.username)
      .query(`
        INSERT INTO exchange_rates (ma_nt, ngay_hl, ty_gia_mua, ty_gia_ban, ty_gia_ck, ghi_chu, created_by)
        OUTPUT inserted.id
        VALUES (@ma, @ngay, @mua, @ban, @ck, @note, @by)
      `);

    const newId = insertResult.recordset[0].id;

    await logAudit(req.user.username, 'CREATE', 'exchange_rates', newId, null,
      { ma_nt: maUpper, ngay_hl, ty_gia_mua: mua, ty_gia_ban: ban, ty_gia_ck: ck }, req.ip);

    return res.json({
      success: true,
      message: `Nhập tỷ giá ${maUpper} ngày ${ngay_hl} thành công.`,
      data: { id: newId, ma_nt: maUpper, ngay_hl, ty_gia_mua: mua, ty_gia_ban: ban, ty_gia_ck: ck }
    });
  } catch (err) {
    console.error('Error in createExchangeRate:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Nhập tỷ giá thất bại.' }
    });
  }
}

export async function updateExchangeRate(req, res) {
  const { id } = req.params;
  const { ty_gia_mua, ty_gia_ban, ty_gia_ck, ghi_chu } = req.body;

  if (ty_gia_ck !== undefined && parseFloat(ty_gia_ck) <= 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Tỷ giá phải lớn hơn 0.' }
    });
  }

  try {
    const pool = await poolPromise;

    const existing = await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT * FROM exchange_rates WHERE id = @id');

    if (existing.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Bản ghi tỷ giá không tồn tại.' }
      });
    }

    const old = existing.recordset[0];
    const newMua  = ty_gia_mua  !== undefined ? parseFloat(ty_gia_mua)  : old.ty_gia_mua;
    const newBan  = ty_gia_ban  !== undefined ? parseFloat(ty_gia_ban)  : old.ty_gia_ban;
    const newCk   = ty_gia_ck   !== undefined ? parseFloat(ty_gia_ck)   : old.ty_gia_ck;
    const newNote = ghi_chu     !== undefined ? ghi_chu                  : old.ghi_chu;

    await new sql.Request(pool)
      .input('id',   sql.UniqueIdentifier, id)
      .input('mua',  sql.Decimal(18, 6),   newMua)
      .input('ban',  sql.Decimal(18, 6),   newBan)
      .input('ck',   sql.Decimal(18, 6),   newCk)
      .input('note', sql.NVarChar,         newNote)
      .query(`
        UPDATE exchange_rates
        SET ty_gia_mua = @mua, ty_gia_ban = @ban, ty_gia_ck = @ck,
            ghi_chu = @note, updated_at = GETDATE()
        WHERE id = @id
      `);

    await logAudit(req.user.username, 'UPDATE', 'exchange_rates', id, old,
      { ty_gia_mua: newMua, ty_gia_ban: newBan, ty_gia_ck: newCk, ghi_chu: newNote }, req.ip);

    return res.json({ success: true, message: 'Cập nhật tỷ giá thành công.' });
  } catch (err) {
    console.error('Error in updateExchangeRate:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Cập nhật tỷ giá thất bại.' }
    });
  }
}

export async function deleteExchangeRate(req, res) {
  const { id } = req.params;

  try {
    const pool = await poolPromise;

    const existing = await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .query('SELECT * FROM exchange_rates WHERE id = @id');

    if (existing.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Bản ghi tỷ giá không tồn tại.' }
      });
    }

    const old = existing.recordset[0];

    await new sql.Request(pool)
      .input('id', sql.UniqueIdentifier, id)
      .query('DELETE FROM exchange_rates WHERE id = @id');

    await logAudit(req.user.username, 'DELETE', 'exchange_rates', id, old, null, req.ip);

    return res.json({ success: true, message: 'Đã xóa bản ghi tỷ giá.' });
  } catch (err) {
    console.error('Error in deleteExchangeRate:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Xóa tỷ giá thất bại.' }
    });
  }
}
