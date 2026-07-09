import { sql, poolPromise } from '../config/db.js';
import { VoucherService, getHeaderTableName, getDetailTableName } from '../services/voucherService.js';
import { logAudit } from '../utils/logger.js';
import { assertPeriodOpen } from '../services/periodService.js';

// Helper to resolve prefix for stt_rec
function getSttRecPrefix(maCt) {
  switch (maCt.toUpperCase()) {
    case 'PK1': return 'APK';
    case 'PT1': return 'APT';
    case 'PC1': return 'APC';
    case 'BC1': return 'ABC';
    case 'BN1': return 'ABN';
    default: return 'AVO';
  }
}

// Generate next incremental stt_rec
async function generateSttRec(maCt, pool) {
  const prefix = getSttRecPrefix(maCt);
  const headerTable = getHeaderTableName(maCt);
  
  const result = await new sql.Request(pool)
    .query(`SELECT TOP 1 stt_rec FROM ${headerTable} WHERE stt_rec LIKE '${prefix}%' ORDER BY stt_rec DESC`);
  
  if (result.recordset.length === 0) {
    return prefix + '10000001';
  }
  
  const lastStt = result.recordset[0].stt_rec.trim();
  const numPart = parseInt(lastStt.substring(3));
  if (isNaN(numPart)) {
    return prefix + Math.floor(10000000 + Math.random() * 90000000);
  }
  const newNumPart = numPart + 1;
  return prefix + newNumPart.toString().padStart(8, '0');
}

// Validate voucher payload before insert/update. Returns an error message or null if valid.
function validateVoucherPayload(type, header, details) {
  const isPK1 = type.toUpperCase() === 'PK1';

  if (!isPK1) {
    if (!header.tk || String(header.tk).trim() === '') {
      return 'Thiếu tài khoản quỹ/ngân hàng (tk) trên đầu phiếu.';
    }
  }

  for (let i = 0; i < details.length; i++) {
    const d = details[i];
    const row = i + 1;
    if (!d.tk_i || String(d.tk_i).trim() === '') {
      return `Dòng ${row}: thiếu tài khoản hạch toán (tk_i).`;
    }
    if (isPK1) {
      const psNo = parseFloat(d.ps_no || 0);
      const psCo = parseFloat(d.ps_co || 0);
      if (isNaN(psNo) || isNaN(psCo) || psNo < 0 || psCo < 0) {
        return `Dòng ${row}: số tiền phát sinh Nợ/Có không hợp lệ.`;
      }
      if (psNo === 0 && psCo === 0) {
        return `Dòng ${row}: phải có phát sinh Nợ hoặc Có lớn hơn 0.`;
      }
    } else {
      const tien = parseFloat(d.tien || 0);
      if (isNaN(tien) || tien <= 0) {
        return `Dòng ${row}: số tiền phải lớn hơn 0.`;
      }
    }
  }

  if (isPK1) {
    const totalNo = details.reduce((s, d) => s + parseFloat(d.ps_no || 0), 0);
    const totalCo = details.reduce((s, d) => s + parseFloat(d.ps_co || 0), 0);
    if (Math.abs(totalNo - totalCo) > 0.01) {
      return `Chứng từ không cân đối: Tổng Nợ (${totalNo.toFixed(2)}) khác Tổng Có (${totalCo.toFixed(2)}).`;
    }
  } else {
    const tTien = parseFloat(header.t_tien || 0);
    const totalTien = details.reduce((s, d) => s + parseFloat(d.tien || 0), 0);
    if (Math.abs(totalTien - tTien) > 0.01) {
      return `Tổng tiền chi tiết (${totalTien.toFixed(2)}) không khớp tổng tiền đầu phiếu (${tTien.toFixed(2)}).`;
    }
  }
  return null;
}

