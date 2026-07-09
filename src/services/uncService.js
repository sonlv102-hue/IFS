/**
 * uncService.js — BANK-UNC: nghiệp vụ Ủy nhiệm chi
 *
 * Đọc:  bank_payment_orders, bank_payment_order_refs, dm_bank_accounts, dmkh, dmtk,
 *       posting_rules, accounting_periods, ct00 (số dư)
 * Ghi:  bank_payment_orders, bank_payment_order_refs; ct00 + acc_events (qua Posting Engine)
 *
 * Vòng đời: draft → pending (kiểm soát) → approved (duyệt) → sent (gửi NH)
 *           → paid (NH báo đã trả) → posted (ghi sổ qua Posting Engine UNC_PAID)
 *           cancel: từ draft/pending/approved/sent. Đã posted phải unpost trước.
 * Không hard-code tài khoản — TK Nợ do kế toán chọn, Posting Engine kiểm theo posting_rules.
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';

const TRANSITIONS = {
  submit:  { from: ['draft'],                        to: 'pending'   },
  approve: { from: ['pending'],                      to: 'approved'  },
  send:    { from: ['approved'],                     to: 'sent'      },
  paid:    { from: ['sent'],                         to: 'paid'      },
  cancel:  { from: ['draft', 'pending', 'approved', 'sent'], to: 'cancelled' },
};

export const UNC_STATUS_LABELS = {
  draft: 'Nháp', pending: 'Chờ duyệt', approved: 'Đã duyệt', sent: 'Đã gửi NH',
  paid: 'Đã thanh toán', posted: 'Đã ghi sổ', cancelled: 'Đã hủy',
};

async function nextSoUnc(pool, ngayLap) {
  const d = new Date(ngayLap);
  const prefix = `UNC${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rs = await pool.request()
    .input('p', sql.VarChar, prefix + '%')
    .query('SELECT MAX(so_unc) AS mx FROM bank_payment_orders WHERE so_unc LIKE @p');
  const last = rs.recordset[0].mx;
  const seq = last ? parseInt(last.slice(prefix.length), 10) + 1 : 1;
  return prefix + String(seq).padStart(4, '0');
}

async function assertValidPayload(pool, data) {
  const errors = [];
  if (!data.ngay_lap) errors.push('Thiếu ngày lập.');
  if (!data.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!data.bank_account_id) errors.push('Thiếu tài khoản ngân hàng trả tiền.');
  if (!data.beneficiary_name || !String(data.beneficiary_name).trim()) errors.push('Thiếu người thụ hưởng.');
  if (!data.noi_dung || !String(data.noi_dung).trim()) errors.push('Thiếu nội dung thanh toán.');
  if (!(parseFloat(data.so_tien) > 0)) errors.push('Số tiền phải lớn hơn 0.');
  if (!(parseFloat(data.ty_gia) > 0)) errors.push('Tỷ giá phải lớn hơn 0.');
  if (!data.tk_no || !String(data.tk_no).trim()) errors.push('Thiếu tài khoản Nợ đối ứng.');
  if (errors.length) throw new Error(errors.join(' '));

  // TK ngân hàng phải tồn tại và đang hoạt động
  const ba = await pool.request().input('id', sql.Int, data.bank_account_id)
    .query('SELECT * FROM dm_bank_accounts WHERE id = @id');
  if (!ba.recordset.length) throw new Error('Tài khoản ngân hàng không tồn tại.');
  if (ba.recordset[0].status !== '1') throw new Error('Tài khoản ngân hàng đang bị khóa.');

  // TK Nợ: tồn tại, là TK chi tiết, thuộc prefix cho phép của rule UNC_PAID
  const tkNo = String(data.tk_no).trim();
  const tkRs = await pool.request().input('tk', sql.VarChar, tkNo)
    .query(`SELECT
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) = @tk) AS found,
              (SELECT COUNT(*) FROM dmtk WHERE RTRIM(tk) <> @tk AND RTRIM(tk) LIKE @tk + '%') AS children`);
  if (!tkRs.recordset[0].found) throw new Error(`Tài khoản Nợ ${tkNo} không tồn tại.`);
  if (tkRs.recordset[0].children > 0) throw new Error(`Tài khoản Nợ ${tkNo} là TK tổng hợp — phải chọn TK chi tiết.`);

  const ruleRs = await pool.request()
    .input('d', sql.Date, data.ngay_ct)
    .query(`SELECT TOP 1 dr_prefixes FROM posting_rules
            WHERE event_code = 'UNC_PAID' AND status = '1'
              AND effective_from <= @d AND (effective_to IS NULL OR effective_to >= @d)
            ORDER BY effective_from DESC`);
  if (!ruleRs.recordset.length) throw new Error('Chưa cấu hình posting rule UNC_PAID cho ngày hạch toán này.');
  const allowed = ruleRs.recordset[0].dr_prefixes.split(',').map(p => p.trim());
  if (!allowed.some(p => tkNo.startsWith(p))) {
    throw new Error(`Tài khoản Nợ ${tkNo} không thuộc nhóm cho phép của quy tắc hạch toán UNC (${ruleRs.recordset[0].dr_prefixes}).`);
  }

  // Đối tác (nếu chọn) phải có trong dmkh
  if (data.beneficiary_ma_kh) {
    const khRs = await pool.request().input('kh', sql.VarChar, String(data.beneficiary_ma_kh).trim())
      .query('SELECT COUNT(*) AS n FROM dmkh WHERE RTRIM(ma_kh) = @kh');
    if (!khRs.recordset[0].n) throw new Error(`Đối tác ${data.beneficiary_ma_kh} không tồn tại trong danh mục.`);
  }

  // Refs hợp lệ
  for (const r of (data.refs || [])) {
    if (!r.ref_type || !r.ref_no || !(parseFloat(r.ref_amount) > 0)) {
      throw new Error('Mỗi chứng từ nguồn phải có loại, số chứng từ và số tiền > 0.');
    }
  }
  return ba.recordset[0];
}

/** Chống thanh toán trùng hóa đơn: cùng (ref_type, ref_no) trên UNC khác chưa hủy */
async function assertNoDuplicateRefs(pool, refs, excludeUncId = 0) {
  for (const r of (refs || [])) {
    if (r.ref_type === 'manual') continue;
    const rs = await pool.request()
      .input('type', sql.VarChar, r.ref_type)
      .input('no', sql.NVarChar, String(r.ref_no).trim())
      .input('ex', sql.Int, excludeUncId)
      .query(`SELECT TOP 1 o.so_unc FROM bank_payment_order_refs f
              JOIN bank_payment_orders o ON o.id = f.unc_id
              WHERE f.ref_type = @type AND f.ref_no = @no
                AND o.status <> 'cancelled' AND o.id <> @ex`);
    if (rs.recordset.length) {
      throw new Error(`Chứng từ ${r.ref_no} (${r.ref_type}) đã được thanh toán tại UNC ${rs.recordset[0].so_unc} — chặn thanh toán trùng.`);
    }
  }
}

