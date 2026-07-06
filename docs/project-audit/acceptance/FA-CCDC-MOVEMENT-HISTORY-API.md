# Biên bản Nghiệm thu — API lịch sử điều chuyển/nhập đầu kỳ TSCĐ & CCDC

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE** (không cần migration — xác nhận bằng khảo sát schema thật)

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
|---|---|
| Phạm vi | Triển khai đề xuất `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md`: 4 API đọc lịch sử cho 7 màn hình TSCĐ + 8 màn hình CCDC còn thiếu (opening-balances, transfer-suspension, disposal, broken-lost) |
| Migration | **Không** — xác nhận bằng truy vấn `INFORMATION_SCHEMA.COLUMNS` trực tiếp trên `MinERP_DEV` trước khi code |
| Quyền được cấp | Người phụ trách dự án cấp quyền sửa/bổ sung database có điều kiện cho đúng ticket này (migration bắt buộc nếu cần, bảo vệ dữ liệu hiện hữu, không phá hủy ngoài phê duyệt riêng) — thực tế không cần dùng đến quyền ALTER/CREATE vì bảng đã đủ |

---

## 2. Xác minh trước khi sửa (mục 1 của quy tắc DB)

**Schema sai/thiếu ở đâu:** Không sai — chỉ thiếu API đọc. Đã khảo sát trực tiếp `MinERP_DEV` (không suy diễn từ migration file):

```
fa_movements   (18 cột, 6 dòng dữ liệu thật)
tool_movements (16 cột, 2 dòng dữ liệu thật)
audit_logs     (9 cột, có dữ liệu IMPORT thật cho fa_assets/tool_items)
```

Tất cả cột cần thiết (`mv_type`, `mv_date`, `reason`, `disposal_proceeds`, `disposal_cost`, `requested_by`, `created_at`, `user_id`, `new_values`...) đã tồn tại và có dữ liệu — **không có bảng/cột/index/constraint nào cần thêm**.

**Nghiệp vụ bị ảnh hưởng:** Không — chỉ đọc (SELECT), không đổi luồng ghi (`createMovement`, `dispose`, `writeOff`, `importAssets`, `importTools` giữ nguyên 100%).

**Lý do không chỉ sửa code (frontend-only):** dữ liệu lịch sử nằm ở backend (SQL Server), bắt buộc phải có API đọc mới hiển thị được.

## 3. Schema mới — không có

Không có migration, không có bảng/cột mới. Chỉ thêm code đọc (service method + controller + route).

## 4. API đã thêm

| Route | Method | Permission | Nguồn dữ liệu |
|---|---|---|---|
| `/api/v1/fa/assets/:id/movements` | GET | `assets.view` | `SELECT * FROM fa_movements WHERE asset_id=@id ORDER BY mv_date DESC, id DESC` |
| `/api/v1/fa/assets/import-history` | GET | `assets.view` | `SELECT TOP(100) ... FROM audit_logs WHERE table_name='fa_assets' AND action='IMPORT'` |
| `/api/v1/tools/:id/movements` | GET | `assets.view` | `SELECT * FROM tool_movements WHERE tool_id=@id ORDER BY mv_date DESC, id DESC` |
| `/api/v1/tools/import-history` | GET | `assets.view` | `SELECT TOP(100) ... FROM audit_logs WHERE table_name='tool_items' AND action='IMPORT'` |

Chọn **Phương án B** (route riêng, không nới quyền route `/api/v1/reports/audit-logs` hiện có) — tránh rủi ro: nếu nới quyền route audit-log chung sang `assets.view`, user chỉ có quyền TSCĐ/CCDC có thể xem được audit log của các bảng khác (users, vouchers...) nếu không lọc chặt — route riêng loại bỏ hoàn toàn rủi ro này vì mỗi route hard-code đúng 1 `table_name`.

## 5. Dữ liệu đã sửa/backfill

Không có — chỉ đọc dữ liệu đã tồn tại sẵn, không sửa/backfill bất kỳ dòng nào.

## 6. Số dòng tác động

0 dòng ghi/sửa. Số dòng đọc được xác nhận khớp 100% với khảo sát trực tiếp DB: 6/6 `fa_movements`, 2/2 `tool_movements` (qua test `testMovementHistoryApi.js`, tổng hợp từ tất cả asset/tool hiện có).

## 7. Constraint/Index đã thêm

