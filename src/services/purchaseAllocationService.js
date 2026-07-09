/**
 * purchaseAllocationService.js — PUR-ALLOC-T01: Phân bổ chi phí mua hàng
 *
 * Quyết định nghiệp vụ: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 5
 *   + docs/decisions/2026-07-08_pur-alloc-scope-confirmation.md (xác nhận đầy đủ — bắt buộc
 *     cả 3 trường hợp: còn nguyên/bán một phần/bán hết)
 *   + quyết định chỉnh sửa 2026-07-08 (khóa 2 nguyên tắc): (1) chỉ hỗ trợ source_mode=DIRECT
 *     (chi phí CHƯA ghi sổ ở đâu khác — REALLOCATION là ticket sau, chặn cứng ở DB); (2)
 *     goods_receipt_lines.so_luong_da_xuat CHỈ LÀ CACHE — nguồn dữ liệu chuẩn là bảng
 *     inventory_issue_allocations (ledger chi tiết từng chuyển động), luôn phải đối chiếu
 *     được, chặn ghi sổ nếu cache lệch với ledger.
 *
 * Đọc:  goods_receipt_lines, goods_receipts, purchase_invoices, purchase_invoice_lines,
 *       inventory_balances, inventory_issue_allocations, dmkh, posting_rules, accounting_periods
 * Ghi:  purchase_cost_allocations, purchase_cost_allocation_lines; ct00 + acc_events (qua
 *       Posting Engine, không tự ghi ct00). recordInventoryIssueAllocation() ghi
 *       inventory_issue_allocations + đồng bộ CẢ HAI trong CÙNG transaction: cache
 *       goods_receipt_lines.so_luong_da_xuat (theo lô) VÀ inventory_balances.so_luong_ton
 *       (theo kho+mã hàng, TRANSFER không đụng) — nếu chỉ đồng bộ cache theo lô mà không đồng
 *       bộ inventory_balances, đối chiếu "SUM(R theo lô) = inventory_balances" sẽ lệch ngay
 *       khi có tiêu thụ thật đầu tiên. Đây là CƠ CHẾ TỐI THIỂU phục vụ truy vết cho chính
 *       ticket này, KHÔNG PHẢI tính năng Xuất kho đầy đủ (Blueprint Kho vẫn BLOCKED, chờ khảo
 *       sát NPL) — một ticket Xuất kho tương lai sẽ xây chứng từ/UI đầy đủ TRÊN NỀN ledger này.
 *
 * Công thức (theo đúng quyết định xác nhận mục 1-3, đọc S từ ledger đã đối chiếu — không
 * bao giờ ước lượng từ inventory_balances gộp theo mã hàng):
 *   Q = so_luong (goods_receipt_lines) — số lượng đã nhập từ lô này
 *   S = SUM(ledger tiêu thụ hợp lệ theo goods_receipt_line_id) — cache đã đối chiếu
 *   R = Q - S — còn tồn thực tế có nguồn gốc từ lô này
 *   C = so_tien_phan_bo (dòng) — chi phí phân bổ cho lô này (theo tiêu thức: giá trị/SL/thủ công)
 *   Trường hợp R = Q  (còn nguyên):    tien_ton_kho = C,           tien_gia_von = 0
 *   Trường hợp 0<R<Q  (bán một phần):  tien_ton_kho = C * R / Q,   tien_gia_von = C - tien_ton_kho
 *   Trường hợp R = 0  (đã bán hết):    tien_ton_kho = 0,           tien_gia_von = C
 *
 * Vòng đời: draft → calculated (tính lại nhiều lần, mỗi lần XÓA HẾT dòng cũ và tính lại từ đầu
 *           — không cộng dồn/trùng) → posted (mã ct PBCTMH1, sự kiện PURCHASE_ALLOC_POST) →
 *           reversed (TERMINAL — cùng nguyên tắc HDM1, không quay lại calculated, sửa sau ghi
 *           sổ phải lập chứng từ mới). + cancelled (chỉ từ draft/calculated).
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { checkDateLocked } from './periodService.js';

export const ALLOC_STATUS_LABELS = {
  draft: 'Nháp', calculated: 'Đã tính toán', posted: 'Đã hạch toán',
  cancelled: 'Đã hủy', reversed: 'Đã hủy ghi sổ',
};
const PHUONG_PHAP = ['GIA_TRI', 'SO_LUONG', 'KHOI_LUONG', 'THE_TICH', 'THU_CONG'];
const MANUAL_BASIS_METHODS = ['KHOI_LUONG', 'THE_TICH', 'THU_CONG'];
const CONSUMING_TYPES = ['ISSUE_SALE', 'ISSUE_INTERNAL'];
const REVERSING_TYPES = ['RETURN', 'REVERSAL'];
const MOVEMENT_TYPES = [...CONSUMING_TYPES, 'TRANSFER', ...REVERSING_TYPES];
const round2 = (x) => Math.round((parseFloat(x) || 0) * 100) / 100;

async function assertHeaderValid(pool, data) {
  const errors = [];
  if (!data.ngay_ct) errors.push('Thiếu ngày hạch toán.');
  if (!(parseFloat(data.tong_chi_phi) > 0)) errors.push('Tổng chi phí phải lớn hơn 0.');
  if (!data.tk_co || !String(data.tk_co).trim()) errors.push('Thiếu tài khoản Có (đối ứng chứng từ chi phí).');
  if (!PHUONG_PHAP.includes(data.phuong_phap)) errors.push('Tiêu thức phân bổ không hợp lệ.');
  if (data.source_mode && data.source_mode !== 'DIRECT') {
    errors.push(`Chế độ nguồn chi phí "${data.source_mode}" chưa được hỗ trợ ở phiên bản này — chỉ hỗ trợ DIRECT (chi phí chưa ghi sổ ở đâu khác). REALLOCATION (chi phí đã ghi ở TK chờ phân bổ/trung gian) là ticket tiếp theo.`);
  }
  if (errors.length) throw new Error(errors.join(' '));
  if (data.ma_kh) {
    const khRs = await pool.request().input('kh', sql.VarChar, String(data.ma_kh).trim())
      .query('SELECT COUNT(*) AS n FROM dmkh WHERE RTRIM(ma_kh) = @kh');
    if (!khRs.recordset[0].n) throw new Error(`Đối tác ${data.ma_kh} không tồn tại trong danh mục.`);
  }
}

/** Tính S từ ledger chi tiết (nguồn dữ liệu chuẩn) — KHÔNG đọc cache. */
async function computeConsumedFromLedger(poolOrTx, goodsReceiptLineId) {
  const rs = await new sql.Request(poolOrTx).input('id', sql.Int, goodsReceiptLineId).query(`
    SELECT
      SUM(CASE WHEN movement_type IN ('ISSUE_SALE','ISSUE_INTERNAL') THEN so_luong ELSE 0 END) AS consumed,
      SUM(CASE WHEN movement_type IN ('RETURN','REVERSAL') THEN so_luong ELSE 0 END) AS reversed_qty
    FROM inventory_issue_allocations
    WHERE goods_receipt_line_id = @id AND status = 'posted'`);
  const row = rs.recordset[0];
  return round2(parseFloat(row.consumed || 0) - parseFloat(row.reversed_qty || 0));
}