/** Số dư sổ cái của TK ngân hàng + kiểm tra hạn mức. Trả về cảnh báo (không chặn khi còn hạn mức). */
async function checkBalance(pool, bankAccount, amountQd) {
  // Cùng công thức với bankService.listBankAccounts: lọc theo đơn vị của TK ngân hàng
  const rs = await pool.request()
    .input('tk', sql.VarChar, String(bankAccount.tk).trim())
    .input('dvcs', sql.VarChar, String(bankAccount.ma_dvcs || '').trim() || null)
    .query(`SELECT COALESCE(SUM(ps_no - ps_co), 0) AS bal FROM ct00
            WHERE RTRIM(tk) = @tk AND status = '2'
              AND (@dvcs IS NULL OR RTRIM(ma_dvcs) = @dvcs)`);
  const balance = parseFloat(rs.recordset[0].bal || 0);
  const after = balance - parseFloat(amountQd);
  const limit = bankAccount.credit_limit === null ? 0 : parseFloat(bankAccount.credit_limit);
  if (after < -limit) {
    throw new Error(`Vượt hạn mức thanh toán: số dư sổ cái ${balance.toLocaleString('vi-VN')} đ, hạn mức ${limit.toLocaleString('vi-VN')} đ, không đủ chi ${parseFloat(amountQd).toLocaleString('vi-VN')} đ.`);
  }
  return {
    balance,
    warning: after < 0 ? `Cảnh báo: sau khi chi, TK ngân hàng âm ${Math.abs(after).toLocaleString('vi-VN')} đ (trong hạn mức).` : null,
  };
}

