/**
 * uncController.js — API Ủy nhiệm chi (BANK-UNC)
 *
 * GET    /api/v1/unc                — danh sách (lọc status/search, phân trang)
 * GET    /api/v1/unc/:id            — chi tiết (header + chứng từ nguồn)
 * POST   /api/v1/unc                — tạo nháp (bank.create)
 * PUT    /api/v1/unc/:id            — sửa nháp (bank.create)
 * DELETE /api/v1/unc/:id            — xóa nháp (bank.manage)
 * POST   /api/v1/unc/:id/submit|approve|send|paid|cancel — chuyển trạng thái
 * POST   /api/v1/unc/:id/post      — ghi sổ qua Posting Engine (bank.manage)
 * POST   /api/v1/unc/:id/unpost    — hủy ghi sổ (bank.manage)
 * POST   /api/v1/unc/:id/copy      — sao chép thành nháp mới (bank.create)
 * GET    /api/v1/unc/:id/print     — mẫu in UNC (HTML)
 */
import {
  listUnc, getUncById, createUnc, updateUnc, deleteUnc,
  transitionUnc, postUnc, unpostUnc, copyUnc, UNC_STATUS_LABELS,
} from '../services/uncService.js';
import { getCompanyInfoFromDB } from './companyController.js';
import { numberToWords, PRINT_CSS } from './printController.js';
import { logAudit } from '../utils/logger.js';

const ok = (res, data, code = 200) => res.status(code).json({ success: true, data });
// IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01: err.status/err.code (vd PERIOD_LOCKED, status
// 409 từ assertPeriodOpen) phải được truyền đúng ra response — trước đây luôn ép về 400
// và bỏ mất err.code, làm mất khả năng phân biệt "lỗi khóa kỳ" với lỗi validate thường.
const bad = (res, err) => res.status(err.status || 400).json({ success: false, error: { code: err.code, message: err.message } });

export async function getUncList(req, res) {
  try {
    const data = await listUnc({
      status: req.query.status || null,
      page: parseInt(req.query.page || '1', 10),
      limit: Math.min(parseInt(req.query.limit || '20', 10), 100),
      search: req.query.search || null,
    });
    return ok(res, data);
  } catch (err) {
    console.error('getUncList error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh sách UNC.' } });
  }
}

export async function getUncDetail(req, res) {
  try { return ok(res, await getUncById(parseInt(req.params.id, 10))); }
  catch (err) { return bad(res, err); }
}