/**
 * Đối chiếu cache goods_receipt_lines.so_luong_da_xuat với ledger cho 1 danh sách dòng nhập —
 * ném lỗi rõ ràng nếu lệch (nguyên tắc: cache không bao giờ được là nguồn duy nhất).
 */
async function assertLedgerConsistent(pool, goodsReceiptLineIds) {
  const errors = [];
  for (const gid of goodsReceiptLineIds) {
    const cacheRs = await pool.request().input('id', sql.Int, gid).query(
      'SELECT ma_hang, so_luong_da_xuat FROM goods_receipt_lines WHERE id = @id');
    if (!cacheRs.recordset.length) continue;
    const cached = round2(cacheRs.recordset[0].so_luong_da_xuat);
    const ledgerComputed = await computeConsumedFromLedger(pool, gid);
    if (Math.abs(cached - ledgerComputed) > 0.0001) {
      errors.push(`Dòng nhập ${cacheRs.recordset[0].ma_hang?.trim()} (#${gid}): số liệu tổng hợp đã xuất (${cached}) không khớp chi tiết chuyển động kho (${ledgerComputed}) — cần đối chiếu lại trước khi phân bổ chi phí.`);
    }
  }
  if (errors.length) throw new Error(errors.join(' '));
}

/**
 * Ghi 1 chuyển động tiêu thụ/đảo/điều chuyển vào ledger + đồng bộ cache trong CÙNG transaction.
 * CƠ CHẾ TỐI THIỂU cho PUR-ALLOC-T01 truy vết R/Q/S — KHÔNG PHẢI chứng từ Xuất kho đầy đủ
 * (không có draft/duyệt/hủy riêng — mọi dòng ghi thẳng status='posted', đúng vai trò "ledger
 * hỗ trợ", không phải phân hệ nghiệp vụ độc lập).
 */
