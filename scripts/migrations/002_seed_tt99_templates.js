// Migration 002 (SEED): Bộ mẫu báo cáo TT99/2025 (B01, B02, B03 trực tiếp)
// Nguồn biểu mẫu: F:\MiniERP\TT99\*.docx (trích xuất 2026-07-04)
// Mapping tài khoản: dựa hệ thống TK thực tế của doanh nghiệp (khảo sát cdtk/ct00 2026-07-04)
// Idempotent: xóa & seed lại toàn bộ dữ liệu framework TT99. Rollback: chạy lại script này
// sau khi khôi phục, hoặc DELETE framework TT99.
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV',
  options: { encrypt: false, trustServerCertificate: true }
};
if (process.env.DB_USER) { config.user = process.env.DB_USER; config.password = process.env.DB_PASSWORD; }

// ============ ĐỊNH NGHĨA CHỈ TIÊU ============
// [line_code, line_name, calc_type, {formula|side, tk, per_partner, clamp, bold, detail, prov, note}]
const B01_LINES = [
  ['100', 'A - TÀI SẢN NGẮN HẠN', 'formula', { formula: '110+120+130+140+150+160', bold: 1 }],
  ['110', 'I. Tiền và các khoản tương đương tiền', 'formula', { formula: '111+112', bold: 1 }],
  ['111', '1. Tiền', 'balance', { side: 'debit', tk: '111,112,113' }],
  ['112', '2. Các khoản tương đương tiền', 'balance', { side: 'debit', tk: '12811,12881' }],
  ['120', 'II. Đầu tư tài chính ngắn hạn', 'formula', { formula: '121+122+123+124+125+126', bold: 1 }],
  ['121', '1. Chứng khoán kinh doanh', 'balance', { side: 'debit', tk: '121' }],
  ['122', '2. Dự phòng giảm giá chứng khoán kinh doanh (*)', 'balance', { side: 'debit', tk: '2291' }],
  ['123', '3. Đầu tư nắm giữ đến ngày đáo hạn ngắn hạn', 'balance', { side: 'debit', tk: '12812,12821,12882' }],
  ['124', '4. Dự phòng đầu tư nắm giữ đến ngày đáo hạn ngắn hạn (*)', 'none', {}],
  ['125', '5. Đầu tư ngắn hạn khác', 'none', {}],
  ['126', '6. Dự phòng tổn thất các khoản đầu tư ngắn hạn khác (*)', 'none', {}],
  ['130', 'III. Các khoản phải thu ngắn hạn', 'formula', { formula: '131+132+133+134+135+136+137', bold: 1 }],
  ['131', '1. Phải thu ngắn hạn của khách hàng', 'balance', { side: 'debit', tk: '131', per_partner: 1 }],
  ['132', '2. Trả trước cho người bán ngắn hạn', 'balance', { side: 'debit', tk: '331', per_partner: 1 }],
  ['133', '3. Phải thu nội bộ ngắn hạn', 'balance', { side: 'debit', tk: '1362,1363,1368,336', per_partner: 1 }],
  ['134', '4. Phải thu theo tiến độ hợp đồng xây dựng', 'balance', { side: 'debit', tk: '337', per_partner: 1 }],
  ['135', '5. Phải thu ngắn hạn khác', 'balance', { side: 'debit', tk: '1385,1388,141,338,244,344', per_partner: 1, prov: 1, note: 'Tạm gồm tạm ứng 141, ký quỹ 244, TK ủy thác 131UT/331UT xử lý như công nợ thường - chờ xác nhận' }],
  ['136', '6. Dự phòng phải thu ngắn hạn khó đòi (*)', 'balance', { side: 'debit', tk: '2293' }],
  ['137', '7. Tài sản thiếu chờ xử lý', 'balance', { side: 'debit', tk: '1381', clamp: 1 }],
  ['140', 'IV. Hàng tồn kho', 'formula', { formula: '141+142', bold: 1 }],
  ['141', '1. Hàng tồn kho', 'balance', { side: 'debit', tk: '151,152,153,154,155,156,157,158' }],
  ['142', '2. Dự phòng giảm giá hàng tồn kho (*)', 'balance', { side: 'debit', tk: '2294' }],
  ['150', 'V. Tài sản sinh học ngắn hạn', 'formula', { formula: '151+152+153', bold: 1 }],
  ['151', '1. Súc vật nuôi lấy sản phẩm một lần ngắn hạn', 'none', {}],
  ['152', '2. Cây trồng theo mùa vụ hoặc lấy sản phẩm một lần ngắn hạn', 'none', {}],
  ['153', '3. Dự phòng tổn thất tài sản sinh học ngắn hạn (*)', 'none', {}],
  ['160', 'VI. Tài sản ngắn hạn khác', 'formula', { formula: '161+162+163+164+165', bold: 1 }],
  ['161', '1. Chi phí chờ phân bổ ngắn hạn', 'balance', { side: 'debit', tk: '2421' }],
  ['162', '2. Thuế GTGT được khấu trừ', 'balance', { side: 'debit', tk: '133' }],
  ['163', '3. Thuế và các khoản khác phải thu Nhà nước', 'balance', { side: 'debit', tk: '3331,3332,3333,3334,3335,3336,3337,3338,3339', clamp: 1 }],
  ['164', '4. Giao dịch mua bán lại trái phiếu Chính phủ', 'balance', { side: 'debit', tk: '171', clamp: 1 }],
  ['165', '5. Tài sản ngắn hạn khác', 'none', {}],
  ['200', 'B - TÀI SẢN DÀI HẠN', 'formula', { formula: '210+220+230+240+250+260+270', bold: 1 }],
  ['210', 'I. Các khoản phải thu dài hạn', 'formula', { formula: '211+212+213+214+215+216', bold: 1 }],
  ['211', '1. Phải thu dài hạn của khách hàng', 'none', {}],
  ['212', '2. Trả trước cho người bán dài hạn', 'none', {}],
  ['213', '3. Vốn kinh doanh ở đơn vị trực thuộc', 'balance', { side: 'debit', tk: '1361' }],
  ['214', '4. Phải thu nội bộ dài hạn', 'none', {}],
  ['215', '5. Phải thu dài hạn khác', 'none', {}],
  ['216', '6. Dự phòng phải thu dài hạn khó đòi (*)', 'none', {}],
  ['220', 'II. Tài sản cố định', 'formula', { formula: '221+224+227', bold: 1 }],
  ['221', '1. Tài sản cố định hữu hình', 'formula', { formula: '222+223' }],
  ['222', '- Nguyên giá', 'balance', { side: 'debit', tk: '211' }],
  ['223', '- Giá trị hao mòn lũy kế (*)', 'balance', { side: 'debit', tk: '2141' }],
  ['224', '2. Tài sản cố định thuê tài chính', 'formula', { formula: '225+226' }],
  ['225', '- Nguyên giá', 'balance', { side: 'debit', tk: '212' }],
  ['226', '- Giá trị hao mòn lũy kế (*)', 'balance', { side: 'debit', tk: '2142' }],
  ['227', '3. Tài sản cố định vô hình', 'formula', { formula: '228+229' }],
  ['228', '- Nguyên giá', 'balance', { side: 'debit', tk: '213' }],
  ['229', '- Giá trị hao mòn lũy kế (*)', 'balance', { side: 'debit', tk: '2143' }],
  ['230', 'III. Tài sản sinh học dài hạn', 'formula', { formula: '231+236+237+238', bold: 1 }],
  ['231', '1. Súc vật nuôi cho sản phẩm định kỳ', 'none', {}],
  ['236', '2. Súc vật nuôi lấy sản phẩm một lần dài hạn', 'none', {}],
  ['237', '3. Cây trồng theo mùa vụ hoặc lấy sản phẩm một lần dài hạn', 'none', {}],
  ['238', '4. Dự phòng tổn thất tài sản sinh học dài hạn (*)', 'none', {}],
  ['240', 'IV. Bất động sản đầu tư', 'formula', { formula: '241+242', bold: 1 }],
  ['241', '- Nguyên giá', 'balance', { side: 'debit', tk: '217' }],
  ['242', '- Giá trị hao mòn lũy kế (*)', 'balance', { side: 'debit', tk: '2147' }],
  ['250', 'V. Tài sản dở dang dài hạn', 'formula', { formula: '251+252', bold: 1 }],
  ['251', '1. Chi phí sản xuất, kinh doanh dở dang dài hạn', 'none', {}],
  ['252', '2. Chi phí xây dựng cơ bản dở dang', 'balance', { side: 'debit', tk: '241' }],
  ['260', 'VI. Đầu tư tài chính dài hạn', 'formula', { formula: '261+262+263+264+265+266', bold: 1 }],
  ['261', '1. Đầu tư vào công ty con', 'balance', { side: 'debit', tk: '221' }],
  ['262', '2. Đầu tư vào công ty liên doanh, liên kết', 'balance', { side: 'debit', tk: '222' }],
  ['263', '3. Đầu tư góp vốn vào đơn vị khác', 'balance', { side: 'debit', tk: '2281' }],
  ['264', '4. Dự phòng tổn thất đầu tư vào đơn vị khác dài hạn (*)', 'balance', { side: 'debit', tk: '2292' }],
  ['265', '5. Đầu tư nắm giữ đến ngày đáo hạn dài hạn', 'balance', { side: 'debit', tk: '12813,12823,12883' }],
  ['266', '6. Dự phòng đầu tư nắm giữ đến ngày đáo hạn dài hạn (*)', 'none', {}],
  ['270', 'VII. Tài sản dài hạn khác', 'formula', { formula: '271+272+273+274', bold: 1 }],
  ['271', '1. Chi phí chờ phân bổ dài hạn', 'balance', { side: 'debit', tk: '2422' }],
  ['272', '2. Tài sản thuế thu nhập hoãn lại', 'balance', { side: 'debit', tk: '243' }],
  ['273', '3. Thiết bị, vật tư, phụ tùng thay thế dài hạn', 'none', {}],
  ['274', '4. Tài sản dài hạn khác', 'none', {}],
  ['280', 'TỔNG CỘNG TÀI SẢN (280 = 100 + 200)', 'formula', { formula: '100+200', bold: 1 }],
  ['300', 'C - NỢ PHẢI TRẢ', 'formula', { formula: '310+330', bold: 1 }],
  ['310', 'I. Nợ ngắn hạn', 'formula', { formula: '311+312+313+314+315+316+317+318+319+320+321+322+323+324+325', bold: 1 }],
  ['311', '1. Phải trả người bán ngắn hạn', 'balance', { side: 'credit', tk: '331', per_partner: 1 }],
  ['312', '2. Người mua trả tiền trước ngắn hạn', 'balance', { side: 'credit', tk: '131', per_partner: 1 }],
  ['313', '3. Phải trả cổ tức, lợi nhuận', 'none', { prov: 1, note: 'Chưa xác định TK theo dõi cổ tức phải trả - chờ kế toán xác nhận' }],
  ['314', '4. Thuế và các khoản phải nộp Nhà nước ngắn hạn', 'balance', { side: 'credit', tk: '3331,3332,3333,3334,3335,3336,3337,3338,3339', clamp: 1 }],
  ['315', '5. Phải trả người lao động', 'balance', { side: 'credit', tk: '334' }],
  ['316', '6. Chi phí phải trả ngắn hạn', 'balance', { side: 'credit', tk: '335' }],
  ['317', '7. Phải trả nội bộ ngắn hạn', 'balance', { side: 'credit', tk: '336,1362,1363,1368', per_partner: 1 }],
  ['318', '8. Phải trả theo tiến độ hợp đồng xây dựng ngắn hạn', 'balance', { side: 'credit', tk: '337', per_partner: 1 }],
  ['319', '9. Doanh thu chờ phân bổ ngắn hạn', 'balance', { side: 'credit', tk: '3387' }],
  ['320', '10. Phải trả ngắn hạn khác', 'balance', { side: 'credit', tk: '3381,3382,3383,3384,3385,3386,3388,344,1385,1388,1381,141,244', per_partner: 1 }],
  ['321', '11. Vay và nợ thuê tài chính ngắn hạn', 'balance', { side: 'credit', tk: '341', prov: 1, note: 'Tạm phân loại toàn bộ vay (341x) là ngắn hạn - chờ kế toán xác nhận kỳ hạn từng khoản' }],
  ['322', '12. Dự phòng phải trả ngắn hạn', 'balance', { side: 'credit', tk: '352' }],
  ['323', '13. Quỹ khen thưởng, phúc lợi', 'balance', { side: 'credit', tk: '353' }],
  ['324', '14. Quỹ bình ổn giá', 'balance', { side: 'credit', tk: '357' }],
  ['325', '15. Giao dịch mua bán lại trái phiếu Chính phủ', 'balance', { side: 'credit', tk: '171', clamp: 1 }],
  ['330', 'II. Nợ dài hạn', 'formula', { formula: '331+332+333+334+335+336+337+338+339+340+341+342+343+344', bold: 1 }],
  ['331', '1. Phải trả người bán dài hạn', 'none', {}],
  ['332', '2. Người mua trả tiền trước dài hạn', 'none', {}],
  ['333', '3. Thuế và các khoản phải nộp Nhà nước dài hạn', 'none', {}],
  ['334', '4. Chi phí phải trả dài hạn', 'none', {}],
  ['335', '5. Phải trả nội bộ về vốn kinh doanh', 'none', {}],
  ['336', '6. Phải trả nội bộ dài hạn', 'none', {}],
  ['337', '7. Doanh thu chờ phân bổ dài hạn', 'none', {}],
  ['338', '8. Phải trả dài hạn khác', 'none', {}],
  ['339', '9. Vay và nợ thuê tài chính dài hạn', 'none', { prov: 1, note: 'Sẽ nhận phần vay dài hạn sau khi kế toán phân loại 341x' }],
  ['340', '10. Trái phiếu chuyển đổi', 'none', {}],
  ['341', '11. Cổ phiếu ưu đãi', 'none', {}],
  ['342', '12. Thuế thu nhập hoãn lại phải trả', 'balance', { side: 'credit', tk: '347' }],
  ['343', '13. Dự phòng phải trả dài hạn', 'none', {}],
  ['344', '14. Quỹ phát triển khoa học và công nghệ', 'balance', { side: 'credit', tk: '356' }],
  ['400', 'D - VỐN CHỦ SỞ HỮU', 'formula', { formula: '411+412+413+414+415+416+417+418+419+420', bold: 1 }],
  ['411', '1. Vốn góp của chủ sở hữu', 'balance', { side: 'credit', tk: '4111' }],
  ['411a', '- Cổ phiếu phổ thông có quyền biểu quyết', 'none', { detail: 1 }],
  ['411b', '- Cổ phiếu ưu đãi', 'none', { detail: 1 }],
  ['412', '2. Thặng dư vốn', 'balance', { side: 'credit', tk: '4112' }],
  ['413', '3. Quyền chọn chuyển đổi trái phiếu', 'balance', { side: 'credit', tk: '4113' }],
  ['414', '4. Vốn khác của chủ sở hữu', 'balance', { side: 'credit', tk: '4118' }],
  ['415', '5. Cổ phiếu mua lại của chính mình (*)', 'balance', { side: 'credit', tk: '419' }],
  ['416', '6. Chênh lệch đánh giá lại tài sản', 'balance', { side: 'credit', tk: '412' }],
  ['417', '7. Chênh lệch tỷ giá hối đoái', 'balance', { side: 'credit', tk: '413' }],
  ['418', '8. Quỹ đầu tư phát triển', 'balance', { side: 'credit', tk: '414' }],
  ['419', '9. Quỹ khác thuộc vốn chủ sở hữu', 'balance', { side: 'credit', tk: '418' }],
  ['420', '10. Lợi nhuận sau thuế chưa phân phối', 'balance', { side: 'credit', tk: '421' }],
  ['420a', '- LNST chưa phân phối lũy kế đến cuối kỳ trước', 'balance', { side: 'credit', tk: '4211', detail: 1 }],
  ['420b', '- LNST chưa phân phối kỳ này', 'balance', { side: 'credit', tk: '4212', detail: 1 }],
  ['440', 'TỔNG CỘNG NGUỒN VỐN (440 = 300 + 400)', 'formula', { formula: '300+400', bold: 1 }]
];

