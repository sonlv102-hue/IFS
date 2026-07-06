# Kế hoạch thực thi TT99 theo phase

> **CẬP NHẬT 2026-07-04:** Phase 1 ĐÃ HOÀN THÀNH và kiểm chứng đầy đủ
> (B01 cân 0 đồng, B03 khớp số dư tiền 99,9%, quản trị người dùng 15/15 test PASS).
> Chờ người phụ trách test toàn hệ thống trước khi deploy VPS.

- **Ngày lập:** 2026-07-04 — **Căn cứ:** IFRS.docx (mục 17) + bộ mẫu tại `F:\MiniERP\TT99\` (17 file)
- **Nguyên tắc:** biểu mẫu quản lý theo phiên bản + ngày hiệu lực trong DB, không viết cứng;
  kỳ ≤2025 vẫn in theo TT200 (engine cũ giữ nguyên).

## Kết quả rà soát bộ mẫu TT99 (17 file)

| Nhóm mẫu | File | Đánh giá | Phase |
| --- | --- | --- | --- |
| B01-DN Báo cáo tình hình tài chính năm | bao-cao-tinh-hinh-tai-chinh | ✅ Lập được từ dữ liệu (cdtk/cdkh/ct00) | **1** |
| B02-DN KQKD năm | bao-cao-ket-qua-hoat-dong | ✅ Lập được (phát sinh thuần) | **1** |
| B03-DN LCTT trực tiếp | ...phuong-phap-truc-tiep | ✅ Lập được: ct00 có tk đối ứng → phân loại dòng tiền theo tk_du | **1** |
| B03-DN LCTT gián tiếp | bclctt...gian-tiep | ⏳ Cần bút toán điều chỉnh thủ công — sau | 2 |
| Giữa niên độ đầy đủ/tóm lược (B01a/b, B02a/b, B03a/b) | 6 file | ⏳ Cùng engine, thêm biến thể mẫu + cột lũy kế | 2 |
| B09 Thuyết minh (đầy đủ/chọn lọc/DNKLT) | tmbctc-* | ⏳ Phần lớn nhập tay có kiểm soát (17.5.6) | 3 |
| Bộ DNKLT (không hoạt động liên tục) | bcthtc-dnklt | ❌ Không áp dụng (DN đang hoạt động liên tục) | — |
| 33 mẫu chứng từ Phụ lục I | 33 MẪU CHỨNG TỪ | ⏳ Phục vụ in phiếu thu/chi/UNC — gắn vào module in | 2 |
| Bảng phân bổ NVL-CCDC | Bảng phân bổ... | ⏳ Thuộc phân hệ CCDC (chương 18 IFRS.docx) | 3 |

## Phase 1 — Lõi báo cáo TT99 + Quản trị người dùng (đợt này, trước khi anh test)

1. **Schema mới trên MinERP_DEV** (migration `scripts/migrations/001_*.sql` + rollback):
   `report_frameworks` (TT200/TT99, effective_from/to), `report_templates`,
   `report_lines` (mã số, công thức, mapping tiền tố TK, phía Nợ/Có, cờ công nợ theo đối tác,
   cờ không âm), `report_cashflow_rules` (phân loại LCTT theo TK đối ứng, có thứ tự ưu tiên).
2. **Seed mẫu TT99**: B01 (~85 chỉ tiêu — mapping dựa hệ TK thực tế đã khảo sát: 18 TK trước đây
   không map nay vào đúng chỗ: 2294→142, 352x→322, 341x→321 [tạm ngắn hạn — chờ xác nhận],
   331UT/131UT→công nợ theo đối tác, 13888→135...), B02 (21 chỉ tiêu), B03 trực tiếp (28 chỉ tiêu + bộ luật phân loại).
3. **Engine mới** `financialReportService.js` + API `/api/v1/reports/fs` tự chọn khung theo kỳ.
4. **UI** "Báo cáo tài chính": B01/B02/B03, hiển thị khung pháp lý áp dụng, cảnh báo TK chưa map.
5. **Quản trị người dùng** (yêu cầu riêng của anh): API + màn hình quản lý user
   (tạo, khóa/mở, gán vai trò, đặt lại mật khẩu), quyền mới `admin.manage`, audit log đầy đủ.
6. Kiểm chứng tự động (nguyên tắc 17.9): 280=440 sau mapping; B03 chỉ tiêu 70 = số dư tiền cuối kỳ;
   B02 đối chiếu số 2025 với engine TT200.

## Phase 2 — Sau khi anh test Phase 1

Giữa niên độ (B01a/b...), B03 gián tiếp, in 33 mẫu chứng từ, khóa sổ kỳ + bút toán kết chuyển thật,
posting rules cấu hình được.

## Phase 3 — Thuyết minh B09 (nhập có kiểm soát), CCDC/TSCĐ, hóa đơn điện tử, IFRS adjustment ledger

## Điểm chờ xác nhận nghiệp vụ (không chặn Phase 1, hiển thị minh bạch trên báo cáo)

- Phân loại vay 341x ngắn/dài hạn (34112 VTB, 34115 UOB...) — tạm để **321 Vay ngắn hạn**.
- Bản chất các TK `131UT*/331UT*` (ủy thác?) — tạm xử lý như công nợ thường theo đối tác.
- Ký quỹ 244 → tạm vào 135 Phải thu ngắn hạn khác.