export async function recordInventoryIssueAllocation(data, username) {
  const pool = await poolPromise;
  if (!MOVEMENT_TYPES.includes(data.movement_type)) throw new Error(`Loại chuyển động không hợp lệ: ${data.movement_type}.`);
  const soLuong = parseFloat(data.so_luong);
  if (!(soLuong > 0)) throw new Error('Số lượng chuyển động phải lớn hơn 0.');
  const grlId = parseInt(data.goods_receipt_line_id, 10);

  const grlRs = await pool.request().input('id', sql.Int, grlId).query(`
    SELECT grl.id, grl.so_luong, grl.so_luong_da_xuat, grl.ma_hang, gr.ma_kho
    FROM goods_receipt_lines grl JOIN goods_receipts gr ON gr.id = grl.receipt_id
    WHERE grl.id = @id`);
  if (!grlRs.recordset.length) throw new Error(`Dòng nhập #${grlId} không tồn tại.`);
  const grl = grlRs.recordset[0];
  const currentS = await computeConsumedFromLedger(pool, grlId);
  if (Math.abs(round2(grl.so_luong_da_xuat) - currentS) > 0.0001) {
    throw new Error(`Dòng nhập #${grlId}: cache đã xuất (${round2(grl.so_luong_da_xuat)}) không khớp ledger (${currentS}) — cần đối chiếu lại trước khi ghi thêm chuyển động.`);
  }

  let reversalRow = null;
  if (REVERSING_TYPES.includes(data.movement_type)) {
    if (!data.reversal_of_id) throw new Error(`Chuyển động loại ${data.movement_type} phải chỉ định dòng gốc (reversal_of_id).`);
    const revRs = await pool.request().input('id', sql.Int, data.reversal_of_id).query(
      'SELECT id, goods_receipt_line_id, so_luong, movement_type, status FROM inventory_issue_allocations WHERE id = @id');
    if (!revRs.recordset.length) throw new Error(`Không tìm thấy chuyển động gốc #${data.reversal_of_id} để đảo/hoàn trả.`);
    reversalRow = revRs.recordset[0];
    if (reversalRow.goods_receipt_line_id !== grlId) throw new Error('Chuyển động gốc không thuộc cùng dòng nhập đang thao tác.');
    if (!CONSUMING_TYPES.includes(reversalRow.movement_type) || reversalRow.status !== 'posted') {
      throw new Error('Chỉ được đảo/hoàn trả một chuyển động tiêu thụ (ISSUE_SALE/ISSUE_INTERNAL) đang posted.');
    }
    const alreadyReversedRs = await pool.request().input('id', sql.Int, data.reversal_of_id).query(
      `SELECT SUM(so_luong) AS s FROM inventory_issue_allocations WHERE reversal_of_id = @id AND status = 'posted'`);
    const alreadyReversed = parseFloat(alreadyReversedRs.recordset[0]?.s || 0);
    if (alreadyReversed + soLuong > parseFloat(reversalRow.so_luong) + 0.0001) {
      throw new Error(`Số lượng đảo/hoàn trả (${soLuong}) vượt quá số lượng còn có thể đảo của chuyển động gốc #${data.reversal_of_id} (đã đảo ${alreadyReversed}/${reversalRow.so_luong}).`);
    }
  } else if (CONSUMING_TYPES.includes(data.movement_type)) {
    const r = round2(parseFloat(grl.so_luong) - currentS);
    if (soLuong > r + 0.0001) {
      throw new Error(`Số lượng xuất (${soLuong}) vượt quá số lượng còn tồn của dòng nhập #${grlId} (R=${r}).`);
    }
  }
  // TRANSFER: không kiểm tra R (không ảnh hưởng tiêu thụ), chỉ ghi lại để truy vết.

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('grlId', sql.Int, grlId)
      .input('issueLineId', sql.VarChar, data.inventory_issue_line_id ? String(data.inventory_issue_line_id).trim() : null)
      .input('soLuong', sql.Numeric(19, 4), soLuong)
      .input('type', sql.VarChar, data.movement_type)
      .input('reversalOf', sql.Int, data.reversal_of_id || null)
      .input('ngay', sql.Date, data.ngay_chuyen_dong || new Date().toISOString().slice(0, 10))
      .input('user', sql.VarChar, username)
      .query(`INSERT INTO inventory_issue_allocations
                (goods_receipt_line_id, inventory_issue_line_id, so_luong, movement_type, reversal_of_id, ngay_chuyen_dong, status, created_by)
              VALUES (@grlId, @issueLineId, @soLuong, @type, @reversalOf, @ngay, 'posted', @user)`);

    const newS = await computeConsumedFromLedger(tx, grlId);
    await new sql.Request(tx).input('id', sql.Int, grlId).input('s', sql.Numeric(19, 4), newS)
      .query('UPDATE goods_receipt_lines SET so_luong_da_xuat = @s WHERE id = @id');

    // Đồng bộ inventory_balances (tổng hợp theo kho+mã hàng) trong CÙNG transaction — nếu
    // không, đối chiếu "SUM(R theo lô) = inventory_balances.so_luong_ton" sẽ lệch ngay khi có
    // tiêu thụ thật đầu tiên (inventory_balances trước đây chỉ được PUR-INV-MIN-T01 CỘNG khi
    // nhập kho, chưa từng có gì TRỪ). TRANSFER không đụng (hàng vẫn trong công ty, không đổi
    // tổng theo mã hàng ở phạm vi tối thiểu này — không theo dõi tồn theo từng kho khi transfer).
    if (CONSUMING_TYPES.includes(data.movement_type) || REVERSING_TYPES.includes(data.movement_type)) {
      const sign = CONSUMING_TYPES.includes(data.movement_type) ? -1 : 1;
      await new sql.Request(tx)
        .input('kho', sql.VarChar, String(grl.ma_kho).trim())
        .input('hang', sql.VarChar, String(grl.ma_hang).trim())
        .input('delta', sql.Numeric(19, 4), sign * soLuong)
        .query(`UPDATE inventory_balances SET so_luong_ton = so_luong_ton + @delta, updated_at = GETDATE()
                WHERE ma_kho = @kho AND ma_hang = @hang`);
    }

    await tx.commit();
    return { goods_receipt_line_id: grlId, so_luong_da_xuat: newS };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function listAllocatableLines({ search = null, maKho = null, page = 1, limit = 20 } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rs = await pool.request()
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('maKho', sql.VarChar, maKho)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit)
    .query(`
      SELECT grl.id, grl.ma_hang, grl.ten_hang, grl.dvt, grl.so_luong AS q,
             grl.so_luong_da_xuat AS s, (grl.so_luong - grl.so_luong_da_xuat) AS r,
             grl.don_gia_goc, pil.tk_no AS tk_no_goc,
             gr.ma_kho, gr.ngay_nhap, pi.so_hd_ncc, pi.id AS purchase_invoice_id,
             COUNT(*) OVER() AS total_rows
      FROM goods_receipt_lines grl
      JOIN goods_receipts gr ON gr.id = grl.receipt_id
      JOIN purchase_invoices pi ON pi.id = gr.source_id AND gr.source_type = 'purchase_invoice'
      JOIN purchase_invoice_lines pil ON pil.id = grl.invoice_line_id
      WHERE pi.status <> 'reversed'
        AND (@maKho IS NULL OR RTRIM(gr.ma_kho) = @maKho)
        AND (@search IS NULL OR grl.ma_hang LIKE @search OR grl.ten_hang LIKE @search OR pi.so_hd_ncc LIKE @search)
      ORDER BY gr.ngay_nhap DESC, grl.id DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function listAllocations({ status = null, search = null, page = 1, limit = 20 } = {}) {
  const pool = await poolPromise;
  const offset = (Math.max(1, page) - 1) * limit;
  const rs = await pool.request()
    .input('status', sql.VarChar, status)
    .input('search', sql.NVarChar, search ? `%${search}%` : null)
    .input('offset', sql.Int, offset)
    .input('limit', sql.Int, limit)
    .query(`
      SELECT a.*, k.ten_kh, COUNT(*) OVER() AS total_rows
      FROM purchase_cost_allocations a
      LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(a.ma_kh)
      WHERE (@status IS NULL OR a.status = @status)
        AND (@search IS NULL OR a.so_ct LIKE @search OR a.dien_giai LIKE @search)
      ORDER BY a.id DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);
  const total = rs.recordset.length ? rs.recordset[0].total_rows : 0;
  return { items: rs.recordset.map(({ total_rows, ...r }) => r), total, page, limit };
}