const B02_LINES = [
  ['01', '1. Doanh thu bán hàng và cung cấp dịch vụ', 'pl_activity', { side: 'credit', tk: '511' }],
  ['02', '2. Các khoản giảm trừ doanh thu', 'pl_activity', { side: 'debit', tk: '521' }],
  ['10', '3. Doanh thu thuần về bán hàng và cung cấp dịch vụ (10 = 01 - 02)', 'formula', { formula: '01-02', bold: 1 }],
  ['11', '4. Giá vốn hàng bán', 'pl_activity', { side: 'debit', tk: '632' }],
  ['20', '5. Lợi nhuận gộp về bán hàng và cung cấp dịch vụ (20 = 10 - 11)', 'formula', { formula: '10-11', bold: 1 }],
  ['21', '6. Lãi/lỗ của hoạt động bán, thanh lý bất động sản đầu tư', 'none', {}],
  ['22', '7. Doanh thu hoạt động tài chính', 'pl_activity', { side: 'credit', tk: '515' }],
  ['23', '8. Chi phí tài chính', 'pl_activity', { side: 'debit', tk: '635' }],
  ['24', '- Trong đó: Chi phí đi vay', 'pl_activity', { side: 'debit', tk: '6352', detail: 1, prov: 1, note: 'Tạm dùng 6352 - chờ xác nhận TK chi phí lãi vay' }],
  ['25', '9. Chi phí bán hàng', 'pl_activity', { side: 'debit', tk: '641' }],
  ['26', '10. Chi phí quản lý doanh nghiệp', 'pl_activity', { side: 'debit', tk: '642' }],
  ['30', '11. Lợi nhuận thuần từ hoạt động kinh doanh {30 = 20 + 21 + 22 - (23 + 25 + 26)}', 'formula', { formula: '20+21+22-23-25-26', bold: 1 }],
  ['31', '12. Thu nhập khác', 'pl_activity', { side: 'credit', tk: '711' }],
  ['32', '13. Chi phí khác', 'pl_activity', { side: 'debit', tk: '811' }],
  ['40', '14. Lợi nhuận khác (40 = 31 - 32)', 'formula', { formula: '31-32', bold: 1 }],
  ['50', '15. Tổng lợi nhuận kế toán trước thuế (50 = 30 + 40)', 'formula', { formula: '30+40', bold: 1 }],
  ['51', '16. Chi phí thuế TNDN hiện hành', 'pl_activity', { side: 'debit', tk: '8211' }],
  ['52', '17. Chi phí thuế TNDN hoãn lại', 'pl_activity', { side: 'debit', tk: '8212' }],
  ['60', '18. Lợi nhuận sau thuế thu nhập doanh nghiệp (60 = 50 - 51 - 52)', 'formula', { formula: '50-51-52', bold: 1 }],
  ['70', '19. Lãi cơ bản trên cổ phiếu (*)', 'none', {}],
  ['71', '20. Lãi suy giảm trên cổ phiếu (*)', 'none', {}]
];

