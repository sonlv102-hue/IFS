# Kế hoạch hoàn thiện Phân hệ Ngân hàng (BANK)

Ngày lập: 2026-07-05
Nguồn dữ liệu:

- [CHECKPOINT.md](file:///f:/MiniERP/docs/project-audit/CHECKPOINT.md)
- [modules/ngan-hang.md](file:///f:/MiniERP/docs/project-audit/modules/ngan-hang.md)
- [03-accounting-core-audit.md](file:///f:/MiniERP/docs/project-audit/03-accounting-core-audit.md)
- [02-feature-matrix.md](file:///f:/MiniERP/docs/project-audit/02-feature-matrix.md)

---

## Tổng quan hiện trạng

| Trạng thái | Số lượng | Ghi chú |
| --- | --- | --- |
| DONE (Feature Matrix) | 5 | BC1, BN1, bank-accounts, bank-unc, bank-balance-report |
| PARTIAL (Module Audit) | 4 | BK-003, BK-004, BK-005, BK-007 — thiếu migration thực tế & test |
| TODO (Feature Matrix) | 9 | Giấy nộp tiền, chuyển tiền nội bộ, vay, phí NH, lãi, sao kê, đối chiếu, giao dịch chưa khớp, hạn mức tín dụng |
| TODO (Báo cáo liên quan) | 1 | Sổ tiền gửi ngân hàng |

> [!IMPORTANT]
> Các chức năng DONE trong Feature Matrix thực chất là PARTIAL theo Module Audit (chưa chạy migration, chưa có test). Kế hoạch này ưu tiên hoàn thiện phần PARTIAL trước, sau đó xây mới phần TODO.

---

## Sơ đồ phụ thuộc

```mermaid
graph TD
    BK01["BK-T01: Migration DB"] --> BK02["BK-T02: Git commit"]
    BK01 --> BK03["BK-T03: Test BANK-MASTER"]
    BK01 --> BK04["BK-T04: Test BANK-UNC"]
    BK01 --> BK05["BK-T05: Số dư NH"]
    BK01 --> BK06["BK-T06: In UNC"]
    BK03 --> BK07["BK-T07: Giấy nộp tiền"]
    BK04 --> BK07
    BK07 --> BK08["BK-T08: Chuyển tiền nội bộ"]
    BK03 --> BK09["BK-T09: Phí ngân hàng"]
    BK03 --> BK10["BK-T10: Lãi tiền gửi/vay"]
    BK03 --> BK11["BK-T11: Vay & trả nợ vay"]
    BK03 --> BK12["BK-T12: Nhập sao kê"]
    BK12 --> BK13["BK-T13: Đối chiếu sao kê"]
    BK13 --> BK14["BK-T14: Giao dịch chưa khớp"]
    BK05 --> BK15["BK-T15: Sổ tiền gửi NH"]
    BK03 --> BK16["BK-T16: Theo dõi hạn mức"]
```

---

## PHASE 1 — Hoàn thiện PARTIAL (Ổn định nền tảng)

---

### BK-T01: ✅ DONE — Chạy migration database cho phân hệ Ngân hàng

> Hoàn thành: 2026-07-05. Migration 010 + 011 chạy thành công. 16/16 test PASS.
> Nghiệm thu: ✅ PASS — 43/43 test. [Biên bản](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T01.md).
> File tạo: `scripts/run_migration.js`, `src/config/testBankMigration.js`, `src/config/testBankMigrationAcceptance.js`

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T01 |
| **Ưu tiên** | **P0** |
| **Phạm vi** | Chạy migration tạo bảng `dm_bank_accounts`, `bank_payment_orders`, `bank_payment_order_refs` trên DB `MinERP_DEV`. Xác nhận schema khớp với file migration. |
| **File dự kiến tác động** | `src/database/migrations/010_bank_accounts_up.sql`, `src/database/migrations/011_unc_up.sql` |
| **Database thay đổi** | Tạo mới 3 bảng: `dm_bank_accounts`, `bank_payment_orders`, `bank_payment_order_refs`. Thêm index và constraint theo file migration. |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | Không thay đổi |
| **Hạch toán** | Không thay đổi |
| **Test** | Chạy script kiểm tra bảng đã tồn tại: `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME IN ('dm_bank_accounts','bank_payment_orders','bank_payment_order_refs')` |
| **Điều kiện nghiệm thu** | 3 bảng tồn tại trong DB `MinERP_DEV` với đầy đủ cột, kiểu dữ liệu và constraint khớp file migration. |
| **Phụ thuộc** | Không |
| **Ước lượng** | **S** |

---

### BK-T02: Commit toàn bộ file phân hệ Ngân hàng vào Git

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T02 |
| **Ưu tiên** | **P0** |
| **Phạm vi** | Thêm toàn bộ file controller, service, migration của phân hệ Ngân hàng vào quản lý Git. Tạo commit có message rõ ràng. |
| **File dự kiến tác động** | `src/controllers/bankController.js`, `src/controllers/uncController.js`, `src/services/bankService.js`, `src/services/uncService.js`, `src/database/migrations/010_bank_accounts_up.sql`, `src/database/migrations/011_unc_up.sql` |
| **Database thay đổi** | Không |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | Không thay đổi |
| **Hạch toán** | Không thay đổi |
| **Test** | `git status` xác nhận không còn file untracked liên quan phân hệ BANK. |
| **Điều kiện nghiệm thu** | Tất cả file phân hệ BANK nằm trong danh sách tracked của Git. Commit message tuân thủ quy ước dự án. |
| **Phụ thuộc** | Không |
| **Ước lượng** | **S** |

---

### BK-T03: Viết test tích hợp cho BANK-MASTER (Danh mục TK ngân hàng)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T03 |
| **Ưu tiên** | **P0** |
| **Phạm vi** | Viết test suite cho API `/api/v1/bank-accounts`: CRUD danh mục, validate tài khoản đối ứng nhóm `112x` chi tiết & đang hoạt động, kiểm tra quyền `bank.view` / `bank.manage`. |
| **File dự kiến tác động** | `src/tests/bank-master.test.js` (mới) |
| **Database thay đổi** | Không (sử dụng dữ liệu test fixture) |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | Test phải cover: truy cập thiếu quyền trả 403, quyền `bank.view` chỉ đọc, quyền `bank.manage` cho phép thêm/sửa/xóa. |
| **Hạch toán** | Không (danh mục không hạch toán) |
| **Test** | Tối thiểu 8 test case: (1) Lấy danh sách thành công, (2) Thêm TK hợp lệ, (3) Thêm TK sai nhóm tài khoản → lỗi, (4) Thêm TK tổng hợp → lỗi, (5) Sửa TK, (6) Xóa TK đang có số dư → lỗi, (7) Truy cập thiếu quyền → 403, (8) TK trùng mã → lỗi. |
| **Điều kiện nghiệm thu** | Toàn bộ 8+ test case PASS. Coverage đạt ≥ 80% cho `bankController.js` và `bankService.js`. |
| **Phụ thuộc** | BK-T01 |
| **Ước lượng** | **M** |

---

### BK-T04: Viết test tích hợp cho BANK-UNC (Ủy nhiệm chi)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T04 |
| **Ưu tiên** | **P0** |
| **Phạm vi** | Viết test suite cho API `/api/v1/unc`: Tạo/sửa/xóa UNC, vòng đời trạng thái 7 bước (`draft` → `pending` → `approved` → `sent` → `paid` → `posted`), kiểm tra hạch toán sự kiện `UNC_PAID`, chống thanh toán trùng hóa đơn nguồn, kiểm tra quyền. |
| **File dự kiến tác động** | `src/tests/bank-unc.test.js` (mới) |
| **Database thay đổi** | Không (sử dụng dữ liệu test fixture) |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | Test phải cover: `bank.view` (chỉ xem), `bank.create` (tạo mới), `bank.manage` (phê duyệt, chuyển trạng thái). |
| **Hạch toán** | Kiểm tra: (1) Khi `posted` → sổ cái `ct00` có bút toán Nợ `331/6xx/133` Có `112`, (2) Sự kiện `UNC_PAID` được ghi vào `acc_events` với `source_module='BANK'`, (3) Unpost → bút toán bị hoàn tác. |
| **Test** | Tối thiểu 12 test case: (1) Tạo UNC draft, (2) Chuyển draft→pending, (3) Chuyển pending→approved, (4) Chuyển approved→sent, (5) Chuyển sent→paid, (6) Chuyển paid→posted + kiểm hạch toán, (7) Chuyển ngược trạng thái → lỗi, (8) Xóa UNC đã posted → lỗi, (9) Thanh toán trùng hóa đơn → lỗi, (10) Thiếu quyền → 403, (11) UNC vượt hạn mức thấu chi → cảnh báo, (12) Unpost → hoàn tác hạch toán. |
| **Điều kiện nghiệm thu** | Toàn bộ 12+ test case PASS. Coverage ≥ 80% cho `uncController.js` và `uncService.js`. |
| **Phụ thuộc** | BK-T01 |
| **Ước lượng** | **L** |

---

### BK-T05: Hoàn thiện chức năng Số dư tài khoản ngân hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T05 |
| **Ưu tiên** | **P1** |
| **Phạm vi** | Xác nhận logic đọc số dư từ sổ cái `ct00` theo tài khoản `112x` hoạt động đúng sau khi migration chạy thực tế. Viết test kiểm tra tính chính xác số dư. |
| **File dự kiến tác động** | `src/tests/bank-balance.test.js` (mới), có thể sửa nhỏ `bankService.js` nếu phát hiện lỗi. |
| **Database thay đổi** | Không |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | `bank.view` để xem số dư. |
| **Hạch toán** | Kiểm tra số dư sổ cái = Σ(Nợ) − Σ(Có) của tài khoản `112x` trên `ct00`. |
| **Test** | (1) Số dư khớp sổ cái khi có bút toán, (2) Số dư = 0 khi TK mới chưa có phát sinh, (3) Số dư đúng sau khi post UNC, (4) Số dư đúng sau khi unpost UNC. |
| **Điều kiện nghiệm thu** | Giao diện hiển thị số dư khớp chính xác với truy vấn sổ cái `ct00`. 4 test case PASS. |
| **Phụ thuộc** | BK-T01 |
| **Ước lượng** | **S** |

---

### BK-T06: Hoàn thiện và test chức năng In mẫu Ủy nhiệm chi

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T06 |
| **Ưu tiên** | **P1** |
| **Phạm vi** | Xác nhận API `/api/v1/unc/:id/print` trả dữ liệu đúng sau migration thực tế. Viết test cho endpoint in. Kiểm tra popup HTML in mẫu UNC hiển thị đúng nội dung. |
| **File dự kiến tác động** | `src/tests/bank-unc-print.test.js` (mới) |
| **Database thay đổi** | Không |
| **API cần bổ sung** | Không |
| **UI cần bổ sung** | Không |
| **Permission** | `bank.view` để in. |
| **Hạch toán** | Không |
| **Test** | (1) API trả đúng dữ liệu UNC theo ID, (2) API trả 404 khi ID không tồn tại, (3) Thiếu quyền → 403, (4) Mẫu in hiển thị đầy đủ: số UNC, ngày, người nhận, số tiền bằng chữ, ngân hàng nhận. |
| **Điều kiện nghiệm thu** | 4 test case PASS. In thử mẫu UNC trên trình duyệt hiển thị đúng bố cục. |
| **Phụ thuộc** | BK-T01 |
| **Ước lượng** | **S** |

---

## PHASE 2 — Xây mới chức năng TODO (Mở rộng nghiệp vụ)

---

### BK-T07: Giấy nộp tiền (bank-deposit-slip)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T07 |
| **Ưu tiên** | **P1** |
| **Phạm vi** | Xây mới chức năng Giấy nộp tiền vào ngân hàng — cho phép lập, phê duyệt, ghi sổ phiếu nộp tiền mặt vào TK ngân hàng. |
| **File dự kiến tác động** | `src/controllers/bankDepositController.js` (mới), `src/services/bankDepositService.js` (mới), `src/database/migrations/012_bank_deposit_slip_up.sql` (mới), `public/app.js` (thêm view), `server.js` (thêm route) |
| **Database thay đổi** | Tạo bảng `bank_deposit_slips` (id, ma_ct, ngay_ct, bank_account_id, so_tien, loai_tien, ty_gia, noi_dung, status, created_by, created_at, updated_at). |
| **API cần bổ sung** | `GET /api/v1/bank-deposits` — danh sách, `POST /api/v1/bank-deposits` — tạo mới, `PUT /api/v1/bank-deposits/:id` — sửa, `DELETE /api/v1/bank-deposits/:id` — xóa, `POST /api/v1/bank-deposits/:id/post` — ghi sổ, `POST /api/v1/bank-deposits/:id/unpost` — hủy ghi sổ. |
| **UI cần bổ sung** | Hàm `loadBankDepositSlipView()`: danh sách phiếu, form lập/sửa, nút ghi sổ/hủy. Tab target `bank-deposit-slip`. |
| **Permission** | `bank.view`, `bank.create`, `bank.manage` |
| **Hạch toán** | Nợ `112x` (TK ngân hàng) / Có `111x` (TK tiền mặt). Sự kiện: `BANK_DEPOSIT`. Ghi qua Posting Engine. |
| **Test** | (1) CRUD giấy nộp tiền, (2) Ghi sổ → kiểm hạch toán Nợ 112 Có 111, (3) Hủy ghi sổ → hoàn tác, (4) Nộp tiền vượt số dư quỹ → cảnh báo, (5) Quyền truy cập. |
| **Điều kiện nghiệm thu** | 5 test case PASS. Luồng UI lập → ghi sổ → hủy hoạt động đầy đủ. Số dư TK ngân hàng cập nhật đúng. |
| **Phụ thuộc** | BK-T03, BK-T04 |
| **Ước lượng** | **L** |

---

### BK-T08: Chuyển tiền nội bộ (bank-internal-transfer)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T08 |
| **Ưu tiên** | **P1** |
| **Phạm vi** | Xây mới chức năng chuyển tiền giữa các TK ngân hàng nội bộ trong cùng doanh nghiệp. |
| **File dự kiến tác động** | `src/controllers/bankTransferController.js` (mới), `src/services/bankTransferService.js` (mới), `src/database/migrations/013_bank_internal_transfer_up.sql` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo bảng `bank_internal_transfers` (id, ma_ct, ngay_ct, from_bank_account_id, to_bank_account_id, so_tien, loai_tien, ty_gia, noi_dung, status, created_by, created_at, updated_at). |
| **API cần bổ sung** | `GET /api/v1/bank-transfers` — danh sách, `POST /api/v1/bank-transfers` — tạo mới, `PUT /api/v1/bank-transfers/:id` — sửa, `DELETE /api/v1/bank-transfers/:id` — xóa, `POST /api/v1/bank-transfers/:id/post` — ghi sổ, `POST /api/v1/bank-transfers/:id/unpost` — hủy ghi sổ. |
| **UI cần bổ sung** | Hàm `loadBankInternalTransferView()`: form chọn TK nguồn/đích, số tiền, danh sách phiếu. Tab target `bank-internal-transfer`. |
| **Permission** | `bank.view`, `bank.create`, `bank.manage` |
| **Hạch toán** | Nợ `112x` (TK ngân hàng đích) / Có `112x` (TK ngân hàng nguồn). Nếu khác loại tiền: qua TK trung gian `1131`. Sự kiện: `BANK_TRANSFER`. |
| **Test** | (1) CRUD phiếu chuyển tiền, (2) Chuyển cùng loại tiền → hạch toán đúng, (3) TK nguồn = TK đích → lỗi, (4) Chuyển khác loại tiền → qua TK trung gian, (5) Hủy ghi sổ → hoàn tác, (6) Quyền truy cập. |
| **Điều kiện nghiệm thu** | 6 test case PASS. Số dư 2 TK ngân hàng cập nhật đúng sau ghi sổ. |
| **Phụ thuộc** | BK-T07 |
| **Ước lượng** | **L** |

---

### BK-T09: Phí ngân hàng (bank-fee)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T09 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới chức năng ghi nhận phí dịch vụ ngân hàng (phí chuyển tiền, phí duy trì TK, phí SMS...). |
| **File dự kiến tác động** | `src/controllers/bankFeeController.js` (mới), `src/services/bankFeeService.js` (mới), `src/database/migrations/014_bank_fee_up.sql` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo bảng `bank_fees` (id, ma_ct, ngay_ct, bank_account_id, loai_phi, so_tien, thue_vat, noi_dung, status, created_by, created_at, updated_at). |
| **API cần bổ sung** | `GET /api/v1/bank-fees`, `POST /api/v1/bank-fees`, `PUT /api/v1/bank-fees/:id`, `DELETE /api/v1/bank-fees/:id`, `POST /api/v1/bank-fees/:id/post`, `POST /api/v1/bank-fees/:id/unpost`. |
| **UI cần bổ sung** | Hàm `loadBankFeeView()`: danh sách phí, form lập/sửa, phân loại phí. Tab target `bank-fee`. |
| **Permission** | `bank.view`, `bank.create`, `bank.manage` |
| **Hạch toán** | Nợ `6425` (chi phí dịch vụ ngân hàng) + Nợ `1331` (VAT đầu vào nếu có) / Có `112x` (TK ngân hàng). Sự kiện: `BANK_FEE`. |
| **Test** | (1) CRUD phí NH, (2) Ghi sổ → hạch toán Nợ 6425 Có 112, (3) Phí có VAT → Nợ thêm 1331, (4) Hủy ghi sổ, (5) Quyền truy cập. |
| **Điều kiện nghiệm thu** | 5 test case PASS. |
| **Phụ thuộc** | BK-T03 |
| **Ước lượng** | **M** |

---

### BK-T10: Lãi tiền gửi / Lãi tiền vay (bank-interest)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T10 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới chức năng ghi nhận lãi tiền gửi ngân hàng và lãi tiền vay ngân hàng. |
| **File dự kiến tác động** | `src/controllers/bankInterestController.js` (mới), `src/services/bankInterestService.js` (mới), `src/database/migrations/015_bank_interest_up.sql` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo bảng `bank_interest` (id, ma_ct, ngay_ct, bank_account_id, loai_lai (gui/vay), so_tien, ky_tinh_lai, lai_suat, noi_dung, status, created_by, created_at, updated_at). |
| **API cần bổ sung** | `GET /api/v1/bank-interest`, `POST /api/v1/bank-interest`, `PUT /api/v1/bank-interest/:id`, `DELETE /api/v1/bank-interest/:id`, `POST /api/v1/bank-interest/:id/post`, `POST /api/v1/bank-interest/:id/unpost`. |
| **UI cần bổ sung** | Hàm `loadBankInterestView()`: form ghi nhận lãi, phân biệt lãi gửi/lãi vay, danh sách. Tab target `bank-interest`. |
| **Permission** | `bank.view`, `bank.create`, `bank.manage` |
| **Hạch toán** | Lãi tiền gửi: Nợ `112x` / Có `515` (doanh thu tài chính). Lãi tiền vay: Nợ `635` (chi phí tài chính) / Có `112x`. Sự kiện: `BANK_INTEREST`. |
| **Test** | (1) Ghi nhận lãi tiền gửi → Nợ 112 Có 515, (2) Ghi nhận lãi tiền vay → Nợ 635 Có 112, (3) CRUD, (4) Hủy ghi sổ, (5) Quyền. |
| **Điều kiện nghiệm thu** | 5 test case PASS. Hạch toán đúng tài khoản theo loại lãi. |
| **Phụ thuộc** | BK-T03 |
| **Ước lượng** | **M** |

---

### BK-T11: Vay và trả nợ vay (bank-loan)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T11 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới chức năng quản lý khoản vay ngân hàng: lập hồ sơ vay, ghi nhận giải ngân, theo dõi trả nợ gốc + lãi. |
| **File dự kiến tác động** | `src/controllers/bankLoanController.js` (mới), `src/services/bankLoanService.js` (mới), `src/database/migrations/016_bank_loan_up.sql` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo 2 bảng: (1) `bank_loans` (id, ma_hop_dong, ngay_vay, ngay_dao_han, bank_account_id, so_tien_vay, lai_suat, loai_tien, ky_han, trang_thai, ghi_chu), (2) `bank_loan_payments` (id, loan_id, ngay_tra, so_tien_goc, so_tien_lai, noi_dung, status). |
| **API cần bổ sung** | `GET/POST /api/v1/bank-loans` — CRUD khoản vay, `GET/POST /api/v1/bank-loans/:id/payments` — CRUD trả nợ, `POST /api/v1/bank-loans/:id/payments/:pid/post` — ghi sổ trả nợ. |
| **UI cần bổ sung** | Hàm `loadBankLoanView()`: danh sách khoản vay, chi tiết hồ sơ vay, lịch trả nợ, form ghi nhận trả nợ. Tab target `bank-loan`. |
| **Permission** | `bank.view`, `bank.create`, `bank.manage` |
| **Hạch toán** | Giải ngân: Nợ `112x` / Có `341` (vay ngắn hạn) hoặc `3411` (vay dài hạn). Trả gốc: Nợ `341` / Có `112x`. Trả lãi: Nợ `635` / Có `112x`. Sự kiện: `BANK_LOAN_DISBURSE`, `BANK_LOAN_REPAY`. |
| **Test** | (1) Lập hồ sơ vay, (2) Giải ngân → Nợ 112 Có 341, (3) Trả nợ gốc → Nợ 341 Có 112, (4) Trả lãi → Nợ 635 Có 112, (5) Trả quá số dư nợ → lỗi, (6) Hủy ghi sổ, (7) Quyền. |
| **Điều kiện nghiệm thu** | 7 test case PASS. Số dư TK 341 khớp với tổng dư nợ vay còn lại. |
| **Phụ thuộc** | BK-T03 |
| **Ước lượng** | **L** |

---

## PHASE 3 — Đối chiếu ngân hàng (Bank Reconciliation)

---

### BK-T12: Nhập sao kê ngân hàng (bank-statement-import)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T12 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới chức năng nhập sao kê từ file Excel/CSV do ngân hàng cung cấp. Parse và lưu các dòng giao dịch vào DB. |
| **File dự kiến tác động** | `src/controllers/bankStatementController.js` (mới), `src/services/bankStatementService.js` (mới), `src/database/migrations/017_bank_statement_up.sql` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo 2 bảng: (1) `bank_statements` (id, bank_account_id, ky_sao_ke, ngay_nhap, file_name, trang_thai), (2) `bank_statement_lines` (id, statement_id, ngay_gd, so_tien, loai (thu/chi), noi_dung, so_ref, matched_status (unmatched/matched/ignored)). |
| **API cần bổ sung** | `POST /api/v1/bank-statements/import` — upload file, `GET /api/v1/bank-statements` — danh sách, `GET /api/v1/bank-statements/:id/lines` — chi tiết dòng, `DELETE /api/v1/bank-statements/:id` — xóa sao kê chưa đối chiếu. |
| **UI cần bổ sung** | Hàm `loadBankStatementImportView()`: upload file, preview dữ liệu trước khi nhập, danh sách sao kê đã nhập. Tab target `bank-statement-import`. |
| **Permission** | `bank.view`, `bank.manage` |
| **Hạch toán** | Không (chỉ nhập dữ liệu tham chiếu). |
| **Test** | (1) Import file CSV hợp lệ, (2) Import file lỗi format → báo lỗi, (3) Import trùng sao kê → cảnh báo, (4) Xem danh sách dòng, (5) Xóa sao kê chưa đối chiếu, (6) Xóa sao kê đã đối chiếu → lỗi. |
| **Điều kiện nghiệm thu** | 6 test case PASS. Parse đúng ≥ 2 format phổ biến (Vietcombank CSV, BIDV Excel). |
| **Phụ thuộc** | BK-T03 |
| **Ước lượng** | **L** |

---

### BK-T13: Đối chiếu sao kê (bank-reconcile)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T13 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới chức năng đối chiếu (matching) giữa dòng sao kê ngân hàng và bút toán trên sổ cái `ct00`. Hỗ trợ matching tự động theo số tiền + ngày và matching thủ công. |
| **File dự kiến tác động** | `src/controllers/bankReconcileController.js` (mới), `src/services/bankReconcileService.js` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Tạo bảng `bank_reconcile_matches` (id, statement_line_id, ct00_stt_rec, matched_by (auto/manual), matched_at, matched_user). Thêm cột `reconcile_status` vào `bank_statement_lines` nếu chưa có. |
| **API cần bổ sung** | `GET /api/v1/bank-reconcile/:bank_account_id` — lấy dữ liệu đối chiếu, `POST /api/v1/bank-reconcile/auto-match` — matching tự động, `POST /api/v1/bank-reconcile/manual-match` — matching thủ công, `POST /api/v1/bank-reconcile/unmatch` — hủy match. |
| **UI cần bổ sung** | Hàm `loadBankReconcileView()`: giao diện 2 cột (sao kê NH bên trái, sổ cái bên phải), kéo thả hoặc click để match, nút auto-match, hiển thị chênh lệch. Tab target `bank-reconcile`. |
| **Permission** | `bank.view`, `bank.manage` |
| **Hạch toán** | Không (chỉ matching dữ liệu). |
| **Test** | (1) Auto-match khớp đúng, (2) Auto-match không khớp → để unmatched, (3) Manual match, (4) Hủy match, (5) Match 1-n (1 dòng sao kê ↔ nhiều bút toán), (6) Quyền truy cập. |
| **Điều kiện nghiệm thu** | 6 test case PASS. Giao diện hiển thị rõ ràng dòng đã match / chưa match / chênh lệch. |
| **Phụ thuộc** | BK-T12 |
| **Ước lượng** | **L** |

---

### BK-T14: Giao dịch chưa khớp (bank-unmatched)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T14 |
| **Ưu tiên** | **P3** |
| **Phạm vi** | Xây mới màn hình tra cứu và xử lý các dòng giao dịch sao kê chưa khớp với sổ cái. Cho phép tạo nhanh chứng từ từ dòng chưa khớp hoặc đánh dấu bỏ qua. |
| **File dự kiến tác động** | `src/controllers/bankUnmatchedController.js` (mới), `src/services/bankUnmatchedService.js` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Không (sử dụng dữ liệu từ `bank_statement_lines` với `matched_status = 'unmatched'`). |
| **API cần bổ sung** | `GET /api/v1/bank-unmatched/:bank_account_id` — danh sách giao dịch chưa khớp, `POST /api/v1/bank-unmatched/:id/create-voucher` — tạo chứng từ từ giao dịch, `POST /api/v1/bank-unmatched/:id/ignore` — đánh dấu bỏ qua. |
| **UI cần bổ sung** | Hàm `loadBankUnmatchedView()`: danh sách dòng chưa khớp, filter theo TK/thời gian, nút tạo chứng từ nhanh, nút ignore. Tab target `bank-unmatched`. |
| **Permission** | `bank.view`, `bank.manage` |
| **Hạch toán** | Gián tiếp qua chức năng tạo chứng từ nhanh (gọi lại API tạo BC1/BN1). |
| **Test** | (1) Lọc danh sách chưa khớp, (2) Tạo chứng từ BC1 từ dòng thu, (3) Tạo chứng từ BN1 từ dòng chi, (4) Đánh dấu ignore, (5) Dòng đã ignore không hiện lại, (6) Quyền. |
| **Điều kiện nghiệm thu** | 6 test case PASS. Sau khi tạo chứng từ, dòng sao kê tự động chuyển sang trạng thái matched. |
| **Phụ thuộc** | BK-T13 |
| **Ước lượng** | **M** |

---

## PHASE 4 — Báo cáo & Giám sát

---

### BK-T15: Sổ tiền gửi ngân hàng (bank-ledger)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T15 |
| **Ưu tiên** | **P2** |
| **Phạm vi** | Xây mới báo cáo Sổ tiền gửi ngân hàng — liệt kê chi tiết phát sinh Nợ/Có trên từng TK `112x` theo khoảng thời gian, hiển thị số dư đầu kỳ, phát sinh trong kỳ, số dư cuối kỳ. |
| **File dự kiến tác động** | `src/controllers/bankLedgerController.js` (mới), `src/services/bankLedgerService.js` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Không (truy vấn trực tiếp sổ cái `ct00`). |
| **API cần bổ sung** | `GET /api/v1/reports/bank-ledger` — truy vấn sổ theo TK, khoảng ngày. Hỗ trợ xuất Excel. |
| **UI cần bổ sung** | Hàm `loadBankLedgerView()`: bộ lọc TK ngân hàng + khoảng ngày, bảng chi tiết phát sinh, tổng cộng, nút xuất Excel. Tab target `bank-ledger`. |
| **Permission** | `reports.view` |
| **Hạch toán** | Không (chỉ đọc dữ liệu sổ cái). |
| **Test** | (1) Báo cáo trả đúng phát sinh khi có bút toán, (2) Số dư đầu kỳ đúng, (3) Số dư cuối kỳ = đầu kỳ + phát sinh Nợ − phát sinh Có, (4) Báo cáo rỗng khi không có phát sinh, (5) Xuất Excel thành công. |
| **Điều kiện nghiệm thu** | 5 test case PASS. Số liệu khớp với truy vấn trực tiếp trên DB. |
| **Phụ thuộc** | BK-T05 |
| **Ước lượng** | **M** |

---

### BK-T16: Theo dõi hạn mức tín dụng (bank-credit-limit)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã ticket** | BK-T16 |
| **Ưu tiên** | **P3** |
| **Phạm vi** | Xây mới báo cáo theo dõi hạn mức tín dụng (thấu chi) trên từng TK ngân hàng — hiển thị hạn mức đã cấp, số dư hiện tại, phần hạn mức còn khả dụng, cảnh báo khi gần hết hạn mức. |
| **File dự kiến tác động** | `src/controllers/bankCreditLimitController.js` (mới), `src/services/bankCreditLimitService.js` (mới), `public/app.js`, `server.js` |
| **Database thay đổi** | Thêm cột `credit_limit` và `credit_limit_expiry` vào bảng `dm_bank_accounts` nếu chưa có. |
| **API cần bổ sung** | `GET /api/v1/reports/bank-credit-limit` — danh sách TK kèm hạn mức & số dư, `PUT /api/v1/bank-accounts/:id/credit-limit` — cập nhật hạn mức. |
| **UI cần bổ sung** | Hàm `loadBankCreditLimitView()`: bảng TK ngân hàng kèm thanh progress bar hạn mức, cảnh báo đỏ khi sử dụng > 80%, form cập nhật hạn mức. Tab target `bank-credit-limit`. |
| **Permission** | `reports.view` (xem), `bank.manage` (cập nhật hạn mức) |
| **Hạch toán** | Không (chỉ đọc & hiển thị). |
| **Test** | (1) Hiển thị đúng hạn mức & số dư, (2) Cảnh báo khi sử dụng > 80%, (3) Cập nhật hạn mức, (4) TK không có hạn mức → hiển thị N/A, (5) Quyền. |
| **Điều kiện nghiệm thu** | 5 test case PASS. Thanh progress bar cập nhật đúng real-time. |
| **Phụ thuộc** | BK-T03 |
| **Ước lượng** | **M** |

---

## Tổng hợp Backlog

| Mã | Tên | Ưu tiên | Phase | Phụ thuộc | Ước lượng |
| --- | --- | --- | --- | --- | --- |
| ✅ BK-T01 | Chạy migration DB | P0 | 1 | — | S | **DONE** |
| BK-T02 | Git commit phân hệ | P0 | 1 | — | S |
| BK-T03 | Test BANK-MASTER | P0 | 1 | BK-T01 | M |
| BK-T04 | Test BANK-UNC | P0 | 1 | BK-T01 | L |
| BK-T05 | Số dư TK ngân hàng | P1 | 1 | BK-T01 | S |
| BK-T06 | In mẫu UNC | P1 | 1 | BK-T01 | S |
| BK-T07 | Giấy nộp tiền | P1 | 2 | BK-T03, BK-T04 | L |
| BK-T08 | Chuyển tiền nội bộ | P1 | 2 | BK-T07 | L |
| BK-T09 | Phí ngân hàng | P2 | 2 | BK-T03 | M |
| BK-T10 | Lãi tiền gửi/vay | P2 | 2 | BK-T03 | M |
| BK-T11 | Vay & trả nợ vay | P2 | 2 | BK-T03 | L |
| BK-T12 | Nhập sao kê NH | P2 | 3 | BK-T03 | L |
| BK-T13 | Đối chiếu sao kê | P2 | 3 | BK-T12 | L |
| BK-T14 | Giao dịch chưa khớp | P3 | 3 | BK-T13 | M |
| BK-T15 | Sổ tiền gửi NH | P2 | 4 | BK-T05 | M |
| BK-T16 | Theo dõi hạn mức | P3 | 4 | BK-T03 | M |

**Tổng cộng:** 16 tickets | 4 P0 | 4 P1 | 6 P2 | 2 P3
**Ước lượng tổng:** 4S + 5M + 5L ≈ 4×0.5 + 5×1 + 5×2 = **17 phiên làm việc**