export async function getAllocationById(id) {
  const pool = await poolPromise;
  const headRs = await pool.request().input('id', sql.Int, id).query(`
    SELECT a.*, k.ten_kh FROM purchase_cost_allocations a
    LEFT JOIN dmkh k ON RTRIM(k.ma_kh) = RTRIM(a.ma_kh) WHERE a.id = @id`);
  if (!headRs.recordset.length) throw new Error(`Không tìm thấy chứng từ phân bổ #${id}.`);
  const linesRs = await pool.request().input('id', sql.Int, id).query(`
    SELECT l.*, grl.ma_hang, grl.ten_hang, grl.dvt, gr.ma_kho, gr.ngay_nhap, pi.so_hd_ncc
    FROM purchase_cost_allocation_lines l
    JOIN goods_receipt_lines grl ON grl.id = l.goods_receipt_line_id
    JOIN goods_receipts gr ON gr.id = grl.receipt_id
    JOIN purchase_invoices pi ON pi.id = gr.source_id AND gr.source_type = 'purchase_invoice'
    WHERE l.allocation_id = @id ORDER BY l.id`);
  return { ...headRs.recordset[0], lines: linesRs.recordset };
}

export async function createAllocation(data, username) {
  const pool = await poolPromise;
  await assertHeaderValid(pool, data);
  const rs = await pool.request()
    .input('soCt', sql.VarChar, data.so_ct ? String(data.so_ct).trim() : null)
    .input('ngayCt', sql.Date, data.ngay_ct)
    .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
    .input('dg', sql.NVarChar, data.dien_giai || null)
    .input('pp', sql.VarChar, data.phuong_phap)
    .input('sourceMode', sql.VarChar, data.source_mode || 'DIRECT')
    .input('tongCp', sql.Numeric(19, 4), round2(data.tong_chi_phi))
    .input('tkCo', sql.VarChar, String(data.tk_co).trim())
    .input('kh', sql.VarChar, data.ma_kh ? String(data.ma_kh).trim() : null)
    .input('user', sql.VarChar, username)
    .query(`INSERT INTO purchase_cost_allocations
              (so_ct, ngay_ct, ma_dvcs, dien_giai, phuong_phap, source_mode, tong_chi_phi, tk_co, ma_kh, status, created_by)
            OUTPUT INSERTED.id
            VALUES (@soCt, @ngayCt, @dvcs, @dg, @pp, @sourceMode, @tongCp, @tkCo, @kh, 'draft', @user)`);
  return { id: rs.recordset[0].id };
}

