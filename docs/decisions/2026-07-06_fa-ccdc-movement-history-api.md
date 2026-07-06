# Quyết định: API đọc lịch sử điều chuyển/thanh lý/nhập đầu kỳ cho TSCĐ & CCDC

> **Ngày đề xuất:** 2026-07-06
> **Người đề xuất:** Rà soát kiến trúc navigation (phiên làm việc sửa menu/route/view TSCĐ+CCDC)
> **Trạng thái:** ✅ ĐÃ DUYỆT VÀ TRIỂN KHAI (2026-07-06) — xem
> `docs/project-audit/acceptance/FA-CCDC-MOVEMENT-HISTORY-API.md` để có biên bản nghiệm thu đầy đủ.
> Đã chọn **Phương án B** cho mục 2 (route riêng, không nới quyền route audit-log chung — tránh rủi ro
> lộ dữ liệu audit log của bảng khác cho user chỉ có `assets.view`).

---

## Hiện trạng

Khi tách 7 màn hình TSCĐ + 8 màn hình CCDC thành route/mode riêng biệt (xem `docs/project-audit/acceptance/FIXED-ASSETS-NAVIGATION.md`), 3 màn hình mỗi phân hệ (**Nhập số dư đầu kỳ**, **Điều chuyển/Tạm dừng**, **Thanh lý**) chỉ có thể hiển thị "hành động" (modal nhập Excel / modal ghi nghiệp vụ) vì **chưa có API đọc lại** dữ liệu đã ghi. Cụ thể:

- **Điều chuyển/Tạm dừng, Thanh lý**: mọi nghiệp vụ (`TRANSFER`/`SUSPEND`/`RESUME`/`DISPOSAL`/`LOST`) đã được ghi đầy đủ vào bảng **`fa_movements`** và **`tool_movements`** (migration `004_fa_tool_up.sql`, cột: `mv_type`, `mv_date`, `from_dept`/`to_dept`, `reason`, `disposal_proceeds`, `requested_by`, `approved_by`, `created_at`...) — **dữ liệu đã có sẵn**, chỉ thiếu 1 API GET để đọc lại.
- **Nhập số dư đầu kỳ**: mỗi lần import đều ghi 1 dòng vào bảng **`audit_logs`** đã có sẵn (qua `logAudit(username, 'IMPORT', 'fa_assets'|'tool_items', 'batch:N', ...)` trong `assetController.js`) — cũng đã có dữ liệu, chỉ thiếu cách lọc/hiển thị theo entity này ở đúng quyền của người dùng TSCĐ/CCDC (hiện `GET /api/v1/reports/audit-logs` yêu cầu `admin.view`, không phải `assets.view`).

**Vì sao không tự code luôn:** theo yêu cầu của người phụ trách dự án, mọi thay đổi thêm route/API mới phải trình bày trước và chờ duyệt, kể cả khi không đổi schema.

## Phương án đề xuất

### 1. API đọc lịch sử điều chuyển/thanh lý (không cần migration — bảng đã tồn tại)

```
GET /api/v1/fa/assets/:id/movements     — permission: assets.view
GET /api/v1/tools/:id/movements         — permission: assets.view
```

Trả về `SELECT * FROM fa_movements WHERE asset_id = @id ORDER BY mv_date DESC, id DESC` (tương tự cho `tool_movements`). Dùng cho màn "Điều chuyển/Tạm dừng" (lọc `mv_type IN ('TRANSFER','SUSPEND','RESUME')`) và "Thanh lý" (lọc `mv_type = 'DISPOSAL'`), CCDC thêm "Báo hỏng, mất" (lọc `mv_type = 'LOST'`).

Có thể làm rộng hơn (không bắt buộc): `GET /api/v1/fa/movements?period=&branch=&mv_type=` để xem theo kỳ/đơn vị thay vì phải chọn từng tài sản.

### 2. Hiển thị lịch sử nhập đầu kỳ (không cần bảng mới — tái dùng `audit_logs`)

Phương án A (khuyến nghị — ít thay đổi nhất): nới quyền route đã có sẵn để nhận thêm `assets.view`:

