# GO-LIVE READINESS — MiniERP

**Ngày đánh giá:** 2026-07-05 — cập nhật sau nghiệm thu độc lập commit `38e2098` + sửa bổ sung

> [!IMPORTANT]
> ACC-P0-01/02/03 đã sửa trong commit `38e2098` và đã nghiệm thu độc lập. 2 rủi ro phát hiện thêm
> trong lúc nghiệm thu (business key `acc_events` thiếu `ma_dvcs` gây va chạm đa chi nhánh; 1 bút
> toán sai TK tổng hợp `152` còn sót trong `ct00`) **đã được sửa và kiểm chứng lại bằng thực nghiệm**
> — xem phần "Phụ lục" cuối `acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md`. Lõi kế toán (GL,
> voucher, posting, BCTC TT99) được thiết kế tốt.

---

## 1. Lỗi chặn triển khai

### P0 — Phải sửa trước bất kỳ triển khai nào

| # | Mã | Mô tả | File cần sửa | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | **ACC-P0-01** | **Khóa kỳ (Period Lock) vô hiệu** — API cho phép sửa/xóa/post/unpost chứng từ trong kỳ đã khóa | `src/controllers/voucherController.js` — thêm `checkDateLocked` vào updateVoucher, deleteVoucher, unpostVoucher | ✅ **FIXED** (commit `38e2098`, nghiệm thu độc lập PASS) |
| 2 | **ACC-P0-02** | **Admin bypass khóa kỳ** — role `admin` bỏ qua period lock, sửa dữ liệu đã khóa mà không để lại audit trail | `voucherController.js` — xóa điều kiện `req.user.role !== 'admin'` khi kiểm tra lock | ✅ **FIXED** (commit `38e2098`, nghiệm thu độc lập PASS) |
| 3 | **ACC-P0-03** | **VoucherService không validate TK tổng hợp/rác** — hạch toán được vào TK cha hoặc TK không tồn tại → sổ cái sai | `src/services/voucherService.js` — thêm `validateDetailAccount()` vào postVoucher | ✅ **FIXED** — dòng dữ liệu hỏng cũ (`stt_rec=APK10079281`, TK `152`) đã dọn qua unpost→delete 2026-07-05, `ct00`/`ph11`/`ct11` xác nhận 0 dòng còn lại |

### P1 — Phải sửa trước PRODUCTION READY

| # | Mã | Mô tả | Trạng thái |
| --- | --- | --- | --- |
| 4 | **ACC-P1-01** | Thiếu UNIQUE constraint `(source_module, source_ref)` trên `acc_events` → risk hạch toán trùng lương/BHXH/khấu hao | ✅ **FIXED** — migration 012 (filtered unique index) + sửa `source_ref` của `FA_DEP_POST`/`TOOL_ALLOC_POST` nhúng `ma_dvcs` (2026-07-05) để hết va chạm đa chi nhánh cùng kỳ; đã tái hiện lại kịch bản va chạm cũ và xác nhận hết lỗi bằng transaction thử nghiệm |
| 5 | **ACC-P1-02** | Unpost xóa trực tiếp `ct00` — mất lịch sử sổ cái (chỉ trigger backup, không đảo bút toán) | ✅ **FIXED cơ chế** — migration 013 thêm `ct00history.unposted_by`/`unpost_reason`; `VoucherService.unpostVoucher` + cả 8 nơi gọi `PostingEngine.reverseEvent` đã ghi đúng `unposted_by` thật (xác nhận bằng dữ liệu). *Còn mở (P2):* chưa có UI nhập `unpost_reason` |
| 6 | **RPT-04** | Thiếu Excel export Sổ cái | — |
| 7 | **RPT-06** | Thiếu Excel export Sổ nhật ký chung | — |
| 8 | **RPT-12** | B02 (KQKD) không có view giao diện riêng | — |
| 9 | **RPT-15** | B03 (LCTT) không có view giao diện riêng | — |
| 10 | **RPT-19** | Thuyết minh BCTC (B05-DN) chưa triển khai | — |
| 11 | **RPT-20/22** | Thiếu sổ chi tiết công nợ theo đối tác (AR 131 / AP 331) | — |
| 12 | **PAY-01** | Thanh toán lương chưa có module — không record Nợ 334/Có 111/112 tự động | — |
| 13 | **PAY-02** | Điều chỉnh công chỉ có DB schema, không có API/UI | — |
| 14 | **PAY-03** | Phiếu lương: API tồn tại nhưng không có UI/print | — |
| 15 | **PAY-04** | Báo cáo lương/BHXH tháng = 0 chức năng | — |
| 16 | **AUTH-T01** | Rà soát fail-open phân quyền backend: `GET /api/v1/print/:type/:id` thiếu guard (bất kỳ user đăng nhập nào xem được nội dung tài chính của mọi loại chứng từ); `refreshMe()` không kiểm tra tài khoản bị khóa | ✅ **FIXED** (2026-07-06) — đã thêm `requireVoucherPermission('view')` vào route in + kiểm tra `users.status` vào `refreshMe()`; xác nhận bằng test API thật (`testAuthT01PermissionFailClosed.js`, 33/33 PASS) — xem `acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md`. *Còn mở (P1/P2):* `AUTH-T02` (thiếu scope theo `ma_dvcs`/chi nhánh), `AUTH-T03` (JWT chưa có revocation tức thời) |