export async function updateAllocationHeader(id, data, username) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  if (!['draft', 'calculated'].includes(alloc.status)) {
    throw new Error(`Chứng từ đang ở trạng thái "${ALLOC_STATUS_LABELS[alloc.status]}" — chỉ sửa được khi còn Nháp hoặc Đã tính toán (sửa sẽ yêu cầu tính lại).`);
  }
  await assertHeaderValid(pool, data);
  await pool.request()
    .input('id', sql.Int, id)
    .input('soCt', sql.VarChar, data.so_ct ? String(data.so_ct).trim() : null)
    .input('ngayCt', sql.Date, data.ngay_ct)
    .input('dvcs', sql.VarChar, (data.ma_dvcs || 'CTY').trim())
    .input('dg', sql.NVarChar, data.dien_giai || null)
    .input('pp', sql.VarChar, data.phuong_phap)
    .input('tongCp', sql.Numeric(19, 4), round2(data.tong_chi_phi))
    .input('tkCo', sql.VarChar, String(data.tk_co).trim())
    .input('kh', sql.VarChar, data.ma_kh ? String(data.ma_kh).trim() : null)
    .input('user', sql.VarChar, username)
    .query(`UPDATE purchase_cost_allocations SET
              so_ct = @soCt, ngay_ct = @ngayCt, ma_dvcs = @dvcs, dien_giai = @dg, phuong_phap = @pp,
              tong_chi_phi = @tongCp, tk_co = @tkCo, ma_kh = @kh,
              updated_at = GETDATE(), updated_by = @user
            WHERE id = @id`);
  // Sửa header sau khi đã CALCULATED làm dữ liệu tính toán cũ không còn đúng — về draft, buộc tính lại.
  if (alloc.status === 'calculated') {
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_cost_allocation_lines WHERE allocation_id = @id');
      await new sql.Request(tx).input('id', sql.Int, id).query("UPDATE purchase_cost_allocations SET status = 'draft', calculated_by = NULL, calculated_at = NULL WHERE id = @id");
      await tx.commit();
    } catch (err) { await tx.rollback(); throw err; }
  }
  return { id };
}

export async function deleteAllocation(id) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  if (alloc.status !== 'draft') {
    throw new Error(`Chỉ xóa được chứng từ ở trạng thái Nháp. Chứng từ đang "${ALLOC_STATUS_LABELS[alloc.status]}" — hãy dùng Hủy.`);
  }
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_cost_allocation_lines WHERE allocation_id = @id');
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_cost_allocations WHERE id = @id');
    await tx.commit();
    return { id };
  } catch (err) { await tx.rollback(); throw err; }
}

