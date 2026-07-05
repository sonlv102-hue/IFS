/**
 * reconcileController.js — Đối chiếu tổng hợp Sổ cái (ct00) ↔ sổ chi tiết phân hệ
 *
 * Lỗi 10 (03-accounting-core-audit.md): trước đây mỗi phân hệ (TSCĐ, CCDC, Lương)
 * có API đối chiếu riêng, không có nơi xem tổng hợp cả 3 cùng lúc để phát hiện sớm
 * lệch số liệu. Endpoint này gọi lại đúng các hàm reconcile() đã có (không hard-code
 * logic đối chiếu riêng), chỉ gộp kết quả.
 *
 * GET /api/v1/reconcile/summary?period=YYYYMM&branch=...
 */
import { FixedAssetService } from '../services/fixedAssetService.js';
import { ToolService } from '../services/toolService.js';
import { PayrollService } from '../services/payrollService.js';

function summarize(label, tkLabel, rows) {
  const mismatches = rows.filter(r => Math.abs(parseFloat(r.diff)) > 1);
  return {
    label,
    tkLabel,
    rows,
    ok: mismatches.length === 0,
    mismatchCount: mismatches.length,
  };
}

export async function getReconcileSummary(req, res) {
  const { period, branch } = req.query;
  if (!period || !/^\d{6}$/.test(period)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Cần tham số period dạng YYYYMM.' }
    });
  }

  try {
    const [faRows, toolRows, payrollRows] = await Promise.all([
      FixedAssetService.reconcile(period, branch || null),
      ToolService.reconcile(period, branch || null),
      PayrollService.reconcile(period, branch || null),
    ]);

    const sections = [
      summarize('Khấu hao TSCĐ (214)', 'TK 214 theo tk_kh', faRows),
      summarize('Phân bổ CCDC (242)', 'TK 242 theo tk_tt', toolRows),
      summarize('Lương phải trả (334)', 'TK 334 theo tk_334', payrollRows),
    ];

    return res.json({
      success: true,
      data: {
        period,
        branch: branch || null,
        sections,
        overallOk: sections.every(s => s.ok),
      }
    });
  } catch (err) {
    console.error('getReconcileSummary error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Đối chiếu tổng hợp thất bại: ' + err.message }
    });
  }
}