---

## 2. Chức năng cốt lõi chưa DONE

### Chức năng PARTIAL (hoạt động nhưng chưa đủ)

| Chức năng | Thiếu gì | Ảnh hưởng vận hành |
| --- | --- | --- |
| **Danh mục TK ngân hàng** | Test tích hợp (BK-T03) | Thấp — giao diện hoạt động |
| **Ủy nhiệm chi (UNC)** | Test tích hợp (BK-T04) | Trung bình — phê duyệt 6 bước hoạt động |
| **BCTC B02/B03** | Thiếu view riêng (dùng tab chung) | Thấp — API hoạt động, xuất Excel được |
| **Sổ quỹ / Sổ TGNH** | Mẫu sổ TT99 riêng | Thấp — xem qua Account Ledger |
| **Điều chỉnh công** | API + UI | Cao — kế toán lương phải điều chỉnh thủ công qua SQL |
| **Phiếu lương** | UI + print | Trung bình — API có, không xem/in được |

### Chức năng TODO (hoàn toàn chưa có)

| Nhóm | Số menu items | Ảnh hưởng |
| --- | --- | --- |
| Mua hàng (PR→PO→GR→Invoice) | — | **Cao** — nhập thủ công PK1 |
| Bán hàng (SO→Delivery→Invoice) | — | **Cao** — nhập thủ công PK1 |
| Công nợ AR (16 mục) | 16 | **Cao** — chỉ xem qua Account Ledger |
| Công nợ AP (16 mục) | 16 | **Cao** — tương tự AR |
| Tồn kho & Kho (17 mục) | 17 | **Cao** — chờ Blueprint ERP |
| Sản xuất / Giá thành (22 mục) | 22 | **Cao** — chờ Blueprint ERP |
| Thanh toán lương | — | **Cao** — workaround PC1/BN1 |
| Báo cáo lương / BHXH tháng | — | **Trung bình** — xem trong modal |
| Thuyết minh BCTC B05-DN | 1 | **Cao** — bắt buộc TT99 |
| Ngân sách | 15 | Thấp — không bắt buộc |
| Thuế TNCN (component) | — | Trung bình — phải thêm thủ công |

**Thống kê:** 55 DONE / ~6 PARTIAL / 180 TODO trên tổng 241 menu items.

---

## 3. Test chưa đạt

| Test suite | Kết quả hiện tại | Ghi chú |
| --- | --- | --- |
| `testBankMigration.js` | ✅ **16/16 PASS** | Schema bank accounts |
| `testBankMigrationAcceptance.js` | ✅ **27/27 PASS** | Acceptance bank |
| `testBankMenu.js` | ✅ **50/50 PASS** | Navigation |
| **Voucher service (PK1/PT1/PC1/BC1/BN1)** | ❌ **Chưa có test** | Không có test file |
| **PostingEngine** | ❌ **Chưa có test** | 4 event codes không có test |
| **BCTC TT99 (B01/B02/B03)** | ❌ **Chưa có test** | `testReports.js` tồn tại nhưng chưa rõ coverage |
| **Closing entries** | ❌ **Chưa có test** | KC1 không có test regression |
| **TSCĐ khấu hao** | ❌ **Chưa có test** | FA_DEP_POST không có test |
| **Lương + BHXH posting** | ❌ **Chưa có test** | PR_SALARY, INS_EMPLOYER không có test |
| **UNC 6 trạng thái** | ❌ **Chưa có test** | BK-T04 còn mở |
| **Period Lock enforcement** | ❌ **Chưa có test** | P0-01 chưa sửa → test sẽ fail |
| **Regression sau sửa P0** | ❌ **Chưa chạy** | Cần sau khi sửa P0 |

> [!WARNING]
> Không có CI/CD pipeline. Toàn bộ test chạy thủ công bằng `node`. Không có test tự động khi deploy.

---

## 4. Dữ liệu cần chuẩn bị cho UAT

### 4.1 Dữ liệu master (phải có trước khi bắt đầu UAT)