// 1. GET ALL VOUCHERS
export async function getVouchers(req, res) {
  const { type } = req.params; // PK1, PC1, PT1, BC1, BN1
  const { search, page = 1, limit = 20, status, excludeStatus } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);


  try {
    const headerTable = getHeaderTableName(type);
    const pool = await poolPromise;
    const request = new sql.Request(pool);

    const whereParts = [];
    if (search) {
      whereParts.push('(so_ct LIKE @search OR dien_giai LIKE @search)');
      request.input('search', sql.NVarChar, `%${search}%`);
    }
    if (status !== undefined && status !== '') {
      whereParts.push('RTRIM(status) = @statusFilter');
      request.input('statusFilter', sql.VarChar, String(status));
    }
    // Ghi sổ hàng loạt (loadDraftList) cần LỌC "chưa ghi sổ" (status <> 2, kể cả NULL —
    // dữ liệu cũ thiếu status) TRƯỚC KHI OFFSET/LIMIT, không phải lọc sau ở client trên
    // 200 dòng mới nhất theo ngày — nếu không, chứng từ nháp cũ (ngay_ct xa quá khứ) bị
    // "chôn" ngoài trang 1 và biến mất khỏi công cụ ghi sổ hàng loạt. Xác nhận thật: 2
    // chứng từ PK1 nháp (2023, 2024) từng ở vị trí #17124/#35038 trong 41021 dòng khi sắp
    // theo ngay_ct DESC — không cách nào limit đủ lớn để bắt được nếu lọc ở client.
    if (excludeStatus !== undefined && excludeStatus !== '') {
      whereParts.push('(status IS NULL OR RTRIM(status) <> @excludeStatusFilter)');
      request.input('excludeStatusFilter', sql.VarChar, String(excludeStatus));
    }
    const whereClause = whereParts.length ? ' WHERE ' + whereParts.join(' AND ') : '';


    const countResult = await request.query(`SELECT COUNT(*) AS total FROM ${headerTable} ${whereClause}`);
    const totalCount = countResult.recordset[0].total;

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parseInt(limit));

    // Get base fields depending on voucher type (cash/bank headers have different fields)
    let selectFields = 'stt_rec, ma_ct, ngay_ct, so_ct, t_tien, dien_giai, status';
    if (type === 'PC1' || type === 'PT1' || type === 'BC1' || type === 'BN1') {
      selectFields += ', ma_kh, tk';
    }

    const rowsResult = await request.query(`
      SELECT ${selectFields} 
      FROM ${headerTable} 
      ${whereClause} 
      ORDER BY ngay_ct DESC, so_ct DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return res.json({
      success: true,
      data: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        items: rowsResult.recordset
      }
    });

  } catch (err) {
    console.error(`Error in getVouchers for ${type}:`, err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: `Lấy danh sách chứng từ ${type} thất bại.`
      }
    });
  }
}

// 1b. GET APPROVAL-PENDING VOUCHERS
// Chỉ chứng từ có workflow phê duyệt thật — hiện tại: UNC đang ở status 'pending' hoặc 'approved'
// ('pending' = chờ duyệt; 'approved' = đã duyệt nhưng chưa gửi NH — vẫn cần hành động tiếp)
export async function getApprovalPendingVouchers(req, res) {
  const { search, limit = 200 } = req.query;
  try {
    const pool = await poolPromise;
    const rq = pool.request();
    rq.input('lim', sql.Int, Math.min(parseInt(limit), 500));

    let where = `WHERE o.status IN ('pending', 'approved')`;
    if (search) {
      rq.input('srch', sql.NVarChar, `%${search}%`);
      where += ` AND (o.so_unc LIKE @srch OR o.beneficiary_name LIKE @srch OR o.noi_dung LIKE @srch)`;
    }

    const rs = await rq.query(`
      SELECT TOP (@lim)
        o.id, o.so_unc, o.ngay_lap, o.ngay_ct, o.ma_dvcs,
        o.beneficiary_name, o.noi_dung, o.ma_nt, o.so_tien, o.so_tien_qd,
        o.status, o.nguoi_lap, o.nguoi_kiem_soat, o.nguoi_duyet,
        o.created_at, o.updated_at,
        b.bank_name, b.account_no AS bank_account_no, RTRIM(b.tk) AS bank_tk
      FROM bank_payment_orders o
      JOIN dm_bank_accounts b ON b.id = o.bank_account_id
      ${where}
      ORDER BY o.ngay_ct DESC, o.id DESC
    `);

    return res.json({
      success: true,
      data: { total: rs.recordset.length, items: rs.recordset }
    });
  } catch (err) {
    console.error('Error in getApprovalPendingVouchers:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lấy danh sách UNC chờ duyệt thất bại.' }
    });
  }
}

// 1c. GET UNPOSTED VOUCHERS
// Chứng từ kế toán chưa ghi sổ: PK1/PT1/PC1/BC1/BN1 có status='0'
// Loại trừ: status rỗng/null (dữ liệu hỏng) — không loại trừ theo tên vì không có cột cancelled riêng
// Ghi chú schema: status='0'=nháp, status='2'=đã ghi sổ; không có status cancelled cho nhóm này
export async function getUnpostedVouchers(req, res) {
  const { search, type_filter, limit = 200 } = req.query;
  const VOUCHER_TYPES = [
    // Ghi chú: ph11/ph41/ph46/ph51/ph56 KHÔNG có cột nguoi_lap — dùng NULL AS placeholder
    { ma_ct: 'PK1', table: 'ph11', label: 'Phiếu kế toán', extra: `NULL AS ma_kh, NULL AS tk, NULL AS nguoi_lap` },
    { ma_ct: 'PT1', table: 'ph41', label: 'Phiếu thu',     extra: `ma_kh, tk, NULL AS nguoi_lap` },
    { ma_ct: 'PC1', table: 'ph46', label: 'Phiếu chi',     extra: `ma_kh, tk, NULL AS nguoi_lap` },
    { ma_ct: 'BC1', table: 'ph51', label: 'Báo Có (NH)',   extra: `ma_kh, tk, NULL AS nguoi_lap` },
    { ma_ct: 'BN1', table: 'ph56', label: 'Báo Nợ (NH)',   extra: `ma_kh, tk, NULL AS nguoi_lap` },
  ];


  // Lọc theo loại nếu có query param type_filter=PK1,PT1,...
  const allowedTypes = type_filter
    ? type_filter.split(',').map(s => s.trim().toUpperCase()).filter(s => VOUCHER_TYPES.find(v => v.ma_ct === s))
    : null;
  const types = allowedTypes
    ? VOUCHER_TYPES.filter(v => allowedTypes.includes(v.ma_ct))
    : VOUCHER_TYPES;

  try {
    const pool = await poolPromise;
    const searchLike = search ? `%${search}%` : null;
    let allRows = [];

    for (const t of types) {
      const r2 = new sql.Request(pool);
      // status='0' = nháp = chưa ghi sổ. Loại trừ status rỗng/null (dữ liệu hỏng).
      let where = `WHERE RTRIM(ISNULL(status,'')) = '0'`;
      if (searchLike) {
        r2.input('srch', sql.NVarChar, searchLike);
        where += ` AND (so_ct LIKE @srch OR dien_giai LIKE @srch)`;
      }
      r2.input('lim', sql.Int, Math.min(parseInt(limit), 500));

      const rs = await r2.query(`
        SELECT TOP (@lim)
          stt_rec, ma_ct, ngay_ct, so_ct,
          t_tien, dien_giai, RTRIM(status) AS status,
          ${t.extra}
        FROM dbo.${t.table}
        ${where}
        ORDER BY ngay_ct DESC, so_ct DESC
      `);
      rs.recordset.forEach(r => {
        r._typeLabel = t.label;
        r._typeMaCt  = t.ma_ct;
      });
      allRows = allRows.concat(rs.recordset);
    }

    allRows.sort((a, b) => {
      const diff = new Date(b.ngay_ct) - new Date(a.ngay_ct);
      return diff !== 0 ? diff : String(b.so_ct).localeCompare(String(a.so_ct));
    });

    return res.json({
      success: true,
      data: { total: allRows.length, items: allRows.slice(0, parseInt(limit)) }
    });
  } catch (err) {
    console.error('Error in getUnpostedVouchers:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Lấy danh sách chứng từ chưa ghi sổ thất bại.' }
    });
  }
}


// 2. GET VOUCHER DETAILS BY ID
export async function getVoucherById(req, res) {
  const { type, id } = req.params;

  try {
    const headerTable = getHeaderTableName(type);
    const detailTable = getDetailTableName(type);
    const pool = await poolPromise;

    // Get Header — LEFT JOIN dmkh chỉ để lấy tên đối tác hiển thị khi sửa (G1-06-T02,
    // ô tìm kiếm bất đồng bộ cần nhãn hiển thị ban đầu, không preload lại toàn bộ danh
    // mục). Không đổi schema, chỉ thêm 1 cột vào kết quả SELECT.
    // ph11 (PK1) KHÔNG có cột ma_kh (chứng từ hạch toán kép thuần, không có đối tác cố
    // định ở header — chỉ có ở từng dòng chi tiết) — xác nhận qua INFORMATION_SCHEMA,
    // JOIN theo ma_kh chỉ áp dụng cho ph41/ph46/ph51/ph56.
    const headerQuery = type.toUpperCase() === 'PK1'
      ? `SELECT h.* FROM ${headerTable} h WHERE h.stt_rec = @stt_rec`
      : `SELECT h.*, dk.ten_kh AS ten_kh
         FROM ${headerTable} h
         LEFT JOIN dmkh dk ON RTRIM(dk.ma_kh) = RTRIM(h.ma_kh)
         WHERE h.stt_rec = @stt_rec`;
    const headerResult = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(headerQuery);

    const header = headerResult.recordset[0];
    if (!header) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Chứng từ '${id}' không tồn tại.`
        }
      });
    }

    // Get Details — cùng lý do JOIN như trên, cho ma_kh_i của từng dòng chi tiết.
    const detailsResult = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT d.*, dk.ten_kh AS ten_kh_i
              FROM ${detailTable} d
              LEFT JOIN dmkh dk ON RTRIM(dk.ma_kh) = RTRIM(d.ma_kh_i)
              WHERE d.stt_rec = @stt_rec ORDER BY d.stt_rec0`);

    return res.json({
      success: true,
      data: {
        header: header,
        details: detailsResult.recordset
      }
    });

  } catch (err) {
    console.error(`Error in getVoucherById for ${type} (${id}):`, err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Lấy chi tiết chứng từ thất bại.'
      }
    });
  }
}

// 3. CREATE NEW VOUCHER (Draft Mode)
export async function createVoucher(req, res) {
  const { type } = req.params;
  const { header, details } = req.body;

  if (!header || !details || details.length === 0) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu chứng từ và các dòng định khoản chi tiết không được để trống.'
      }
    });
  }

  const validationError = validateVoucherPayload(type, header, details);
  if (validationError) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: validationError }
    });
  }

  const pool = await poolPromise;

  try {
    // Kiểm tra kỳ đã khóa — áp dụng cho mọi người dùng, kể cả admin
    const dateToCheck = header.ngay_ct || new Date().toISOString().slice(0, 10);
    await assertPeriodOpen(pool, dateToCheck);
  } catch (lockErr) {
    if (lockErr.code === 'PERIOD_LOCKED') {
      return res.status(lockErr.status).json({ success: false, error: { code: lockErr.code, message: lockErr.message } });
    }
    throw lockErr;
  }

  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    // 1. Generate unique stt_rec
    const stt_rec = await generateSttRec(type, transaction);

    const headerTable = getHeaderTableName(type);
    const detailTable = getDetailTableName(type);
    const user = req.user.username;

    // 2. Insert Header
    const ngayCt = header.ngay_ct ? new Date(header.ngay_ct) : new Date();
    const soCt = header.so_ct || '';
    const dienGiai = header.dien_giai || '';
    const tTien = parseFloat(header.t_tien || 0);

    const maDvcs = (header.ma_dvcs && String(header.ma_dvcs).trim()) || 'CTY';

    const headRequest = new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, stt_rec)
      .input('ma_ct', sql.VarChar, type)
      .input('ngay_ct', sql.DateTime, ngayCt)
      .input('so_ct', sql.VarChar, soCt)
      .input('t_tien', sql.Numeric(19,4), tTien)
      .input('dien_giai', sql.NVarChar, dienGiai)
      .input('ma_dvcs', sql.VarChar, maDvcs)
      .input('user_id', sql.Int, 1);

    if (type === 'PK1') {
      await headRequest.query(`
        INSERT INTO ph11 (stt_rec, ma_ct, ngay_ct, ngay_lct, so_ct, t_tien, dien_giai, status, user_id, ma_dvcs, date0, date)
        VALUES (@stt_rec, @ma_ct, @ngay_ct, @ngay_ct, @so_ct, @t_tien, @dien_giai, '0', @user_id, @ma_dvcs, GETDATE(), GETDATE())
      `);
    } else {
      // Cash/Bank headers require tk (source account) and ma_kh (default partner)
      headRequest
        .input('tk', sql.VarChar, header.tk || '')
        .input('ma_kh', sql.VarChar, header.ma_kh || '');

      await headRequest.query(`
        INSERT INTO ${headerTable} (stt_rec, ma_ct, ngay_ct, ngay_lct, so_ct, tk, ma_kh, t_tien, dien_giai, status, user_id, ma_dvcs, date0, date)
        VALUES (@stt_rec, @ma_ct, @ngay_ct, @ngay_ct, @so_ct, @tk, @ma_kh, @t_tien, @dien_giai, '0', @user_id, @ma_dvcs, GETDATE(), GETDATE())
      `);
    }

    // 3. Insert Details
    let lineNum = 1;
    for (const d of details) {
      const stt_rec0 = lineNum.toString().padStart(4, '0');
      const detRequest = new sql.Request(transaction)
        .input('stt_rec', sql.VarChar, stt_rec)
        .input('stt_rec0', sql.VarChar, stt_rec0)
        .input('ma_ct', sql.VarChar, type)
        .input('ngay_ct', sql.DateTime, ngayCt)
        .input('so_ct', sql.VarChar, soCt)
        .input('tk_i', sql.VarChar, d.tk_i || '')
        .input('ma_kh_i', sql.VarChar, d.ma_kh_i || header.ma_kh || '')
        .input('dien_giaii', sql.NVarChar, d.dien_giaii || dienGiai);

      if (type === 'PK1') {
        detRequest
          .input('ps_no', sql.Numeric(19,4), parseFloat(d.ps_no || 0))
          .input('ps_co', sql.Numeric(19,4), parseFloat(d.ps_co || 0));
        
        await detRequest.query(`
          INSERT INTO ct11 (stt_rec, stt_rec0, ma_ct, ngay_ct, so_ct, tk_i, ps_no, ps_co, ma_kh_i, dien_giaii)
          VALUES (@stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @so_ct, @tk_i, @ps_no, @ps_co, @ma_kh_i, @dien_giaii)
        `);
      } else {
        detRequest.input('tien', sql.Numeric(19,4), parseFloat(d.tien || 0));
        await detRequest.query(`
          INSERT INTO ${detailTable} (stt_rec, stt_rec0, ma_ct, ngay_ct, so_ct, tk_i, tien, ma_kh_i, dien_giaii)
          VALUES (@stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @so_ct, @tk_i, @tien, @ma_kh_i, @dien_giaii)
        `);
      }
      lineNum++;
    }

    // 4. Log Audit
    await logAudit(user, 'CREATE', headerTable, stt_rec, null, { header, detailsCount: details.length }, req.ip);

    await transaction.commit();
    return res.json({
      success: true,
      message: 'Lập chứng từ thành công (Bản nháp)',
      data: { stt_rec: stt_rec, so_ct: soCt }
    });

  } catch (err) {
    console.error(`Error in createVoucher for ${type}:`, err);
    await transaction.rollback();
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Tạo chứng từ mới thất bại.'
      }
    });
  }
}

// 4. UPDATE VOUCHER (Only if status is Draft '0')
export async function updateVoucher(req, res) {
  const { type, id } = req.params;
  const { header, details } = req.body;

  if (!header || !details || details.length === 0) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu chứng từ và định khoản chi tiết không được để trống.'
      }
    });
  }

  const updateValidationError = validateVoucherPayload(type, header, details);
  if (updateValidationError) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: updateValidationError }
    });
  }

  const pool = await poolPromise;

  // Check current status
  const headerTable = getHeaderTableName(type);
  const detailTable = getDetailTableName(type);

  const statusCheck = await new sql.Request(pool)
    .input('stt_rec', sql.VarChar, id)
    .query(`SELECT status, user_id, ngay_ct FROM ${headerTable} WHERE stt_rec = @stt_rec`);

  if (statusCheck.recordset.length === 0) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Không tìm thấy chứng từ để cập nhật.' }
    });
  }

  const currentVoucher = statusCheck.recordset[0];
  if (currentVoucher.status === '2') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Chứng từ đã ghi sổ. Bắt buộc phải Hủy ghi sổ (Unpost) trước khi chỉnh sửa.'
      }
    });
  }

  try {
    // Kiểm tra kỳ khóa cho cả ngày hạch toán hiện tại và ngày mới định sửa sang
    await assertPeriodOpen(pool, currentVoucher.ngay_ct);
    if (header.ngay_ct) await assertPeriodOpen(pool, header.ngay_ct);
  } catch (lockErr) {
    if (lockErr.code === 'PERIOD_LOCKED') {
      return res.status(lockErr.status).json({ success: false, error: { code: lockErr.code, message: lockErr.message } });
    }
    throw lockErr;
  }

  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    const ngayCt = header.ngay_ct ? new Date(header.ngay_ct) : new Date();
    const soCt = header.so_ct || '';
    const dienGiai = header.dien_giai || '';
    const tTien = parseFloat(header.t_tien || 0);
    const user = req.user.username;

    // Update Header
    const updMaDvcs = (header.ma_dvcs && String(header.ma_dvcs).trim()) || 'CTY';

    const headRequest = new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, id)
      .input('ngay_ct', sql.DateTime, ngayCt)
      .input('so_ct', sql.VarChar, soCt)
      .input('t_tien', sql.Numeric(19,4), tTien)
      .input('dien_giai', sql.NVarChar, dienGiai)
      .input('ma_dvcs', sql.VarChar, updMaDvcs)
      .input('user_id', sql.Int, 1);

    if (type === 'PK1') {
      await headRequest.query(`
        UPDATE ph11
        SET ngay_ct = @ngay_ct, ngay_lct = @ngay_ct, so_ct = @so_ct, t_tien = @t_tien, dien_giai = @dien_giai, ma_dvcs = @ma_dvcs, date = GETDATE()
        WHERE stt_rec = @stt_rec
      `);
    } else {
      headRequest
        .input('tk', sql.VarChar, header.tk || '')
        .input('ma_kh', sql.VarChar, header.ma_kh || '');

      await headRequest.query(`
        UPDATE ${headerTable}
        SET ngay_ct = @ngay_ct, ngay_lct = @ngay_ct, so_ct = @so_ct, tk = @tk, ma_kh = @ma_kh, t_tien = @t_tien, dien_giai = @dien_giai, ma_dvcs = @ma_dvcs, date = GETDATE()
        WHERE stt_rec = @stt_rec
      `);
    }

    // Delete old details
    await new sql.Request(transaction)
      .input('stt_rec', sql.VarChar, id)
      .query(`DELETE FROM ${detailTable} WHERE stt_rec = @stt_rec`);

    // Insert new details
    let lineNum = 1;
    for (const d of details) {
      const stt_rec0 = lineNum.toString().padStart(4, '0');
      const detRequest = new sql.Request(transaction)
        .input('stt_rec', sql.VarChar, id)
        .input('stt_rec0', sql.VarChar, stt_rec0)
        .input('ma_ct', sql.VarChar, type)
        .input('ngay_ct', sql.DateTime, ngayCt)
        .input('so_ct', sql.VarChar, soCt)
        .input('tk_i', sql.VarChar, d.tk_i || '')
        .input('ma_kh_i', sql.VarChar, d.ma_kh_i || header.ma_kh || '')
        .input('dien_giaii', sql.NVarChar, d.dien_giaii || dienGiai);

      if (type === 'PK1') {
        detRequest
          .input('ps_no', sql.Numeric(19,4), parseFloat(d.ps_no || 0))
          .input('ps_co', sql.Numeric(19,4), parseFloat(d.ps_co || 0));
        
        await detRequest.query(`
          INSERT INTO ct11 (stt_rec, stt_rec0, ma_ct, ngay_ct, so_ct, tk_i, ps_no, ps_co, ma_kh_i, dien_giaii)
          VALUES (@stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @so_ct, @tk_i, @ps_no, @ps_co, @ma_kh_i, @dien_giaii)
        `);
      } else {
        detRequest.input('tien', sql.Numeric(19,4), parseFloat(d.tien || 0));
        await detRequest.query(`
          INSERT INTO ${detailTable} (stt_rec, stt_rec0, ma_ct, ngay_ct, so_ct, tk_i, tien, ma_kh_i, dien_giaii)
          VALUES (@stt_rec, @stt_rec0, @ma_ct, @ngay_ct, @so_ct, @tk_i, @tien, @ma_kh_i, @dien_giaii)
        `);
      }
      lineNum++;
    }

    // Log Audit
    await logAudit(user, 'UPDATE', headerTable, id, { old: currentVoucher }, { header, detailsCount: details.length }, req.ip);

    await transaction.commit();
    return res.json({
      success: true,
      message: 'Cập nhật chứng từ thành công.'
    });

  } catch (err) {
    console.error(`Error in updateVoucher for ${type} (${id}):`, err);
    await transaction.rollback();
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Cập nhật chứng từ thất bại.'
      }
    });
  }
}

// 5. DELETE VOUCHER (Only if status is Draft '0')
export async function deleteVoucher(req, res) {
  const { type, id } = req.params;

  const pool = await poolPromise;
  const headerTable = getHeaderTableName(type);
  const detailTable = getDetailTableName(type);

  try {
    // Check status first
    const statusCheck = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT status, user_id, ngay_ct FROM ${headerTable} WHERE stt_rec = @stt_rec`);

    if (statusCheck.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy chứng từ để xóa.' }
      });
    }

    const currentVoucher = statusCheck.recordset[0];
    if (currentVoucher.status === '2') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Chứng từ đã ghi sổ. Không thể xóa chứng từ đang ghi sổ.'
        }
      });
    }

    try {
      await assertPeriodOpen(pool, currentVoucher.ngay_ct);
    } catch (lockErr) {
      if (lockErr.code === 'PERIOD_LOCKED') {
        return res.status(lockErr.status).json({ success: false, error: { code: lockErr.code, message: lockErr.message } });
      }
      throw lockErr;
    }

    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    // Delete details and header
    await new sql.Request(transaction).input('stt_rec', sql.VarChar, id).query(`DELETE FROM ${detailTable} WHERE stt_rec = @stt_rec`);
    await new sql.Request(transaction).input('stt_rec', sql.VarChar, id).query(`DELETE FROM ${headerTable} WHERE stt_rec = @stt_rec`);

    // Log Audit
    await logAudit(req.user.username, 'DELETE', headerTable, id, { deletedVoucher: currentVoucher }, null, req.ip);

    await transaction.commit();
    return res.json({
      success: true,
      message: 'Xóa chứng từ thành công.'
    });

  } catch (err) {
    console.error(`Error in deleteVoucher for ${type} (${id}):`, err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Xóa chứng từ thất bại.'
      }
    });
  }
}