export async function postCreateUnc(req, res) {
  try {
    const result = await createUnc(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'bank_payment_orders', String(result.id), null,
      { ...req.body, so_unc: result.so_unc }, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: `Đã tạo UNC ${result.so_unc} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

export async function putUpdateUnc(req, res) {
  try {
    const result = await updateUnc(parseInt(req.params.id, 10), req.body, req.user.username);
    // IFS-G1-AUDIT-LOG-T01: updateUnc() đã tự fetch header cũ nội bộ trước khi UPDATE — trả
    // kèm để log old_values thật, tránh phải truy vấn lại và tránh log null (trước đây).
    await logAudit(req.user.username, 'UPDATE', 'bank_payment_orders', req.params.id,
      { old: result.oldHeader }, { ...req.body, so_unc: result.oldHeader.so_unc }, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: 'Đã cập nhật UNC.' });
  } catch (err) { return bad(res, err); }
}

export async function deleteUncHandler(req, res) {
  try {
    const result = await deleteUnc(parseInt(req.params.id, 10));
    await logAudit(req.user.username, 'DELETE', 'bank_payment_orders', req.params.id,
      { deletedHeader: result.deletedHeader }, null, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: `Đã xóa UNC ${result.so_unc}.` });
  } catch (err) { return bad(res, err); }
}

export function makeTransitionHandler(action) {
  return async (req, res) => {
    try {
      const result = await transitionUnc(parseInt(req.params.id, 10), action, req.user.username);
      await logAudit(req.user.username, action.toUpperCase(), 'bank_payment_orders', req.params.id,
        { status: result.oldStatus, so_unc: result.so_unc }, { status: result.status, so_unc: result.so_unc },
        req.ip, req.get('user-agent'));
      return ok(res, {
        ...result,
        message: `UNC ${result.so_unc} → ${UNC_STATUS_LABELS[result.status]}.${result.warning ? ' ' + result.warning : ''}`,
      });
    } catch (err) { return bad(res, err); }
  };
}

export async function postUncHandler(req, res) {
  try {
    const result = await postUnc(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'POST', 'bank_payment_orders', req.params.id,
      { status: result.oldStatus, so_unc: result.so_unc }, result, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: `Đã ghi sổ UNC ${result.so_unc} (stt_rec ${result.stt_rec}).` });
  } catch (err) { return bad(res, err); }
}

export async function unpostUncHandler(req, res) {
  try {
    const result = await unpostUnc(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'UNPOST', 'bank_payment_orders', req.params.id,
      { status: result.oldStatus, so_unc: result.so_unc }, result, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: `Đã hủy ghi sổ UNC ${result.so_unc}.` });
  } catch (err) { return bad(res, err); }
}

export async function copyUncHandler(req, res) {
  try {
    const result = await copyUnc(parseInt(req.params.id, 10), req.user.username);
    await logAudit(req.user.username, 'COPY', 'bank_payment_orders', req.params.id, null, result, req.ip, req.get('user-agent'));
    return ok(res, { ...result, message: `Đã sao chép thành UNC ${result.so_unc} (Nháp).` }, 201);
  } catch (err) { return bad(res, err); }
}

const REF_TYPE_LABELS = {
  invoice: 'Hóa đơn', debt: 'Công nợ', payment_request: 'Đề nghị TT', advance: 'Tạm ứng',
  refund: 'Hoàn ứng', contract: 'Hợp đồng', loan: 'Khoản vay', manual: 'Thủ công',
};

export async function printUnc(req, res) {
  try {
    const { header: h, refs } = await getUncById(parseInt(req.params.id, 10));
    const info = await getCompanyInfoFromDB();
    const fmt = (v) => parseFloat(v || 0).toLocaleString('vi-VN');
    const fmtDate = (d) => new Date(d).toLocaleDateString('vi-VN');
    const esc = (v) => String(v ?? '').replace(/</g, '&lt;');

    const refRows = refs.map((r, i) => `
      <tr>
        <td class="num">${i + 1}</td>
        <td>${REF_TYPE_LABELS[r.ref_type] || r.ref_type}</td>
        <td>${esc(r.ref_no)}</td>
        <td class="num">${fmt(r.ref_amount)}</td>
        <td>${esc(r.note || '')}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Ủy nhiệm chi — ${esc(h.so_unc)}</title>
  <style>${PRINT_CSS}
    .unc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; margin: 10px 0; font-size: 11pt; }
    .unc-grid .lbl { color: #444; }
    .unc-box { border: 1px solid #999; padding: 10px 14px; margin: 8px 0; }
  </style>
</head>
<body>
  <div class="no-print print-toolbar">
    <button onclick="window.print()" class="print-btn-primary">🖨️ In UNC</button>
    <button onclick="window.close()" class="print-btn-secondary">✕ Đóng</button>
  </div>
  <div class="voucher">
    <div class="header-row">
      <div class="company-block">
        <div class="company-name">${esc(info.company_name || '')}</div>
        <div>${esc(info.address || '')}</div>
        <div>MST: ${esc(info.tax_code || '')}</div>
      </div>
      <div class="mau-block">
        <div>Số: <strong>${esc(h.so_unc)}</strong></div>
        <div class="mau-so">Trạng thái: ${UNC_STATUS_LABELS[h.status] || h.status}</div>
      </div>
    </div>

    <div class="title-block">
      <h1>ỦY NHIỆM CHI</h1>
      <div class="ngay">Ngày lập: ${fmtDate(h.ngay_lap)} — Ngày hạch toán: ${fmtDate(h.ngay_ct)}</div>
    </div>

    <div class="unc-box">
      <div class="unc-grid">
        <div><span class="lbl">Đơn vị trả tiền:</span> <strong>${esc(info.company_name || '')}</strong></div>
        <div><span class="lbl">Đơn vị/CN:</span> ${esc(h.ma_dvcs)}</div>
        <div><span class="lbl">Ngân hàng trả:</span> ${esc(h.bank_name)}${h.payer_bank_branch ? ' — ' + esc(h.payer_bank_branch) : ''}</div>
        <div><span class="lbl">Số TK trả:</span> <strong>${esc(h.bank_account_no)}</strong></div>
      </div>
    </div>

    <div class="unc-box">
      <div class="unc-grid">
        <div><span class="lbl">Người thụ hưởng:</span> <strong>${esc(h.beneficiary_name)}</strong></div>
        <div><span class="lbl">Mã đối tác:</span> ${esc(h.beneficiary_ma_kh || '—')}</div>
        <div><span class="lbl">Ngân hàng thụ hưởng:</span> ${esc(h.beneficiary_bank || '—')}${h.beneficiary_branch ? ' — ' + esc(h.beneficiary_branch) : ''}</div>
        <div><span class="lbl">Số TK thụ hưởng:</span> <strong>${esc(h.beneficiary_account || '—')}</strong></div>
      </div>
    </div>

    <div class="unc-box">
      <div class="unc-grid">
        <div><span class="lbl">Số tiền (${esc(h.ma_nt)}):</span> <strong>${fmt(h.so_tien)}</strong></div>
        <div><span class="lbl">Tỷ giá:</span> ${parseFloat(h.ty_gia).toLocaleString('vi-VN')} — <span class="lbl">Quy đổi:</span> <strong>${fmt(h.so_tien_qd)} VND</strong></div>
      </div>
      <div class="mt-6"><span class="lbl">Nội dung:</span> ${esc(h.noi_dung)}</div>
      <div class="words-row mt-6">
        <span class="words-label">Số tiền bằng chữ:</span>
        <em>${numberToWords(h.so_tien_qd)}</em>
      </div>
      <div class="print-accounting-hint">Định khoản: Nợ ${esc(String(h.tk_no).trim())} / Có ${esc(h.bank_tk)}</div>
    </div>

    ${refs.length ? `
    <table class="detail-table">
      <thead>
        <tr><th class="col-w-34">STT</th><th class="col-w-110">Loại</th><th>Số chứng từ nguồn</th><th class="col-w-120">Số tiền</th><th>Ghi chú</th></tr>
      </thead>
      <tbody>${refRows}</tbody>
    </table>` : ''}

    <div class="sign-block">
      <div class="sign-col"><div class="sign-title">NGƯỜI LẬP</div><div class="sign-note">${esc(h.nguoi_lap || '')}</div><div class="sign-line">&nbsp;</div></div>
      <div class="sign-col"><div class="sign-title">KIỂM SOÁT</div><div class="sign-note">${esc(h.nguoi_kiem_soat || '')}</div><div class="sign-line">&nbsp;</div></div>
      <div class="sign-col"><div class="sign-title">KẾ TOÁN TRƯỞNG</div><div class="sign-note">${esc(info.chief_accountant || '')}</div><div class="sign-line">&nbsp;</div></div>
      <div class="sign-col"><div class="sign-title">GIÁM ĐỐC</div><div class="sign-note">${esc(h.nguoi_duyet || info.legal_rep || '')}</div><div class="sign-line">&nbsp;</div></div>
    </div>

    <div class="footer-note">
      <div>In lúc: ${new Date().toLocaleString('vi-VN')} — UNC #${h.id}${h.acc_event_id ? ' — đã ghi sổ (event ' + h.acc_event_id + ')' : ''}</div>
    </div>
  </div>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (err) {
    console.error('printUnc error:', err);
    return res.status(500).send(`<h3>Lỗi in UNC: ${err.message}</h3>`);
  }
}
