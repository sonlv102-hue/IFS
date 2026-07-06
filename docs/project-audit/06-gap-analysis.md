# 06 — Phân tích khoảng trống (Gap Analysis)

Ngày lập: 2026-07-05. Trạng thái theo quy tắc DONE/PARTIAL/BROKEN/TODO (02-feature-matrix.md).

## 1. Tổng hợp theo phân hệ

| Phân hệ | UI | API | DB | Hạch toán | Trạng thái tổng | Khoảng trống chính |
| --------- | ---- | ---- | ---- | ----------- | ----------------- | -------------------- |
| Tổng quan kế toán | 3/12 view | metrics | ct00 | — | PARTIAL | Cảnh báo (mất cân đối, công nợ quá hạn, kỳ chưa khóa), biểu đồ doanh thu/dòng tiền |
| Quỹ tiền mặt | PT1/PC1 + sổ quỹ | vouchers | ct00 | ✅ | PARTIAL | Tạm ứng/hoàn ứng, đề nghị thanh toán, kiểm kê quỹ, chuyển quỹ, báo cáo ngày |
| Ngân hàng | BC1/BN1 + sổ | vouchers | ct00 | ✅ | PARTIAL | **UNC, giấy nộp tiền, chuyển nội bộ, vay/trả vay, phí/lãi, sao kê + đối chiếu, hạn mức** |
| Công nợ AR | danh mục KH | partners | dmkh/ct00 | qua CT | TODO | Toàn bộ nghiệp vụ công nợ (tuổi nợ, bù trừ, đối chiếu, dự phòng, sổ chi tiết) |
| Công nợ AP | danh mục NCC | partners | dmkh/ct00 | qua CT | TODO | Như AR + kế hoạch thanh toán |
| Kho & HTK | — | — | bảng gốc chưa map | — | TODO | Cần khảo sát nghiệp vụ trước (Blueprint dệt-may) |
| Chi phí & giá vốn | — | — | — | — | TODO | Thuộc giai đoạn sản xuất/giá thành |
| Tiền lương | ✅ đầy đủ | ✅ | ✅ | ✅ PostingEngine | DONE | Import Excel chấm công thật (chờ file mẫu), phiếu lương PDF |
| BHXH & Công đoàn | ✅ | ✅ | ✅ | ✅ | DONE | Tăng/giảm lao động, truy thu (menu TODO) |
| Thuế | — | — | — | — | TODO | TNCN trước (đã có kế hoạch), GTGT/TNDN sau |
| TSCĐ | ✅ | ✅ | ✅ | ✅ | DONE | Ghi tăng từ mua sắm, nâng cấp/sửa lớn, kiểm kê, thẻ TS (menu TODO) |
| CCDC | ✅ | ✅ | ✅ | ✅ | DONE | Ghi tăng từ mua hàng, xuất dùng từ kho |
| Kế toán tổng hợp | 10/16 view | ✅ | ✅ | ✅ | PARTIAL | Số dư đầu kỳ (UI), bút toán định kỳ, ghi sổ hàng loạt, đối chiếu chi tiết-tổng hợp |
| Ngân sách | — | — | — | — | TODO | Chưa thiết kế |
| Báo cáo | B01/B02/B03, CĐPS, NKC, sổ chi tiết + Excel | ✅ | ✅ | — | PARTIAL | BCLCTT gián tiếp, thuyết minh, giữa niên độ (B01a/b…), sổ quỹ/sổ ngân hàng mẫu riêng, báo cáo quản trị |
| Thiết lập | 4/17 view | một phần | một phần | — | PARTIAL | TK mặc định, đối tượng kế toán, phòng ban, đánh số CT, quy tắc hạch toán (UI cho posting_rules), phê duyệt, mẫu in |

## 2. Phân hệ Ngân hàng — rà soát chi tiết (theo yêu cầu nghiệm thu)

| Chức năng | UI | API | DB | Hạch toán | Trạng thái |
| ----------- | ---- | ---- | ---- | ----------- | ----------- |
| Báo Có (BC1) | ✅ (đã sửa nhãn) | ✅ | ✅ ct00 | ✅ | DONE |
| Báo Nợ (BN1) | ✅ (đã sửa nhãn) | ✅ | ✅ ct00 | ✅ | DONE |
| Ủy nhiệm chi | placeholder | — | — | — | TODO → **BANK-UNC** |
| Giấy nộp tiền | placeholder | — | — | — | TODO |
| Chuyển tiền nội bộ | placeholder | — | — | — | TODO |
| Vay và trả nợ vay | placeholder | — | — | — | TODO (TT99 đã xử lý 341x trình bày) |
| Phí ngân hàng | placeholder | — | — | — | TODO (thực tế đang nhập qua PK1) |
| Lãi tiền gửi/vay | placeholder | — | — | — | TODO |
| Nhập sao kê | placeholder | — | — | — | TODO → **BANK-STMT** |
| Đối chiếu sao kê | placeholder | — | — | — | TODO → **BANK-RECON** |
| Giao dịch chưa khớp | placeholder | — | — | — | TODO (thuộc BANK-RECON) |
| Sổ tiền gửi NH | dùng chung sổ chi tiết TK (112x) | ✅ | ✅ | — | PARTIAL (chưa có mẫu sổ riêng S08) |
| Số dư TK ngân hàng | placeholder | — | — | — | TODO (cần danh mục TK NH — BANK-MASTER) |
| Hạn mức tín dụng | placeholder | — | — | — | TODO |

## 3. Nguyên nhân gốc của khoảng trống

1. Menu được thiết kế "đích đến" (mức ERP đầy đủ) trước, nghiệp vụ làm sau — tạo 188 mục TODO treo badge.
2. Chưa có danh mục tài khoản ngân hàng doanh nghiệp (master data) — chặn UNC, sao kê, số dư, hạn mức.
3. Nhiều nghiệp vụ (kho, giá thành, mua bán hàng) phụ thuộc Blueprint ERP dệt-may chưa chốt — đúng quy trình
   thì phải khảo sát trước, không nên dựng CRUD suy đoán.

## 4. Kết luận

- Không còn menu DONE đeo nhãn "Sắp có" (đã chuyển sang FEATURE_REGISTRY).
- Không còn route trỏ placeholder đối với chức năng đã có backend (accounting-flow, company settings đã nối).
- Toàn bộ 188 mục TODO có nơi quy chiếu: 07-implementation-plan.md (phạm vi, phụ thuộc, tiêu chí nghiệm thu).
