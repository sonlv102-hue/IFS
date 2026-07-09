import { sql, poolPromise } from '../config/db.js';

/**
 * Ghi nhật ký thao tác người dùng vào bảng audit_logs
 * @param {string} username Tên đăng nhập của người thực hiện
 * @param {string} action Hành động (CREATE, UPDATE, DELETE, POST, UNPOST, LOGIN...)
 * @param {string} tableName Bảng bị tác động
 * @param {string} recordId Khóa của bản ghi (stt_rec hoặc ma_kh...)
 * @param {object|null} oldValues Giá trị trước khi thay đổi (JSON)
 * @param {object|null} newValues Giá trị sau khi thay đổi (JSON)
 * @param {string|null} ipAddress Địa chỉ IP client
 * @param {string|null} userAgent User-Agent của client (IFS-G1-AUDIT-LOG-T01, migration 029)
 * @param {string|null} note Ghi chú ngữ cảnh thao tác (IFS-G1-AUDIT-LOG-T01, migration 029)
 */
export async function logAudit(username, action, tableName, recordId, oldValues = null, newValues = null, ipAddress = null, userAgent = null, note = null) {
  try {
    const pool = await poolPromise;
    await new sql.Request(pool)
      .input('userId', sql.VarChar, username)
      .input('action', sql.VarChar, action)
      .input('tableName', sql.VarChar, tableName)
      .input('recordId', sql.VarChar, recordId)
      .input('oldValues', sql.NVarChar, oldValues ? JSON.stringify(oldValues) : null)
      .input('newValues', sql.NVarChar, newValues ? JSON.stringify(newValues) : null)
      .input('ip', sql.VarChar, ipAddress)
      .input('userAgent', sql.NVarChar, userAgent)
      .input('note', sql.NVarChar, note)
      .query(`
        INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values, ip_address, user_agent, note)
        VALUES (@userId, @action, @tableName, @recordId, @oldValues, @newValues, @ip, @userAgent, @note)
      `);
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