export async function listUnc({ status = null, page = 1, limit = 20, search = null } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rq = pool.request()
    .input('status', sql.VarChar, status)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit);
  const rs = await rq.query(`
    SELECT o.*, b.bank_name, b.account_no AS bank_account_no, RTRIM(b.tk) AS bank_tk,
           COUNT(*) OVER() AS total_rows
    FROM bank_payment_orders o
    JOIN dm_bank_accounts b ON b.id = o.bank_account_id
    WHERE (@status IS NULL OR o.status = @status)
      AND (@search IS NULL OR o.so_unc LIKE @search OR o.beneficiary_name LIKE @search OR o.noi_dung LIKE @search)
    ORDER BY o.id DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getUncById(id) {
  const pool = await poolPromise;
  const h = await pool.request().input('id', sql.Int, id).query(`
    SELECT o.*, b.bank_name, b.bank_branch AS payer_bank_branch, b.account_no AS bank_account_no, RTRIM(b.tk) AS bank_tk
    FROM bank_payment_orders o JOIN dm_bank_accounts b ON b.id = o.bank_account_id
    WHERE o.id = @id`);
  if (!h.recordset.length) throw new Error(`Không tìm thấy UNC #${id}.`);
  const refs = await pool.request().input('id', sql.Int, id)
    .query('SELECT * FROM bank_payment_order_refs WHERE unc_id = @id ORDER BY id');
  return { header: h.recordset[0], refs: refs.recordset };
}

