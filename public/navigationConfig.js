/* ----------------------------------------------------
   Nguồn cấu hình điều hướng DUY NHẤT của MiniERP.

   Trước đây MENU_CONFIG/FEATURE_REGISTRY nằm inline trong app.js, và các
   file test dưới src/config/test*.js phải khai báo tay một bản sao —
   hai nguồn dễ lệch nhau. File này (ES module thuần, không đụng DOM/window)
   được import trực tiếp bởi cả app.js (trình duyệt) lẫn các test Node,
   nên chỉ có một chỗ khai báo thật sự.

   NAVIGATION_REGISTRY: 1 entry / menu id, gồm { route, view, mode, featureKey }.
   - route : URL duy nhất, dùng cho pushState + khôi phục khi F5/Back/Forward.
   - view  : khoá dispatch nội dung (tương ứng nhánh xử lý trong app.js).
   - mode  : chỉ khác null với các menu đã tách màn hình riêng (hiện tại:
             Tài sản cố định 7 màn hình, Công cụ dụng cụ 8 màn hình) —
             cùng "view" nhưng render nội dung khác nhau theo mode.
   - featureKey luôn bằng chính menu id — FEATURE_REGISTRY tra theo đây.
   ---------------------------------------------------- */

// =====================================================
//  MENU CONFIG — 16 phân hệ kế toán
//  Lưu ý: đã đổi 3 id bị trùng giữa "Kế toán tổng hợp"/"Quỹ tiền mặt" và
//  nhóm "Báo cáo" (trial-balance, general-journal, cash-ledger) thành
//  các id riêng có tiền tố rpt- — đây là các lối vào cố ý trỏ tới cùng
//  một view (alias), giữ nguyên tabTarget để nội dung không đổi, chỉ
//  id (và do đó route) là duy nhất.
// =====================================================
export const MENU_CONFIG = [
  {
    id: 'overview', label: 'Tổng quan kế toán', icon: 'fa-solid fa-chart-line',
    permission: 'dashboard.view',
    children: [
      { id: 'dashboard',          label: 'Dashboard kế toán',              icon: 'fa-solid fa-gauge',            permission: 'dashboard.view' },
      { id: 'accounting-flow',   label: 'Luồng kế toán thực tế',          icon: 'fa-solid fa-route',            permission: 'dashboard.view', tabTarget: 'accounting-flow' },
      { id: 'reconcile-close',   label: 'Đối chiếu & Khóa sổ',            icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view', tabTarget: 'reconcile-close' },
      { id: 'exception-center',  label: 'Hàng chờ ngoại lệ kế toán',      icon: 'fa-solid fa-triangle-exclamation', permission: 'reports.view' },
      { id: 'pending-vouchers',   label: 'UNC chờ duyệt',                  icon: 'fa-solid fa-clock',             permission: 'jv.view' },
      { id: 'unposted-vouchers',  label: 'Chứng từ chưa ghi sổ',           icon: 'fa-solid fa-file-circle-xmark',permission: 'jv.view' },
      { id: 'balance-alert',      label: 'Cảnh báo mất cân đối',           icon: 'fa-solid fa-triangle-exclamation', permission: 'reports.view' },
      { id: 'overdue-ar',         label: 'Cảnh báo công nợ quá hạn',       icon: 'fa-solid fa-bell',             permission: 'reports.view' },
      { id: 'asset-alert',        label: 'Tài sản chưa phân bổ',           icon: 'fa-solid fa-box-archive',      permission: 'reports.view' },
      { id: 'period-alert',       label: 'Kỳ kế toán chưa khóa',           icon: 'fa-solid fa-lock-open',        permission: 'reports.view' },
      { id: 'revenue-chart',      label: 'Doanh thu – Chi phí – Lợi nhuận',icon: 'fa-solid fa-chart-bar',        permission: 'reports.view' },
      { id: 'cashflow-chart',     label: 'Tình hình dòng tiền',             icon: 'fa-solid fa-water',            permission: 'reports.view' },
      { id: 'quick-access',       label: 'Truy cập nhanh',                  icon: 'fa-solid fa-bolt',             permission: 'dashboard.view' },
    ]
  },
  {
    id: 'cash', label: 'Quỹ tiền mặt', icon: 'fa-solid fa-wallet',
    permission: 'cash.view',
    children: [
      { id: 'cash-receipt',       label: 'Phiếu thu',                       icon: 'fa-solid fa-arrow-down-to-bracket', permission: 'cash.view', tabTarget: 'cash', voucherType: 'PT1' },
      { id: 'cash-payment',       label: 'Phiếu chi',                       icon: 'fa-solid fa-arrow-up-from-bracket', permission: 'cash.view', tabTarget: 'cash', voucherType: 'PC1' },
      { id: 'cash-receipt-other', label: 'Thu khác',                         icon: 'fa-solid fa-plus-circle',      permission: 'cash.view' },
      { id: 'cash-payment-other', label: 'Chi khác',                         icon: 'fa-solid fa-minus-circle',     permission: 'cash.view' },
      { id: 'cash-transfer',      label: 'Chuyển tiền giữa các quỹ',        icon: 'fa-solid fa-right-left',       permission: 'cash.view' },
      { id: 'advance',            label: 'Tạm ứng',                          icon: 'fa-solid fa-hand-holding-dollar', permission: 'cash.view' },
      { id: 'advance-refund',     label: 'Hoàn ứng',                         icon: 'fa-solid fa-rotate-left',      permission: 'cash.view' },
      { id: 'payment-request',    label: 'Đề nghị thanh toán',               icon: 'fa-solid fa-file-signature',   permission: 'cash.view' },
      { id: 'cash-count',         label: 'Kiểm kê quỹ',                      icon: 'fa-solid fa-box-open',         permission: 'cash.view' },
      { id: 'cash-reconcile',     label: 'Đối chiếu quỹ',                    icon: 'fa-solid fa-scale-balanced',   permission: 'cash.view' },
      { id: 'cash-ledger',        label: 'Sổ quỹ tiền mặt',                  icon: 'fa-solid fa-book-bookmark',    permission: 'reports.view', tabTarget: 'cash-ledger' },
      { id: 'cash-daily-report',  label: 'Báo cáo thu chi theo ngày',        icon: 'fa-solid fa-calendar-days',   permission: 'reports.view' },
      { id: 'cash-balance-report',label: 'Số dư quỹ theo loại tiền & đơn vị',icon: 'fa-solid fa-coins',           permission: 'reports.view' },
    ]
  },
  {
    id: 'bank', label: 'Ngân hàng', icon: 'fa-solid fa-building-columns',
    permission: 'bank.view',
    children: [
      { id: 'bank-credit',        label: 'Báo Có',                           icon: 'fa-solid fa-arrow-down',       permission: 'bank.view', tabTarget: 'bank', voucherType: 'BC1' },
      { id: 'bank-debit',         label: 'Báo Nợ',                           icon: 'fa-solid fa-arrow-up',         permission: 'bank.view', tabTarget: 'bank', voucherType: 'BN1' },
      { id: 'bank-accounts',      label: 'Danh mục TK ngân hàng',            icon: 'fa-solid fa-address-book',     permission: 'bank.view', tabTarget: 'bank-accounts' },
      { id: 'bank-transfer-order',label: 'Ủy nhiệm chi',                     icon: 'fa-solid fa-file-invoice',     permission: 'bank.view', tabTarget: 'bank-unc' },
      { id: 'bank-deposit-slip',  label: 'Giấy nộp tiền',                    icon: 'fa-solid fa-money-bill-transfer', permission: 'bank.view' },
      { id: 'bank-internal-transfer', label: 'Chuyển tiền nội bộ',           icon: 'fa-solid fa-arrows-left-right',permission: 'bank.view' },
      { id: 'bank-loan',          label: 'Vay và trả nợ vay',                icon: 'fa-solid fa-hand-holding-dollar', permission: 'bank.view' },
      { id: 'bank-fee',           label: 'Phí ngân hàng',                    icon: 'fa-solid fa-percent',          permission: 'bank.view' },
      { id: 'bank-interest',      label: 'Lãi tiền gửi / Lãi tiền vay',     icon: 'fa-solid fa-piggy-bank',       permission: 'bank.view' },
      { id: 'bank-statement-import', label: 'Nhập sao kê ngân hàng',         icon: 'fa-solid fa-file-import',      permission: 'bank.view' },
      { id: 'bank-reconcile',     label: 'Đối chiếu sao kê',                 icon: 'fa-solid fa-scale-balanced',   permission: 'bank.view' },
      { id: 'bank-unmatched',     label: 'Giao dịch chưa khớp',              icon: 'fa-solid fa-link-slash',       permission: 'bank.view' },
      { id: 'bank-ledger',        label: 'Sổ tiền gửi ngân hàng',            icon: 'fa-solid fa-book',             permission: 'reports.view' },
      { id: 'bank-balance-report',label: 'Số dư tài khoản ngân hàng',        icon: 'fa-solid fa-chart-bar',        permission: 'reports.view', tabTarget: 'bank-accounts' },
      { id: 'bank-credit-limit',  label: 'Theo dõi hạn mức tín dụng',        icon: 'fa-solid fa-credit-card',      permission: 'reports.view' },
    ]
  },
  {
    id: 'ar', label: 'Công nợ phải thu — AR', icon: 'fa-solid fa-arrow-trend-up',
    permission: 'reports.view',
    children: [
      { id: 'ar-customers',       label: 'Danh sách khách hàng',             icon: 'fa-solid fa-address-book',     permission: 'partners.view', tabTarget: 'partners' },
      { id: 'ar-vouchers',        label: 'Chứng từ công nợ phải thu',        icon: 'fa-solid fa-file-invoice',     permission: 'reports.view' },
      { id: 'ar-quote',           label: 'Báo giá bán hàng',                 icon: 'fa-solid fa-file-signature',   permission: 'sales_quote.view' },
      { id: 'ar-invoice',         label: 'Hóa đơn bán hàng cần hạch toán',  icon: 'fa-solid fa-file-invoice-dollar', permission: 'sales_invoice.view' },
      { id: 'ar-discount',        label: 'Giảm giá hàng bán sau ghi sổ',    icon: 'fa-solid fa-tag',              permission: 'sales_discount.view' },
      { id: 'ar-collection',      label: 'Thu tiền khách hàng',              icon: 'fa-solid fa-hand-holding-dollar', permission: 'cash.view' },
      { id: 'ar-advance',         label: 'Khách hàng ứng trước',             icon: 'fa-solid fa-money-bill-wave',  permission: 'reports.view' },
      { id: 'ar-offset',          label: 'Bù trừ công nợ',                   icon: 'fa-solid fa-arrows-left-right',permission: 'reports.view' },
      { id: 'ar-adjust',          label: 'Điều chỉnh công nợ',               icon: 'fa-solid fa-pen-to-square',    permission: 'reports.view' },
      { id: 'ar-by-contract',     label: 'Công nợ theo hợp đồng',            icon: 'fa-solid fa-file-contract',    permission: 'reports.view' },
      { id: 'ar-by-order',        label: 'Công nợ theo đơn hàng',            icon: 'fa-solid fa-cart-shopping',    permission: 'reports.view' },
      { id: 'ar-by-project',      label: 'Công nợ theo dự án',               icon: 'fa-solid fa-diagram-project',  permission: 'reports.view' },
      { id: 'ar-aging',           label: 'Tuổi nợ phải thu',                 icon: 'fa-solid fa-calendar-check',   permission: 'reports.view' },
      { id: 'ar-overdue',         label: 'Công nợ đến hạn, quá hạn',         icon: 'fa-solid fa-exclamation-circle',permission: 'reports.view' },
      { id: 'ar-confirm',         label: 'Xác nhận công nợ',                 icon: 'fa-solid fa-circle-check',     permission: 'reports.view' },
      { id: 'ar-reconcile',       label: 'Đối chiếu công nợ',                icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view' },
      { id: 'ar-provision',       label: 'Dự phòng nợ khó đòi',              icon: 'fa-solid fa-shield-exclamation',permission: 'reports.view' },
      { id: 'ar-detail-ledger',   label: 'Sổ chi tiết công nợ KH',           icon: 'fa-solid fa-book',             permission: 'reports.view' },
      { id: 'ar-summary',         label: 'Báo cáo tổng hợp công nợ PT',      icon: 'fa-solid fa-chart-pie',        permission: 'reports.view' },
    ]
  },
  {
    id: 'ap', label: 'Công nợ phải trả — AP', icon: 'fa-solid fa-arrow-trend-down',
    permission: 'reports.view',
    children: [
      { id: 'ap-vendors',         label: 'Danh sách nhà cung cấp',           icon: 'fa-solid fa-address-book',     permission: 'partners.view', tabTarget: 'partners' },
      { id: 'ap-vouchers',        label: 'Chứng từ công nợ phải trả',        icon: 'fa-solid fa-file-invoice',     permission: 'reports.view' },
      { id: 'ap-invoice',         label: 'Hóa đơn mua hàng cần hạch toán',  icon: 'fa-solid fa-receipt',          permission: 'purchase_invoice.view' },
      { id: 'ap-payment',         label: 'Thanh toán nhà cung cấp',          icon: 'fa-solid fa-money-bill',       permission: 'bank.view' },
      { id: 'ap-advance',         label: 'Ứng trước nhà cung cấp',           icon: 'fa-solid fa-hand-holding-dollar', permission: 'reports.view' },
      { id: 'ap-offset',          label: 'Bù trừ công nợ',                   icon: 'fa-solid fa-arrows-left-right',permission: 'reports.view' },
      { id: 'ap-adjust',          label: 'Điều chỉnh công nợ',               icon: 'fa-solid fa-pen-to-square',    permission: 'reports.view' },
      { id: 'ap-by-contract',     label: 'Công nợ theo hợp đồng',            icon: 'fa-solid fa-file-contract',    permission: 'reports.view' },
      { id: 'ap-by-po',           label: 'Công nợ theo đơn mua hàng',        icon: 'fa-solid fa-box',              permission: 'reports.view' },
      { id: 'ap-by-import',       label: 'Công nợ theo lô nhập khẩu',        icon: 'fa-solid fa-ship',             permission: 'reports.view' },
      { id: 'ap-aging',           label: 'Tuổi nợ phải trả',                 icon: 'fa-solid fa-calendar-check',   permission: 'reports.view' },
      { id: 'ap-overdue',         label: 'Công nợ đến hạn, quá hạn',         icon: 'fa-solid fa-exclamation-circle',permission: 'reports.view' },
      { id: 'ap-payment-plan',    label: 'Kế hoạch thanh toán',              icon: 'fa-solid fa-calendar-alt',     permission: 'reports.view' },
      { id: 'ap-confirm',         label: 'Xác nhận công nợ',                 icon: 'fa-solid fa-circle-check',     permission: 'reports.view' },
      { id: 'ap-reconcile',       label: 'Đối chiếu công nợ',                icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view' },
      { id: 'ap-detail-ledger',   label: 'Sổ chi tiết công nợ NCC',          icon: 'fa-solid fa-book',             permission: 'reports.view' },
      { id: 'ap-summary',         label: 'Báo cáo tổng hợp công nợ PT',      icon: 'fa-solid fa-chart-pie',        permission: 'reports.view' },
    ]
  },
  {
    id: 'inventory', label: 'Kế toán kho & HTK', icon: 'fa-solid fa-boxes-stacked',
    permission: 'reports.view',
    children: [
      { id: 'inv-receipt-post',   label: 'Chứng từ nhập kho cần hạch toán', icon: 'fa-solid fa-boxes-stacked',    permission: 'reports.view' },
      { id: 'inv-issue-post',     label: 'Chứng từ xuất kho cần hạch toán', icon: 'fa-solid fa-dolly',            permission: 'reports.view' },
      { id: 'inv-transfer',       label: 'Chuyển kho',                       icon: 'fa-solid fa-truck',            permission: 'reports.view' },
      { id: 'inv-transit',        label: 'Hàng đi đường',                    icon: 'fa-solid fa-route',            permission: 'reports.view' },
      { id: 'inv-consign',        label: 'Hàng gửi bán',                     icon: 'fa-solid fa-handshake',        permission: 'reports.view' },
      { id: 'inv-process',        label: 'Hàng nhận gia công',               icon: 'fa-solid fa-industry',         permission: 'reports.view' },
      { id: 'inv-import-cost',    label: 'Nhập khẩu và chi phí mua hàng',   icon: 'fa-solid fa-ship',             permission: 'reports.view' },
      { id: 'inv-cost-alloc',     label: 'Phân bổ chi phí mua hàng',        icon: 'fa-solid fa-sliders',          permission: 'purchase_allocation.view' },
      { id: 'inv-cost-method',    label: 'Tính giá xuất kho',                icon: 'fa-solid fa-calculator',       permission: 'reports.view' },
      { id: 'inv-count',          label: 'Kiểm kê hàng tồn kho',             icon: 'fa-solid fa-clipboard-list',   permission: 'reports.view' },
      { id: 'inv-adjust',         label: 'Điều chỉnh thừa thiếu kho',        icon: 'fa-solid fa-pen-to-square',    permission: 'reports.view' },
      { id: 'inv-reconcile',      label: 'Đối chiếu kho và sổ cái',          icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view' },
      { id: 'inv-provision',      label: 'Dự phòng giảm giá HTK',            icon: 'fa-solid fa-shield-exclamation',permission: 'reports.view' },
      { id: 'inv-detail-ledger',  label: 'Sổ chi tiết vật tư hàng hóa',     icon: 'fa-solid fa-book',             permission: 'reports.view' },
      { id: 'inv-summary',        label: 'Bảng tổng hợp nhập – xuất – tồn', icon: 'fa-solid fa-table',            permission: 'reports.view' },
      { id: 'inv-slow-moving',    label: 'Báo cáo tồn kho chậm luân chuyển',icon: 'fa-solid fa-hourglass',        permission: 'reports.view' },
    ]
  },
  {
    id: 'cost', label: 'Chi phí và giá vốn', icon: 'fa-solid fa-calculator',
    permission: 'reports.view',
    subGroups: [
      {
        label: 'Quản lý chi phí',
        children: [
          { id: 'cost-vouchers',    label: 'Chứng từ chi phí',                icon: 'fa-solid fa-file-invoice',     permission: 'reports.view' },
          { id: 'cost-by-category', label: 'Chi phí theo khoản mục',          icon: 'fa-solid fa-tag',              permission: 'reports.view' },
          { id: 'cost-by-dept',     label: 'Chi phí theo phòng ban',           icon: 'fa-solid fa-building',         permission: 'reports.view' },
          { id: 'cost-by-factory',  label: 'Chi phí theo nhà máy',             icon: 'fa-solid fa-industry',         permission: 'reports.view' },
          { id: 'cost-by-workshop', label: 'Chi phí theo phân xưởng',          icon: 'fa-solid fa-warehouse',        permission: 'reports.view' },
          { id: 'cost-by-cc',       label: 'Chi phí theo trung tâm chi phí',   icon: 'fa-solid fa-circle-nodes',     permission: 'reports.view' },
          { id: 'cost-prepaid',     label: 'Chi phí trả trước',                icon: 'fa-solid fa-clock',            permission: 'reports.view' },
          { id: 'cost-prepaid-alloc', label: 'Phân bổ chi phí trả trước',     icon: 'fa-solid fa-sliders',          permission: 'reports.view' },
          { id: 'cost-accrued',     label: 'Chi phí trích trước',              icon: 'fa-solid fa-business-time',    permission: 'reports.view' },
        ]
      },
      {
        label: 'Kế toán sản xuất',
        children: [
          { id: 'cost-material',    label: 'Chi phí NVL trực tiếp',            icon: 'fa-solid fa-boxes-packing',    permission: 'reports.view' },
          { id: 'cost-labor',       label: 'Chi phí nhân công trực tiếp',      icon: 'fa-solid fa-person-digging',   permission: 'reports.view' },
          { id: 'cost-overhead',    label: 'Chi phí sản xuất chung',           icon: 'fa-solid fa-gears',            permission: 'reports.view' },
          { id: 'cost-wip',         label: 'Sản phẩm dở dang',                 icon: 'fa-solid fa-spinner',          permission: 'reports.view' },
          { id: 'cost-by-wo',       label: 'Tập hợp CP theo lệnh SX',          icon: 'fa-solid fa-clipboard-list',   permission: 'reports.view' },
          { id: 'cost-costing',     label: 'Tính giá thành sản phẩm',          icon: 'fa-solid fa-calculator',       permission: 'reports.view' },
          { id: 'cost-order-cost',  label: 'Giá thành theo đơn hàng',          icon: 'fa-solid fa-receipt',          permission: 'reports.view' },
          { id: 'cost-variance',    label: 'Phân tích chênh lệch giá thành',   icon: 'fa-solid fa-chart-line',       permission: 'reports.view' },
        ]
      },
      {
        label: 'Giá vốn',
        children: [
          { id: 'cogs-sale',        label: 'Giá vốn bán hàng',                 icon: 'fa-solid fa-tags',             permission: 'reports.view' },
          { id: 'cogs-by-order',    label: 'Giá vốn theo đơn hàng',            icon: 'fa-solid fa-cart-shopping',    permission: 'reports.view' },
          { id: 'cogs-by-product',  label: 'Giá vốn theo sản phẩm',            icon: 'fa-solid fa-box',              permission: 'reports.view' },
          { id: 'cogs-adjust',      label: 'Điều chỉnh giá vốn',               icon: 'fa-solid fa-pen-to-square',    permission: 'reports.view' },
          { id: 'cogs-transfer',    label: 'Kết chuyển giá vốn',               icon: 'fa-solid fa-right-left',       permission: 'reports.view' },
          { id: 'cogs-report',      label: 'Doanh thu – Giá vốn – Lợi nhuận', icon: 'fa-solid fa-chart-bar',        permission: 'reports.view' },
        ]
      }
    ]
  },
  {
    id: 'payroll', label: 'Tiền lương', icon: 'fa-solid fa-money-bill-wave',
    permission: 'payroll.view',
    children: [
      { id: 'payroll-employees',  label: 'Hồ sơ nhân viên',                   icon: 'fa-solid fa-users',            permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-import',     label: 'Nhập dữ liệu chấm công',            icon: 'fa-solid fa-file-import',      permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-timesheet',  label: 'Bảng công tháng',                   icon: 'fa-solid fa-calendar',         permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-calculate',  label: 'Tính lương / Kỳ lương',             icon: 'fa-solid fa-calculator',       permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-sheet',      label: 'Bảng thanh toán lương',             icon: 'fa-solid fa-table',            permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-post',       label: 'Hạch toán tiền lương',              icon: 'fa-solid fa-book',             permission: 'payroll.view', tabTarget: 'payroll' },
      { id: 'payroll-shift',      label: 'Thiết lập ca làm việc',             icon: 'fa-solid fa-clock',            permission: 'admin.view' },
      { id: 'payroll-components', label: 'Thành phần thu nhập / khấu trừ',   icon: 'fa-solid fa-list-check',       permission: 'admin.view' },
      { id: 'payroll-bonus',      label: 'Thưởng',                             icon: 'fa-solid fa-gift',             permission: 'payroll.view' },
      { id: 'payroll-adjustment', label: 'Điều chỉnh công',                    icon: 'fa-solid fa-sliders',          permission: 'payroll.view', tabTarget: 'payroll-adjustment' },
      { id: 'payroll-slip',       label: 'Phiếu lương cá nhân',               icon: 'fa-solid fa-file-lines',       permission: 'payroll.view', tabTarget: 'payroll-slip' },
      { id: 'payroll-report',     label: 'Báo cáo tổng hợp tiền lương',       icon: 'fa-solid fa-chart-bar',        permission: 'payroll.view' },
    ]
  },
  {
    id: 'insurance', label: 'BHXH và Công đoàn', icon: 'fa-solid fa-shield-heart',
    permission: 'insurance.view',
    children: [
      { id: 'ins-rate',           label: 'Tỷ lệ đóng theo phiên bản',         icon: 'fa-solid fa-sliders',          permission: 'insurance.view', tabTarget: 'insurance' },
      { id: 'ins-run',            label: 'Phiên tính bảo hiểm tháng',         icon: 'fa-solid fa-calculator',       permission: 'insurance.view', tabTarget: 'insurance' },
      { id: 'ins-reconcile',      label: 'Đối chiếu với bảng lương',          icon: 'fa-solid fa-scale-balanced',   permission: 'insurance.view', tabTarget: 'insurance' },
      { id: 'ins-post',           label: 'Hạch toán bảo hiểm và công đoàn',  icon: 'fa-solid fa-book',             permission: 'insurance.view', tabTarget: 'insurance' },
      { id: 'ins-change',         label: 'Tăng, giảm lao động',               icon: 'fa-solid fa-user-plus',        permission: 'insurance.view' },
      { id: 'ins-retro',          label: 'Truy thu bảo hiểm',                 icon: 'fa-solid fa-rotate-left',      permission: 'insurance.view' },
      { id: 'ins-report',         label: 'Báo cáo bảo hiểm theo tháng',       icon: 'fa-solid fa-chart-bar',        permission: 'insurance.view' },
      { id: 'ins-tracking',       label: 'Theo dõi số phải nộp và đã nộp',    icon: 'fa-solid fa-list-check',       permission: 'insurance.view' },
    ]
  },
  {
    id: 'tax', label: 'Thuế', icon: 'fa-solid fa-landmark',
    permission: 'reports.view',
    children: [
      { id: 'tax-invoice-in',     label: 'Hóa đơn đầu vào',                  icon: 'fa-solid fa-file-import',      permission: 'reports.view' },
      { id: 'tax-invoice-out',    label: 'Hóa đơn đầu ra',                   icon: 'fa-solid fa-file-export',      permission: 'reports.view' },
      { id: 'tax-einvoice',       label: 'Nhập dữ liệu hóa đơn điện tử',     icon: 'fa-solid fa-qrcode',           permission: 'reports.view' },
      { id: 'tax-verify',         label: 'Kiểm tra hóa đơn',                  icon: 'fa-solid fa-magnifying-glass', permission: 'reports.view' },
      { id: 'tax-reconcile',      label: 'Đối chiếu HĐ với chứng từ KT',     icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view' },
      { id: 'tax-vat-in',         label: 'Thuế GTGT được khấu trừ',           icon: 'fa-solid fa-percent',          permission: 'reports.view' },
      { id: 'tax-vat-out',        label: 'Thuế GTGT phải nộp',                icon: 'fa-solid fa-circle-dollar-to-slot', permission: 'reports.view' },
      { id: 'tax-pit',            label: 'Thuế TNCN',                         icon: 'fa-solid fa-user-tie',         permission: 'reports.view' },
      { id: 'tax-cit',            label: 'Thuế TNDN',                         icon: 'fa-solid fa-building',         permission: 'reports.view' },
      { id: 'tax-contractor',     label: 'Thuế nhà thầu',                     icon: 'fa-solid fa-handshake',        permission: 'reports.view' },
      { id: 'tax-import-export',  label: 'Thuế xuất nhập khẩu',               icon: 'fa-solid fa-ship',             permission: 'reports.view' },
      { id: 'tax-post',           label: 'Hạch toán thuế',                    icon: 'fa-solid fa-book',             permission: 'jv.view' },
      { id: 'tax-tracking',       label: 'Theo dõi nghĩa vụ thuế',            icon: 'fa-solid fa-list-check',       permission: 'reports.view' },
      { id: 'tax-report',         label: 'Báo cáo và phụ lục thuế',           icon: 'fa-solid fa-file-lines',       permission: 'reports.view' },
    ]
  },
  {
    id: 'fixed-asset', label: 'Tài sản cố định', icon: 'fa-solid fa-building',
    permission: 'assets.view',
    children: [
      { id: 'fa-list',            label: 'Danh mục & hồ sơ tài sản',          icon: 'fa-solid fa-list',             permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-opening',         label: 'Nhập số dư đầu kỳ',                 icon: 'fa-solid fa-upload',           permission: 'assets.manage', tabTarget: 'fa' },
      { id: 'fa-depreciation',    label: 'Tính & ghi sổ khấu hao',            icon: 'fa-solid fa-calculator',       permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-schedule',        label: 'Bảng tính khấu hao',                icon: 'fa-solid fa-table',            permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-transfer',        label: 'Điều chuyển / Tạm dừng',            icon: 'fa-solid fa-right-left',       permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-disposal',        label: 'Thanh lý, nhượng bán',              icon: 'fa-solid fa-trash-can',        permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-reconcile',       label: 'Đối chiếu tài sản với sổ cái',      icon: 'fa-solid fa-scale-balanced',   permission: 'assets.view', tabTarget: 'fa' },
      { id: 'fa-increase',        label: 'Ghi tăng từ mua sắm/XDCB',          icon: 'fa-solid fa-circle-plus',      permission: 'assets.view' },
      { id: 'fa-upgrade',         label: 'Nâng cấp tài sản',                  icon: 'fa-solid fa-arrow-up-right-dots', permission: 'assets.view' },
      { id: 'fa-repair',          label: 'Sửa chữa lớn',                      icon: 'fa-solid fa-wrench',           permission: 'assets.view' },
      { id: 'fa-count',           label: 'Kiểm kê tài sản',                   icon: 'fa-solid fa-clipboard-list',   permission: 'assets.view' },
      { id: 'fa-revalue',         label: 'Đánh giá lại tài sản',              icon: 'fa-solid fa-scale-unbalanced', permission: 'assets.view' },
      { id: 'fa-card',            label: 'Thẻ tài sản cố định',               icon: 'fa-solid fa-id-card',          permission: 'assets.view' },
      { id: 'fa-ledger',          label: 'Sổ tài sản cố định',                icon: 'fa-solid fa-book',             permission: 'assets.view' },
      { id: 'fa-report',          label: 'Báo cáo tăng giảm tài sản',         icon: 'fa-solid fa-chart-bar',        permission: 'assets.view' },
    ]
  },
  {
    id: 'tools', label: 'Công cụ dụng cụ', icon: 'fa-solid fa-toolbox',
    permission: 'assets.view',
    children: [
      { id: 'tool-list',          label: 'Danh mục & hồ sơ CCDC',            icon: 'fa-solid fa-list',             permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-opening',       label: 'Nhập số dư đầu kỳ',                icon: 'fa-solid fa-upload',           permission: 'assets.manage', tabTarget: 'ccdc' },
      { id: 'tool-allocate',      label: 'Tính & ghi sổ phân bổ',            icon: 'fa-solid fa-calculator',       permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-alloc-table',   label: 'Bảng phân bổ CCDC',                icon: 'fa-solid fa-table',            permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-transfer',      label: 'Điều chuyển / Tạm dừng',           icon: 'fa-solid fa-right-left',       permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-broken',        label: 'Báo hỏng, mất',                     icon: 'fa-solid fa-triangle-exclamation', permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-disposal',      label: 'Thanh lý công cụ',                  icon: 'fa-solid fa-trash-can',        permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-reconcile',     label: 'Đối chiếu CCDC với sổ cái',         icon: 'fa-solid fa-scale-balanced',   permission: 'assets.view', tabTarget: 'ccdc' },
      { id: 'tool-increase',      label: 'Ghi tăng từ mua hàng',              icon: 'fa-solid fa-circle-plus',      permission: 'assets.view' },
      { id: 'tool-issue',         label: 'Xuất dùng từ kho',                  icon: 'fa-solid fa-box-open',         permission: 'assets.view' },
      { id: 'tool-return',        label: 'Thu hồi công cụ',                   icon: 'fa-solid fa-rotate-left',      permission: 'assets.view' },
      { id: 'tool-ledger',        label: 'Sổ theo dõi công cụ dụng cụ',      icon: 'fa-solid fa-book',             permission: 'assets.view' },
      { id: 'tool-count',         label: 'Kiểm kê công cụ dụng cụ',           icon: 'fa-solid fa-clipboard-list',   permission: 'assets.view' },
    ]
  },
  {
    id: 'general-ledger', label: 'Kế toán tổng hợp', icon: 'fa-solid fa-book',
    permission: 'jv.view',
    children: [
      { id: 'jv',                 label: 'Phiếu kế toán (PK1)',               icon: 'fa-solid fa-file-invoice-dollar', permission: 'jv.view', tabTarget: 'jv', voucherType: 'PK1' },
      { id: 'general-journal',    label: 'Sổ nhật ký chung',                  icon: 'fa-solid fa-journal-whills',   permission: 'reports.view', tabTarget: 'general-journal' },
      { id: 'accounts',           label: 'Danh mục tài khoản',                icon: 'fa-solid fa-list-ol',          permission: 'accounts.view', tabTarget: 'accounts' },
      { id: 'opening-balance',    label: 'Số dư đầu kỳ',                      icon: 'fa-solid fa-circle-info',      permission: 'reports.view' },
      { id: 'periodic-entry',     label: 'Bút toán định kỳ',                  icon: 'fa-solid fa-rotate',           permission: 'jv.view' },
      { id: 'fx-revalue',         label: 'Đánh giá lại ngoại tệ',             icon: 'fa-solid fa-globe',            permission: 'jv.view' },
      { id: 'closing-entries',    label: 'Kết chuyển cuối kỳ',                icon: 'fa-solid fa-right-left',       permission: 'jv.view' },
      { id: 'balance-check',      label: 'Kiểm tra cân đối tài khoản',        icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view' },
      { id: 'detail-vs-summary',  label: 'Đối chiếu sổ chi tiết & tổng hợp', icon: 'fa-solid fa-magnifying-glass', permission: 'reports.view' },
      { id: 'unposted-list',      label: 'Chứng từ chưa ghi sổ',              icon: 'fa-solid fa-file-circle-xmark', permission: 'jv.view', tabTarget: 'unposted-vouchers' },
      { id: 'batch-post',         label: 'Ghi sổ hàng loạt',                  icon: 'fa-solid fa-check-double',     permission: 'jv.approve' },
      { id: 'batch-unpost',       label: 'Bỏ ghi sổ',                         icon: 'fa-solid fa-xmark',            permission: 'jv.cancel' },
      { id: 'period-close',       label: 'Khóa kỳ kế toán',                   icon: 'fa-solid fa-lock',             permission: 'jv.approve' },
      { id: 'period-open',        label: 'Mở lại kỳ kế toán',                 icon: 'fa-solid fa-lock-open',        permission: 'jv.approve' },
      { id: 'trial-balance',      label: 'Bảng cân đối phát sinh',            icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view', tabTarget: 'trial-balance' },
      { id: 'audit-logs',         label: 'Nhật ký thay đổi',                   icon: 'fa-solid fa-user-shield',      permission: 'admin.view', tabTarget: 'audit-logs' },
      { id: 'reversal-history',   label: 'Lịch sử hạch toán đã hủy',           icon: 'fa-solid fa-clock-rotate-left', permission: 'reports.view', tabTarget: 'reversal-history' },
    ]
  },
  {
    id: 'budget', label: 'Ngân sách & Quản trị TC', icon: 'fa-solid fa-chart-pie',
    permission: 'reports.view',
    children: [
      { id: 'budget-annual',      label: 'Lập ngân sách năm',                 icon: 'fa-solid fa-calendar',         permission: 'reports.view' },
      { id: 'budget-monthly',     label: 'Ngân sách theo tháng',              icon: 'fa-solid fa-calendar-days',   permission: 'reports.view' },
      { id: 'budget-by-dept',     label: 'Ngân sách theo phòng ban',          icon: 'fa-solid fa-building',         permission: 'reports.view' },
      { id: 'budget-by-factory',  label: 'Ngân sách theo nhà máy',            icon: 'fa-solid fa-industry',         permission: 'reports.view' },
      { id: 'budget-by-project',  label: 'Ngân sách theo dự án',              icon: 'fa-solid fa-diagram-project',  permission: 'reports.view' },
      { id: 'budget-revenue',     label: 'Ngân sách doanh thu',               icon: 'fa-solid fa-arrow-trend-up',   permission: 'reports.view' },
      { id: 'budget-expense',     label: 'Ngân sách chi phí',                 icon: 'fa-solid fa-arrow-trend-down', permission: 'reports.view' },
      { id: 'budget-invest',      label: 'Ngân sách đầu tư',                  icon: 'fa-solid fa-sack-dollar',      permission: 'reports.view' },
      { id: 'budget-cashflow',    label: 'Ngân sách dòng tiền',               icon: 'fa-solid fa-water',            permission: 'reports.view' },
      { id: 'budget-adjust',      label: 'Điều chỉnh ngân sách',              icon: 'fa-solid fa-pen-to-square',    permission: 'reports.view' },
      { id: 'budget-approve',     label: 'Phê duyệt ngân sách',               icon: 'fa-solid fa-circle-check',     permission: 'jv.approve' },
      { id: 'budget-vs-actual',   label: 'So sánh thực tế với ngân sách',    icon: 'fa-solid fa-chart-line',       permission: 'reports.view' },
      { id: 'budget-alert',       label: 'Cảnh báo vượt ngân sách',           icon: 'fa-solid fa-bell',             permission: 'reports.view' },
      { id: 'budget-analysis',    label: 'Phân tích biến động',               icon: 'fa-solid fa-magnifying-glass-chart', permission: 'reports.view' },
    ]
  },
  {
    id: 'reports', label: 'Báo cáo', icon: 'fa-solid fa-file-chart-line',
    permission: 'reports.view',
    subGroups: [
      {
        label: 'Báo cáo tài chính TT99',
        children: [
          { id: 'tt200',            label: 'Bảng cân đối kế toán (B01)',       icon: 'fa-solid fa-file-contract',    permission: 'reports.view', tabTarget: 'tt200' },
          { id: 'bctc-b02',         label: 'Bảng CĐKT (B02-TT200)',            icon: 'fa-solid fa-table-columns',    permission: 'reports.view' },
          { id: 'bctc-b03',         label: 'Kết quả HĐKD (B03-TT200)',         icon: 'fa-solid fa-chart-line',       permission: 'reports.view' },
          { id: 'rpt-income',       label: 'Kết quả hoạt động kinh doanh',    icon: 'fa-solid fa-chart-bar',        permission: 'reports.view' },
          { id: 'rpt-cashflow',     label: 'Báo cáo lưu chuyển tiền tệ',      icon: 'fa-solid fa-water',            permission: 'reports.view' },
          { id: 'rpt-notes',        label: 'Thuyết minh BCTC',                 icon: 'fa-solid fa-file-lines',       permission: 'reports.view' },
          { id: 'rpt-trial-balance',label: 'Bảng cân đối số phát sinh',        icon: 'fa-solid fa-scale-balanced',   permission: 'reports.view', tabTarget: 'trial-balance' },
        ]
      },
      {
        label: 'Sổ kế toán',
        children: [
          { id: 'rpt-general-journal', label: 'Sổ nhật ký chung',              icon: 'fa-solid fa-journal-whills',   permission: 'reports.view', tabTarget: 'general-journal' },
          { id: 'rpt-cash-ledger',  label: 'Sổ chi tiết tài khoản',            icon: 'fa-solid fa-book-bookmark',    permission: 'reports.view', tabTarget: 'cash-ledger' },
          { id: 'ar-ledger',        label: 'Sổ công nợ phải thu (131)',         icon: 'fa-solid fa-arrow-trend-up',   permission: 'reports.view' },
          { id: 'ap-ledger',        label: 'Sổ công nợ phải trả (331)',         icon: 'fa-solid fa-arrow-trend-down', permission: 'reports.view' },
          { id: 'rpt-cash-book',    label: 'Sổ quỹ tiền mặt',                  icon: 'fa-solid fa-wallet',           permission: 'reports.view' },
          { id: 'rpt-bank-ledger',  label: 'Sổ tiền gửi ngân hàng',            icon: 'fa-solid fa-building-columns', permission: 'reports.view' },
          { id: 'rpt-ap-ledger',    label: 'Sổ công nợ',                        icon: 'fa-solid fa-handshake',        permission: 'reports.view' },
          { id: 'rpt-fa-ledger',    label: 'Sổ tài sản cố định',               icon: 'fa-solid fa-building',         permission: 'reports.view' },
          { id: 'rpt-prod-ledger',  label: 'Sổ chi phí sản xuất',              icon: 'fa-solid fa-industry',         permission: 'reports.view' },
        ]
      },
      {
        label: 'Báo cáo quản trị',
        children: [
          { id: 'rpt-revenue-product', label: 'Doanh thu theo sản phẩm / KH', icon: 'fa-solid fa-chart-line',       permission: 'reports.view' },
          { id: 'rpt-profit-order', label: 'Lợi nhuận theo đơn hàng',         icon: 'fa-solid fa-sack-dollar',      permission: 'reports.view' },
          { id: 'rpt-cost-cc',      label: 'Chi phí theo trung tâm CP',        icon: 'fa-solid fa-circle-nodes',     permission: 'reports.view' },
          { id: 'rpt-cashflow-mgmt',label: 'Báo cáo dòng tiền',               icon: 'fa-solid fa-water',            permission: 'reports.view' },
          { id: 'rpt-ar-aging',     label: 'Công nợ đến hạn',                  icon: 'fa-solid fa-calendar-check',   permission: 'reports.view' },
          { id: 'rpt-inv-slow',     label: 'Tồn kho chậm luân chuyển',         icon: 'fa-solid fa-hourglass',        permission: 'reports.view' },
          { id: 'rpt-dashboard',    label: 'Dashboard quản trị tài chính',     icon: 'fa-solid fa-gauge-high',       permission: 'reports.view', tabTarget: 'dashboard' },
        ]
      }
    ]
  },
  {
    id: 'settings', label: 'Thiết lập kế toán', icon: 'fa-solid fa-gear',
    permission: 'admin.view',
    children: [
      { id: 'setup-company',      label: 'Thiết lập doanh nghiệp',            icon: 'fa-solid fa-building',         permission: 'admin.view' },
      { id: 'setup-fiscal-year',  label: 'Năm tài chính',                     icon: 'fa-solid fa-calendar',         permission: 'admin.view' },
      { id: 'setup-period',       label: 'Kỳ kế toán',                        icon: 'fa-solid fa-calendar-days',   permission: 'admin.view', tabTarget: 'setup-period' },
      { id: 'setup-coa',          label: 'Hệ thống tài khoản',                icon: 'fa-solid fa-list-ol',          permission: 'accounts.view', tabTarget: 'accounts' },
      { id: 'setup-default-acc',  label: 'Tài khoản mặc định',                icon: 'fa-solid fa-star',             permission: 'admin.view' },
      { id: 'setup-dimensions',   label: 'Đối tượng kế toán',                 icon: 'fa-solid fa-circle-nodes',     permission: 'admin.view' },
      { id: 'setup-dept',         label: 'Phòng ban / Nhà máy / Phân xưởng', icon: 'fa-solid fa-sitemap',          permission: 'admin.view' },
      { id: 'setup-currency',     label: 'Loại tiền & Tỷ giá',               icon: 'fa-solid fa-dollar-sign',      permission: 'admin.view' },
      { id: 'setup-voucher-seq',  label: 'Quy tắc đánh số chứng từ',          icon: 'fa-solid fa-hashtag',          permission: 'admin.view' },
      { id: 'setup-posting-rules',label: 'Quy tắc hạch toán tự động',         icon: 'fa-solid fa-robot',            permission: 'admin.view' },
      { id: 'setup-alloc-rules',  label: 'Quy tắc phân bổ & kết chuyển',     icon: 'fa-solid fa-sliders',          permission: 'admin.view' },
      { id: 'setup-approval',     label: 'Quy trình phê duyệt',               icon: 'fa-solid fa-check-double',     permission: 'admin.view' },
      { id: 'setup-print',        label: 'Thiết lập mẫu in',                  icon: 'fa-solid fa-print',            permission: 'admin.view' },
      { id: 'setup-lock',         label: 'Khóa dữ liệu',                      icon: 'fa-solid fa-lock',             permission: 'admin.view' },
      { id: 'users',              label: 'Phân quyền kế toán',                 icon: 'fa-solid fa-users-gear',       permission: 'admin.manage', tabTarget: 'users' },
      { id: 'setup-einvoice',     label: 'Tích hợp hóa đơn điện tử',          icon: 'fa-solid fa-qrcode',           permission: 'admin.view' },
      { id: 'setup-bank-connect', label: 'Tích hợp ngân hàng',                icon: 'fa-solid fa-building-columns', permission: 'admin.view' },
      { id: 'setup-integrations', label: 'Tích hợp hệ thống khác',            icon: 'fa-solid fa-plug',             permission: 'admin.view' },
    ]
  },
];

// =====================================================
//  NAVIGATION REGISTRY — 1 entry / menu id
//  Sinh tự động từ MENU_CONFIG (route = /{groupId}/{menuId}), ghi đè
//  riêng cho TSCĐ (fa-*) và CCDC (tool-*) — 2 phân hệ đã tách thành các
//  màn hình thật sự khác nhau (7 + 8 route/mode riêng biệt).
// =====================================================
const FA_MODE_OVERRIDES = {
  'fa-list':          { route: '/fixed-assets/master',                view: 'fa', mode: 'master' },
  'fa-opening':       { route: '/fixed-assets/opening-balances',       view: 'fa', mode: 'opening-balances' },
  'fa-depreciation':  { route: '/fixed-assets/depreciation-posting',   view: 'fa', mode: 'depreciation-posting' },
  'fa-schedule':      { route: '/fixed-assets/depreciation-schedule',  view: 'fa', mode: 'depreciation-schedule' },
  'fa-transfer':      { route: '/fixed-assets/transfer-suspension',    view: 'fa', mode: 'transfer-suspension' },
  'fa-disposal':      { route: '/fixed-assets/disposal',               view: 'fa', mode: 'disposal' },
  'fa-reconcile':      { route: '/fixed-assets/reconciliation',         view: 'fa', mode: 'reconciliation' },
};
const CCDC_MODE_OVERRIDES = {
  'tool-list':        { route: '/tools/master',              view: 'ccdc', mode: 'master' },
  'tool-opening':     { route: '/tools/opening-balances',     view: 'ccdc', mode: 'opening-balances' },
  'tool-allocate':    { route: '/tools/allocation-posting',   view: 'ccdc', mode: 'allocation-posting' },
  'tool-alloc-table': { route: '/tools/allocation-schedule',  view: 'ccdc', mode: 'allocation-schedule' },
  'tool-transfer':    { route: '/tools/transfer-suspension',  view: 'ccdc', mode: 'transfer-suspension' },
  'tool-broken':      { route: '/tools/broken-lost',          view: 'ccdc', mode: 'broken-lost' },
  'tool-disposal':    { route: '/tools/disposal',             view: 'ccdc', mode: 'disposal' },
  'tool-reconcile':   { route: '/tools/reconciliation',       view: 'ccdc', mode: 'reconciliation' },
};
// NAV-T01/NAV-T02: 6 màn hình Tiền lương + 4 màn hình BHXH & Công đoàn từng dùng
// chung 1 view ('payroll'/'insurance') không phân biệt mode — cùng lỗi gốc đã sửa
// cho TSCĐ/CCDC ở trên. loadPayrollView(mode)/loadInsuranceView(mode) dùng các
// giá trị mode này để chọn subtab mặc định + tiêu đề/mô tả riêng cho từng màn hình.
const PAYROLL_MODE_OVERRIDES = {
  'payroll-employees':  { route: '/payroll/employees',  view: 'payroll', mode: 'employees' },
  'payroll-import':     { route: '/payroll/import',     view: 'payroll', mode: 'import' },
  'payroll-timesheet':  { route: '/payroll/timesheet',  view: 'payroll', mode: 'timesheet' },
  'payroll-calculate':  { route: '/payroll/calculate',  view: 'payroll', mode: 'calculate' },
  'payroll-sheet':      { route: '/payroll/sheet',      view: 'payroll', mode: 'sheet' },
  'payroll-post':       { route: '/payroll/post',       view: 'payroll', mode: 'post' },
};
const INSURANCE_MODE_OVERRIDES = {
  'ins-rate':      { route: '/insurance/rate',      view: 'insurance', mode: 'rate' },
  'ins-run':       { route: '/insurance/run',       view: 'insurance', mode: 'run' },
  'ins-reconcile': { route: '/insurance/reconcile', view: 'insurance', mode: 'reconcile' },
  'ins-post':      { route: '/insurance/post',      view: 'insurance', mode: 'post' },
};

function leafGroupsOf(group) {
  if (group.children) return [group.children];
  if (group.subGroups) return group.subGroups.map((sg) => sg.children);
  return [];
}

function buildNavigationRegistry() {
  const registry = {};
  for (const group of MENU_CONFIG) {
    for (const leaves of leafGroupsOf(group)) {
      for (const item of leaves) {
        const override = FA_MODE_OVERRIDES[item.id] || CCDC_MODE_OVERRIDES[item.id]
          || PAYROLL_MODE_OVERRIDES[item.id] || INSURANCE_MODE_OVERRIDES[item.id];
        const entry = override
          ? { ...override }
          : { route: `/${group.id}/${item.id}`, view: item.tabTarget || item.id, mode: null };
        // NAV-T03: voucherType (loại chứng từ) phải là thuộc tính của ROUTE, không
        // phải của lượt click — đưa vào registry để F5/Back/Forward (vốn tra cứu
        // qua route, không qua opts truyền tay lúc click) vẫn xác định đúng loại
        // chứng từ. Trước đây chỉ MENU_CONFIG.item.voucherType có giá trị này,
        // và activateFromLocation()/popstate không truyền lại được nó.
        if (item.voucherType && entry.voucherType === undefined) entry.voucherType = item.voucherType;
        entry.featureKey = item.id;
        registry[item.id] = entry;
      }
    }
  }
  return registry;
}

export const NAVIGATION_REGISTRY = buildNavigationRegistry();

// route -> menu id, dùng để khôi phục màn hình khi F5 / Back / Forward.
export const ROUTE_INDEX = Object.fromEntries(
  Object.entries(NAVIGATION_REGISTRY).map(([id, entry]) => [entry.route, id])
);

export function resolveEntry(menuId) {
  return NAVIGATION_REGISTRY[menuId] || null;
}

export function menuIdForRoute(pathname) {
  return ROUTE_INDEX[pathname] || null;
}

// =====================================================
//  FEATURE REGISTRY — nguồn trạng thái chức năng tập trung
//  status: 'done' | 'partial' | 'todo' | 'broken' | 'disabled'
//  Key = MENU_CONFIG item.id — LUÔN LUÔN theo id, không còn theo tabTarget,
//  vì từ nay mỗi menu id có 1 route/nội dung riêng nên trạng thái phải
//  khai báo riêng (đặc biệt là 7 màn hình TSCĐ + 8 màn hình CCDC không còn
//  dùng chung 1 trạng thái 'fa'/'ccdc' như trước).
// =====================================================
export const FEATURE_REGISTRY = {
  'dashboard':        'done',
  'rpt-dashboard':    'done',
  'accounting-flow':  'done',
  'reconcile-close':  'done',
  // Automation Batch A/B (2026-07-07): Exception Center v1 — tổng hợp thật từ
  // sales_invoices/bank_payment_orders/bank_statement_lines/vouchers nháp. Xem
  // docs/decisions/2026-07-07_automation-strategy.md mục 6.
  'exception-center': 'partial',
  'accounts':         'done',
  'setup-coa':        'done',
  'ar-customers':     'done',
  'ap-vendors':       'done',
  'jv':               'done',
  'cash-receipt':     'done',
  'cash-payment':     'done',
  'bank-credit':      'done',
  'bank-debit':       'done',
  'trial-balance':        'done',
  'rpt-trial-balance':    'done',
  'cash-ledger':          'done',
  'rpt-cash-ledger':      'done',
  'general-journal':      'done',
  'rpt-general-journal':  'done',
  'tt200':            'done',
  'users':            'done',
  'audit-logs':       'done',
  'setup-currency':   'done',
  'fx-revalue':       'done',
  'closing-entries':  'done',
  'setup-period':     'done',
  'setup-company':    'done',
  'bank-accounts':        'done', // BK-T03 PASS — src/config/testBankAccounts.js
  'bank-balance-report':  'done',
  'bank-transfer-order':  'done', // BK-T04 PASS — src/config/testBankUncWorkflow.js
  // BK-STMT-T01/BK-RECON-T01 (2026-07-07): backend (migration 014/015) đã DONE
  // từ trước — nay thêm UI (loadBankStmtView/loadBankReconView trong app.js).
  'bank-statement-import': 'done',
  'bank-reconcile':        'done',
  'reversal-history': 'done',
  'batch-post':       'done',
  'pending-vouchers': 'done',
  'unposted-vouchers':'done',
  'unposted-list':    'done',
  // Ticket 8 — RPT-B02/B03
  'bctc-b02':         'done',
  'bctc-b03':         'done',
  // RPT-B05-T01 (2026-07-07): cấu trúc 9 phần chuẩn theo mẫu B09-DN (TT99/2025,
  // trích nguyên văn TT99/tmbctc-theo-tt99.docx) + nội dung kế toán tự nhập theo
  // kỳ + bảng phụ tăng giảm TSCĐ tự động. Xem migration 017.
  'rpt-notes':        'partial',
  // Ticket 9 — RPT-SoCN
  'ar-ledger':        'done',
  'ap-ledger':        'done',
  // SALES-INV-T01 (2026-07-07): phạm vi tối thiểu đã duyệt (xem
  // docs/decisions/2026-07-07_sales-invoice-minimal-scope.md) — header-only,
  // KHÔNG SO/giao hàng/tồn kho/giá vốn (phần đó vẫn BLOCKED chờ Blueprint Bán
  // hàng). Backend + UI đầy đủ (CRUD, xác nhận, hạch toán qua PostingEngine,
  // hủy ghi sổ) + test API thật PASS (testSalesInvoice.js). Đã kiểm chứng bằng
  // trình duyệt thật (Playwright, 2026-07-09) PASS — danh sách/filter/phân
  // trang/tạo/sửa/chi tiết/xác nhận→tự động hạch toán/số liệu tiền hàng-thuế-
  // tổng-công nợ đều đúng. Xem docs/project-audit/acceptance/SALES-INV-T01.md.
  'ar-invoice':       'done',
  // PUR-INV-MIN-T01 (2026-07-08): phạm vi tối thiểu đã duyệt (xem
  // docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 2) — header +
  // dòng STOCK/EXPENSE_SERVICE, phiếu nhập tối thiểu + tồn kho cơ bản (không
  // FIFO/AVCO/xuất kho). Backend + UI đầy đủ (CRUD, xác nhận, hạch toán qua
  // PostingEngine, hủy ghi sổ terminal). Đã kiểm chứng bằng trình duyệt thật
  // (Playwright) PASS — xem acceptance/PUR-INV-MIN-T01.md mục 4.3.
  'ap-invoice':       'done',
  // PUR-ALLOC-T01 (2026-07-08): phạm vi đầy đủ theo quyết định xác nhận + chỉnh sửa (xem
  // docs/decisions/2026-07-08_pur-alloc-scope-confirmation.md) — bắt buộc cả 3 trường hợp
  // (còn nguyên/bán một phần/bán hết) qua ledger inventory_issue_allocations, chỉ hỗ trợ
  // source_mode=DIRECT (REALLOCATION là ticket sau). Đã kiểm chứng bằng trình duyệt thật
  // (Playwright) PASS — xem acceptance/PUR-ALLOC-T01.md mục 6.3.
  'inv-cost-alloc':   'done',
  // SALE-DISC-T01 (2026-07-09): chỉ áp dụng hóa đơn ĐÃ posted (hóa đơn draft sửa trực tiếp qua
  // updateInvoice() có sẵn, không cần chứng từ riêng). "Giá trị còn có thể giảm" tính động từ
  // SUM(sales_discount_lines đã posted) — không sửa trực tiếp sales_invoices gốc. Đã kiểm
  // chứng bằng trình duyệt thật (Playwright) PASS — xem acceptance/SALE-DISC-T01.md mục 3.3.
  'ar-discount':      'done',
  // SALE-QUOTE-T01 (2026-07-09): theo từng dòng hàng hóa/dịch vụ, mã hàng tự do (chưa có danh
  // mục hàng hóa). Không hạch toán — không PostingEngine/posting_rules. Chuyển đổi tạo
  // sales_invoices draft mới (snapshot, không liên kết động) qua createInvoice() có sẵn. Đã
  // kiểm chứng bằng trình duyệt thật (Playwright) PASS (phát hiện + sửa 1 bug UI mất dữ liệu
  // khi thêm dòng) — xem acceptance/SALE-QUOTE-T01.md mục 3.3.
  'ar-quote':         'done',
  // Chấm công – Tiền lương (NAV-T01, 2026-07-06: đã tách 6 id thành route/mode
  // riêng qua PAYROLL_MODE_OVERRIDES + loadPayrollView(mode) — không còn dùng
  // chung 1 view không phân biệt như trước)
  'payroll-employees': 'done',
  'payroll-import':    'done',
  'payroll-timesheet':  'done',
  'payroll-calculate':  'done',
  'payroll-sheet':      'done',
  'payroll-post':       'done',
  // NAV-T04 (2026-07-06): loadPayAdjView()/loadPaySlipView() đã sửa lỗi scope
  // (trước đây khai báo ngoài closure DOMContentLoaded → ReferenceError khi mở).
  // PAY-ADJ-T01 (2026-07-07): điều tra "test tạo mới thật qua UI trả lỗi
  // validate" — xác nhận KHÔNG phải bug: toàn bộ nhân viên mẫu trong
  // MinERP_DEV đều status='0' (nghỉ việc) nên bị từ chối đúng theo nghiệp vụ.
  // Test với 1 nhân viên status='1' xác nhận luồng CRUD (tạo/sửa/xóa điều
  // chỉnh công) hoạt động đúng đầu-cuối — xem testPayrollAdjustment.js (14/14
  // PASS) và acceptance/PAY-ADJ-T01.md. Nâng lên 'done'.
  'payroll-adjustment': 'done',
  // PAY-REPORT-T01 (2026-07-07): tổng hợp lương/BHXH theo bộ phận, tính từ
  // pr_run_lines/ins_run_lines đã có — không tạo bảng mới.
  'payroll-report':     'partial',
  // PAY-SLIP-T01 (2026-07-09): xác nhận danh sách + chi tiết + in với dữ liệu THẬT
  // (nhân viên/bảng công/kỳ lương tính qua computeRun()) — trước đợt này chỉ xác
  // nhận được trạng thái rỗng. testPayrollSlip.js (27/27 PASS) + Playwright PASS
  // (danh sách, modal chi tiết đúng số liệu, nút "In phiếu" mở popup đúng nội
  // dung). Xem docs/project-audit/acceptance/PAY-SLIP-T01.md.
  'payroll-slip':       'done',
  // BHXH & Công đoàn (NAV-T02, 2026-07-06: đã tách 4 id thành route/mode riêng
  // qua INSURANCE_MODE_OVERRIDES + loadInsuranceView(mode))
  'ins-rate':      'done',
  'ins-run':       'done',
  'ins-reconcile': 'done',
  'ins-post':      'done',

  // --- Tài sản cố định — 7 màn hình tách riêng (sửa kiến trúc navigation) ---
  // done: API + dữ liệu đầy đủ, không thiếu phần nào so với yêu cầu màn hình.
  // 2026-07-06: đã triển khai GET .../movements + GET .../import-history (xem
  // docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md, đã duyệt) —
  // nâng fa-opening/fa-transfer lên 'done' (list+import/modal+lịch sử đủ).
  'fa-list':          'done',
  'fa-depreciation':  'done',
  'fa-schedule':      'done',
  'fa-reconcile':     'done',
  'fa-opening':       'done',
  'fa-transfer':      'done',
  // NAV-T06 (2026-07-07): đã thêm 2 ô nhập "giá bán"/"chi phí thanh lý" vào modal
  // DISPOSAL (chỉ hiện khi mv-type=DISPOSAL) — backend (fa_movements.disposal_proceeds/
  // disposal_cost, FixedAssetService.dispose()) đã hỗ trợ sẵn từ trước, chỉ thiếu UI.
  // Test: testNavT06FaDisposal.js (5/5 PASS, xác nhận giá trị lưu đúng qua API thật).
  'fa-disposal':      'done',

  // --- CCDC — 8 màn hình tách riêng, cùng lý do như trên ---
  'tool-list':        'done',
  'tool-allocate':    'done',
  'tool-alloc-table': 'done',
  'tool-reconcile':   'done',
  'tool-opening':     'done',
  'tool-transfer':    'done',
  'tool-broken':      'done',
  // tool-disposal vẫn 'partial' — NHƯNG lý do khác với fa-disposal (đã sửa nhầm lẫn
  // trong ghi chú cũ khi rà soát NAV-T06): xác minh trực tiếp schema DB xác nhận
  // `tool_movements` KHÔNG có cột disposal_proceeds/disposal_cost (khác fa_movements),
  // và `ToolService.writeOff()` không đọc/dùng 2 field này — đây không phải "thiếu UI"
  // mà là tính năng chưa có ở tầng dữ liệu cho CCDC. Không tự thêm cột DB khi chưa có
  // đề xuất/duyệt riêng (CLAUDE.md §4) — ghi lại thành ticket mới nếu cần (không phải
  // NAV-T06, vì phạm vi ticket đó không bao gồm thay đổi schema).
  'tool-disposal':    'partial',
};

export function getFeatureStatus(menuId) {
  return FEATURE_REGISTRY[menuId] || 'todo';
}

export function isFeatureUsable(menuId) {
  const status = getFeatureStatus(menuId);
  return status === 'done' || status === 'partial';
}

// =====================================================
//  NAV-T04 — Feature status theo môi trường
//  Không có bundler/build step trong dự án này (public/ phục vụ tĩnh qua
//  Express), nên đây là 1 cờ cấu hình tường minh thay vì biến môi trường
//  build-time.
//
//  IFS-TT99-AUDIT-T01 (2026-07-09): người phụ trách yêu cầu KHÔNG được để
//  menu hiển thị nhưng bấm vào chỉ báo "Sắp có" trong hệ thống chính —
//  đổi mặc định thành FALSE (trước đây TRUE). 174/250 menu vẫn ở trạng
//  thái 'todo' (chưa có backend/UI thật) — nay ẩn hẳn khỏi sidebar thay vì
//  hiện kèm badge "Sắp có". Xem docs/project-audit/ifs-tt99-status-audit.md.
//
//  'partial' (4 mục: exception-center, rpt-notes, payroll-report,
//  tool-disposal) KHÔNG bị cờ này chi phối nữa — các mục này đã có UI +
//  dữ liệu thật (không phải placeholder rỗng như 'todo'), chỉ chưa đạt đủ
//  10 tiêu chí "hoàn thành" (xem audit). Tự gắn nhãn rõ "Đang hoàn thiện"
//  ngay trên sidebar — đúng lựa chọn thứ 2 mà người phụ trách cho phép
//  ("ẩn HOẶC ghi rõ trạng thái"), nên vẫn hiển thị thay vì ẩn.
// =====================================================
export const SHOW_DEVELOPMENT_FEATURES = false;

// status 'broken'/'hidden' luôn ẩn bất kể cờ. 'partial' luôn hiện (đã có nội
// dung thật, tự gắn nhãn "Đang hoàn thiện"). Chỉ 'todo' (placeholder thuần,
// chưa có gì) bị ẩn khi cờ tắt — đây là đúng nhóm menu gây ra hiện tượng
// "Sắp có" mà IFS-TT99-AUDIT-T01 yêu cầu xử lý.
// Tham số showDevFeatures thứ 2 (mặc định = cờ thật) chỉ để test có thể kiểm
// tra quy tắc ẩn/hiện mà không cần mutate module-level const.
export function isMenuVisible(menuId, showDevFeatures = SHOW_DEVELOPMENT_FEATURES) {
  const status = getFeatureStatus(menuId);
  if (status === 'broken' || status === 'hidden') return false;
  if (status === 'todo' && !showDevFeatures) return false;
  return true;
}