const B03_LINES = [
  ['I', 'I. Lưu chuyển tiền từ hoạt động kinh doanh', 'none', { bold: 1 }],
  ['01', '1. Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác', 'cashflow', {}],
  ['02', '2. Tiền chi trả cho người cung cấp hàng hóa và dịch vụ', 'cashflow', {}],
  ['03', '3. Tiền chi trả cho người lao động', 'cashflow', {}],
  ['04', '4. Chi phí đi vay đã trả', 'cashflow', {}],
  ['05', '5. Thuế thu nhập doanh nghiệp đã nộp', 'cashflow', {}],
  ['06', '6. Tiền thu khác từ hoạt động kinh doanh', 'cashflow', {}],
  ['07', '7. Tiền chi khác cho hoạt động kinh doanh', 'cashflow', {}],
  ['20', 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', 'formula', { formula: '01+02+03+04+05+06+07', bold: 1 }],
  ['II', 'II. Lưu chuyển tiền từ hoạt động đầu tư', 'none', { bold: 1 }],
  ['21', '1. Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác', 'cashflow', {}],
  ['22', '2. Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác', 'cashflow', {}],
  ['23', '3. Tiền chi cho vay, mua các công cụ nợ của đơn vị khác', 'cashflow', {}],
  ['24', '4. Tiền thu hồi cho vay, bán lại các công cụ nợ của đơn vị khác', 'cashflow', {}],
  ['25', '5. Tiền chi đầu tư góp vốn vào đơn vị khác', 'cashflow', {}],
  ['26', '6. Tiền thu hồi đầu tư góp vốn vào đơn vị khác', 'cashflow', {}],
  ['27', '7. Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia', 'cashflow', {}],
  ['30', 'Lưu chuyển tiền thuần từ hoạt động đầu tư', 'formula', { formula: '21+22+23+24+25+26+27', bold: 1 }],
  ['III', 'III. Lưu chuyển tiền từ hoạt động tài chính', 'none', { bold: 1 }],
  ['31', '1. Tiền thu từ phát hành cổ phiếu, nhận vốn góp của chủ sở hữu', 'cashflow', {}],
  ['32', '2. Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu đã phát hành', 'cashflow', {}],
  ['33', '3. Tiền thu từ đi vay', 'cashflow', {}],
  ['34', '4. Tiền trả nợ gốc vay', 'cashflow', {}],
  ['35', '5. Tiền trả nợ gốc thuê tài chính', 'cashflow', {}],
  ['36', '6. Cổ tức, lợi nhuận đã trả cho chủ sở hữu', 'cashflow', {}],
  ['40', 'Lưu chuyển tiền thuần từ hoạt động tài chính', 'formula', { formula: '31+32+33+34+35+36', bold: 1 }],
  ['50', 'Lưu chuyển tiền thuần trong kỳ (50 = 20+30+40)', 'formula', { formula: '20+30+40', bold: 1 }],
  ['60', 'Tiền và tương đương tiền đầu kỳ', 'balance', { side: 'debit', tk: '111,112,113,12811,12881' }],
  ['61', 'Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ', 'none', { note: 'Chưa tự động tính - nhập điều chỉnh khi có đánh giá lại số dư tiền ngoại tệ' }],
  ['70', 'Tiền và tương đương tiền cuối kỳ (70 = 50+60+61)', 'formula', { formula: '50+60+61', bold: 1 }]
];

// Luật phân loại dòng tiền theo TK đối ứng (ưu tiên nhỏ chạy trước; line_code SKIP = bỏ qua
// chuyển tiền nội bộ giữa các TK tiền). Không khớp luật nào -> 06 (thu) / 07 (chi).
const B03_RULES = [
  // Bỏ qua chuyển nội bộ giữa các tài khoản tiền
  ['SKIP', 'inflow', '111,112,113', 5],
  ['SKIP', 'outflow', '111,112,113', 5],
  // Dòng tiền vào (Nợ TK tiền)
  ['01', 'inflow', '131,511,333', 10],
  ['27', 'inflow', '515', 20],
  ['24', 'inflow', '1281,1283,1288', 30],
  ['22', 'inflow', '211,212,213,217,241', 40],
  ['26', 'inflow', '221,222,228', 50],
  ['33', 'inflow', '341', 60],
  ['31', 'inflow', '411', 70],
  ['06', 'inflow', '', 999],
  // Dòng tiền ra (Có TK tiền)
  ['05', 'outflow', '3334', 10],
  ['03', 'outflow', '334', 20],
  ['04', 'outflow', '635,335', 30],
  ['02', 'outflow', '331,151,152,153,154,155,156,157,158', 40],
  ['21', 'outflow', '211,212,213,217,241', 50],
  ['23', 'outflow', '1281,1283,1288', 55],
  ['25', 'outflow', '221,222,228', 60],
  ['34', 'outflow', '341', 70],
  ['36', 'outflow', '421', 80],
  ['07', 'outflow', '', 999]
];

async function run() {
  const pool = await new sql.ConnectionPool(config).connect();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    // 1. Frameworks (idempotent)
    await new sql.Request(tx).query(`
      IF NOT EXISTS (SELECT 1 FROM report_frameworks WHERE framework_code = 'TT200')
        INSERT INTO report_frameworks (framework_code, framework_name, legal_document, effective_from, effective_to)
        VALUES ('TT200', N'Chế độ kế toán doanh nghiệp (TT200/2014)', N'Thông tư 200/2014/TT-BTC', '2015-01-01', '2025-12-31');
      IF NOT EXISTS (SELECT 1 FROM report_frameworks WHERE framework_code = 'TT99')
        INSERT INTO report_frameworks (framework_code, framework_name, legal_document, effective_from, effective_to)
        VALUES ('TT99', N'Chế độ kế toán doanh nghiệp (TT99/2025)', N'Thông tư 99/2025/TT-BTC ngày 27/10/2025', '2026-01-01', NULL);
    `);

    // 2. Xóa template TT99 cũ (re-seed)
    await new sql.Request(tx).query(`
      DECLARE @fw INT = (SELECT id FROM report_frameworks WHERE framework_code = 'TT99');
      DELETE FROM report_cashflow_rules WHERE template_id IN (SELECT id FROM report_templates WHERE framework_id = @fw);
      DELETE FROM report_lines WHERE template_id IN (SELECT id FROM report_templates WHERE framework_id = @fw);
      DELETE FROM report_templates WHERE framework_id = @fw;
    `);

    // 3. Templates
    const templates = [
      ['B01_DN', 'Báo cáo tình hình tài chính', 'balance_sheet', B01_LINES, null],
      ['B02_DN', 'Báo cáo kết quả hoạt động kinh doanh', 'income_statement', B02_LINES, null],
      ['B03_DN_DIRECT', 'Báo cáo lưu chuyển tiền tệ (phương pháp trực tiếp)', 'cash_flow', B03_LINES, B03_RULES]
    ];

    for (const [code, name, kind, lines, rules] of templates) {
      const tplRes = await new sql.Request(tx)
        .input('code', sql.VarChar, code)
        .input('name', sql.NVarChar, name)
        .input('kind', sql.VarChar, kind)
        .query(`
          INSERT INTO report_templates (framework_id, template_code, template_name, report_kind)
          OUTPUT INSERTED.id
          SELECT id, @code, @name, @kind FROM report_frameworks WHERE framework_code = 'TT99'
        `);
      const tplId = tplRes.recordset[0].id;

      let order = 0;
      for (const [lineCode, lineName, calcType, opt] of lines) {
        order += 10;
        await new sql.Request(tx)
          .input('tpl', sql.Int, tplId)
          .input('code', sql.VarChar, lineCode)
          .input('name', sql.NVarChar, lineName)
          .input('ord', sql.Int, order)
          .input('bold', sql.Bit, opt.bold ? 1 : 0)
          .input('detail', sql.Bit, opt.detail ? 1 : 0)
          .input('calc', sql.VarChar, calcType)
          .input('formula', sql.NVarChar, opt.formula || null)
          .input('side', sql.VarChar, opt.side || null)
          .input('tk', sql.VarChar, opt.tk || null)
          .input('pp', sql.Bit, opt.per_partner ? 1 : 0)
          .input('clamp', sql.Bit, opt.clamp ? 1 : 0)
          .input('prov', sql.Bit, opt.prov ? 1 : 0)
          .input('note', sql.NVarChar, opt.note || null)
          .query(`
            INSERT INTO report_lines (template_id, line_code, line_name, display_order, is_bold, is_detail,
              calc_type, formula, side, tk_prefixes, per_partner, clamp_positive, is_provisional, provisional_note)
            VALUES (@tpl, @code, @name, @ord, @bold, @detail, @calc, @formula, @side, @tk, @pp, @clamp, @prov, @note)
          `);
      }

      if (rules) {
        for (const [lineCode, direction, prefixes, priority] of rules) {
          await new sql.Request(tx)
            .input('tpl', sql.Int, tplId)
            .input('code', sql.VarChar, lineCode)
            .input('dir', sql.VarChar, direction)
            .input('pfx', sql.VarChar, prefixes)
            .input('pri', sql.Int, priority)
            .query(`
              INSERT INTO report_cashflow_rules (template_id, line_code, direction, counterpart_prefixes, priority)
              VALUES (@tpl, @code, @dir, @pfx, @pri)
            `);
        }
      }
      console.log(`Seeded ${code}: ${lines.length} lines${rules ? `, ${rules.length} cashflow rules` : ''}`);
    }

    await tx.commit();
    console.log('TT99 templates seeded successfully.');
  } catch (err) {
    await tx.rollback();
    console.error('SEED FAILED, rolled back:', err.message);
    process.exit(1);
  } finally {
    await pool.close();
  }
}

run();