```
GET /api/v1/reports/audit-logs  — hiện chỉ admin.view → thêm assets.view khi query có table_name IN ('fa_assets','tool_items')
```

Phương án B: thêm route mới hẹp phạm vi hơn, không đụng route audit-log hiện có:

```
GET /api/v1/fa/assets/import-history    — permission: assets.view
GET /api/v1/tools/import-history        — permission: assets.view
```

(cùng là `SELECT ... FROM audit_logs WHERE table_name = 'fa_assets' AND action = 'IMPORT'`)

## Lý do

- Không cần `ALTER`/`CREATE TABLE` — dữ liệu cần thiết đã được ghi từ trước (qua `createMovement`/`logAudit`), chỉ thiếu chiều đọc.
- Rủi ro thấp hơn nhiều so với thay đổi schema: chỉ thêm route GET + 1-2 câu SELECT.
- Hoàn thiện đúng những gì `docs/project-audit/NAVIGATION-MATRIX.md` và acceptance doc TSCĐ/CCDC đã ghi nhận là "partial" (thiếu phần lịch sử).

## Ảnh hưởng

- **Dữ liệu:** không đổi — chỉ đọc (SELECT), không ghi.
- **Source code:** thêm hàm trong `fixedAssetService.js`/`toolService.js` (đọc `fa_movements`/`tool_movements`), thêm controller export, thêm route trong `server.js`. Nếu chọn Phương án A cho lịch sử import: sửa 1 dòng `requirePermission` trong `server.js` (route `/api/v1/reports/audit-logs`) để chấp nhận `assets.view` HOẶC `admin.view`.
- **Frontend:** `public/app.js` — 2 mode `opening-balances` và `transfer-suspension`/`disposal`/`broken-lost` trong `renderSubledgerView`/`loadFaView`/`loadCcdcView` sẽ gọi thêm API này để hiển thị bảng lịch sử thay vì chỉ hiện danh sách + nút hành động.

## Phương án rollback

Vì không có migration, rollback chỉ là gỡ route mới (server.js) và phần gọi API tương ứng ở frontend — không có bước khôi phục dữ liệu vì không có thay đổi dữ liệu.

## Script kiểm tra trước/sau

Không áp dụng (không có thay đổi dữ liệu). Sau khi triển khai: thêm test `src/config/testFaMovementHistory.js` gọi API mới và so khớp số dòng với `SELECT COUNT(*) FROM fa_movements WHERE asset_id = ...` thực tế.

## Việc đã làm (2026-07-06)

1. ✅ Thêm 4 route GET: `fa/assets/:id/movements`, `fa/assets/import-history`, `tools/:id/movements`, `tools/import-history` — không migration, không đổi quyền route khác.
2. ✅ Chọn Phương án B cho lịch sử nhập đầu kỳ.
3. ✅ Cập nhật `FEATURE_REGISTRY`: `fa-opening`, `fa-transfer`, `tool-opening`, `tool-transfer`, `tool-broken` → `'done'`. **`fa-disposal`/`tool-disposal` vẫn `'partial'`** — phát hiện phụ khi triển khai: modal Thanh lý chưa có ô nhập "giá bán"/"chi phí thanh lý" dù `fa_movements.disposal_proceeds`/`disposal_cost` (và tương đương CCDC) đã có sẵn trong schema — ghi ticket `NAV-T06` (`ACTIVE-BACKLOG.md`), không tự thêm trường mới ngoài phạm vi đề xuất API đọc đã duyệt ở đây.
4. ✅ Cập nhật `docs/project-audit/acceptance/FIXED-ASSETS-NAVIGATION.md`, `NAVIGATION-MATRIX.md`, `CHECKPOINT.md`.
5. ✅ Test: `src/config/testMovementHistoryApi.js` (32/32 PASS, đối chiếu đúng số dòng thật trong `MinERP_DEV`: 6 `fa_movements`, 2 `tool_movements`) + Playwright thật (9/9 PASS, 0 console error) + `npm test` toàn bộ 17 bộ PASS.