// 6. POST VOUCHER (Ghi sổ)
export async function postVoucher(req, res) {
  const { type, id } = req.params;
  const pool = await poolPromise;

  const headerTable = getHeaderTableName(type);
  const detailTable = getDetailTableName(type);

  try {
    // 1. Fetch header and details
    const headerResult = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT * FROM ${headerTable} WHERE stt_rec = @stt_rec`);

    const header = headerResult.recordset[0];
    if (!header) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy chứng từ để ghi sổ.' }
      });
    }

    if (header.status === '2') {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_POSTED', message: 'Chứng từ này đã được ghi sổ từ trước.' }
      });
    }

    try {
      await assertPeriodOpen(pool, header.ngay_ct);
    } catch (lockErr) {
      if (lockErr.code === 'PERIOD_LOCKED') {
        return res.status(lockErr.status).json({ success: false, error: { code: lockErr.code, message: lockErr.message } });
      }
      throw lockErr;
    }

    const detailsResult = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT * FROM ${detailTable} WHERE stt_rec = @stt_rec ORDER BY stt_rec0`);

    const details = detailsResult.recordset;

    // 2. Perform Posting inside a Database Transaction
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      header.user_id = req.user.username; // override user with the user executing post
      await VoucherService.postVoucher(id, type, header, details, transaction);

      // Log Audit
      await logAudit(req.user.username, 'POST', headerTable, id, { status: '0' }, { status: '2' }, req.ip);

      await transaction.commit();
      return res.json({
        success: true,
        message: 'Ghi sổ chứng từ thành công.'
      });
    } catch (postErr) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: {
          code: 'POSTING_FAILED',
          message: postErr.message || 'Lỗi hạch toán kép.'
        }
      });
    }

  } catch (err) {
    console.error(`Error in postVoucher for ${type} (${id}):`, err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Ghi sổ thất bại.'
      }
    });
  }
}

