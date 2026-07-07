# Biên bản Nghiệm thu — BK-T04: Test tích hợp UNC đầy đủ 6 trạng thái

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE**

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Mã ticket | BK-T04 |
| Ưu tiên | P1 |
| Phạm vi | Test tích hợp đầy đủ vòng đời UNC (Ủy nhiệm chi): draft → pending → approved → sent → paid → posted; hủy; Period Lock (gián tiếp qua post/unpost); phí NH; sổ 112/331 |
| File test | `src/config/testBankUncWorkflow.js` (16 bước, kịch bản dài) + `src/config/testBankUncWorkflowExtended.js` (7 case, 24 assertion) |
| Ước lượng | S — chỉ còn thiếu biên bản, test đã đủ và PASS từ trước |

---

## 2. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | Luồng tạo mới (draft) | ✅ PASS | 2/2 | Cả 2 file đều tạo UNC draft hợp lệ (Nợ 33111 / Có 11212) |
| 2 | Luồng sửa | ✅ PASS | 1/1 | Sửa UNC sau `submit` bị từ chối 400 (chỉ sửa được ở draft) — Case 5 |
| 3 | Luồng xóa / hủy | ✅ PASS | 4/4 | Xóa bị chặn khi đã qua draft (16.1, Case 6); hủy từ `draft` (14→15) và từ `approved` (Case 3) đều hoạt động |
| 4 | Luồng duyệt (submit→approve→send→paid) | ✅ PASS | 8/8 | Cả 2 file đều đi đủ 4 bước chuyển trạng thái, kiểm tra message trả về từng bước |
| 5 | Luồng ghi sổ | ✅ PASS | 3/3 | Post chỉ thành công từ `paid`; post sớm từ draft/pending/approved/sent đều bị từ chối 400 (Case 2, 4 sub-case) |
| 6 | Luồng hủy ghi sổ | ✅ PASS | 2/2 | Unpost thành công, bút toán biến mất khỏi Sổ Nhật ký chung (bước 13, Case 1) |
| 7 | Validation | ✅ PASS | 2/2 | Chặn hóa đơn trùng (bước 4, Case 4); chặn TK Nợ tổng hợp 331 (bước 5) |
| 8 | Bút toán qua Posting Engine | ✅ PASS | 2/2 | event `UNC_PAID`, `ma_ct`=`UN1`; cân Nợ/Có đúng số tiền (15.000.000đ, bước 9-10) |
| 9 | Sổ 112/331 | ✅ PASS | 1/1 | Sổ Nhật ký chung: 2 dòng cân Nợ=Có=15.000.000, đúng `stt_rec` |
| 10 | In UNC | ✅ PASS | 2/2 | HTML có tiêu đề "ỦY NHIỆM CHI" + số tiền bằng chữ đúng ("Mười lăm triệu đồng") |
| 11 | Sao chép (copy) | ✅ PASS | 3/3 | Copy tạo UNC mới với `so_unc` khác, trạng thái draft (bước 14, Case 7) |
| 12 | Dữ liệu trùng | ✅ PASS | 1/1 | Trùng invoice ref → 400, có thông báo rõ UNC nào đã thanh toán trước |
| 13 | Trạng thái giao diện / Empty / Error state | ⬜ N/A | — | Ngoài phạm vi test API — đã có UI thủ công xác nhận ở BK-T01/BANK-UNC đợt trước |

---

## 3. Test đã chạy

### 3.1. `testBankUncWorkflow.js` — kịch bản đầy đủ 16 bước

```
Lệnh:  node src/config/testBankUncWorkflow.js
Kết quả: PASS (toàn bộ 16 bước, exit code 0)
```

Tóm tắt: tạo nháp (Nợ 33111 / Có 11212) → chặn trùng hóa đơn → chặn TK Nợ tổng hợp (331) →
chặn ghi sổ khi chưa thanh toán → submit→approve→send→paid → chặn sửa sau khi hết Nháp →
ghi sổ qua Posting Engine (event `UNC_PAID`, `ma_ct` `UN1`) → xác nhận bút toán trong Sổ Nhật ký
chung cân Nợ/Có 15.000.000đ → trạng thái `posted` + `acc_event_id` → in UNC (HTML, số tiền bằng
chữ đúng) → hủy ghi sổ (bút toán biến mất khỏi NKC) → sao chép thành nháp mới → hủy bản sao chép
→ chặn xóa UNC đã qua Nháp.

### 3.2. `testBankUncWorkflowExtended.js` — 7 case edge case

```
Lệnh:  node src/config/testBankUncWorkflowExtended.js
Kết quả: 24/24 PASS
```

| Case | Mô tả | Assertion | Kết quả |
| --- | --- | --- | --- |
| 1 | Full 6-state lifecycle draft→pending→approved→sent→paid→posted→unpost | 11 | ✅ 11/11 |
| 2 | Chặn post từ draft/pending/approved/sent (4 trạng thái) | 4 | ✅ 4/4 |
| 3 | Hủy từ trạng thái approved | 2 | ✅ 2/2 |
| 4 | Chặn thanh toán trùng hóa đơn | 2 | ✅ 2/2 |
| 5 | Khóa sửa sau khi submit | 1 | ✅ 1/1 |
| 6 | Chặn xóa UNC đã ghi sổ | 1 | ✅ 1/1 |
| 7 | Sao chép UNC tạo bản nháp mới | 3 | ✅ 3/3 |

---

## 4. Lỗi phát hiện trong quá trình nghiệm thu

Không phát hiện lỗi mới. Cả hai file test đã tồn tại từ trước (BK-T04 extended tạo ngày 2026-07-06
trong đợt thực hiện `09-fix-completion-plan.md`) và đã PASS khi đó; lần chạy lại này (2026-07-06,
đợt lập biên bản) xác nhận kết quả không đổi (không có regression).

---

## 5. Danh sách file liên quan

| File | Hành động |
| --- | --- |
| `src/config/testBankUncWorkflow.js` | Đã có từ trước (đợt BANK-UNC) — không sửa |
| `src/config/testBankUncWorkflowExtended.js` | Đã có từ trước (đợt 09-fix-completion-plan) — không sửa |
| `package.json` | Đã có cả 2 file trong `npm test` từ trước — không sửa |
| `docs/project-audit/acceptance/BK-T04.md` | **Tạo mới** — biên bản này |
| `docs/project-audit/ACTIVE-BACKLOG.md` | Cập nhật — đóng ticket BK-T04 |
| `docs/project-audit/CHECKPOINT.md` | Cập nhật — thêm mục checkpoint |

---

## 6. Kết luận

> [!IMPORTANT]
> **BK-T04 đạt toàn bộ tiêu chí nghiệm thu áp dụng.**
>
> - Tổng test: 16 bước lifecycle (PASS toàn bộ) + 24/24 case edge case = **PASS, không có lỗi**
> - Vòng đời 6 trạng thái, hủy, ghi sổ/hủy ghi sổ, validation, Posting Engine, in ấn, sao chép đều
>   đã được kiểm chứng bằng API thật (không mock), dùng tài khoản `admin`.
> - Không phát hiện regression so với lần chạy trước.

**Trạng thái: ✅ DONE.**
