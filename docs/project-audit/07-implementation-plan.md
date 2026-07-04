# 07 — Kế hoạch hoàn thiện (Implementation Plan)

Ngày lập: 2026-07-05. Trạng thái: **GĐ1 đã thực hiện một phần trong đợt rà soát; các mục đổi schema CHỜ DUYỆT.**

## Giai đoạn 1 — Lỗi nền tảng & hợp thức hóa (không đổi schema trừ 009)

| Mã | Việc | Trạng thái |
|----|------|-----------|
| G1-01 | Sửa BUG-001…005 (nhãn Báo Nợ/Có, voucherType, accounting-flow, company route, FEATURE_REGISTRY) | ✅ Xong 2026-07-05 |
| G1-02 | Migration `009_company_settings` hợp thức hóa bảng đã tồn tại (CREATE IF NOT EXISTS + seed 18 key + rollback) | CHỜ DUYỆT |
| G1-03 | Nâng quyền mutation currencies/exchange-rates lên `admin.manage` (API-001) | Đề xuất — 7 dòng server.js |
| G1-04 | Bỏ token qua query string cho print/export (API-002): dùng fetch + blob thay window.open | Đề xuất |
| G1-05 | `npm test` gộp 4 bộ test (API-004) | Đề xuất — sửa package.json |
| G1-06 | UI-001: dropdown TK/đối tác có tìm kiếm trong modal chứng từ | Đề xuất |

## Giai đoạn 2 — Ngân hàng & tài chính cốt lõi (trọng tâm kế tiếp)

### BANK-MASTER — Danh mục tài khoản ngân hàng doanh nghiệp (điều kiện tiên quyết)
- **Phạm vi:** bảng `dm_bank_accounts` (số TK, tên NH, chi nhánh, loại tiền, TK kế toán 112x đối ứng, hạn mức, trạng thái) + CRUD API + UI.
- **Phụ thuộc:** không. **Nghiệm thu:** tạo/sửa/khóa TK NH; ràng buộc duy nhất (số TK + NH); sổ tiền gửi lọc theo TK NH.

### BANK-UNC — Ủy nhiệm chi (thiết kế chi tiết, chờ duyệt schema)
- **Bảng mới (migration 010):**
  - `bank_payment_orders` — header: số UNC (đánh số tự động theo serial), ngày lập, ngày hạch toán, đơn vị, TK NH trả (FK dm_bank_accounts), người thụ hưởng (FK dmkh hoặc tự do), NH/số TK thụ hưởng, nội dung, loại tiền + tỷ giá + quy đổi, trạng thái, người lập/kiểm soát/duyệt, liên kết `stt_rec` chứng từ BN1 sinh ra khi ghi sổ.
  - `bank_payment_order_refs` — n-n chứng từ nguồn (hóa đơn mua, đề nghị thanh toán, tạm ứng, hợp đồng, khoản vay) — một UNC trả nhiều chứng từ.
- **Trạng thái:** Nháp → Chờ duyệt → Đã duyệt → Đã gửi NH → Đã thanh toán → Đã ghi sổ → Đã hủy (bảng trạng thái, không cho sửa sau ghi sổ nếu chưa hủy ghi sổ).
- **Hạch toán:** qua Posting Engine — event `UNC_PAID`; posting_rules cấu hình Nợ 331/6xx/133/242… Có 112x; phí NH event `BANK_FEE` (Nợ 635/cấu hình, Có 112x). **Không hard-code tài khoản.**
- **Chức năng:** in mẫu UNC, xuất PDF/Excel, sao chép, lịch sử thay đổi (audit_logs), kiểm tra số dư TK NH, cảnh báo trùng hóa đơn (unique ref theo chứng từ nguồn), đối chiếu với sao kê (BANK-RECON).
- **Nghiệm thu:** vòng đời đủ 7 trạng thái; bút toán cân; sổ 112/331 khớp; không ghi trùng; test quyền (bank.create/approve); test khóa kỳ.

### BANK-STMT — Nhập sao kê (migration 011)
- `bank_statements` + `bank_statement_lines`; import Excel/CSV (exceljs đã có), cấu hình mẫu cột theo từng ngân hàng (bảng `bank_import_profiles`); chống trùng bằng hash (ngày+số tham chiếu+số tiền).
- **Nghiệm thu:** import 2 lần không tạo trùng; nhận diện đủ cột ngày GD/ngày giá trị/nội dung/tham chiếu/tiền vào/ra/số dư.

### BANK-RECON — Đối chiếu sao kê (migration 012)
- `bank_recon_links` (n-n dòng sao kê ↔ chứng từ BC1/BN1/UNC/PT1/PC1); gợi ý khớp tự động (số tiền + ngày ± n + fuzzy nội dung); khớp tay, tách/gộp; danh sách chưa khớp; báo cáo chênh lệch; lưu lịch sử.

### Còn lại GĐ2: AR/AP (tuổi nợ, bù trừ, đối chiếu, xác nhận công nợ — chủ yếu là báo cáo đọc ct00 + bảng link bù trừ), số dư đầu kỳ UI, bút toán định kỳ, ghi sổ hàng loạt.

## Giai đoạn 3 — Tài sản & chi phí (bổ sung menu TODO của FA/CCDC: ghi tăng từ mua sắm, nâng cấp, kiểm kê, thẻ TS, sổ TS; chi phí trả trước 242 dùng chung engine phân bổ CCDC).

## Giai đoạn 4 — Sản xuất & dự án (CHẶN: cần chốt Blueprint ERP dệt-may + khảo sát master data NPL trước khi thiết kế bảng — theo rule không suy đoán nghiệp vụ).

## Giai đoạn 5 — Nhân sự & lương nâng cao (import Excel chấm công thật — chờ file mẫu của phòng nhân sự; điều chỉnh công trên UI; thuế TNCN: bảng thuế suất lũy tiến + khoản khấu trừ cấu hình — thiết kế đã ghi PROJECT_STATUS).

## Giai đoạn 6 — Báo cáo & nghiệm thu (BCLCTT gián tiếp, thuyết minh, giữa niên độ B01a/b–B03a/b, 33 mẫu chứng từ TT99, sổ S07/S08 mẫu riêng, UAT từng phân hệ, tài liệu HDSD + triển khai/backup/khôi phục).

## Nguyên tắc thực thi bắt buộc (mọi ticket)

1. Đọc source/DB liên quan → trình hiện trạng → phương án → **chờ duyệt nếu đổi schema** → làm trên DEV → test → báo cáo.
2. Bút toán chỉ qua Posting Engine (`postEvent`); tài khoản lấy từ posting_rules.
3. Migration luôn kèm rollback + script kiểm tra trước/sau.
4. Không dùng float cho tiền; transaction khi ghi nhiều bảng; audit log đầy đủ.
5. Nghiệm thu một chức năng = cập nhật `FEATURE_REGISTRY` sang `done` (badge tự mất) + thêm dòng vào 08-acceptance-results.md.
