# Database Safety Rules

## Database gốc

Database MinERP hiện tại là nguồn dữ liệu khảo sát.
(Lưu ý: trên server còn cặp database tên gần giống `MiniERP`/`MiniERP_DEV` — bản cũ, không sử dụng.)
Trong giai đoạn audit chỉ được sử dụng truy vấn đọc:

- SELECT
- Metadata queries
- Execution plan khi cần

Không được sử dụng:

- INSERT
- UPDATE
- DELETE
- MERGE
- TRUNCATE
- DROP
- ALTER
- CREATE trên database gốc
- Migration
- Seeder
- Reset database

## Trước khi phát triển

- Backup database gốc.
- Tạo MinERP_DEV.
- Xác minh số lượng bảng và bản ghi sau khi sao chép.
- Chỉ trỏ môi trường development vào MinERP_DEV.

## Khi đề xuất thay đổi schema

Phải cung cấp:

- Hiện trạng.
- Lý do thay đổi.
- Migration.
- Rollback.
- Script kiểm tra trước và sau.
- Ảnh hưởng đến dữ liệu cũ.
- Ảnh hưởng đến source code.