| Dữ liệu | Bảng DB | Cách nhập | Kiểm tra |
| --- | --- | --- | --- |
| **Danh mục tài khoản (CoA)** | `dmtk` | Import từ hệ thống cũ | Đủ 4 cấp, không TK rác |
| **Danh sách khách hàng** | `dmkh` (type=customer) | Import | Có mã, tên, địa chỉ, MST |
| **Danh sách nhà cung cấp** | `dmkh` (type=vendor) | Import | Tương tự KH |
| **Danh sách nhân viên** | `hr_employees` | Import | Có bậc lương, TK 334, loại lao động |
| **Danh mục BHXH** | `ins_rule_versions` | Đã seed | Kiểm tra tỷ lệ đúng 2026 |
| **Thành phần lương** | `pr_components` | Đã seed | Thêm TNCN (TK 3335) |
| **TK ngân hàng doanh nghiệp** | `dm_bank_accounts` | Nhập tay | Đủ TK 112x, số TK NH |
| **Thông tin doanh nghiệp** | `company_settings` | Nhập tay | Tên, MST, địa chỉ, người ký BCTC |
| **Kỳ kế toán** | `accounting_periods` | Tạo thủ công | Tháng/quý/năm UAT |

### 4.2 Số dư đầu kỳ (Opening Balance)

| Dữ liệu | Bảng | Phương pháp | Kiểm tra |
| --- | --- | --- | --- |
| **Số dư TK tổng hợp đầu năm** | `cdtk` | Import từ bảng CĐPS năm trước | Tổng dư Nợ = dư Có |
| **Số dư công nợ theo đối tác (131/331)** | `cdkh` | Import từ sổ chi tiết cũ | Tổng `cdkh` TK 131 = `cdtk` TK 131 |
| **Số dư TSCĐ** | `fixed_assets` | Import danh sách TSCĐ | Tổng nguyên giá = cdtk TK 211 |
| **Số dư CCDC** | `prepaid_expenses` | Import bảng phân bổ | Tổng chưa phân bổ = cdtk TK 242 |
| **Số dư tạm ứng nhân viên** | `cdtk` TK 141 | Nhập trực tiếp | Khớp danh sách tạm ứng |

### 4.3 Cấu hình nghiệp vụ

| Cấu hình | Nơi thiết lập | Ghi chú |
| --- | --- | --- |
| Phương pháp tính giá xuất kho | Chưa có module | Ghi nhận là giới hạn UAT |
| Tỷ lệ BHXH/BHYT/BHTN đúng 2026 | `ins_rule_versions` | Kiểm tra lại tỷ lệ |
| TK chi phí theo loại lao động | `ins_expense_map` | 622/627/641/642 |
| TK mặc định cho từng loại CT | Posting rules | Kiểm tra dr/cr prefixes |
| Mẫu số chứng từ | `so_ct` counter | Đặt prefix theo doanh nghiệp |

---

## 5. Chu trình cần chạy thử bằng dữ liệu thật

Sắp xếp theo độ ưu tiên — phải pass theo thứ tự:

### Vòng 1 — Kiểm tra lõi kế toán (Trước pilot)

| # | Chu trình | Bước kiểm tra | Tiêu chí pass |
| --- | --- | --- | --- |
| 1 | **PT1 → Ghi sổ → Sổ cái** | Tạo phiếu thu, post, xem ledger TK 111 | Sổ cái cân, TK 111 tăng |
| 2 | **PC1 → Ghi sổ → Sổ cái** | Tạo phiếu chi, post, xem ledger TK 111 | TK 111 giảm đúng |
| 3 | **BC1 → Ghi sổ → Sổ cái** | Thu tiền KH, post, TK 112 + 131 | Cân đối 2 TK |
| 4 | **BN1 → Ghi sổ → Sổ cái** | Chi phí NH, post, TK 112 giảm | Cân đối |
| 5 | **PK1 → Ghi sổ → Sổ cái** | Bút toán điều chỉnh, post | Nợ = Có |
| 6 | **Khóa kỳ → thử sửa CT** | Khóa tháng, thử edit CT trong tháng đã khóa | **Phải bị từ chối** (P0-01) |
| 7 | **CĐPS sau 5 CT trên** | Xem trial balance | Tổng PS Nợ = PS Có |

### Vòng 2 — Lương & BHXH (Tuần 1 pilot)

| # | Chu trình | Bước | Tiêu chí pass |
| --- | --- | --- | --- |
| 8 | **Import công → Tính lương → Duyệt → Hạch toán** | Nhập chấm công 1 tháng, compute, approve, post | Nợ 622/641/642 = Có 334 |
| 9 | **BHXH + Công đoàn → Hạch toán** | Compute insurance, post | Nợ 334 = Có 3383/3384/3386; Nợ 622x = Có 338x |
| 10 | **Thanh toán lương** (workaround) | PC1: Nợ 334 / Có 111 | Sổ cái TK 334 về 0 sau TT |
| 11 | **Đối chiếu lương** | Tổng TK 334 PS Nợ = bảng lương | Lệch = 0 |