// 7. UNPOST VOUCHER (Hủy ghi sổ)
export async function unpostVoucher(req, res) {
  const { type, id } = req.params;
  const pool = await poolPromise;

  const headerTable = getHeaderTableName(type);

  try {
    const headerResult = await new sql.Request(pool)
      .input('stt_rec', sql.VarChar, id)
      .query(`SELECT status, ngay_ct FROM ${headerTable} WHERE stt_rec = @stt_rec`);

    const header = headerResult.recordset[0];
    if (!header) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy chứng từ để hủy ghi sổ.' }
      });
    }

    if (header.status !== '2') {
      return res.status(400).json({
        success: false,
        error: { code: 'NOT_POSTED', message: 'Chứng từ đang ở trạng thái nháp, không cần hủy ghi sổ.' }
      });
    }

    try {
      await assertPeriodOpen(pool, header.ngay_ct);
    } catch (lockErr) {
      if (lockErr.code === 'PERIOD_LOCKED') {
        return res.status(lockErr.status).json({ success: false, error: { code: lockErr.code, message: lockErr.message } });
      }
      throw lockErr;
    }

    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const reason = req.body && typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 255) : null;
      await VoucherService.unpostVoucher(id, type, transaction, req.user.username, reason);

      // Log Audit
      await logAudit(req.user.username, 'UNPOST', headerTable, id, { status: '2' }, { status: '0' }, req.ip);

      await transaction.commit();
      return res.json({
        success: true,
        message: 'Hủy ghi sổ chứng từ thành công. Đã xóa dữ liệu hạch toán trong Sổ cái.'
      });
    } catch (unpostErr) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: {
          code: 'UNPOSTING_FAILED',
          message: unpostErr.message || 'Hủy ghi sổ thất bại.'
        }
      });
    }

  } catch (err) {
    console.error(`Error in unpostVoucher for ${type} (${id}):`, err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Hủy ghi sổ thất bại.'
      }
    });
  }
}

