# Quyết định: Chuyển căn cứ pháp lý báo cáo từ TT200 sang TT99/2025, kiến trúc IFRS-ready

- **Ngày:** 2026-07-04
- **Người quyết định:** Người phụ trách dự án (theo chỉ đạo trực tiếp + tài liệu IFRS.docx)
- **Trạng thái:** Đã chốt chủ trương; chờ cung cấp phụ lục TT99 để triển khai biểu mẫu

## Hiện trạng

- Hệ thống vừa hoàn thành bộ báo cáo B01/B02 theo TT200 (engine đọc mẫu `GLTCB2004/GLTCC2004`
  từ `dmmaubcct`, kiểm chứng khớp số liệu chính thức).
- TT99/2025/TT-BTC thay thế TT200 từ 01/01/2026 → BCTC năm tài chính 2026 trở đi phải theo TT99.
- Database không có mẫu TT99 (đã kiểm chứng `Dmmaubc`); repo chưa có văn bản TT99.

## Phương án chọn

- Giữ engine + mẫu TT200 cho báo cáo các kỳ **đến hết 2025** (đúng nguyên tắc giữ phiên bản cũ).
- Xây lớp **phiên bản chế độ kế toán** (framework + template version + ngày hiệu lực);
  kỳ từ 2026 dùng bộ mẫu TT99 (dựng sau khi có Phụ lục IV).
- Kiến trúc mới theo tài liệu IFRS.docx: posting engine tập trung, chiều phân tích,
  đa sổ (pháp định/quản trị/điều chỉnh), IFRS-ready — triển khai theo giai đoạn
  (chi tiết tại `docs/architecture/2026-07-04_ra_soat_du_an_theo_tt99_ifrs.md`).

## Lý do

- Bắt buộc pháp lý từ 01/01/2026; tài liệu thiết kế của doanh nghiệp yêu cầu không viết cứng
  biểu mẫu/tài khoản/quy tắc thuế, quản lý theo phiên bản và ngày hiệu lực.

## Ảnh hưởng

- Engine TT200 vừa xây KHÔNG bỏ đi — trở thành một phiên bản framework (TT200/2014,
  hiệu lực đến 31/12/2025).
- Lộ trình Hướng B (ERP dệt-may) được gộp vào lộ trình 4 giai đoạn của IFRS.docx;
  giai đoạn Blueprint là bắt buộc trước khi code phân hệ lớn.
- Cần schema mới cho core kế toán (được duyệt riêng bằng migration trên MinERP_DEV).

## Rollback

- Các kỳ ≤2025 luôn in được theo TT200 nhờ giữ phiên bản mẫu cũ; việc bổ sung lớp phiên bản
  không thay đổi dữ liệu gốc.
