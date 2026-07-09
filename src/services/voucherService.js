import { sql } from '../config/db.js';
import { validateDetailAccount } from './postingEngine.js';
import { VOUCHER_STATUS } from '../constants/voucherStatus.js';
import { getCompanyInfoFromDB } from '../controllers/companyController.js';

/**
 * IFS-G1-VOUCHER-LIFECYCLE-T01: xác định loại chứng từ ma_ct có bắt buộc qua Chờ duyệt/Đã
 * duyệt trước khi ghi sổ hay không — override theo ma_ct (company_settings key
 * `require_approval_{ma_ct}`) nếu có, không thì dùng default công ty
 * (`require_approval_default`, mặc định 'false' nếu chưa cấu hình gì).
 */
export async function resolveRequireApproval(maCt) {
  const settings = await getCompanyInfoFromDB();
  const override = settings[`require_approval_${maCt}`];
  if (override === 'true') return true;
  if (override === 'false') return false;
  return settings['require_approval_default'] === 'true';
}

/**
 * Core Service xử lý Ghi sổ (Post) và Hủy ghi sổ (Unpost) cho mọi loại chứng từ
 */
export class VoucherService {

  /**
   * Thực hiện ghi sổ chứng từ vào Sổ cái (ct00)
   * @param {string} stt_rec Mã giao dịch duy nhất
   * @param {string} ma_ct Loại chứng từ (PK1, PC1, PT1, BC1, BN1)
   * @param {object} header Đối tượng đầu phiếu
   * @param {Array} details Danh sách dòng chi tiết
   * @param {object} transaction SQL Server Transaction object
   */
  static async postVoucher(stt_rec, ma_ct, header, details, transaction) {
    // 1. Delete any existing entries in ct00 for this voucher to prevent duplicates
    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, stt_rec)
      .query('DELETE FROM ct00 WHERE stt_rec = @stt_rec');

    // 2. Prepare Debit and Credit lists
    let debits = [];
    let credits = [];

    const defaultDate = header.ngay_ct || new Date();
    const soCt = header.so_ct || '';
    const dienGiaiChung = header.dien_giai || '';
    const user = header.user_id || 'system';
    // Đơn vị cơ sở của chứng từ; dữ liệu cũ có thể NULL -> mặc định đơn vị chính 'CTY'
    const maDvcs = (header.ma_dvcs && String(header.ma_dvcs).trim()) || 'CTY';

    if (ma_ct === 'PK1') {
      // For Journal Vouchers: details contain both Debit and Credit lines
      for (const d of details) {
        const psNo = parseFloat(d.ps_no || 0);
        const psCo = parseFloat(d.ps_co || 0);
        if (psNo > 0) {
          debits.push({
            tk: d.tk_i,
            amount: psNo,
            remainingAmount: psNo,
            ma_kh: d.ma_kh_i || header.ma_kh || '',
            dien_giai: d.dien_giaii || dienGiaiChung,
            stt_rec0: d.stt_rec0
          });
        }
        if (psCo > 0) {
          credits.push({
            tk: d.tk_i,
            amount: psCo,
            remainingAmount: psCo,
            ma_kh: d.ma_kh_i || header.ma_kh || '',
            dien_giai: d.dien_giaii || dienGiaiChung,
            stt_rec0: d.stt_rec0
          });
        }
      }
    } else if (ma_ct === 'PC1' || ma_ct === 'BN1') {
      // Payment: Credit header account (TK Quỹ/NH), Debit detail accounts (TK đối ứng)
      const tTien = parseFloat(header.t_tien || 0);
      credits.push({
        tk: header.tk,
        amount: tTien,
        remainingAmount: tTien,
        ma_kh: header.ma_kh || '',
        dien_giai: dienGiaiChung,
        stt_rec0: '0000'
      });

      for (const d of details) {
        const amt = parseFloat(d.tien || 0);
        if (amt > 0) {
          debits.push({
            tk: d.tk_i,
            amount: amt,
            remainingAmount: amt,
            ma_kh: d.ma_kh_i || header.ma_kh || '',
            dien_giai: d.dien_giaii || dienGiaiChung,
            stt_rec0: d.stt_rec0
          });
        }
      }
    } else if (ma_ct === 'PT1' || ma_ct === 'BC1') {
      // Receipt: Debit header account (TK Quỹ/NH), Credit detail accounts (TK đối ứng)
      const tTien = parseFloat(header.t_tien || 0);
      debits.push({
        tk: header.tk,
        amount: tTien,
        remainingAmount: tTien,
        ma_kh: header.ma_kh || '',
        dien_giai: dienGiaiChung,
        stt_rec0: '0000'
      });

      for (const d of details) {
        const amt = parseFloat(d.tien || 0);
        if (amt > 0) {
          credits.push({
            tk: d.tk_i,
            amount: amt,
            remainingAmount: amt,
            ma_kh: d.ma_kh_i || header.ma_kh || '',
            dien_giai: d.dien_giaii || dienGiaiChung,
            stt_rec0: d.stt_rec0
          });
        }
      }
    }