Không có — không cần vì không có INSERT/UPDATE mới, không có nguy cơ trùng lặp/orphan record.

## 8. Test đã chạy

### 8.1. `testMovementHistoryApi.js` (mới) — 32/32 PASS

```
Lệnh:  node src/config/testMovementHistoryApi.js  (cần server chạy ở :3000)
Kết quả: 32/32 PASS
```

Kiểm tra: permission (401 khi không token), response shape (`success`, mảng, các field bắt buộc), lọc đúng theo `asset_id`/`tool_id` (không lẫn dữ liệu tài sản khác), asset/tool id không tồn tại trả mảng rỗng thay vì lỗi 500, tổng số dòng qua API khớp đúng số dòng thật trong DB.

### 8.2. Kiểm thử trình duyệt thật (Playwright) — 9/9 PASS, 0 console error

Xác nhận: màn "Nhập số dư đầu kỳ" (TSCĐ + CCDC) hiển thị bảng "Lịch sử nhập đầu kỳ" có dữ liệu thật; modal nghiệp vụ (Điều chuyển/Tạm dừng, Thanh lý, Báo hỏng-mất) tải xong lịch sử (không kẹt ở trạng thái "Đang tải"); dropdown loại nghiệp vụ trong modal Thanh lý/Báo hỏng-mất chỉ hiện đúng 1 lựa chọn tương ứng.

### 8.3. Hồi quy — toàn bộ

```
npm test (17 bộ)              → PASS, exit code 0
Playwright FA/CCDC (26 checks) → 26/26 PASS, 0 console error
Playwright NAV-T04 (10 checks) → 10/10 PASS, 0 console error
```

## 9. Rollback đã thử hay chưa

Không áp dụng — không có migration nên không cần thử rollback DB. Rollback code (nếu cần): gỡ 4 route trong `server.js`, 4 hàm controller trong `assetController.js`, 4 hàm service trong `fixedAssetService.js`/`toolService.js`, và phần gọi API tương ứng trong `app.js` — không có bước khôi phục dữ liệu vì không có thay đổi dữ liệu.

## 10. Ảnh hưởng API/UI

- **API:** thêm 4 endpoint GET mới, không đổi/xóa bất kỳ endpoint nào hiện có.
- **UI:** 5 màn hình con TSCĐ/CCDC (opening-balances ×2, transfer-suspension ×2, broken-lost) từ "chỉ có hành động" → "có cả lịch sử". Không đổi hành vi của 10 màn hình còn lại.

## 11. Rủi ro còn lại

- **`fa-disposal`/`tool-disposal` vẫn `partial`** — modal Thanh lý thiếu ô nhập giá bán/chi phí thanh lý dù schema đã hỗ trợ (`disposal_proceeds`/`disposal_cost` luôn `NULL` hiện tại) — ghi ticket `NAV-T06` (P2), không sửa vì ngoài phạm vi đề xuất API đọc đã duyệt.
- `import-history` giới hạn `TOP(100)` dòng gần nhất — nếu về sau có nhu cầu xem lịch sử cũ hơn cần thêm phân trang (chưa cần thiết ở quy mô dữ liệu hiện tại).

## 12. Files đã thay đổi

| File | Thay đổi |
|---|---|
| `src/services/fixedAssetService.js` | Thêm `listMovements()`, `importHistory()` |
| `src/services/toolService.js` | Thêm `listMovements()`, `importHistory()` |
| `src/controllers/assetController.js` | Thêm `assetMovementHistory`, `assetImportHistory`, `toolMovementHistory`, `toolImportHistory` |
| `server.js` | Thêm 4 route GET |
| `public/app.js` | `renderSubledgerView`: hiện lịch sử nhập đầu kỳ (mode `opening-balances`); `openMovementModal`: hiện lịch sử nghiệp vụ lọc theo `allowedTypes`; bỏ `modeNote` "chưa có API" đã lỗi thời |
| `public/navigationConfig.js` | `FEATURE_REGISTRY`: 5 mode `partial`→`done` |
| `src/config/testMovementHistoryApi.js` | **Mới** — 32 test case |
| `src/config/testFixedAssetsNavigation.js`, `testCcdcNavigation.js` | Cập nhật kỳ vọng trạng thái (`done`/`partial` mới) |
| `package.json` | Thêm `testMovementHistoryApi.js` vào script `test` |