// 8. BATCH POST — Ghi sổ hàng loạt (Lỗi 9 — trước đây phải ghi sổ từng chứng từ một)
// Mỗi chứng từ xử lý trong transaction riêng: một chứng từ lỗi (khóa kỳ, mất cân đối,
// TK không hợp lệ...) không làm rollback các chứng từ khác đã ghi sổ thành công.
export async function batchPostVouchers(req, res) {
  const { type } = req.params;
  const { ids } = req.body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Cần danh sách stt_rec (ids) để ghi sổ hàng loạt.' }
    });
  }

  const pool = await poolPromise;
  const headerTable = getHeaderTableName(type);
  const detailTable = getDetailTableName(type);
  const results = [];

  for (const id of ids) {
    try {
      const headerResult = await new sql.Request(pool)
        .input('stt_rec', sql.VarChar, id)
        .query(`SELECT * FROM ${headerTable} WHERE stt_rec = @stt_rec`);
      const header = headerResult.recordset[0];
      if (!header) { results.push({ id, success: false, message: 'Không tìm thấy chứng từ.' }); continue; }
      if (header.status === '2') { results.push({ id, success: false, message: 'Đã ghi sổ từ trước.' }); continue; }

      await assertPeriodOpen(pool, header.ngay_ct);

      const detailsResult = await new sql.Request(pool)
        .input('stt_rec', sql.VarChar, id)
        .query(`SELECT * FROM ${detailTable} WHERE stt_rec = @stt_rec ORDER BY stt_rec0`);

      const transaction = new sql.Transaction(pool);
      await transaction.begin();
      try {
        header.user_id = req.user.username;
        await VoucherService.postVoucher(id, type, header, detailsResult.recordset, transaction);
        await logAudit(req.user.username, 'POST', headerTable, id, { status: '0' }, { status: '2' }, req.ip);
        await transaction.commit();
        results.push({ id, success: true, message: 'Ghi sổ thành công.' });
      } catch (postErr) {
        await transaction.rollback();
        results.push({ id, success: false, message: postErr.message || 'Lỗi hạch toán kép.' });
      }
    } catch (err) {
      results.push({ id, success: false, message: err.message || 'Lỗi không xác định.' });
    }
  }

  const successCount = results.filter(r => r.success).length;
  return res.json({
    success: true,
    data: {
      results,
      total: results.length,
      successCount,
      failCount: results.length - successCount,
      message: `Đã ghi sổ ${successCount}/${results.length} chứng từ.`
    }
  });
}