    // 3. Verify total Debit equals total Credit
    const totalDebits = debits.reduce((sum, d) => sum + d.amount, 0);
    const totalCredits = credits.reduce((sum, c) => sum + c.amount, 0);
    
    // Use epsilon to prevent floating point issues
    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      throw new Error(`Chứng từ không cân đối! Tổng Nợ (${totalDebits.toFixed(2)}) khác Tổng Có (${totalCredits.toFixed(2)}).`);
    }

    // 4. Two-pointer matching algorithm to build GL lines
    let glLines = [];
    let i = 0; // index for debits
    let j = 0; // index for credits

    while (i < debits.length && j < credits.length) {
      const d = debits[i];
      const c = credits[j];
      const amt = Math.min(d.remainingAmount, c.remainingAmount);

      if (amt > 0) {
        // Debit line in ct00
        glLines.push({
          stt_rec: stt_rec,
          stt_rec0: d.stt_rec0 || '0001',
          ma_ct: ma_ct,
          ngay_ct: defaultDate,
          so_ct: soCt,
          dien_giai: d.dien_giai,
          tk: d.tk,
          tk_du: c.tk,
          ps_no: amt,
          ps_co: 0,
          ma_kh: d.ma_kh || c.ma_kh || '',
          status: '2',
          user_id: user
        });

        // Credit line in ct00
        glLines.push({
          stt_rec: stt_rec,
          stt_rec0: c.stt_rec0 || d.stt_rec0 || '0001',
          ma_ct: ma_ct,
          ngay_ct: defaultDate,
          so_ct: soCt,
          dien_giai: c.dien_giai,
          tk: c.tk,
          tk_du: d.tk,
          ps_no: 0,
          ps_co: amt,
          ma_kh: c.ma_kh || d.ma_kh || '',
          // Lưu ý: đây là status của DÒNG ct00 (quy ước '0'/'2' riêng, luôn chỉ 2 giá trị,
          // KHÔNG phải status vòng đời chứng từ ở header (ph11/...) đang mở rộng thành 5
          // trạng thái — không dùng VOUCHER_STATUS ở đây để tránh nhầm 2 khái niệm khác nhau.
          status: '2',
          user_id: user
        });
      }

      d.remainingAmount -= amt;
      c.remainingAmount -= amt;

      if (d.remainingAmount <= 0.001) i++;
      if (c.remainingAmount <= 0.001) j++;
    }

    // 4b. Kiểm soát tài khoản: chặn hạch toán vào TK tổng hợp hoặc TK không tồn tại
    // trong danh mục dmtk (cùng quy tắc validateDetailAccount của Posting Engine —
    // trước đây VoucherService không kiểm tra, cho phép ghi tự do vào TK cha/TK rác).
    const seenAccounts = new Set();
    for (const line of glLines) {
      for (const rawTk of [line.tk, line.tk_du]) {
        // tk_i đọc từ ct11/ct41/... là cột CHAR cố định độ dài, có khoảng trắng đệm —
        // phải trim trước khi so khớp LIKE trong validateDetailAccount, nếu không
        // việc dò "có TK con hay không" sẽ luôn sai (không khớp được prefix).
        const tk = String(rawTk).trim();
        if (!seenAccounts.has(tk)) {
          await validateDetailAccount(tk, transaction);
          seenAccounts.add(tk);
        }
      }
    }

    // 5. Insert GL lines into ct00
    for (const line of glLines) {
      await new sql.Request(transaction)
        .input('stt_rec', sql.VarChar, line.stt_rec)
        .input('stt_rec0', sql.VarChar, line.stt_rec0)
        .input('ma_ct', sql.VarChar, line.ma_ct)
        .input('ngay_ct', sql.DateTime, line.ngay_ct)
        .input('so_ct', sql.NVarChar, line.so_ct)
        .input('dien_giai', sql.NVarChar, line.dien_giai)
        .input('tk', sql.VarChar, line.tk)
        .input('tk_du', sql.VarChar, line.tk_du)
        .input('ps_no', sql.Numeric(19,4), line.ps_no)
        .input('ps_co', sql.Numeric(19,4), line.ps_co)
        .input('ma_kh', sql.VarChar, line.ma_kh)
        .input('status', sql.Char(1), line.status)
        .input('user_id', sql.Int, 1)
        .input('ma_dvcs', sql.VarChar, maDvcs)
        .query(`
          INSERT INTO ct00 (
            stt_rec, stt_rec0, ma_ct, ngay_ct, ngay_lct, so_ct, dien_giai,
            tk, tk_du, ps_no, ps_co, ma_kh, status, user_id, ma_dvcs, date0, date
          ) VALUES (
            @stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @ngay_ct, @so_ct, @dien_giai,
            @tk, @tk_du, @ps_no, @ps_co, @ma_kh, @status, @user_id, @ma_dvcs, GETDATE(), GETDATE()
          )
        `);
    }

    // 6. Update header status to Posted
    const headerTable = getHeaderTableName(ma_ct);
    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, stt_rec)
      .input('status', sql.Char(1), VOUCHER_STATUS.POSTED)
      .query(`UPDATE ${headerTable} SET status = @status WHERE stt_rec = @stt_rec`);
  }

  /**
   * Hủy ghi sổ chứng từ (Xóa khỏi ct00)
   * @param {string} stt_rec Mã giao dịch duy nhất
   * @param {string} ma_ct Loại chứng từ
   * @param {object} transaction SQL Server Transaction object
   * @param {string} [username] Người thực hiện hủy ghi sổ — ghi vào ct00history.unposted_by
   * @param {string} [reason] Lý do hủy ghi sổ — ghi vào ct00history.unpost_reason
   */
  static async unpostVoucher(stt_rec, ma_ct, transaction, username, reason) {
    // 1. Delete lines in GL (ct00) - this triggers trg_delete_ct00 to backup to ct00history automatically!
    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, stt_rec)
      .query('DELETE FROM ct00 WHERE stt_rec = @stt_rec');

    // 1b. trg_delete_ct00 không có ngữ cảnh người dùng ứng dụng (chỉ ghi HOST_NAME()) — gán
    // unposted_by/unpost_reason ngay sau, trong CÙNG transaction, khớp theo stt_rec + còn NULL
    // (an toàn hơn SESSION_CONTEXT vì không phụ thuộc connection pooling giữa các transaction).
    if (username) {
      await new sql.Request(transaction)
        .input('stt_rec', sql.VarChar, stt_rec)
        .input('by', sql.VarChar, username)
        .input('reason', sql.NVarChar, reason || null)
        .query(`UPDATE ct00history SET unposted_by = @by, unpost_reason = @reason
                WHERE stt_rec = @stt_rec AND unposted_by IS NULL`);
    }

    // 2. Set header status back to Draft — luôn về Nháp bất kể trước đó có qua Chờ
    // duyệt/Đã duyệt hay không (quyết định thiết kế: hủy ghi sổ = làm lại từ đầu, không
    // giữ trạng thái "đã duyệt" cũ, tránh phải theo dõi thêm lịch sử duyệt).
    const headerTable = getHeaderTableName(ma_ct);
    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, stt_rec)
      .input('status', sql.Char(1), VOUCHER_STATUS.DRAFT)
      .query(`UPDATE ${headerTable} SET status = @status WHERE stt_rec = @stt_rec`);
  }
}

// Helper to resolve physical header table name
export function getHeaderTableName(ma_ct) {
  switch (ma_ct.toUpperCase()) {
    case 'PK1': return 'ph11';
    case 'PT1': return 'ph41';
    case 'PC1': return 'ph46';
    case 'BC1': return 'ph51';
    case 'BN1': return 'ph56';
    default: throw new Error(`Mã chứng từ '${ma_ct}' không được hỗ trợ.`);
  }
}

// Helper to resolve physical detail table name
export function getDetailTableName(ma_ct) {
  switch (ma_ct.toUpperCase()) {
    case 'PK1': return 'ct11';
    case 'PT1': return 'ct41';
    case 'PC1': return 'ct46';
    case 'BC1': return 'ct51';
    case 'BN1': return 'ct56';
    default: throw new Error(`Mã chứng từ '${ma_ct}' không được hỗ trợ.`);
  }
}