export async function cancelAllocation(id, username) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  if (!['draft', 'calculated'].includes(alloc.status)) {
    throw new Error(`Không thể hủy chứng từ đang ở trạng thái "${ALLOC_STATUS_LABELS[alloc.status]}". Chứng từ đã hạch toán phải hủy ghi sổ trước (không thể quay lại — phải lập chứng từ mới).`);
  }
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_cost_allocation_lines WHERE allocation_id = @id');
    await new sql.Request(tx).input('id', sql.Int, id).input('user', sql.VarChar, username)
      .query(`UPDATE purchase_cost_allocations SET status = 'cancelled', cancelled_by = @user, cancelled_at = GETDATE(),
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
    return { id, status: 'cancelled' };
  } catch (err) { await tx.rollback(); throw err; }
}

/**
 * Tính toán phân bổ — có thể chạy lại nhiều lần (mỗi lần XÓA HẾT dòng cũ, tính lại từ đầu,
 * không cộng dồn/trùng — đúng yêu cầu "chạy lại tính toán không tạo phân bổ trùng").
 * lines: [{ goods_receipt_line_id, co_so_phan_bo (bắt buộc nếu phương pháp thủ công/khối
 *           lượng/thể tích — hệ thống không có dữ liệu này), tk_gia_von (bắt buộc nếu dòng
 *           có phần đã bán, tức R < Q) }]
 */
export async function calculateAllocation(id, lines, username) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  if (!['draft', 'calculated'].includes(alloc.status)) {
    throw new Error(`Chỉ tính toán được ở trạng thái Nháp hoặc Đã tính toán. Chứng từ đang "${ALLOC_STATUS_LABELS[alloc.status]}".`);
  }
  if (!Array.isArray(lines) || !lines.length) throw new Error('Phải chọn ít nhất 1 dòng nhập để phân bổ.');

  const grlIds = lines.map((l) => parseInt(l.goods_receipt_line_id, 10));
  if (new Set(grlIds).size !== grlIds.length) throw new Error('Không được chọn trùng 1 dòng nhập nhiều lần trong cùng chứng từ.');

  // mssql không hỗ trợ mảng trực tiếp trong IN — bind tay từng id
  const grReq = pool.request();
  grlIds.forEach((gid, i) => grReq.input(`id${i}`, sql.Int, gid));
  const grData = await grReq.query(`
    SELECT grl.id, grl.ma_hang, grl.ten_hang, grl.so_luong AS q, grl.so_luong_da_xuat AS s,
           grl.don_gia_goc, pil.tk_no AS tk_no_goc, gr.ma_kho, pi.status AS invoice_status
    FROM goods_receipt_lines grl
    JOIN goods_receipts gr ON gr.id = grl.receipt_id
    JOIN purchase_invoices pi ON pi.id = gr.source_id AND gr.source_type = 'purchase_invoice'
    JOIN purchase_invoice_lines pil ON pil.id = grl.invoice_line_id
    WHERE grl.id IN (${grlIds.map((_, i) => `@id${i}`).join(',')})`);
  const grMap = new Map(grData.recordset.map((r) => [r.id, r]));

  // Cache so_luong_da_xuat KHÔNG bao giờ được tin trực tiếp — đối chiếu với ledger chi tiết
  // trước, chặn tính toán nếu lệch (nguyên tắc quyết định chỉnh sửa mục 2).
  await assertLedgerConsistent(pool, grlIds);

  const errors = [];
  const enriched = lines.map((l) => {
    const gid = parseInt(l.goods_receipt_line_id, 10);
    const src = grMap.get(gid);
    if (!src) { errors.push(`Dòng nhập #${gid} không tồn tại.`); return null; }
    if (src.invoice_status === 'reversed') errors.push(`Dòng nhập #${gid} (${src.ma_hang?.trim()}) thuộc hóa đơn đã bị hủy ghi sổ — không thể phân bổ.`);
    const q = parseFloat(src.q);
    const s = parseFloat(src.s);
    const r = round2(q - s);
    if (r < 0) errors.push(`Dòng nhập #${gid}: số lượng còn tồn âm (R=${r}) — dữ liệu không nhất quán, cần kiểm tra trước khi phân bổ.`);
    let coSo;
    if (MANUAL_BASIS_METHODS.includes(alloc.phuong_phap)) {
      coSo = parseFloat(l.co_so_phan_bo);
      if (!(coSo > 0)) errors.push(`Dòng nhập #${gid}: phương pháp ${alloc.phuong_phap} cần nhập cơ sở phân bổ > 0 (hệ thống không có dữ liệu khối lượng/thể tích).`);
    } else if (alloc.phuong_phap === 'SO_LUONG') {
      coSo = q;
    } else {
      coSo = round2(q * parseFloat(src.don_gia_goc));
    }
    if (r > 0 && r < q && !l.tk_gia_von) errors.push(`Dòng nhập #${gid} (${src.ma_hang?.trim()}) đã bán một phần — cần chọn TK giá vốn (632).`);
    if (r === 0 && !l.tk_gia_von) errors.push(`Dòng nhập #${gid} (${src.ma_hang?.trim()}) đã bán hết — cần chọn TK giá vốn (632).`);
    return { gid, src, q, s, r, coSo, tkGiaVon: l.tk_gia_von ? String(l.tk_gia_von).trim() : null };
  }).filter(Boolean);
  if (errors.length) throw new Error(errors.join(' '));

  // Đối chiếu tồn chi tiết ↔ sổ tổng hợp (nguyên tắc #17 — không được lệch)
  const khoHangPairs = new Map();
  for (const e of enriched) khoHangPairs.set(`${e.src.ma_kho.trim()}|${e.src.ma_hang.trim()}`, { kho: e.src.ma_kho.trim(), hang: e.src.ma_hang.trim() });
  for (const { kho, hang } of khoHangPairs.values()) {
    const detailRs = await pool.request().input('kho', sql.VarChar, kho).input('hang', sql.VarChar, hang).query(`
      SELECT SUM(grl.so_luong - grl.so_luong_da_xuat) AS detail_r
      FROM goods_receipt_lines grl JOIN goods_receipts gr ON gr.id = grl.receipt_id
      WHERE RTRIM(gr.ma_kho) = @kho AND RTRIM(grl.ma_hang) = @hang`);
    const balRs = await pool.request().input('kho', sql.VarChar, kho).input('hang', sql.VarChar, hang).query(`
      SELECT so_luong_ton FROM inventory_balances WHERE RTRIM(ma_kho) = @kho AND RTRIM(ma_hang) = @hang`);
    const detailR = parseFloat(detailRs.recordset[0]?.detail_r || 0);
    const balTon = balRs.recordset.length ? parseFloat(balRs.recordset[0].so_luong_ton) : 0;
    if (Math.abs(detailR - balTon) > 0.0001) {
      throw new Error(`Không xác định được số lượng tồn còn lại theo dòng nhập. Vui lòng hoàn thiện liên kết truy vết kho trước khi phân bổ chi phí. (Kho ${kho}, mã hàng ${hang}: tổng chi tiết theo lô = ${detailR}, tồn kho tổng hợp = ${balTon})`);
    }
  }

  const tongCoSo = enriched.reduce((sum, e) => sum + e.coSo, 0);
  if (!(tongCoSo > 0)) throw new Error('Tổng cơ sở phân bổ phải lớn hơn 0.');

  const tongChiPhi = round2(alloc.tong_chi_phi);
  let allocatedSoFar = 0;
  const rows = enriched.map((e, idx) => {
    const isLast = idx === enriched.length - 1;
    const tyLe = e.coSo / tongCoSo;
    let soTienPhanBo = isLast ? round2(tongChiPhi - allocatedSoFar) : round2(tongChiPhi * tyLe);
    allocatedSoFar = round2(allocatedSoFar + soTienPhanBo);
    const tienTonKho = e.q > 0 ? round2(soTienPhanBo * e.r / e.q) : 0;
    const tienGiaVon = round2(soTienPhanBo - tienTonKho);
    return {
      goods_receipt_line_id: e.gid,
      co_so_phan_bo: e.coSo,
      ty_le: Math.round(tyLe * 1000000) / 1000000,
      so_tien_phan_bo: soTienPhanBo,
      so_luong_q: e.q,
      so_luong_r: e.r,
      so_luong_s: e.s,
      tien_ton_kho: tienTonKho,
      tien_gia_von: tienGiaVon,
      tk_no_ton_kho: tienTonKho > 0 ? String(e.src.tk_no_goc).trim() : null,
      tk_no_gia_von: tienGiaVon > 0 ? e.tkGiaVon : null,
    };
  });

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM purchase_cost_allocation_lines WHERE allocation_id = @id');
    for (const r of rows) {
      await new sql.Request(tx)
        .input('allocId', sql.Int, id)
        .input('grlId', sql.Int, r.goods_receipt_line_id)
        .input('coSo', sql.Numeric(19, 4), r.co_so_phan_bo)
        .input('tyLe', sql.Numeric(9, 6), r.ty_le)
        .input('soTien', sql.Numeric(19, 4), r.so_tien_phan_bo)
        .input('q', sql.Numeric(19, 4), r.so_luong_q)
        .input('rr', sql.Numeric(19, 4), r.so_luong_r)
        .input('s', sql.Numeric(19, 4), r.so_luong_s)
        .input('tonKho', sql.Numeric(19, 4), r.tien_ton_kho)
        .input('giaVon', sql.Numeric(19, 4), r.tien_gia_von)
        .input('tkTon', sql.VarChar, r.tk_no_ton_kho)
        .input('tkGv', sql.VarChar, r.tk_no_gia_von)
        .query(`INSERT INTO purchase_cost_allocation_lines
                  (allocation_id, goods_receipt_line_id, co_so_phan_bo, ty_le, so_tien_phan_bo,
                   so_luong_q, so_luong_r, so_luong_s, tien_ton_kho, tien_gia_von, tk_no_ton_kho, tk_no_gia_von)
                VALUES (@allocId, @grlId, @coSo, @tyLe, @soTien, @q, @rr, @s, @tonKho, @giaVon, @tkTon, @tkGv)`);
    }
    await new sql.Request(tx).input('id', sql.Int, id).input('user', sql.VarChar, username)
      .query(`UPDATE purchase_cost_allocations SET status = 'calculated', calculated_by = @user, calculated_at = GETDATE(),
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
  } catch (err) { await tx.rollback(); throw err; }

  return getAllocationById(id);
}

export async function validateForPosting(id) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  const errors = [];
  if (alloc.status !== 'calculated') {
    errors.push(`Chứng từ phải ở trạng thái "Đã tính toán" mới hạch toán được (hiện: "${ALLOC_STATUS_LABELS[alloc.status]}").`);
  }
  if (alloc.acc_event_id) errors.push('Chứng từ đã có bút toán — không hạch toán trùng.');
  if (!alloc.lines || !alloc.lines.length) errors.push('Chứng từ không có dòng phân bổ.');
  const sumLines = (alloc.lines || []).reduce((s, l) => s + parseFloat(l.so_tien_phan_bo), 0);
  if (Math.abs(round2(sumLines) - round2(alloc.tong_chi_phi)) > 0.01) {
    errors.push(`Tổng phân bổ (${round2(sumLines)}) không khớp tổng chi phí (${round2(alloc.tong_chi_phi)}) — cần tính lại.`);
  }
  // Chứng từ nguồn (hóa đơn mua hàng chứa dòng nhập) đã bị đảo từ sau khi tính toán?
  for (const l of alloc.lines || []) {
    const invRs = await pool.request().input('grlId', sql.Int, l.goods_receipt_line_id).query(`
      SELECT pi.status FROM goods_receipt_lines grl
      JOIN goods_receipts gr ON gr.id = grl.receipt_id
      JOIN purchase_invoices pi ON pi.id = gr.source_id AND gr.source_type = 'purchase_invoice'
      WHERE grl.id = @grlId`);
    if (invRs.recordset[0]?.status === 'reversed') {
      errors.push(`Dòng nhập ${l.ma_hang?.trim()} thuộc hóa đơn đã bị hủy ghi sổ sau khi tính toán — cần tính lại.`);
    }
  }
  // Dữ liệu R/S đã đổi kể từ lúc tính toán (vd có chuyển động kho mới xảy ra giữa lúc tính và ghi sổ)?
  for (const l of alloc.lines || []) {
    const curRs = await pool.request().input('id', sql.Int, l.goods_receipt_line_id).query(
      'SELECT so_luong, so_luong_da_xuat FROM goods_receipt_lines WHERE id = @id');
    const cur = curRs.recordset[0];
    if (cur && (parseFloat(cur.so_luong_da_xuat) !== parseFloat(l.so_luong_s) || parseFloat(cur.so_luong) !== parseFloat(l.so_luong_q))) {
      errors.push(`Dòng nhập ${l.ma_hang?.trim()} đã thay đổi số lượng tồn/đã xuất kể từ lúc tính toán — cần tính lại trước khi ghi sổ.`);
    }
  }
  // Cache so_luong_da_xuat vẫn phải khớp ledger chi tiết ngay tại thời điểm ghi sổ (không chỉ
  // lúc tính toán) — nguyên tắc quyết định chỉnh sửa mục 2: chặn ghi sổ PBCTMH1 nếu lệch.
  if (errors.length === 0) {
    try {
      await assertLedgerConsistent(pool, (alloc.lines || []).map((l) => l.goods_receipt_line_id));
    } catch (err) {
      errors.push(err.message);
    }
  }
  const lock = await checkDateLocked(pool, alloc.ngay_ct);
  if (lock.locked) errors.push(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hạch toán.`);
  return { valid: errors.length === 0, errors, allocation: alloc };
}

