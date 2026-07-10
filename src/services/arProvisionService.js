/**
 * arProvisionService.js — Ghi sổ điều chỉnh Dự phòng phải thu khó đòi (TK 2293)
 *
 * So sánh số dự phòng CẦN có (tính từ tuổi nợ TK 131 × bậc tỷ lệ TT48) với số dư TK 2293
 * hiện tại (không theo dõi theo đối tác — tk_cn=0, là khoản dự phòng tổng hợp) — ghi bút
 * toán chênh lệch qua Posting Engine (event AR_PROVISION), không ghi ct00 trực tiếp.
 * Cùng mẫu với fxRevalueService.js (postFxRevalue/unpostFxRevalue).
 */
import { sql, poolPromise } from '../config/db.js';
import { PostingEngine } from './postingEngine.js';
import { assertPeriodOpen } from './periodService.js';
import { computeAging, computeRequiredProvision } from './arApAgingService.js';

const PROVISION_EXPENSE_TK = '6426';
const PROVISION_BALANCE_TK = '2293';

function sourceRefFor(asOfDate, branch) {
  return `ARPROV:${branch || 'ALL'}:${asOfDate}`;
}

async function currentProvisionBalance(pool, branch) {
  const rs = await pool.request()
    .input('branch', sql.VarChar, branch || null)
    .query(`SELECT COALESCE(SUM(ps_co - ps_no), 0) AS bal FROM ct00
            WHERE tk = '${PROVISION_BALANCE_TK}' AND status = '2'
              AND (@branch IS NULL OR RTRIM(ma_dvcs) = @branch)`);
  return parseFloat(rs.recordset[0].bal) || 0;
}

/** Xem trước: số dự phòng cần có, số dư hiện tại, chênh lệch cần trích thêm/hoàn nhập. */
export async function previewProvision(asOfDate, branch) {
  const pool = await poolPromise;
  const aging = await computeAging({ tk: '131', ma_dvcs: branch || null, asOfDate });
  const required = computeRequiredProvision(aging);
  const current = await currentProvisionBalance(pool, branch || null);
  const diff = required - current;
  return { asOfDate: aging.asOfDate, required, current, diff, aging };
}

/** Ghi sổ điều chỉnh chênh lệch dự phòng (trích thêm nếu diff>0, hoàn nhập nếu diff<0). */
export async function postProvisionAdjustment(asOfDate, branch, username) {
  const pool = await poolPromise;
  await assertPeriodOpen(pool, asOfDate);

  const preview = await previewProvision(asOfDate, branch);
  if (Math.abs(preview.diff) < 1) {
    throw new Error('Số dự phòng cần trích đã khớp số dư hiện tại — không có chênh lệch để ghi sổ.');
  }

  const isIncrease = preview.diff > 0;
  const amount = Math.abs(preview.diff);
  const tk_no = isIncrease ? PROVISION_EXPENSE_TK : PROVISION_BALANCE_TK;
  const tk_co = isIncrease ? PROVISION_BALANCE_TK : PROVISION_EXPENSE_TK;

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await PostingEngine.postEvent({
      eventCode: 'AR_PROVISION',
      sourceModule: 'AR_PROVISION',
      sourceRef: sourceRefFor(asOfDate, branch),
      maCt: 'CL1',
      ngayCt: asOfDate,
      dienGiai: `${isIncrease ? 'Trích thêm' : 'Hoàn nhập'} dự phòng phải thu khó đòi đến ${asOfDate}`,
      maDvcs: branch || 'CTY',
      username,
      lines: [{ tk_no, tk_co, amount, dien_giai: `Chênh lệch dự phòng phải thu khó đòi (${isIncrease ? 'trích thêm' : 'hoàn nhập'})` }],
    }, tx);
    await tx.commit();
    return { ...result, required: preview.required, current: preview.current, diff: preview.diff };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/** Hủy ghi sổ bút toán điều chỉnh dự phòng đã ghi cho (asOfDate, branch). */
export async function unpostProvisionAdjustment(asOfDate, branch, username) {
  const pool = await poolPromise;
  const ref = sourceRefFor(asOfDate, branch);
  const evRes = await pool.request()
    .input('ref', sql.VarChar, ref)
    .query(`SELECT id, ngay_ct FROM acc_events WHERE source_module = 'AR_PROVISION' AND source_ref = @ref AND status = '2'`);
  if (!evRes.recordset.length) throw new Error('Chưa ghi sổ điều chỉnh dự phòng cho kỳ này.');
  const ev = evRes.recordset[0];
  await assertPeriodOpen(pool, ev.ngay_ct);

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await PostingEngine.reverseEvent(ev.id, username, tx);
    await tx.commit();
    return { eventId: ev.id };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
