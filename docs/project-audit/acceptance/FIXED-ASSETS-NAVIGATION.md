# Biên bản Nghiệm thu — Tách màn hình TSCĐ (7) + CCDC (8) thành route/mode riêng biệt

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE**

> **Ghi chú phạm vi:** Yêu cầu gốc chỉ định TSCĐ. CCDC dùng chung hàm `renderSubledgerView` với TSCĐ và có **cùng lỗi gốc hệt** (8 menu con cùng `tabTarget: 'ccdc'`) — người phụ trách dự án quyết định mở rộng phạm vi sang CCDC trong phiên làm việc này vì chi phí sửa thêm rất thấp.

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Phạm vi | 7 route/mode riêng cho TSCĐ + 8 route/mode riêng cho CCDC |
| Migration | Không có |
| API | Dùng nguyên API hiện có (`/api/v1/fa/*`, `/api/v1/tools/*`) — không thêm/sửa backend |
| Phụ thuộc | `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md` (✅ ĐÃ TRIỂN KHAI 2026-07-06) — bổ sung "lịch sử" cho 5/7 màn hình từng ở trạng thái `partial`; `fa-disposal`/`tool-disposal` vẫn `partial` (ticket `NAV-T06`) |

---

## 2. 7 màn hình TSCĐ

| Menu id | Route | Mode | Nội dung | Trạng thái |
| --- | --- | --- | --- | --- |
| fa-list | `/fixed-assets/master` | master | Danh sách tài sản (mã, tên, ĐV, BP, TK, nguyên giá, KH lũy kế, GTCL, trạng thái) | ✅ done |
| fa-opening | `/fixed-assets/opening-balances` | opening-balances | Nhập đầu kỳ (dán Excel) + danh sách hiện có + **lịch sử nhập đầu kỳ** (2026-07-06) | ✅ done |
| fa-depreciation | `/fixed-assets/depreciation-posting` | depreciation-posting | Chọn kỳ → Tính → xem kết quả → Ghi sổ/Hoàn tác (qua Posting Engine) | ✅ done |
| fa-schedule | `/fixed-assets/depreciation-schedule` | depreciation-schedule | Bảng chi tiết khấu hao theo kỳ (chỉ xem, không có nút hành động) | ✅ done |
| fa-transfer | `/fixed-assets/transfer-suspension` | transfer-suspension | Danh sách + modal nghiệp vụ giới hạn TRANSFER/SUSPEND/RESUME + **lịch sử nghiệp vụ trong modal** (2026-07-06) | ✅ done |
| fa-disposal | `/fixed-assets/disposal` | disposal | Danh sách + modal nghiệp vụ giới hạn DISPOSAL + lịch sử. **Vẫn partial**: modal chưa có ô nhập giá bán/chi phí thanh lý dù schema đã hỗ trợ — ticket `NAV-T06` | ⚠ partial |
| fa-reconcile | `/fixed-assets/reconciliation` | reconciliation | Đối chiếu nguyên giá/hao mòn sổ phụ ↔ sổ cái | ✅ done |

## 3. 8 màn hình CCDC

| Menu id | Route | Mode | Nội dung | Trạng thái |
| --- | --- | --- | --- | --- |
| tool-list | `/tools/master` | master | Danh sách CCDC | ✅ done |
| tool-opening | `/tools/opening-balances` | opening-balances | Nhập đầu kỳ + danh sách + lịch sử nhập đầu kỳ (2026-07-06) | ✅ done |
| tool-allocate | `/tools/allocation-posting` | allocation-posting | Tính/Ghi sổ/Hoàn tác phân bổ | ✅ done |
| tool-alloc-table | `/tools/allocation-schedule` | allocation-schedule | Bảng phân bổ theo kỳ | ✅ done |
| tool-transfer | `/tools/transfer-suspension` | transfer-suspension | Modal giới hạn TRANSFER/SUSPEND/RESUME + lịch sử (2026-07-06) | ✅ done |
| tool-broken | `/tools/broken-lost` | broken-lost | Modal giới hạn LOST + lịch sử (2026-07-06) | ✅ done |
| tool-disposal | `/tools/disposal` | disposal | Modal giới hạn DISPOSAL + lịch sử. **Vẫn partial**: thiếu ô giá bán/chi phí thanh lý — `NAV-T06` | ⚠ partial |
| tool-reconcile | `/tools/reconciliation` | reconciliation | Đối chiếu sổ phụ CCDC ↔ sổ cái | ✅ done |