### Vòng 3 — TSCĐ & CCDC (Tuần 1-2 pilot)

| # | Chu trình | Bước | Tiêu chí pass |
| --- | --- | --- | --- |
| 12 | **Ghi tăng TSCĐ → Khấu hao → Sổ cái** | Tạo TS, run depreciation, post | Nợ 6421/641/627 = Có 2141 |
| 13 | **Ghi tăng CCDC → Phân bổ → Sổ cái** | Tạo CCDC, phân bổ tháng, post | Nợ 6273/641 = Có 242 |
| 14 | **Đối chiếu TSCĐ** | Tổng TK 211/2141 = sổ TSCĐ | Lệch = 0 |

### Vòng 4 — BCTC cuối kỳ (Cuối tháng pilot)

| # | Chu trình | Bước | Tiêu chí pass |
| --- | --- | --- | --- |
| 15 | **Kết chuyển cuối kỳ** | Preview → Execute closing KC1 | TK 5xx/6xx dư = 0 sau kết chuyển |
| 16 | **Xem B01** | Tổng TS = Tổng NV, balance_check = true | Cân đối |
| 17 | **Xuất Excel B01** | Download file | File mở được, số liệu khớp màn hình |
| 18 | **Đối chiếu BCTC** | So B01 MiniERP với hệ thống cũ | Chênh lệch ≤ 1,000 VND hoặc có giải thích |

### Vòng 5 — UNC (Song song vòng 2-3)

| # | Chu trình | Bước | Tiêu chí pass |
| --- | --- | --- | --- |
| 19 | **Tạo UNC → Duyệt 6 bước → Post** | draft→pending→approved→sent→paid→posted | Nợ 331/TK_chi / Có 112 |
| 20 | **Chống trùng thanh toán** | Tạo 2 UNC cùng ref → thử submit | UNC thứ 2 bị từ chối |

---

## 6. Việc ưu tiên tiếp theo — DUY NHẤT

> [!IMPORTANT]
> **Sửa 3 lỗi P0 trong voucherController.js và voucherService.js.**
>
> Không có việc nào quan trọng hơn. Mọi thứ khác — nghiệm thu, UAT, pilot — đều bị chặn hoặc vô nghĩa nếu kỳ đã khóa có thể bị sửa và TK tổng hợp có thể bị hạch toán.
>
> **Ước lượng:** 1 ngày làm việc cho cả 3 lỗi + viết regression test.
>
> **File cần sửa:**
>
> - `f:\MiniERP\src\controllers\voucherController.js` — thêm `checkDateLocked` vào 4 hàm
> - `f:\MiniERP\src\services\voucherService.js` — thêm `validateDetailAccount()` vào postVoucher
> - `f:\MiniERP\scripts\migrations\` — ADD UNIQUE constraint `acc_events(source_module, source_ref)`
>
> **Điều kiện nghiệm thu:** Test: khóa kỳ → thử edit/post/unpost trong kỳ đã khóa → phải nhận lỗi 403/400. Test: post PK1 với TK tổng hợp → phải bị từ chối.

---

## Bản đồ trạng thái nhanh

```
Hệ thống lõi            Lõi lương & BH        Lõi báo cáo
──────────────           ──────────────         ─────────────
ct00       ✅ DONE       Tính lương  ✅ DONE    B01 TT99   ✅ DONE
Voucher    ✅ DONE*      BHXH        ✅ DONE    B02/B03    ⚠️ PARTIAL
Posting    ✅ DONE*      Công đoàn   ✅ DONE    CĐPS       ✅ DONE
Closing    ✅ DONE       Duyệt       ✅ DONE    NKC        ✅ DONE
TSCĐ       ✅ DONE       Hạch toán   ✅ DONE    Sổ chi tiết✅ DONE
CCDC       ✅ DONE       Thanh toán  ❌ TODO    Sổ CN KH   ❌ TODO
UNC        ⚠️ PARTIAL   Phiếu lương ⚠️ PARTIAL B05 TM     ❌ TODO
Period Lock 🔴 P0 BUG   Báo cáo     ❌ TODO    Excel sổ   ❌ TODO

Module vận hành
─────────────────
Mua hàng   ❌ TODO (chờ Blueprint)
Bán hàng   ❌ TODO (chờ Blueprint)
Tồn kho    ❌ TODO (chờ Blueprint)
Sản xuất   ❌ TODO (chờ Blueprint)

* = DONE về chức năng nhưng có lỗi P0 chưa sửa
```

---

*Cập nhật lần này: 2026-07-05 | Lần trước: 2026-07-05 (lần 1)*
*Tài liệu liên quan: [CHECKPOINT.md](file:///f:/MiniERP/docs/project-audit/CHECKPOINT.md) · [PARALLEL-RUN-PLAN.md](file:///f:/MiniERP/docs/go-live/PARALLEL-RUN-PLAN.md)*
