# Quyết định: Chọn hướng phát triển ERP vận hành dệt-may (Hướng B)

- **Ngày quyết định:** 2026-07-03
- **Người quyết định:** Người phụ trách dự án (Business Owner)
- **Trạng thái:** Đã chốt

## 1. Hiện trạng

Khảo sát trực tiếp database `MinERP` (SQL Server, localhost) ngày 2026-07-03 cho thấy:

- 750 bảng, 665 view, 1.499 stored procedure, 0 khóa ngoại vật lý; 502/750 bảng trống.
- Dữ liệu tài chính - kế toán đầy đủ 4 năm (2023 → 2026): sổ cái `ct00` 329.426 dòng,
  phiếu kế toán `ph11` 41.017 chứng từ, ngân hàng `ph51`/`ph56` ~22.000 chứng từ,
  sổ theo dõi hóa đơn `cthhd` 60.611 dòng.
- Hạch toán đa đơn vị: `ma_dvcs` gồm `CTY`, `CN01`, `CN02`, `CN03`.
- Toàn bộ phân hệ vận hành trống: mua hàng (`ph71`=0), bán hàng (`ph81`=0),
  xuất kho (`ph84`=0), lệnh sản xuất (`lsxph`=0), tài sản (`dmts`=0);
  danh mục vật tư `dmvt` chỉ có 1 bản ghi test, kho `dmkho` chỉ có 1 kho mặc định.
- Kết luận: doanh nghiệp dệt-may chỉ dùng hệ thống cũ cho kế toán; toàn bộ nghiệp vụ
  kho, sản xuất, đơn hàng đang quản lý ngoài hệ thống (Excel / công cụ khác).

Hệ thống web đã xây (Node.js/Express + SQL Server) hiện hoàn thành phần lõi kế toán:
auth/RBAC, chứng từ PK1/PT1/PC1/BC1/BN1, ghi sổ kép, báo cáo cân đối - sổ quỹ - nhật ký chung.

## 2. Các phương án đã cân nhắc

- **Hướng A:** Chỉ hoàn thiện web kế toán trên MinERP (nhanh, nhưng không giải quyết
  vấn đề vận hành của doanh nghiệp dệt-may).
- **Hướng B (được chọn):** Xây ERP vận hành dệt-may — khảo sát nghiệp vụ thực tế,
  thiết kế master data ngành may, xây các phân hệ kho NPL, sản xuất, thành phẩm,
  bán hàng, giá thành; phần kế toán đã xây làm lõi tài chính nhận bút toán.
- **Hướng C:** Kết hợp A trước, B sau.

## 3. Lý do chọn Hướng B

- Vấn đề thực của doanh nghiệp nằm ở vận hành (NPL, định mức, tiến độ sản xuất,
  giá thành theo mã hàng), không nằm ở phần kế toán vốn đã có công cụ.
- Database xác nhận không có gì để kế thừa về vận hành → cần thiết kế mới,
  và thiết kế mới phải xuất phát từ khảo sát nghiệp vụ, không phải từ bảng trống của DB cũ.

## 4. Ảnh hưởng

- Dự án chuyển từ "web hóa phần mềm kế toán" thành "ERP vận hành dệt-may" — phạm vi lớn hơn đáng kể.
- Bổ sung giai đoạn bắt buộc: **Khảo sát nghiệp vụ vận hành** (trước khi thiết kế module).
- Master data mới (mã hàng, size, màu, BOM, PO, kho) sẽ được thiết kế mới,
  không tái sử dụng cấu trúc bảng trống của hệ thống cũ.
- Phần kế toán đã xây giữ nguyên vai trò, sau này nhận bút toán tự động từ các phân hệ vận hành.
- CLAUDE.md và tài liệu khảo sát cần cập nhật theo database `MinERP` và phạm vi mới.

## 5. Phương án rollback

- Các phân hệ vận hành được thiết kế thành schema/module tách biệt với phần kế toán;
  nếu dừng Hướng B, phần kế toán vẫn hoạt động độc lập như hiện tại (quay về Hướng A).
- Mọi thay đổi schema chỉ thực hiện trên database development (`MinERP_DEV`)
  qua migration có script rollback.
