# 12.1. Báo cáo Tổng quan Cơ sở dữ liệu MiniERP

Hệ thống cơ sở dữ liệu hiện tại của MiniERP là một hệ thống kế toán - tài chính độc lập chạy trên Microsoft SQL Server. Dưới đây là các thông số tổng quan chi tiết được khảo sát trực tiếp từ database.

## 1. Thông tin Máy chủ & Phiên bản

- **Loại cơ sở dữ liệu:** Microsoft SQL Server
- **Phiên bản chi tiết:** Microsoft SQL Server 2016 (SP3-GDR) (KB5084821) - 13.0.6485.1 (X64) Web Edition (64-bit)
- **Hệ điều hành chạy máy chủ:** Windows 10 Pro 10.0 <X64> (Build 26200)
- **Tên cơ sở dữ liệu:** `MiniERP` (Tên file logic: `SIM` và `SIM_log`)

## 2. Dung lượng & Tệp tin vật lý

- **Tệp dữ liệu chính (.mdf):** `F:\MiniERP\Database\MiniERP.mdf` - **1,023 MB**
- **Tệp nhật ký giao dịch (.ldf):** `F:\MiniERP\Database\MiniERP_log.ldf` - **21 MB**
- **Tổng dung lượng vật lý:** **1,044 MB** (~1.02 GB)

## 3. Thống kê Số lượng Đối tượng cơ sở dữ liệu

| Loại đối tượng | Số lượng thực tế | Ghi chú |
| :--- | :--- | :--- |
| **Bảng (Table)** | 754 | Bao gồm danh mục, bảng chứng từ, bảng tạm và bảng lưu vết. |
| **Bảng có dữ liệu (>0 dòng)** | 247 | Chỉ có khoảng 32.7% số bảng trong hệ thống thực sự chứa dữ liệu. |
| **View (Khung nhìn)** | 665 | Phục vụ kết xuất báo cáo và truy xuất dữ liệu tổng hợp. |
| **Stored Procedure** | 1500 | Chứa toàn bộ logic xử lý nghiệp vụ, kiểm tra hợp lệ và ghi sổ (posting). |
| **Function (Hàm)** | 56 | Các hàm tính toán số dư, định dạng chuỗi và xử lý ngày tháng. |
| **Trigger (Bộ kích hoạt)** | 14 | Chủ yếu dùng để sao lưu lịch sử thay đổi (như `trg_delete_ct00`) hoặc cấu hình hệ thống. |
| **Khóa ngoại (Foreign Key)** | 0 | **Không khai báo bất kỳ khóa ngoại vật lý nào** ở mức database. |
| **Index (Chỉ mục)** | 1351 | Hầu hết là chỉ mục không độc lập (Non-Unique, Non-Clustered) tạo tự động theo trường khóa. |

## 4. Top 10 Bảng lớn nhất theo số lượng bản ghi

| STT | Tên bảng | Số lượng bản ghi | Mục đích/Loại dữ liệu |
| :--- | :--- | :--- | :--- |
| 1 | `ct00history` | 513,932 | Lịch sử xóa/ghi sổ chứng từ (General Ledger Audit History) |
| 2 | `dmqssoct` | 70,975 | Nhật ký cấp số chứng từ (Document Serial Number Tracker) |
| 3 | `advFilter3` | 54,380 | Cấu hình bộ lọc nâng cao (Advanced Filters Metadata) |
| 4 | `ct00` | 54,138 | **Sổ cái chi tiết** (General Ledger Detail Posting - Bảng giao dịch chính) |
| 5 | `x_ct11` | 35,418 | Lưu trữ lịch sử chi tiết phiếu kế toán (`PK1`) đã xóa/sửa |
| 6 | `ct11` | 31,262 | Chi tiết phiếu kế toán hiện tại (`PK1` Detail) |
| 7 | `dmuserqs` | 17,973 | Cấu hình phân quyền quyển chứng từ cho người dùng |
| 8 | `TT200TmCt00Tmp` | 15,825 | Bảng tạm phục vụ tổng hợp báo cáo theo Thông tư 200 |
| 9 | `cthhd` | 13,451 | Sổ theo dõi sử dụng và hủy hóa đơn (Invoice Tracking) |
| 10 | `ctnkc` | 13,052 | Sổ nhật ký chung chi tiết (General Journal Line Index) |

## 5. Các bảng nghiệp vụ được sử dụng nhiều nhất (Active Tables)

Hệ thống MiniERP hiện tại tập trung nghiệp vụ chính vào **Thu/Chi Tiền mặt, Tiền gửi Ngân hàng và Ghi sổ Tổng hợp (General Ledger)**. Dưới đây là các bảng phát sinh dữ liệu lớn nhất theo phân hệ:

1. **Phân hệ Sổ cái (General Ledger):**
   - Bảng chính: `ct00` (54,138 dòng) và `ct00history` (513,932 dòng).
2. **Phân hệ Phiếu kế toán (Journal Voucher - PK1):**
   - Bảng chính: `ph11` (8,911 đầu chứng từ) và `ct11` (31,262 chi tiết hạch toán).
3. **Phân hệ Ngân hàng (Bank Receipts & Payments - BC1, BN1):**
   - Giấy báo nợ/Chi ngân hàng: `ph56` (3,806 đầu chứng từ) và `ct56` (4,271 dòng chi tiết).
   - Giấy báo có/Thu ngân hàng: `ph51` (937 đầu chứng từ) và `ct51` (939 dòng chi tiết).
4. **Phân hệ Tiền mặt (Cash Receipts & Payments - PT1, PC1):**
   - Phiếu chi tiền mặt: `ph46` (398 đầu chứng từ) và `ct46` (398 dòng chi tiết).
   - Phiếu thu tiền mặt: `ph41` (9 đầu chứng từ) và `ct41` (9 dòng chi tiết).
5. **Danh mục từ điển chính (Master Data):**
   - Danh mục khách hàng/nhà cung cấp: `dmkh` (1,948 đối tượng).
   - Hệ thống tài khoản kế toán: `dmtk` (626 tài khoản).
   - Danh mục loại nhập xuất: `dmnx` (492 mã loại).