export async function postAllocation(id, username) {
  const pool = await poolPromise;
  const chk = await validateForPosting(id);
  if (!chk.valid) {
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, chk.errors.join(' '))
      .query('UPDATE purchase_cost_allocations SET last_post_error = @err WHERE id = @id');
    throw new Error(chk.errors.join(' '));
  }
  const alloc = chk.allocation;

  const lines = [];
  for (const l of alloc.lines) {
    if (parseFloat(l.tien_ton_kho) > 0) {
      lines.push({
        tk_no: String(l.tk_no_ton_kho).trim(), tk_co: String(alloc.tk_co).trim(),
        amount: parseFloat(l.tien_ton_kho), ma_kh: alloc.ma_kh,
        dien_giai: `Phân bổ chi phí mua hàng — ${l.ten_hang} — phần tồn kho`,
      });
    }
    if (parseFloat(l.tien_gia_von) > 0) {
      lines.push({
        tk_no: String(l.tk_no_gia_von).trim(), tk_co: String(alloc.tk_co).trim(),
        amount: parseFloat(l.tien_gia_von), ma_kh: alloc.ma_kh,
        dien_giai: `Phân bổ chi phí mua hàng — ${l.ten_hang} — phần giá vốn`,
      });
    }
  }

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'PURCHASE_ALLOC_POST',
      sourceModule: 'PURCHASE_ALLOCATION',
      sourceRef: id,
      maCt: 'PBCTMH1',
      ngayCt: alloc.ngay_ct,
      soCt: alloc.so_ct || `PB${id}`,
      dienGiai: alloc.dien_giai || `Phân bổ chi phí mua hàng #${id}`,
      maDvcs: alloc.ma_dvcs,
      username,
      lines,
    }, tx);

    await new sql.Request(tx)
      .input('id', sql.Int, id)
      .input('ev', sql.Int, result.eventId)
      .input('user', sql.VarChar, username)
      .query(`UPDATE purchase_cost_allocations SET status = 'posted', acc_event_id = @ev, last_post_error = NULL,
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);

    await tx.commit();
    return { id, status: 'posted', stt_rec: result.sttRec, total: result.totalAmount };
  } catch (err) {
    await tx.rollback();
    await pool.request().input('id', sql.Int, id).input('err', sql.NVarChar, String(err.message).slice(0, 1000))
      .query('UPDATE purchase_cost_allocations SET last_post_error = @err WHERE id = @id');
    throw err;
  }
}

/** Hủy ghi sổ: posted → reversed (TERMINAL). Không đụng goods_receipt_lines.so_luong_da_xuat
 *  (phân bổ không tiêu thụ hàng, chỉ định giá lại phần đã biết — không có gì để hoàn nguyên
 *  ở phía tồn kho, chỉ hoàn nguyên bút toán). */
export async function unpostAllocation(id, username, reason) {
  const pool = await poolPromise;
  const alloc = await getAllocationById(id);
  if (alloc.status !== 'posted') {
    throw new Error(`Chứng từ chưa hạch toán hoặc đã hủy ghi sổ trước đó — không thể hủy ghi sổ.`);
  }
  const lock = await checkDateLocked(pool, alloc.ngay_ct);
  if (lock.locked) throw new Error(`Kỳ ${lock.period.period_month}/${lock.period.period_year} đã khóa — không thể hủy ghi sổ.`);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(alloc.acc_event_id, username, tx, reason);
    await new sql.Request(tx).input('id', sql.Int, id).input('user', sql.VarChar, username)
      .query(`UPDATE purchase_cost_allocations SET status = 'reversed', reversed_by = @user, reversed_at = GETDATE(),
                updated_at = GETDATE(), updated_by = @user WHERE id = @id`);
    await tx.commit();
    return { id, status: 'reversed' };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Đọc ledger chi tiết của 1 dòng nhập — phục vụ màn hình chi tiết + đối chiếu thủ công. */
export async function getInventoryLedger(goodsReceiptLineId) {
  const pool = await poolPromise;
  const rs = await pool.request().input('id', sql.Int, goodsReceiptLineId).query(`
    SELECT * FROM inventory_issue_allocations WHERE goods_receipt_line_id = @id ORDER BY id`);
  const s = await computeConsumedFromLedger(pool, goodsReceiptLineId);
  return { movements: rs.recordset, so_luong_da_xuat_computed: s };
}