export async function createUnc(data, username) {
  const pool = await poolPromise;
  await assertValidPayload(pool, data);
  await assertNoDuplicateRefs(pool, data.refs);
  // IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01: không cho tạo UNC mới với ngày hạch toán
  // rơi vào kỳ đã khóa — áp dụng cho mọi người dùng, kể cả admin.
  await assertPeriodOpen(pool, data.ngay_ct);

  const soTien = Math.round(parseFloat(data.so_tien) * 100) / 100;
  const tyGia = parseFloat(data.ty_gia || 1);
  const soTienQd = Math.round(soTien * tyGia * 100) / 100;

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    const soUnc = data.so_unc && String(data.so_unc).trim()
      ? String(data.so_unc).trim()
      : await nextSoUnc(pool, data.ngay_lap);

    const rs = await new sql.Request(tx)
      .input('so_unc', sql.VarChar, soUnc)
      .input('ngay_lap', sql.Date, data.ngay_lap)
      .input('ngay_ct', sql.Date, data.ngay_ct)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('ba', sql.Int, data.bank_account_id)
      .input('kh', sql.VarChar, data.beneficiary_ma_kh ? String(data.beneficiary_ma_kh).trim() : null)
      .input('bname', sql.NVarChar, String(data.beneficiary_name).trim())
      .input('bbank', sql.NVarChar, data.beneficiary_bank || null)
      .input('bbranch', sql.NVarChar, data.beneficiary_branch || null)
      .input('bacc', sql.VarChar, data.beneficiary_account || null)
      .input('nd', sql.NVarChar, String(data.noi_dung).trim())
      .input('nt', sql.VarChar, (data.ma_nt || 'VND').trim())
      .input('tg', sql.Numeric(19, 6), tyGia)
      .input('tien', sql.Numeric(19, 4), soTien)
      .input('tienqd', sql.Numeric(19, 4), soTienQd)
      .input('tkno', sql.VarChar, String(data.tk_no).trim())
      .input('user', sql.VarChar, username)
      .input('note', sql.NVarChar, data.note || null)
      .query(`INSERT INTO bank_payment_orders
                (so_unc, ngay_lap, ngay_ct, ma_dvcs, bank_account_id, beneficiary_ma_kh, beneficiary_name,
                 beneficiary_bank, beneficiary_branch, beneficiary_account, noi_dung, ma_nt, ty_gia,
                 so_tien, so_tien_qd, tk_no, status, nguoi_lap, note)
              OUTPUT INSERTED.id
              VALUES (@so_unc, @ngay_lap, @ngay_ct, @dvcs, @ba, @kh, @bname,
                 @bbank, @bbranch, @bacc, @nd, @nt, @tg,
                 @tien, @tienqd, @tkno, 'draft', @user, @note)`);
    const id = rs.recordset[0].id;

    for (const r of (data.refs || [])) {
      await new sql.Request(tx)
        .input('unc', sql.Int, id)
        .input('type', sql.VarChar, r.ref_type)
        .input('no', sql.NVarChar, String(r.ref_no).trim())
        .input('amt', sql.Numeric(19, 4), parseFloat(r.ref_amount))
        .input('note', sql.NVarChar, r.note || null)
        .query('INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount, note) VALUES (@unc, @type, @no, @amt, @note)');
    }

    await tx.commit();
    return { id, so_unc: soUnc };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateUnc(id, data, username) {
  const pool = await poolPromise;
  const { header } = await getUncById(id);
  if (header.status !== 'draft') {
    throw new Error(`UNC ${header.so_unc} đang ở trạng thái "${UNC_STATUS_LABELS[header.status]}" — chỉ sửa được khi còn Nháp.`);
  }
  await assertValidPayload(pool, data);
  await assertNoDuplicateRefs(pool, data.refs, id);
  // IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01: kiểm tra cả ngày hạch toán hiện tại lẫn
  // ngày mới định sửa sang — cùng cách voucherController.updateVoucher đã làm cho
  // PK1/PT1/PC1/BC1/BN1, tránh vừa "chuyển chứng từ ra khỏi kỳ khóa" vừa "chuyển
  // chứng từ vào kỳ đã khóa" đều lọt qua nếu chỉ kiểm tra 1 chiều.
  await assertPeriodOpen(pool, header.ngay_ct);
  await assertPeriodOpen(pool, data.ngay_ct);

  const soTien = Math.round(parseFloat(data.so_tien) * 100) / 100;
  const tyGia = parseFloat(data.ty_gia || 1);
  const soTienQd = Math.round(soTien * tyGia * 100) / 100;

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ngay_lap', sql.Date, data.ngay_lap)
      .input('ngay_ct', sql.Date, data.ngay_ct)
      .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
      .input('ba', sql.Int, data.bank_account_id)
      .input('kh', sql.VarChar, data.beneficiary_ma_kh ? String(data.beneficiary_ma_kh).trim() : null)
      .input('bname', sql.NVarChar, String(data.beneficiary_name).trim())
      .input('bbank', sql.NVarChar, data.beneficiary_bank || null)
      .input('bbranch', sql.NVarChar, data.beneficiary_branch || null)
      .input('bacc', sql.VarChar, data.beneficiary_account || null)
      .input('nd', sql.NVarChar, String(data.noi_dung).trim())
      .input('nt', sql.VarChar, (data.ma_nt || 'VND').trim())
      .input('tg', sql.Numeric(19, 6), tyGia)
      .input('tien', sql.Numeric(19, 4), soTien)
      .input('tienqd', sql.Numeric(19, 4), soTienQd)
      .input('tkno', sql.VarChar, String(data.tk_no).trim())
      .input('user', sql.VarChar, username)
      .input('note', sql.NVarChar, data.note || null)
      .query(`UPDATE bank_payment_orders SET
                ngay_lap = @ngay_lap, ngay_ct = @ngay_ct, ma_dvcs = @dvcs, bank_account_id = @ba,
                beneficiary_ma_kh = @kh, beneficiary_name = @bname, beneficiary_bank = @bbank,
                beneficiary_branch = @bbranch, beneficiary_account = @bacc, noi_dung = @nd,
                ma_nt = @nt, ty_gia = @tg, so_tien = @tien, so_tien_qd = @tienqd, tk_no = @tkno,
                note = @note, updated_at = GETDATE(), updated_by = @user
              WHERE id = @id`);

    await new sql.Request(tx).input('id', sql.Int, id)
      .query('DELETE FROM bank_payment_order_refs WHERE unc_id = @id');
    for (const r of (data.refs || [])) {
      await new sql.Request(tx)
        .input('unc', sql.Int, id)
        .input('type', sql.VarChar, r.ref_type)
        .input('no', sql.NVarChar, String(r.ref_no).trim())
        .input('amt', sql.Numeric(19, 4), parseFloat(r.ref_amount))
        .input('note', sql.NVarChar, r.note || null)
        .query('INSERT INTO bank_payment_order_refs (unc_id, ref_type, ref_no, ref_amount, note) VALUES (@unc, @type, @no, @amt, @note)');
    }
    await tx.commit();
    return { id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function deleteUnc(id) {
  const pool = await poolPromise;
  const { header } = await getUncById(id);
  if (header.status !== 'draft') {
    throw new Error(`Chỉ xóa được UNC ở trạng thái Nháp. UNC ${header.so_unc} đang "${UNC_STATUS_LABELS[header.status]}" — hãy dùng Hủy.`);
  }
  // IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01: không cho xóa UNC có ngày hạch toán
  // rơi vào kỳ đã khóa.
  await assertPeriodOpen(pool, header.ngay_ct);
  await pool.request().input('id', sql.Int, id)
    .query('DELETE FROM bank_payment_orders WHERE id = @id'); // refs xóa theo CASCADE
  return { id, so_unc: header.so_unc };
}

/** Chuyển trạng thái theo TRANSITIONS. Khi approve: kiểm tra số dư + hạn mức. */
export async function transitionUnc(id, action, username) {
  const t = TRANSITIONS[action];
  if (!t) throw new Error(`Hành động '${action}' không hợp lệ.`);
  const pool = await poolPromise;
  const { header } = await getUncById(id);
  if (!t.from.includes(header.status)) {
    throw new Error(`Không thể ${action} UNC đang ở trạng thái "${UNC_STATUS_LABELS[header.status]}".`);
  }

  let warning = null;
  if (action === 'approve') {
    const ba = await pool.request().input('id', sql.Int, header.bank_account_id)
      .query('SELECT * FROM dm_bank_accounts WHERE id = @id');
    const chk = await checkBalance(pool, ba.recordset[0], header.so_tien_qd);
    warning = chk.warning;
  }

  const extra = action === 'submit' ? ', nguoi_kiem_soat = @user'
              : action === 'approve' ? ', nguoi_duyet = @user' : '';
  await pool.request()
    .input('id', sql.Int, id)
    .input('st', sql.VarChar, t.to)
    .input('user', sql.VarChar, username)
    .query(`UPDATE bank_payment_orders SET status = @st, updated_at = GETDATE(), updated_by = @user ${extra} WHERE id = @id`);
  return { id, so_unc: header.so_unc, status: t.to, warning };
}

/** Ghi sổ: paid → posted. Bút toán qua Posting Engine (UNC_PAID), kiểm tra khóa kỳ. */
export async function postUnc(id, username) {
  const pool = await poolPromise;
  const { header } = await getUncById(id);
  if (header.status !== 'paid') {
    throw new Error(`Chỉ ghi sổ UNC đã thanh toán. UNC ${header.so_unc} đang "${UNC_STATUS_LABELS[header.status]}".`);
  }

  await assertPeriodOpen(pool, header.ngay_ct);

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'UNC_PAID',
      sourceModule: 'UNC',
      sourceRef: id,
      maCt: 'UN1',
      ngayCt: header.ngay_ct,
      soCt: header.so_unc,
      dienGiai: `UNC ${header.so_unc} — ${header.noi_dung}`,
      maDvcs: header.ma_dvcs,
      username,
      lines: [{
        tk_no: String(header.tk_no).trim(),
        tk_co: String(header.bank_tk).trim(),
        amount: parseFloat(header.so_tien_qd),
        ma_kh: header.beneficiary_ma_kh || '',
        dien_giai: header.noi_dung,
      }],
    }, tx);

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ev', sql.Int, result.eventId)
      .input('user', sql.VarChar, username)
      .query(`UPDATE bank_payment_orders SET status = 'posted', acc_event_id = @ev,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

    await tx.commit();
    return { id, so_unc: header.so_unc, status: 'posted', stt_rec: result.sttRec, total: result.totalAmount };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Hủy ghi sổ: posted → paid. Đảo bút toán qua Posting Engine, kiểm tra khóa kỳ. */
export async function unpostUnc(id, username) {
  const pool = await poolPromise;
  const { header } = await getUncById(id);
  if (header.status !== 'posted') {
    throw new Error(`UNC ${header.so_unc} chưa ghi sổ — không thể hủy ghi sổ.`);
  }

  await assertPeriodOpen(pool, header.ngay_ct);

  const tx = new sql.Transaction(await poolPromise);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(header.acc_event_id, username, tx);
    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('user', sql.VarChar, username)
      .query(`UPDATE bank_payment_orders SET status = 'paid', acc_event_id = NULL,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
    return { id, so_unc: header.so_unc, status: 'paid' };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Sao chép UNC thành bản nháp mới (không copy refs loại invoice để tránh chặn trùng vô lý) */
export async function copyUnc(id, username) {
  const { header, refs } = await getUncById(id);
  const today = new Date().toISOString().slice(0, 10);
  return createUnc({
    ngay_lap: today,
    ngay_ct: today,
    ma_dvcs: header.ma_dvcs,
    bank_account_id: header.bank_account_id,
    beneficiary_ma_kh: header.beneficiary_ma_kh,
    beneficiary_name: header.beneficiary_name,
    beneficiary_bank: header.beneficiary_bank,
    beneficiary_branch: header.beneficiary_branch,
    beneficiary_account: header.beneficiary_account,
    noi_dung: header.noi_dung,
    ma_nt: header.ma_nt,
    ty_gia: header.ty_gia,
    so_tien: header.so_tien,
    tk_no: header.tk_no,
    note: `Sao chép từ ${header.so_unc}`,
    refs: refs.filter(r => r.ref_type === 'manual').map(r => ({
      ref_type: r.ref_type, ref_no: r.ref_no, ref_amount: r.ref_amount, note: r.note,
    })),
  }, username);
}