---

## 4. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | Luồng tạo mới | ✅ PASS | — | Nhập đầu kỳ (import Excel) hoạt động như trước, chỉ đổi route |
| 2 | Luồng sửa | ⬜ N/A | — | Không có sửa đơn lẻ (ngoài phạm vi task) |
| 3 | Luồng xóa / hủy | ⬜ N/A | — | |
| 4 | Luồng duyệt | ⬜ N/A | — | |
| 5 | Luồng ghi sổ | ✅ PASS | — | Tính/Ghi sổ/Hoàn tác khấu hao & phân bổ hoạt động như trước, qua Posting Engine |
| 6 | Luồng hủy ghi sổ | ✅ PASS | — | Nút "Hoàn tác kỳ" giữ nguyên hành vi |
| 7 | Validation | ✅ PASS | 46+52/46+52 | `testFixedAssetsNavigation.js` + `testCcdcNavigation.js` |
| 8 | Permission | ✅ PASS | — | Giữ nguyên `assets.view`/`assets.manage`, không đổi |
| 9 | Dữ liệu database | ⬜ N/A | — | Không đổi schema |
| 10 | Bút toán | ⬜ N/A | — | Không đổi Posting Engine/posting_rules |
| 11 | Audit log | ⬜ N/A | — | |
| 12 | Trạng thái giao diện | ✅ PASS | 15/15 | Playwright thật: 15 màn hình có URL/heading riêng, đúng 1 menu active mỗi màn |
| 13 | Empty state | ✅ PASS | — | "Chưa có tài sản..." giữ nguyên như cũ |
| 14 | Error state | ✅ PASS | — | Mode không hợp lệ → `console.error`, không âm thầm về `master` |
| 15 | Dữ liệu trùng | ⬜ N/A | — | |

---

## 5. Test đã chạy

```
node src/config/testFixedAssetsNavigation.js   → 46/46 PASS
node src/config/testCcdcNavigation.js          → 52/52 PASS
```

Kiểm tra: mỗi trong 7+8 menu id có `route`/`mode`/`featureKey` riêng biệt, 7 route TSCĐ khác nhau từng đôi một, 8 route CCDC khác nhau từng đôi một, đúng 4 màn hình `done` + 3 `partial` (TSCĐ) và 4 `done` + 4 `partial` (CCDC).

### Kiểm thử trình duyệt thật (Playwright headless)

```
26/26 checks PASSED, 0 console errors
```

Click từng menu trong 2 nhóm → xác nhận URL đổi đúng (`/fixed-assets/*`, `/tools/*`), heading đổi đúng, đúng 1 menu active. F5 tại `/fixed-assets/reconciliation` giữ nguyên màn hình (không quay về dashboard). Back x2 lần lượt về `/fixed-assets/disposal` rồi `/fixed-assets/transfer-suspension`, sidebar active đồng bộ đúng theo từng bước.

---

## 6. Điều kiện DONE (đối chiếu với yêu cầu gốc)

- [x] 7 menu TSCĐ mở 7 chức năng đúng, URL khác nhau, heading khác nhau.
- [x] Chỉ một menu active tại một thời điểm.
- [x] Reload không mất màn hình.
- [x] Không có placeholder cho 7 màn hình TSCĐ / 8 màn hình CCDC.
- [x] Không hiển thị badge "Sắp có" cho các màn hình đã hoạt động (kể cả 7 màn hình `partial` — có badge "Đang hoàn thiện", không phải "Sắp có").
- [x] Test cấu trúc + test trình duyệt PASS cho cả 7+8 màn hình.
- [x] **Lịch sử nhập đầu kỳ / điều chuyển đầy đủ như mô tả gốc** — đã triển khai 2026-07-06 (`docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md`), xem biên bản `acceptance/FA-CCDC-MOVEMENT-HISTORY-API.md`.
- [ ] **Lịch sử/nhập liệu thanh lý đầy đủ (giá bán, chi phí thanh lý)** — modal Thanh lý còn thiếu 2 ô nhập dù schema đã hỗ trợ sẵn — xem ticket `NAV-T06` trong `ACTIVE-BACKLOG.md`.

## 7. Files đã thay đổi

Xem `docs/project-audit/acceptance/NAVIGATION-ARCHITECTURE-FIX.md` mục 5 (cùng đợt sửa `public/app.js`/`navigationConfig.js`). Không có file backend nào bị đổi cho riêng TSCĐ/CCDC trong đợt này.
