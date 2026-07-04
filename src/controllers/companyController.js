/**
 * companyController.js — API quản lý thông tin doanh nghiệp
 *
 * GET  /api/v1/company/settings     — Lấy tất cả thiết lập
 * PUT  /api/v1/company/settings     — Cập nhật hàng loạt
 */
import { sql, poolPromise } from '../config/db.js';

/**
 * GET /api/v1/company/settings
 * Returns all company settings grouped by setting_group
 */
export async function getCompanySettings(req, res) {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(
      'SELECT setting_key, setting_value, setting_label, setting_group, display_order, updated_at, updated_by FROM company_settings ORDER BY display_order'
    );

    // Group by setting_group
    const groups = {};
    for (const row of result.recordset) {
      if (!groups[row.setting_group]) groups[row.setting_group] = [];
      groups[row.setting_group].push({
        key:       row.setting_key,
        value:     row.setting_value || '',
        label:     row.setting_label,
        group:     row.setting_group,
        updatedAt: row.updated_at,
        updatedBy: row.updated_by,
      });
    }

    return res.json({ success: true, data: { groups, all: result.recordset.map(r => ({
      key: r.setting_key, value: r.setting_value || '', label: r.setting_label, group: r.setting_group
    })) } });
  } catch (err) {
    console.error('getCompanySettings error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không thể tải thiết lập doanh nghiệp.' } });
  }
}

/**
 * PUT /api/v1/company/settings
 * Body: { settings: { company_name: "ABC", tax_code: "012345", ... } }
 */
export async function updateCompanySettings(req, res) {
  try {
    const pool = await poolPromise;
    const { settings } = req.body;
    const username = req.user?.username || 'system';

    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ success: false, error: { message: 'Body phải chứa object "settings".' } });
    }

    let updated = 0;
    for (const [key, value] of Object.entries(settings)) {
      const result = await new sql.Request(pool)
        .input('key', sql.VarChar, key)
        .input('val', sql.NVarChar, value || '')
        .input('user', sql.VarChar, username)
        .query(`
          UPDATE company_settings
          SET setting_value = @val, updated_at = GETDATE(), updated_by = @user
          WHERE setting_key = @key
        `);
      if (result.rowsAffected[0] > 0) updated++;
    }

    return res.json({
      success: true,
      data: { message: `Đã cập nhật ${updated} thiết lập thành công.`, updated }
    });
  } catch (err) {
    console.error('updateCompanySettings error:', err);
    return res.status(500).json({ success: false, error: { message: 'Cập nhật thiết lập thất bại.' } });
  }
}

/**
 * Helper: Get company info as flat object (for use by export/print services)
 * Called internally, not exposed as API
 */
export async function getCompanyInfoFromDB() {
  try {
    const pool = await poolPromise;
    const result = await new sql.Request(pool).query(
      'SELECT setting_key, setting_value FROM company_settings'
    );
    const info = {};
    for (const row of result.recordset) {
      info[row.setting_key] = row.setting_value || '';
    }
    return info;
  } catch (err) {
    console.error('getCompanyInfoFromDB fallback to env:', err.message);
    // Fallback to env
    return {
      company_name: process.env.COMPANY_NAME || 'CÔNG TY CỔ PHẦN ABC',
      address:      process.env.COMPANY_ADDRESS || '123 Đường ABC, Quận 1, TP.HCM',
      tax_code:     process.env.COMPANY_TAX || '0301234567',
    };
  }
}
