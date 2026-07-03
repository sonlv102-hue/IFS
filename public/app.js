/* ----------------------------------------------------
   MiniERP Frontend Application Logic (Single Page App)
   Includes Dashboard, Accounts, Partners, Vouchers,
   Trial Balance, Cash Book, General Journal, and Audit Logs
   ---------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  
  // App States
  let user = null;
  let token = null;
  let activeTab = 'dashboard';
  let currentPage = 1;
  const itemsPerPage = 15;

  // DOM Elements
  const appContainer = document.getElementById('app-container');
  const loginScreen = document.getElementById('login-screen');
  const loginForm = document.getElementById('login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const loginError = document.getElementById('login-error');
  
  const sidebar = document.getElementById('app-sidebar');
  const userDisplayName = document.getElementById('user-display-name');
  const userRoleName = document.getElementById('user-role-name');
  const sidebarMenu = document.getElementById('sidebar-menu');
  const btnLogout = document.getElementById('btn-logout');
  
  const mainContent = document.getElementById('app-content');
  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');
  const tabContent = document.getElementById('tab-content');
  const currentDateEl = document.getElementById('current-date');

  // Modal elements
  const modalContainer = document.getElementById('modal-container');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  // Set Current Date in Header
  const today = new Date();
  currentDateEl.innerText = today.toLocaleDateString('vi-VN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  // Modal Control Helpers
  function openModal(title, htmlContent) {
    modalTitle.innerText = title;
    modalBody.innerHTML = htmlContent;
    modalContainer.classList.remove('hidden');
  }

  function closeModal() {
    modalContainer.classList.add('hidden');
    modalBody.innerHTML = '';
  }

  modalCloseBtn.addEventListener('click', closeModal);
  modalContainer.addEventListener('click', (e) => {
    if (e.target === modalContainer) closeModal();
  });

  // Check existing login session on load
  const storedToken = localStorage.getItem('minierp_token');
  const storedUser = localStorage.getItem('minierp_user');
  if (storedToken && storedUser) {
    token = storedToken;
    user = JSON.parse(storedUser);
    setupAppSession();
  }

  // Handle Login Form Submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    loginError.innerText = '';

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const result = await response.json();

      if (result.success) {
        token = result.data.token;
        user = result.data.user;

        localStorage.setItem('minierp_token', token);
        localStorage.setItem('minierp_user', JSON.stringify(user));

        setupAppSession();
      } else {
        loginError.innerText = result.error.message || 'Đăng nhập thất bại.';
        loginError.classList.remove('hidden');
      }
    } catch (err) {
      console.error('Login error:', err);
      loginError.innerText = 'Không thể kết nối đến máy chủ.';
      loginError.classList.remove('hidden');
    }
  });

  // Handle Logout
  btnLogout.addEventListener('click', () => {
    localStorage.removeItem('minierp_token');
    localStorage.removeItem('minierp_user');
    user = null;
    token = null;
    
    appContainer.classList.add('logged-out');
    loginScreen.classList.remove('hidden');
    sidebar.classList.add('hidden');
    mainContent.classList.add('hidden');
    
    loginForm.reset();
  });

  // Setup UI Session after login
  function setupAppSession() {
    appContainer.classList.remove('logged-out');
    loginScreen.classList.add('hidden');
    sidebar.classList.remove('hidden');
    mainContent.classList.remove('hidden');

    userDisplayName.innerText = user.username;
    userRoleName.innerText = user.roleName || 'Người dùng';

    renderSidebarMenu();
    navigateTo(activeTab);
  }

  // Render Sidebar Menu dynamically based on User Permissions
  function renderSidebarMenu() {
    sidebarMenu.innerHTML = '';
    const perms = user.permissions || [];

    // Helper to add menu item
    const addMenuItem = (tabId, label, iconClass, active = false) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <a class="nav-link ${active ? 'active' : ''}" data-tab="${tabId}">
          <i class="${iconClass}"></i>
          <span>${label}</span>
        </a>
      `;
      li.querySelector('a').addEventListener('click', (e) => {
        document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
        e.currentTarget.classList.add('active');
        navigateTo(tabId);
      });
      sidebarMenu.appendChild(li);
    };

    // Helper to add section title
    const addSectionTitle = (title) => {
      const li = document.createElement('li');
      li.className = 'menu-section-title';
      li.innerText = title;
      sidebarMenu.appendChild(li);
    };

    // Dashboard (visible to all authorized)
    if (perms.includes('dashboard.view')) {
      addMenuItem('dashboard', 'Trang Tổng Quan', 'fa-solid fa-chart-line', activeTab === 'dashboard');
    }

    // Catalogs Section
    if (perms.includes('accounts.view') || perms.includes('partners.view')) {
      addSectionTitle('Danh mục từ điển');
      if (perms.includes('accounts.view')) {
        addMenuItem('accounts', 'Tài khoản Kế toán', 'fa-solid fa-list-ol', activeTab === 'accounts');
      }
      if (perms.includes('partners.view')) {
        addMenuItem('partners', 'Khách hàng & Đối tác', 'fa-solid fa-address-book', activeTab === 'partners');
      }
    }

    // Transactions Section
    if (perms.includes('jv.view') || perms.includes('cash.view') || perms.includes('bank.view')) {
      addSectionTitle('Nhiệm vụ & Giao dịch');
      if (perms.includes('jv.view')) {
        addMenuItem('jv', 'Phiếu Kế toán (PK1)', 'fa-solid fa-file-invoice-dollar', activeTab === 'jv');
      }
      if (perms.includes('cash.view')) {
        addMenuItem('cash', 'Thu Chi Tiền Mặt', 'fa-solid fa-wallet', activeTab === 'cash');
      }
      if (perms.includes('bank.view')) {
        addMenuItem('bank', 'Thu Chi Ngân Hàng', 'fa-solid fa-building-columns', activeTab === 'bank');
      }
    }

    // Financial Reports & Audits Section
    if (perms.includes('reports.view') || perms.includes('admin.view')) {
      addSectionTitle('Báo cáo & Kiểm toán');
      if (perms.includes('reports.view')) {
        addMenuItem('trial-balance', 'Bảng cân đối phát sinh', 'fa-solid fa-scale-balanced', activeTab === 'trial-balance');
        addMenuItem('cash-ledger', 'Sổ quỹ / Sổ chi tiết', 'fa-solid fa-book-bookmark', activeTab === 'cash-ledger');
        addMenuItem('general-journal', 'Sổ Nhật ký chung', 'fa-solid fa-journal-whills', activeTab === 'general-journal');
      }
      if (perms.includes('admin.view')) {
        addMenuItem('audit-logs', 'Nhật ký hệ thống', 'fa-solid fa-user-shield', activeTab === 'audit-logs');
      }
    }
  }

  // Navigate to a specific Tab View
  function navigateTo(tabId) {
    activeTab = tabId;
    currentPage = 1;
    
    if (tabId === 'dashboard') {
      pageTitle.innerText = 'Trang Tổng Quan';
      pageSubtitle.innerText = 'Xem báo cáo tổng hợp và số liệu tài chính hiện tại';
      loadDashboardView();
    } else if (tabId === 'accounts') {
      pageTitle.innerText = 'Danh mục Tài khoản';
      pageSubtitle.innerText = 'Hệ thống tài chính tài khoản kế toán (Chart of Accounts)';
      loadAccountsView();
    } else if (tabId === 'partners') {
      pageTitle.innerText = 'Danh mục Đối tác';
      pageSubtitle.innerText = 'Khách hàng, nhà cung cấp, và nhân viên nội bộ';
      loadPartnersView();
    } else if (['jv', 'cash', 'bank'].includes(tabId)) {
      const type = tabId === 'jv' ? 'PK1' : tabId === 'cash' ? 'PC1' : 'BN1';
      pageTitle.innerText = getTabTitle(tabId);
      pageSubtitle.innerText = `Quản trị chứng từ phân hệ ${getTabTitle(tabId).toLowerCase()}`;
      loadVouchersView(type);
    } else if (tabId === 'trial-balance') {
      pageTitle.innerText = 'Bảng Cân Đối Phát Sinh Tài Khoản';
      pageSubtitle.innerText = 'Xem tổng phát sinh Nợ/Có và số dư cuối kỳ hệ thống tài khoản';
      loadTrialBalanceView();
    } else if (tabId === 'cash-ledger') {
      pageTitle.innerText = 'Sổ Quỹ & Sổ Chi Tiết Tài Khoản';
      pageSubtitle.innerText = 'Truy xuất toàn bộ lịch sử phát sinh và số dư lũy kế của một tài khoản';
      loadCashLedgerView();
    } else if (tabId === 'general-journal') {
      pageTitle.innerText = 'Sổ Nhật Ký Chung';
      pageSubtitle.innerText = 'Liệt kê trình tự thời gian các bút toán định khoản kép đã ghi sổ';
      loadGeneralJournalView();
    } else if (tabId === 'audit-logs') {
      pageTitle.innerText = 'Nhật Ký Kiểm Toán Hệ Thống';
      pageSubtitle.innerText = 'Theo dõi chi tiết lịch sử thao tác của các thành viên kế toán';
      loadAuditLogsView();
    }
  }

  // Helper to format currency VND
  function formatVND(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  }

  // Helper to get tab readable title
  function getTabTitle(tabId) {
    switch (tabId) {
      case 'accounts': return 'Tài khoản Kế toán';
      case 'partners': return 'Danh mục Khách hàng & Đối tác';
      case 'jv': return 'Phiếu Kế toán (PK1)';
      case 'cash': return 'Quản lý Thu Chi Tiền Mặt';
      case 'bank': return 'Quản lý Thu Chi Ngân Hàng';
      default: return 'Chức năng';
    }
  }

  // API Call helper
  async function apiCall(url, options = {}) {
    const defaultHeaders = { 'Authorization': `Bearer ${token}` };
    const mergedHeaders = { ...defaultHeaders, ...(options.headers || {}) };
    
    try {
      const response = await fetch(url, { ...options, headers: mergedHeaders });
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error?.message || 'Có lỗi xảy ra.');
      }
      return result;
    } catch (err) {
      console.error(`API Call failed (${url}):`, err);
      throw err;
    }
  }

  /* ==========================================
     TAB VIEW: DASHBOARD
     ========================================== */
  async function loadDashboardView() {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải dữ liệu tài chính từ SQL Server...</p>
      </div>
    `;

    try {
      const result = await apiCall('/api/v1/dashboard/metrics');
      renderDashboardData(result.data);
    } catch (err) {
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi tải dữ liệu:</strong> ${err.message}
        </div>
      `;
    }
  }

  function renderDashboardData(data) {
    const { metrics, transaction_counts, recent_transactions, master_data } = data;

    let metricsHtml = `
      <div class="metrics-grid">
        <div class="glass-card metric-card cash">
          <div class="metric-header">
            <span>TỒN QUỸ TIỀN MẶT</span>
            <div class="metric-icon"><i class="fa-solid fa-money-bill-1-wave"></i></div>
          </div>
          <div class="metric-value">${formatVND(metrics.cash_balance)}</div>
          <span class="text-muted" style="font-size: 11px;">Tài khoản 1111/1112</span>
        </div>

        <div class="glass-card metric-card bank">
          <div class="metric-header">
            <span>TIỀN GỬI NGÂN HÀNG</span>
            <div class="metric-icon"><i class="fa-solid fa-building-columns"></i></div>
          </div>
          <div class="metric-value">${formatVND(metrics.bank_balance)}</div>
          <span class="text-muted" style="font-size: 11px;">Tài khoản 112*</span>
        </div>

        <div class="glass-card metric-card ar">
          <div class="metric-header">
            <span>PHẢI THU KHÁCH HÀNG</span>
            <div class="metric-icon"><i class="fa-solid fa-file-invoice"></i></div>
          </div>
          <div class="metric-value">${formatVND(metrics.accounts_receivable)}</div>
          <span class="text-muted" style="font-size: 11px;">Công nợ thu hồi (TK 131)</span>
        </div>

        <div class="glass-card metric-card ap">
          <div class="metric-header">
            <span>PHẢI TRẢ NHÀ CUNG CẤP</span>
            <div class="metric-icon"><i class="fa-solid fa-receipt"></i></div>
          </div>
          <div class="metric-value">${formatVND(metrics.accounts_payable)}</div>
          <span class="text-muted" style="font-size: 11px;">Công nợ phải trả (TK 331)</span>
        </div>
      </div>
    `;

    let transactionsRows = '';
    if (recent_transactions && recent_transactions.length > 0) {
      recent_transactions.forEach(tx => {
        const dateStr = new Date(tx.ngay_ct).toLocaleDateString('vi-VN');
        const badgeClass = getVoucherBadgeClass(tx.ma_ct);
        transactionsRows += `
          <tr style="cursor: pointer;" class="recent-tx-row" data-stt-rec="${tx.stt_rec.trim()}" data-ma-ct="${tx.ma_ct.trim()}">
            <td><span class="voucher-badge ${badgeClass}">${tx.ma_ct}</span></td>
            <td>${dateStr}</td>
            <td style="font-weight: 500;">${tx.so_ct}</td>
            <td>${tx.description || 'Không có diễn giải'}</td>
            <td class="text-right" style="font-weight: 600; color: var(--primary);">${formatVND(tx.total_amount)}</td>
          </tr>
        `;
      });
    } else {
      transactionsRows = `<tr><td colspan="5" style="text-align: center;" class="text-muted">Không có giao dịch gần đây</td></tr>`;
    }

    const tableHtml = `
      <div class="glass-card data-table-container">
        <div class="section-header-row">
          <h3>Giao dịch gần đây (Sổ cái ct00)</h3>
          <span class="text-muted" style="font-size: 12px;"><i class="fa-solid fa-database"></i> Live DEV DB</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Loại</th>
              <th>Ngày CT</th>
              <th>Số CT</th>
              <th>Diễn giải chứng từ</th>
              <th class="text-right">Tổng giá trị</th>
            </tr>
          </thead>
          <tbody>
            ${transactionsRows}
          </tbody>
        </table>
      </div>
    `;

    let statsItems = `
      <div class="stat-item">
        <div class="stat-item-icon" style="background: rgba(99, 102, 241, 0.1); color: var(--primary);">
          <i class="fa-solid fa-list-ol"></i>
        </div>
        <div class="stat-item-info">
          <h5>Hệ thống tài khoản</h5>
          <span>Danh mục dmtk</span>
        </div>
        <div class="stat-item-value">${master_data.accounts_count}</div>
      </div>
      <div class="stat-item">
        <div class="stat-item-icon" style="background: rgba(16, 185, 129, 0.1); color: var(--success);">
          <i class="fa-solid fa-address-book"></i>
        </div>
        <div class="stat-item-info">
          <h5>Danh bạ đối tác</h5>
          <span>Danh mục dmkh</span>
        </div>
        <div class="stat-item-value">${master_data.partners_count}</div>
      </div>
    `;

    if (transaction_counts && transaction_counts.length > 0) {
      transaction_counts.forEach(stat => {
        const name = getVoucherName(stat.ma_ct);
        const icon = getVoucherIcon(stat.ma_ct);
        statsItems += `
          <div class="stat-item">
            <div class="stat-item-icon" style="background: rgba(255, 255, 255, 0.03); color: var(--text-muted);">
              <i class="${icon}"></i>
            </div>
            <div class="stat-item-info">
              <h5>${name} (${stat.ma_ct})</h5>
              <span>Số lượng giao dịch</span>
            </div>
            <div class="stat-item-value">${stat.count}</div>
          </div>
        `;
      });
    }

    const statsHtml = `
      <div class="glass-card stats-list-container">
        <div class="section-header-row">
          <h3>Thống kê danh mục</h3>
        </div>
        <div class="stats-list">
          ${statsItems}
        </div>
      </div>
    `;

    tabContent.innerHTML = `
      ${metricsHtml}
      <div class="dashboard-details-grid">
        ${tableHtml}
        ${statsHtml}
      </div>
    `;

    // Bind click to open voucher detail popup
    document.querySelectorAll('.recent-tx-row').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-stt-rec');
        const type = row.getAttribute('data-ma-ct');
        viewVoucherDetails(type, id);
      });
    });
  }

  /* ==========================================
     TAB VIEW: CHART OF ACCOUNTS
     ========================================== */
  async function loadAccountsView(searchQuery = '') {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải danh mục tài khoản...</p>
      </div>
    `;

    try {
      const url = searchQuery ? `/api/v1/accounts?search=${encodeURIComponent(searchQuery)}` : '/api/v1/accounts';
      const result = await apiCall(url);
      renderAccountsTable(result.data, searchQuery);
    } catch (err) {
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi tải dữ liệu:</strong> ${err.message}
        </div>
      `;
    }
  }

  function renderAccountsTable(accounts, searchQuery) {
    let rows = '';
    if (accounts && accounts.length > 0) {
      accounts.forEach(ac => {
        const level = parseInt(ac.bac_tk || 1);
        const padding = (level - 1) * 16;
        const indentStyle = padding > 0 ? `style="padding-left: ${padding + 12}px;"` : '';
        const levelBadge = `<span class="badge" style="background: rgba(255,255,255,0.05); color: var(--text-muted); font-size: 10px;">Cấp ${level}</span>`;
        
        rows += `
          <tr>
            <td ${indentStyle}><strong style="color: var(--primary);">${ac.tk}</strong></td>
            <td>${ac.ten_tk}</td>
            <td>${ac.tk_me || '-'}</td>
            <td>${levelBadge}</td>
            <td>${ac.loai_tk === '1' ? 'Nợ' : ac.loai_tk === '2' ? 'Có' : 'Lưỡng tính'}</td>
            <td>
              <span class="status-badge ${ac.status === '1' ? 'status-posted' : 'status-draft'}">
                ${ac.status === '1' ? 'Hoạt động' : 'Ngừng'}
              </span>
            </td>
          </tr>
        `;
      });
    } else {
      rows = `<tr><td colspan="6" style="text-align: center;" class="text-muted">Không tìm thấy tài khoản phù hợp</td></tr>`;
    }

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="search-input-wrapper">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="acct-search" placeholder="Tìm kiếm theo mã tài khoản hoặc tên tài khoản..." value="${searchQuery}">
          </div>
          <button id="btn-acct-search" class="btn btn-primary"><i class="fa-solid fa-search"></i> Lọc</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Số tài khoản</th>
              <th>Tên tài khoản kế toán</th>
              <th>Tài khoản mẹ</th>
              <th>Cấp bậc</th>
              <th>Tính chất</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;

    const searchInput = document.getElementById('acct-search');
    const searchBtn = document.getElementById('btn-acct-search');
    
    const triggerSearch = () => {
      loadAccountsView(searchInput.value.trim());
    };

    searchBtn.addEventListener('click', triggerSearch);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') triggerSearch();
    });
  }

  /* ==========================================
     TAB VIEW: CUSTOMERS & PARTNERS
     ========================================== */
  async function loadPartnersView(searchQuery = '', filterType = '') {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải danh mục đối tác...</p>
      </div>
    `;

    try {
      let url = `/api/v1/partners?page=${currentPage}&limit=${itemsPerPage}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;
      if (filterType) url += `&type=${filterType}`;
      
      const result = await apiCall(url);
      renderPartnersTable(result.data, searchQuery, filterType);
    } catch (err) {
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi tải dữ liệu:</strong> ${err.message}
        </div>
      `;
    }
  }

  function renderPartnersTable(data, searchQuery, filterType) {
    const { items, total, page, limit } = data;
    
    let rows = '';
    if (items && items.length > 0) {
      items.forEach(pt => {
        let typeLabels = [];
        if (pt.kh_yn === 1) typeLabels.push('<span class="badge" style="background: rgba(16,185,129,0.15); color: #34d399;">Khách hàng</span>');
        if (pt.cc_yn === 1) typeLabels.push('<span class="badge" style="background: rgba(99,102,241,0.15); color: #a5b4fc;">Nhà cung cấp</span>');
        if (pt.nvbp_yn === 1) typeLabels.push('<span class="badge" style="background: rgba(245,158,11,0.15); color: #fde047;">Nhân viên</span>');
        
        rows += `
          <tr>
            <td><strong style="color: var(--primary);">${pt.ma_kh}</strong></td>
            <td style="font-weight: 500;">${pt.ten_kh}</td>
            <td>${pt.ma_so_thue || '-'}</td>
            <td>${pt.dia_chi || '-'}</td>
            <td>${typeLabels.join(' ')}</td>
            <td>
              <span class="status-badge ${pt.status === '1' ? 'status-posted' : 'status-draft'}">
                ${pt.status === '1' ? 'Hoạt động' : 'Khóa'}
              </span>
            </td>
          </tr>
        `;
      });
    } else {
      rows = `<tr><td colspan="6" style="text-align: center;" class="text-muted">Không tìm thấy đối tác phù hợp</td></tr>`;
    }

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="search-input-wrapper">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="partner-search" placeholder="Tìm theo mã, tên đối tác hoặc mã số thuế..." value="${searchQuery}">
          </div>
          <select id="partner-type-filter" class="form-group" style="padding: 10px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); color: var(--text-main); border-radius: var(--radius-sm); outline: none;">
            <option value="" ${filterType === '' ? 'selected' : ''}>Tất cả phân loại</option>
            <option value="customer" ${filterType === 'customer' ? 'selected' : ''}>Khách hàng</option>
            <option value="supplier" ${filterType === 'supplier' ? 'selected' : ''}>Nhà cung cấp</option>
            <option value="employee" ${filterType === 'employee' ? 'selected' : ''}>Nhân viên bộ phận</option>
          </select>
          <button id="btn-partner-search" class="btn btn-primary"><i class="fa-solid fa-search"></i> Lọc</button>
          <button id="btn-create-partner" class="btn btn-primary" style="background: var(--success); box-shadow: 0 4px 12px var(--success-glow);"><i class="fa-solid fa-plus"></i> Thêm mới</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã đối tác</th>
              <th>Tên khách hàng / Nhà cung cấp</th>
              <th>Mã số thuế</th>
              <th>Địa chỉ</th>
              <th>Phân loại</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <div class="pagination-footer">
          <div>Hiển thị ${items.length}/${total} bản ghi (Trang ${page}/${Math.ceil(total/limit) || 1})</div>
          <div class="pagination-controls">
            <button id="btn-prev-page" class="btn-action" ${page <= 1 ? 'disabled style="opacity: 0.5;"' : ''}><i class="fa-solid fa-chevron-left"></i> Trước</button>
            <button id="btn-next-page" class="btn-action" ${page >= Math.ceil(total/limit) ? 'disabled style="opacity: 0.5;"' : ''}>Sau <i class="fa-solid fa-chevron-right"></i></button>
          </div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById('partner-search');
    const typeSelect = document.getElementById('partner-type-filter');
    const searchBtn = document.getElementById('btn-partner-search');
    const createBtn = document.getElementById('btn-create-partner');
    const prevPageBtn = document.getElementById('btn-prev-page');
    const nextPageBtn = document.getElementById('btn-next-page');

    const runFilter = () => {
      currentPage = 1;
      loadPartnersView(searchInput.value.trim(), typeSelect.value);
    };

    searchBtn.addEventListener('click', runFilter);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') runFilter();
    });
    typeSelect.addEventListener('change', runFilter);

    prevPageBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        loadPartnersView(searchInput.value.trim(), typeSelect.value);
      }
    });

    nextPageBtn.addEventListener('click', () => {
      if (currentPage < Math.ceil(total/limit)) {
        currentPage++;
        loadPartnersView(searchInput.value.trim(), typeSelect.value);
      }
    });

    createBtn.addEventListener('click', openCreatePartnerModal);
  }

  function openCreatePartnerModal() {
    const htmlForm = `
      <form id="create-partner-form">
        <div class="form-row">
          <div class="form-group">
            <label for="p-code"><i class="fa-solid fa-barcode"></i> Mã đối tác (Duy nhất)</label>
            <input type="text" id="p-code" placeholder="Ví dụ: KH_ANHONG, NCC_YARN" required>
          </div>
          <div class="form-group">
            <label for="p-name"><i class="fa-solid fa-user"></i> Tên đối tác</label>
            <input type="text" id="p-name" placeholder="Tên công ty hoặc cá nhân" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="p-mst"><i class="fa-solid fa-landmark"></i> Mã số thuế</label>
            <input type="text" id="p-mst" placeholder="Nhập mã số thuế doanh nghiệp">
          </div>
          <div class="form-group">
            <label for="p-email"><i class="fa-solid fa-envelope"></i> Email liên hệ</label>
            <input type="email" id="p-email" placeholder="example@email.com">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="p-phone"><i class="fa-solid fa-phone"></i> Điện thoại</label>
            <input type="text" id="p-phone" placeholder="Số điện thoại di động/bàn">
          </div>
          <div class="form-group">
            <label for="p-address"><i class="fa-solid fa-location-dot"></i> Địa chỉ</label>
            <input type="text" id="p-address" placeholder="Địa chỉ trụ sở/nhà riêng">
          </div>
        </div>
        <div style="margin-bottom: 24px; border: 1px solid var(--border-color); padding: 16px; border-radius: var(--radius-sm); background: rgba(255,255,255,0.01);">
          <label style="display: block; font-size: 13px; font-weight: 500; color: var(--text-muted); margin-bottom: 12px;">Phân loại đối tác</label>
          <div style="display: flex; gap: 24px;">
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer;">
              <input type="checkbox" id="p-is-kh" style="width: auto;"> Khách hàng
            </label>
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer;">
              <input type="checkbox" id="p-is-cc" style="width: auto;"> Nhà cung cấp
            </label>
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer;">
              <input type="checkbox" id="p-is-nv" style="width: auto;"> Nhân viên nội bộ
            </label>
          </div>
        </div>
        <div id="partner-form-error" class="alert alert-danger hidden"></div>
        <div style="display: flex; justify-content: flex-end; gap: 12px;">
          <button type="button" class="btn btn-action" id="btn-partner-cancel">Hủy</button>
          <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Lưu danh mục</button>
        </div>
      </form>
    `;

    openModal('Thêm Mới Đối Tác', htmlForm);

    document.getElementById('btn-partner-cancel').addEventListener('click', closeModal);
    document.getElementById('create-partner-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('partner-form-error');
      errEl.classList.add('hidden');

      const payload = {
        ma_kh: document.getElementById('p-code').value.trim().toUpperCase(),
        ten_kh: document.getElementById('p-name').value.trim(),
        ma_so_thue: document.getElementById('p-mst').value.trim(),
        dia_chi: document.getElementById('p-address').value.trim(),
        dien_thoai: document.getElementById('p-phone').value.trim(),
        e_mail: document.getElementById('p-email').value.trim(),
        kh_yn: document.getElementById('p-is-kh').checked ? 1 : 0,
        cc_yn: document.getElementById('p-is-cc').checked ? 1 : 0,
        nvbp_yn: document.getElementById('p-is-nv').checked ? 1 : 0
      };

      try {
        await apiCall('/api/v1/partners', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        closeModal();
        loadPartnersView();
      } catch (err) {
        errEl.innerText = err.message || 'Lỗi thêm đối tác mới.';
        errEl.classList.remove('hidden');
      }
    });
  }

  /* ==========================================
     TAB VIEW: TRANSACTIONS & VOUCHERS
     ========================================== */
  async function loadVouchersView(type, searchQuery = '') {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải danh sách chứng từ ${type}...</p>
      </div>
    `;

    try {
      let url = `/api/v1/vouchers/${type}?page=${currentPage}&limit=${itemsPerPage}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;
      
      const result = await apiCall(url);
      renderVouchersTable(type, result.data, searchQuery);
    } catch (err) {
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi tải dữ liệu:</strong> ${err.message}
        </div>
      `;
    }
  }

  function renderVouchersTable(type, data, searchQuery) {
    const { items, total, page, limit } = data;

    let rows = '';
    if (items && items.length > 0) {
      items.forEach(v => {
        const dateStr = new Date(v.ngay_ct).toLocaleDateString('vi-VN');
        const statusBadge = v.status === '2' 
          ? '<span class="status-badge status-posted"><i class="fa-solid fa-check-double"></i> Đã ghi sổ</span>'
          : '<span class="status-badge status-draft"><i class="fa-solid fa-pencil"></i> Bản nháp</span>';
        
        let actionButtons = `
          <button class="btn-action btn-view-tx" data-id="${v.stt_rec}"><i class="fa-solid fa-eye"></i> Xem</button>
        `;

        if (v.status !== '2') {
          actionButtons += `
            <button class="btn-action btn-edit-tx" data-id="${v.stt_rec}"><i class="fa-solid fa-pen-to-square"></i> Sửa</button>
            <button class="btn-action btn-post btn-post-tx" data-id="${v.stt_rec}"><i class="fa-solid fa-folder-open"></i> Ghi sổ</button>
            <button class="btn-action btn-delete btn-delete-tx" data-id="${v.stt_rec}"><i class="fa-solid fa-trash"></i> Xóa</button>
          `;
        } else {
          actionButtons += `
            <button class="btn-action btn-unpost btn-unpost-tx" data-id="${v.stt_rec}"><i class="fa-solid fa-reply"></i> Hủy ghi sổ</button>
          `;
        }

        let refCol = '';
        if (type !== 'PK1') {
          refCol = `
            <td>${v.ma_kh || '-'}</td>
            <td><code>${v.tk || '-'}</code></td>
          `;
        }

        rows += `
          <tr>
            <td><strong style="color: var(--primary);">${v.so_ct}</strong></td>
            <td>${dateStr}</td>
            ${refCol}
            <td>${v.dien_giai || '-'}</td>
            <td style="font-weight: 600; color: var(--primary);">${formatVND(v.t_tien)}</td>
            <td>${statusBadge}</td>
            <td><div class="action-buttons">${actionButtons}</div></td>
          </tr>
        `;
      });
    } else {
      const colSpan = type === 'PK1' ? 6 : 8;
      rows = `<tr><td colspan="${colSpan}" style="text-align: center;" class="text-muted">Không tìm thấy chứng từ nào</td></tr>`;
    }

    let extraHeaders = '';
    if (type !== 'PK1') {
      extraHeaders = `
        <th>Mã đối tác</th>
        <th>TK hạch toán</th>
      `;
    }

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="search-input-wrapper">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="voucher-search" placeholder="Tìm theo số chứng từ hoặc diễn giải..." value="${searchQuery}">
          </div>
          <button id="btn-voucher-search" class="btn btn-primary"><i class="fa-solid fa-search"></i> Lọc</button>
          <button id="btn-create-voucher" class="btn btn-primary" style="background: var(--primary);"><i class="fa-solid fa-file-invoice-dollar"></i> Lập chứng từ mới</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Số chứng từ</th>
              <th>Ngày hạch toán</th>
              ${extraHeaders}
              <th>Diễn giải lý do</th>
              <th>Tổng giá trị</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <div class="pagination-footer">
          <div>Hiển thị ${items.length}/${total} chứng từ (Trang ${page}/${Math.ceil(total/limit) || 1})</div>
          <div class="pagination-controls">
            <button id="btn-prev-page" class="btn-action" ${page <= 1 ? 'disabled style="opacity: 0.5;"' : ''}><i class="fa-solid fa-chevron-left"></i> Trước</button>
            <button id="btn-next-page" class="btn-action" ${page >= Math.ceil(total/limit) ? 'disabled style="opacity: 0.5;"' : ''}>Sau <i class="fa-solid fa-chevron-right"></i></button>
          </div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById('voucher-search');
    const searchBtn = document.getElementById('btn-voucher-search');
    const createBtn = document.getElementById('btn-create-voucher');
    const prevPageBtn = document.getElementById('btn-prev-page');
    const nextPageBtn = document.getElementById('btn-next-page');

    const triggerSearch = () => {
      currentPage = 1;
      loadVouchersView(type, searchInput.value.trim());
    };

    searchBtn.addEventListener('click', triggerSearch);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') triggerSearch();
    });

    prevPageBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        loadVouchersView(type, searchInput.value.trim());
      }
    });

    nextPageBtn.addEventListener('click', () => {
      if (currentPage < Math.ceil(total/limit)) {
        currentPage++;
        loadVouchersView(type, searchInput.value.trim());
      }
    });

    createBtn.addEventListener('click', () => openVoucherEditModal(type));

    document.querySelectorAll('.btn-view-tx').forEach(btn => {
      btn.addEventListener('click', () => viewVoucherDetails(type, btn.getAttribute('data-id')));
    });

    document.querySelectorAll('.btn-edit-tx').forEach(btn => {
      btn.addEventListener('click', () => openVoucherEditModal(type, btn.getAttribute('data-id')));
    });

    document.querySelectorAll('.btn-post-tx').forEach(btn => {
      btn.addEventListener('click', () => runVoucherAction(type, btn.getAttribute('data-id'), 'post', 'ghi sổ'));
    });

    document.querySelectorAll('.btn-unpost-tx').forEach(btn => {
      btn.addEventListener('click', () => runVoucherAction(type, btn.getAttribute('data-id'), 'unpost', 'hủy ghi sổ'));
    });

    document.querySelectorAll('.btn-delete-tx').forEach(btn => {
      btn.addEventListener('click', () => runVoucherAction(type, btn.getAttribute('data-id'), 'delete', 'xóa'));
    });
  }

  async function runVoucherAction(type, id, actionName, actionText) {
    if (!confirm(`Bạn có chắc chắn muốn thực hiện hành động ${actionText} chứng từ này?`)) return;

    try {
      let method = 'POST';
      let url = `/api/v1/vouchers/${type}/${id}/${actionName}`;
      if (actionName === 'delete') {
        method = 'DELETE';
        url = `/api/v1/vouchers/${type}/${id}`;
      }

      const result = await apiCall(url, { method });
      alert(result.message || 'Thực hiện thành công.');
      loadVouchersView(type);
    } catch (err) {
      alert(`Thất bại: ${err.message}`);
    }
  }

  async function viewVoucherDetails(type, id) {
    openModal('Đang tải...', `
      <div style="text-align: center; padding: 20px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary);"></i>
      </div>
    `);

    try {
      const result = await apiCall(`/api/v1/vouchers/${type}/${id}`);
      const { header, details } = result.data;
      
      const dateStr = new Date(header.ngay_ct).toLocaleDateString('vi-VN');
      const statusLabel = header.status === '2' 
        ? '<span class="status-badge status-posted"><i class="fa-solid fa-check-double"></i> Đã ghi sổ (Posted)</span>'
        : '<span class="status-badge status-draft"><i class="fa-solid fa-pencil"></i> Bản nháp (Draft)</span>';

      let headerFields = '';
      if (type !== 'PK1') {
        headerFields = `
          <div style="margin-top: 10px; font-size: 13.5px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div><strong>Tài khoản quỹ/NH:</strong> <code>${header.tk}</code></div>
            <div><strong>Mã đối tác mặc định:</strong> <code>${header.ma_kh || '-'}</code></div>
          </div>
        `;
      }

      let detailsRows = '';
      let sumNo = 0;
      let sumCo = 0;

      details.forEach(d => {
        if (type === 'PK1') {
          const pNo = parseFloat(d.ps_no || 0);
          const pCo = parseFloat(d.ps_co || 0);
          sumNo += pNo;
          sumCo += pCo;
          detailsRows += `
            <tr>
              <td><code>${d.tk_i}</code></td>
              <td>${d.ma_kh_i || '-'}</td>
              <td>${d.dien_giaii || '-'}</td>
              <td class="text-right" style="font-weight: 500;">${pNo > 0 ? formatVND(pNo) : '-'}</td>
              <td class="text-right" style="font-weight: 500;">${pCo > 0 ? formatVND(pCo) : '-'}</td>
            </tr>
          `;
        } else {
          const amt = parseFloat(d.tien || 0);
          sumNo += amt;
          detailsRows += `
            <tr>
              <td><code>${d.tk_i}</code></td>
              <td>${d.ma_kh_i || '-'}</td>
              <td>${d.dien_giaii || '-'}</td>
              <td class="text-right" style="font-weight: 500;">${formatVND(amt)}</td>
            </tr>
          `;
        }
      });

      let sumRow = '';
      let tableHeader = '';

      if (type === 'PK1') {
        tableHeader = `
          <tr>
            <th>Số tài khoản</th>
            <th>Mã đối tác</th>
            <th>Diễn giải hạch toán chi tiết</th>
            <th class="text-right">Phát sinh Nợ</th>
            <th class="text-right">Phát sinh Có</th>
          </tr>
        `;
        sumRow = `
          <tr style="border-top: 2px solid var(--border-color); font-weight: 700;">
            <td colspan="3">Tổng cộng phát sinh</td>
            <td class="text-right" style="color: var(--primary);">${formatVND(sumNo)}</td>
            <td class="text-right" style="color: var(--primary);">${formatVND(sumCo)}</td>
          </tr>
        `;
      } else {
        tableHeader = `
          <tr>
            <th>Số tài khoản đối ứng</th>
            <th>Mã đối tác chi tiết</th>
            <th>Diễn giải khoản mục</th>
            <th class="text-right">Số tiền</th>
          </tr>
        `;
        sumRow = `
          <tr style="border-top: 2px solid var(--border-color); font-weight: 700;">
            <td colspan="3">Tổng cộng giá trị phiếu</td>
            <td class="text-right" style="color: var(--primary);">${formatVND(sumNo)}</td>
          </tr>
        `;
      }

      let ledgerSection = '';
      if (header.status === '2') {
        ledgerSection = `
          <div style="margin-top: 24px; border-top: 1px dashed var(--border-color); padding-top: 20px;">
            <h4 style="font-family: var(--font-display); font-size: 15px; font-weight: 600; margin-bottom: 12px; color: var(--success);">
              <i class="fa-solid fa-book"></i> Bút toán Kế toán Kép trong Sổ cái (Đã ghi sổ ct00)
            </h4>
            <div style="background: rgba(16, 185, 129, 0.03); border: 1px solid rgba(16, 185, 129, 0.15); padding: 12px; border-radius: var(--radius-sm); font-size: 12.5px;">
              <p style="margin-bottom: 8px; color: var(--text-muted);"><i class="fa-solid fa-circle-info"></i> Hệ thống tự động phân bổ đối ứng kép bằng thuật toán Two-pointer:</p>
              <div id="live-ledger-rows">Loading ledger rows...</div>
            </div>
          </div>
        `;
      }

      const content = `
        <div style="font-size: 14px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
            <div>
              <p>Mã giao dịch: <strong>${header.stt_rec}</strong></p>
              <p>Số chứng từ: <strong style="color: var(--primary);">${header.so_ct}</strong></p>
            </div>
            <div style="text-align: right;">
              <p>Ngày hạch toán: <strong>${dateStr}</strong></p>
              <p>${statusLabel}</p>
            </div>
          </div>
          
          <div style="background: rgba(255,255,255,0.01); border: 1px solid var(--border-color); padding: 14px; border-radius: var(--radius-sm); margin-bottom: 20px;">
            <strong>Diễn giải chung:</strong> ${header.dien_giai || 'Không có diễn giải'}
            ${headerFields}
          </div>

          <h4 style="font-family: var(--font-display); font-size: 15px; font-weight: 600; margin-bottom: 10px;">Các dòng định khoản chi tiết</h4>
          <table class="data-table" style="font-size: 13px;">
            <thead>
              ${tableHeader}
            </thead>
            <tbody>
              ${detailsRows}
              ${sumRow}
            </tbody>
          </table>

          ${ledgerSection}

          <div style="display: flex; justify-content: flex-end; margin-top: 24px; gap: 10px;">
            <button class="btn btn-action" onclick="document.getElementById('modal-container').classList.add('hidden')">Đóng cửa sổ</button>
          </div>
        </div>
      `;

      openModal(`Chi Tiết Chứng Từ ${type}`, content);

      if (header.status === '2') {
        const ledgerEl = document.getElementById('live-ledger-rows');
        const matched = simulateMatching(type, header, details);
        let ledgerRowsHtml = `
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="text-align: left; border-bottom: 1px solid rgba(255,255,255,0.05); color: var(--text-muted); font-size: 11px;">
                <th style="padding: 4px;">Dòng</th>
                <th style="padding: 4px;">Tài khoản</th>
                <th style="padding: 4px;">TK Đối ứng</th>
                <th style="padding: 4px; text-align: right;">Phát sinh Nợ</th>
                <th style="padding: 4px; text-align: right;">Phát sinh Có</th>
                <th style="padding: 4px;">Đối tác</th>
              </tr>
            </thead>
            <tbody>
        `;
        matched.forEach((line, idx) => {
          ledgerRowsHtml += `
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.02);">
              <td style="padding: 6px 4px;">${line.stt_rec0}</td>
              <td style="padding: 6px 4px;"><strong>${line.tk}</strong></td>
              <td style="padding: 6px 4px;"><code>${line.tk_du}</code></td>
              <td style="padding: 6px 4px; text-align: right; color: #34d399;">${line.ps_no > 0 ? formatVND(line.ps_no) : '-'}</td>
              <td style="padding: 6px 4px; text-align: right; color: var(--primary);">${line.ps_co > 0 ? formatVND(line.ps_co) : '-'}</td>
              <td style="padding: 6px 4px;">${line.ma_kh || '-'}</td>
            </tr>
          `;
        });
        ledgerRowsHtml += '</tbody></table>';
        ledgerEl.innerHTML = ledgerRowsHtml;
      }

    } catch (err) {
      openModal('Lỗi', `<div class="alert alert-danger">${err.message}</div>`);
    }
  }

  function simulateMatching(ma_ct, header, details) {
    let debits = [];
    let credits = [];
    const dienGiaiChung = header.dien_giai || '';

    if (ma_ct === 'PK1') {
      details.forEach(d => {
        const pNo = parseFloat(d.ps_no || 0);
        const pCo = parseFloat(d.ps_co || 0);
        if (pNo > 0) debits.push({ tk: d.tk_i, amount: pNo, remainingAmount: pNo, ma_kh: d.ma_kh_i || header.ma_kh, stt_rec0: d.stt_rec0, dien_giai: d.dien_giaii || dienGiaiChung });
        if (pCo > 0) credits.push({ tk: d.tk_i, amount: pCo, remainingAmount: pCo, ma_kh: d.ma_kh_i || header.ma_kh, stt_rec0: d.stt_rec0, dien_giai: d.dien_giaii || dienGiaiChung });
      });
    } else if (ma_ct === 'PC1' || ma_ct === 'BN1') {
      const tTien = parseFloat(header.t_tien || 0);
      credits.push({ tk: header.tk, amount: tTien, remainingAmount: tTien, ma_kh: header.ma_kh, stt_rec0: '0000', dien_giai: dienGiaiChung });
      details.forEach(d => {
        const amt = parseFloat(d.tien || 0);
        if (amt > 0) debits.push({ tk: d.tk_i, amount: amt, remainingAmount: amt, ma_kh: d.ma_kh_i || header.ma_kh, stt_rec0: d.stt_rec0, dien_giai: d.dien_giaii || dienGiaiChung });
      });
    } else {
      const tTien = parseFloat(header.t_tien || 0);
      debits.push({ tk: header.tk, amount: tTien, remainingAmount: tTien, ma_kh: header.ma_kh, stt_rec0: '0000', dien_giai: dienGiaiChung });
      details.forEach(d => {
        const amt = parseFloat(d.tien || 0);
        if (amt > 0) credits.push({ tk: d.tk_i, amount: amt, remainingAmount: amt, ma_kh: d.ma_kh_i || header.ma_kh, stt_rec0: d.stt_rec0, dien_giai: d.dien_giaii || dienGiaiChung });
      });
    }

    let glLines = [];
    let i = 0, j = 0;
    while (i < debits.length && j < credits.length) {
      const d = debits[i];
      const c = credits[j];
      const amt = Math.min(d.remainingAmount, c.remainingAmount);
      if (amt > 0) {
        glLines.push({ stt_rec0: d.stt_rec0 || '0001', tk: d.tk, tk_du: c.tk, ps_no: amt, ps_co: 0, ma_kh: d.ma_kh || c.ma_kh });
        glLines.push({ stt_rec0: c.stt_rec0 || '0001', tk: c.tk, tk_du: d.tk, ps_no: 0, ps_co: amt, ma_kh: c.ma_kh || d.ma_kh });
      }
      d.remainingAmount -= amt;
      c.remainingAmount -= amt;
      if (d.remainingAmount <= 0.001) i++;
      if (c.remainingAmount <= 0.001) j++;
    }
    return glLines;
  }

  async function openVoucherEditModal(type, id = null) {
    const isEdit = id !== null;
    openModal('Đang khởi tạo...', `
      <div style="text-align: center; padding: 20px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary);"></i>
      </div>
    `);

    try {
      const acctsResult = await apiCall('/api/v1/accounts');
      const partnersResult = await apiCall('/api/v1/partners?limit=200');
      
      const accountsList = acctsResult.data;
      const partnersList = partnersResult.data.items;

      let header = { ngay_ct: new Date().toISOString().substring(0,10), so_ct: '', dien_giai: '', t_tien: 0, tk: '', ma_kh: '' };
      let details = [];

      if (isEdit) {
        const result = await apiCall(`/api/v1/vouchers/${type}/${id}`);
        header = result.data.header;
        header.ngay_ct = new Date(header.ngay_ct).toISOString().substring(0,10);
        details = result.data.details;
      } else {
        if (type === 'PK1') {
          details = [
            { tk_i: '', ps_no: 0, ps_co: 0, ma_kh_i: '', dien_giaii: '' },
            { tk_i: '', ps_no: 0, ps_co: 0, ma_kh_i: '', dien_giaii: '' }
          ];
        } else {
          details = [
            { tk_i: '', tien: 0, ma_kh_i: '', dien_giaii: '' }
          ];
        }
      }

      const acctOptions = accountsList.map(a => `<option value="${a.tk}">${a.tk} — ${a.ten_tk}</option>`).join('');
      const partnerOptions = `<option value="">-- Không chọn --</option>` + partnersList.map(p => `<option value="${p.ma_kh}">${p.ma_kh} — ${p.ten_kh}</option>`).join('');

      let headerSectionHtml = '';
      if (type !== 'PK1') {
        headerSectionHtml = `
          <div class="form-row">
            <div class="form-group">
              <label for="v-head-tk"><i class="fa-solid fa-building-columns"></i> Tài khoản Quỹ / Ngân hàng</label>
              <select id="v-head-tk" required style="width:100%; padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
                <option value="">-- Chọn tài khoản quỹ/NH --</option>
                ${accountsList.filter(a => a.tk.startsWith('111') || a.tk.startsWith('112')).map(a => `<option value="${a.tk}" ${header.tk === a.tk ? 'selected' : ''}>${a.tk} — ${a.ten_tk}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="v-head-kh"><i class="fa-solid fa-address-card"></i> Đối tác giao dịch</label>
              <select id="v-head-kh" required style="width:100%; padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
                ${partnersList.map(p => `<option value="${p.ma_kh}" ${header.ma_kh === p.ma_kh ? 'selected' : ''}>${p.ma_kh} — ${p.ten_kh}</option>`).join('')}
              </select>
            </div>
          </div>
        `;
      }

      let detailsHeaders = '';
      if (type === 'PK1') {
        detailsHeaders = `
          <th style="width: 25%;">Tài khoản</th>
          <th style="width: 25%;">Đối tác</th>
          <th style="width: 25%;">Nợ (VND)</th>
          <th style="width: 25%;">Có (VND)</th>
          <th style="width: 5%;"></th>
        `;
      } else {
        detailsHeaders = `
          <th style="width: 30%;">Tài khoản đối ứng</th>
          <th style="width: 30%;">Đối tác chi tiết</th>
          <th style="width: 35%;">Số tiền</th>
          <th style="width: 5%;"></th>
        `;
      }

      const modalTitleText = isEdit ? `Hiệu Chỉnh Chứng Từ ${type}` : `Lập Chứng Từ Mới ${type}`;

      const editorHtml = `
        <form id="voucher-edit-form">
          <div class="form-row">
            <div class="form-group">
              <label for="v-date"><i class="fa-regular fa-calendar"></i> Ngày hạch toán</label>
              <input type="date" id="v-date" value="${header.ngay_ct}" required>
            </div>
            <div class="form-group">
              <label for="v-so-ct"><i class="fa-solid fa-file-invoice"></i> Số chứng từ</label>
              <input type="text" id="v-so-ct" placeholder="Để trống để tự động sinh" value="${header.so_ct || ''}">
            </div>
          </div>

          ${headerSectionHtml}

          <div class="form-group">
            <label for="v-desc"><i class="fa-solid fa-pen"></i> Diễn giải chung</label>
            <input type="text" id="v-desc" placeholder="Lý do hạch toán / mô tả nghiệp vụ..." value="${header.dien_giai || ''}" required>
          </div>

          <div class="detail-rows-container">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px;">
              <h4 style="font-family:var(--font-display); font-size:14px; font-weight:600;">Định khoản chi tiết</h4>
              <button type="button" id="btn-add-detail-row" class="btn btn-action" style="padding: 4px 8px; font-size:12px;"><i class="fa-solid fa-plus"></i> Thêm dòng</button>
            </div>
            
            <table class="detail-table-edit">
              <thead>
                <tr>
                  ${detailsHeaders}
                </tr>
              </thead>
              <tbody id="voucher-detail-tbody">
                <!-- Rendered dynamically -->
              </tbody>
            </table>

            <div style="display:flex; justify-content:flex-end; margin-top:20px; font-weight:600; font-size: 15px;">
              <span id="voucher-balance-check" style="color:var(--warning);">Tổng tiền: 0 ₫</span>
            </div>
          </div>

          <div id="voucher-form-error" class="alert alert-danger hidden" style="margin-top:20px;"></div>
          
          <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top:24px; border-top:1px solid var(--border-color); padding-top:16px;">
            <button type="button" class="btn btn-action" id="btn-voucher-cancel">Hủy</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Lưu chứng từ</button>
          </div>
        </form>
      `;

      openModal(modalTitleText, editorHtml);

      const tbody = document.getElementById('voucher-detail-tbody');

      function addRow(data = null) {
        const tr = document.createElement('tr');
        tr.className = 'edit-detail-row';
        
        let rowCols = '';
        if (type === 'PK1') {
          const psNo = data ? parseFloat(data.ps_no || 0) : 0;
          const psCo = data ? parseFloat(data.ps_co || 0) : 0;
          rowCols = `
            <td>
              <select class="row-tk" required>
                <option value="">-- Chọn TK --</option>
                ${acctOptions}
              </select>
            </td>
            <td>
              <select class="row-kh">
                ${partnerOptions}
              </select>
            </td>
            <td><input type="number" class="row-no" value="${psNo}" min="0" step="100"></td>
            <td><input type="number" class="row-co" value="${psCo}" min="0" step="100"></td>
            <td><button type="button" class="btn-remove-row"><i class="fa-solid fa-trash"></i></button></td>
          `;
        } else {
          const tien = data ? parseFloat(data.tien || 0) : 0;
          rowCols = `
            <td>
              <select class="row-tk" required>
                <option value="">-- Chọn TK đối ứng --</option>
                ${acctOptions}
              </select>
            </td>
            <td>
              <select class="row-kh">
                ${partnerOptions}
              </select>
            </td>
            <td><input type="number" class="row-tien" value="${tien}" min="0" required></td>
            <td><button type="button" class="btn-remove-row"><i class="fa-solid fa-trash"></i></button></td>
          `;
        }
        
        tr.innerHTML = rowCols;
        tbody.appendChild(tr);

        if (data) {
          tr.querySelector('.row-tk').value = data.tk_i.trim();
          tr.querySelector('.row-kh').value = (data.ma_kh_i || '').trim();
        }

        tr.querySelector('.btn-remove-row').addEventListener('click', () => {
          if (document.querySelectorAll('.edit-detail-row').length > 1) {
            tr.remove();
            recalculateTotals();
          } else {
            alert('Chứng từ bắt buộc phải có ít nhất 1 dòng chi tiết!');
          }
        });

        tr.querySelectorAll('input, select').forEach(el => {
          el.addEventListener('change', recalculateTotals);
          el.addEventListener('keyup', recalculateTotals);
        });
      }

      details.forEach(d => addRow(d));

      document.getElementById('btn-add-detail-row').addEventListener('click', () => addRow());

      const balanceCheckEl = document.getElementById('voucher-balance-check');
      function recalculateTotals() {
        let sumNo = 0;
        let sumCo = 0;
        let total = 0;

        if (type === 'PK1') {
          document.querySelectorAll('.edit-detail-row').forEach(row => {
            const noVal = parseFloat(row.querySelector('.row-no').value || 0);
            const coVal = parseFloat(row.querySelector('.row-co').value || 0);
            sumNo += noVal;
            sumCo += coVal;
          });
          
          if (Math.abs(sumNo - sumCo) > 0.01) {
            balanceCheckEl.innerHTML = `Tổng Nợ: ${formatVND(sumNo)} | Tổng Có: ${formatVND(sumCo)} <span style="color:#ef4444;">(Lệch: ${formatVND(Math.abs(sumNo - sumCo))})</span>`;
          } else {
            balanceCheckEl.innerHTML = `Tổng hạch toán: <span style="color:#10b981;">${formatVND(sumNo)} (Cân đối)</span>`;
          }
        } else {
          document.querySelectorAll('.edit-detail-row').forEach(row => {
            const val = parseFloat(row.querySelector('.row-tien').value || 0);
            total += val;
          });
          balanceCheckEl.innerHTML = `Tổng cộng tiền phiếu: <span style="color:var(--primary);">${formatVND(total)}</span>`;
        }
      }

      recalculateTotals();

      document.getElementById('btn-voucher-cancel').addEventListener('click', closeModal);

      document.getElementById('voucher-edit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('voucher-form-error');
        errEl.classList.add('hidden');

        const ngayCt = document.getElementById('v-date').value;
        const soCt = document.getElementById('v-so-ct').value.trim();
        const dienGiai = document.getElementById('v-desc').value.trim();

        let vHeader = { ngay_ct: ngayCt, so_ct: soCt, dien_giai: dienGiai, t_tien: 0 };
        if (type !== 'PK1') {
          vHeader.tk = document.getElementById('v-head-tk').value;
          vHeader.ma_kh = document.getElementById('v-head-kh').value;
        }

        let vDetails = [];
        let totalVal = 0;
        let sumNo = 0;
        let sumCo = 0;

        const rows = document.querySelectorAll('.edit-detail-row');
        for (const row of rows) {
          const tk = row.querySelector('.row-tk').value;
          const kh = row.querySelector('.row-kh').value;
          
          if (!tk) {
            errEl.innerText = 'Bắt buộc phải chọn tài khoản cho mọi dòng hạch toán!';
            errEl.classList.remove('hidden');
            return;
          }

          if (type === 'PK1') {
            const noVal = parseFloat(row.querySelector('.row-no').value || 0);
            const coVal = parseFloat(row.querySelector('.row-co').value || 0);
            sumNo += noVal;
            sumCo += coVal;
            vDetails.push({ tk_i: tk, ps_no: noVal, ps_co: coVal, ma_kh_i: kh });
          } else {
            const val = parseFloat(row.querySelector('.row-tien').value || 0);
            totalVal += val;
            vDetails.push({ tk_i: tk, tien: val, ma_kh_i: kh });
          }
        }

        if (type === 'PK1') {
          if (Math.abs(sumNo - sumCo) > 0.01) {
            errEl.innerText = 'Phiếu kế toán chưa cân đối Nợ/Có. Vui lòng kiểm tra lại.';
            errEl.classList.remove('hidden');
            return;
          }
          if (sumNo === 0) {
            errEl.innerText = 'Tổng số tiền hạch toán phải lớn hơn 0.';
            errEl.classList.remove('hidden');
            return;
          }
          vHeader.t_tien = sumNo;
        } else {
          if (totalVal === 0) {
            errEl.innerText = 'Tổng tiền phiếu phải lớn hơn 0.';
            errEl.classList.remove('hidden');
            return;
          }
          vHeader.t_tien = totalVal;
        }

        const payload = { header: vHeader, details: vDetails };

        try {
          const method = isEdit ? 'PUT' : 'POST';
          const url = isEdit ? `/api/v1/vouchers/${type}/${id}` : `/api/v1/vouchers/${type}`;

          await apiCall(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          closeModal();
          loadVouchersView(type);
        } catch (err) {
          errEl.innerText = err.message || 'Lỗi lưu chứng từ.';
          errEl.classList.remove('hidden');
        }
      });

    } catch (err) {
      openModal('Lỗi', `<div class="alert alert-danger">${err.message}</div>`);
    }
  }

  /* ==========================================
     TAB VIEW: REPORT - TRIAL BALANCE
     ========================================== */
  function loadTrialBalanceView() {
    const fromStr = '2026-01-01';
    const toStr = '2026-12-31';

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Từ ngày</label>
            <input type="date" id="tb-from-date" value="${fromStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đến ngày</label>
            <input type="date" id="tb-to-date" value="${toStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <button id="btn-tb-query" class="btn btn-primary" style="margin-top: 18px;"><i class="fa-solid fa-search"></i> Kết xuất báo cáo</button>
        </div>
        <div id="tb-report-content">
          <p style="text-align:center; padding: 40px;" class="text-muted"><i class="fa-solid fa-circle-info"></i> Vui lòng nhấn nút Kết xuất để tải số liệu</p>
        </div>
      </div>
    `;

    document.getElementById('btn-tb-query').addEventListener('click', queryTrialBalance);
  }

  async function queryTrialBalance() {
    const fromDate = document.getElementById('tb-from-date').value;
    const toDate = document.getElementById('tb-to-date').value;
    const container = document.getElementById('tb-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang lập bảng cân đối phát sinh tài khoản từ Ledger...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/trial-balance?fromDate=${fromDate}&toDate=${toDate}`);
      const data = result.data;

      let rows = '';
      let sumOpenNo = 0, sumOpenCo = 0, sumPerNo = 0, sumPerCo = 0, sumCloseNo = 0, sumCloseCo = 0;

      data.forEach(r => {
        sumOpenNo += r.opening_debit;
        sumOpenCo += r.opening_credit;
        sumPerNo += r.period_debit;
        sumPerCo += r.period_credit;
        sumCloseNo += r.closing_debit;
        sumCloseCo += r.closing_credit;

        rows += `
          <tr style="${r.tk.trim().length <= 3 ? 'font-weight:600; background:rgba(255,255,255,0.01);' : ''}">
            <td><strong>${r.tk}</strong></td>
            <td>${r.ten_tk}</td>
            <td class="text-right">${r.opening_debit > 0 ? formatVND(r.opening_debit) : '-'}</td>
            <td class="text-right">${r.opening_credit > 0 ? formatVND(r.opening_credit) : '-'}</td>
            <td class="text-right" style="color:var(--primary);">${r.period_debit > 0 ? formatVND(r.period_debit) : '-'}</td>
            <td class="text-right" style="color:var(--primary);">${r.period_credit > 0 ? formatVND(r.period_credit) : '-'}</td>
            <td class="text-right" style="color:#34d399;">${r.closing_debit > 0 ? formatVND(r.closing_debit) : '-'}</td>
            <td class="text-right" style="color:#34d399;">${r.closing_credit > 0 ? formatVND(r.closing_credit) : '-'}</td>
          </tr>
        `;
      });

      const tableHtml = `
        <table class="data-table" style="font-size: 13px; margin-top:20px;">
          <thead>
            <tr style="border-bottom: 2px solid var(--border-color);">
              <th rowspan="2" style="vertical-align: middle;">Số TK</th>
              <th rowspan="2" style="vertical-align: middle;">Tên tài khoản kế toán</th>
              <th colspan="2" style="text-align: center; border-bottom: 1px solid var(--border-color);">Dư đầu kỳ</th>
              <th colspan="2" style="text-align: center; border-bottom: 1px solid var(--border-color);">Phát sinh trong kỳ</th>
              <th colspan="2" style="text-align: center; border-bottom: 1px solid var(--border-color);">Dư cuối kỳ</th>
            </tr>
            <tr>
              <th class="text-right">Nợ</th>
              <th class="text-right">Có</th>
              <th class="text-right">Nợ</th>
              <th class="text-right">Có</th>
              <th class="text-right">Nợ</th>
              <th class="text-right">Có</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr style="border-top: 2px solid var(--border-color); font-weight:700; background:rgba(99,102,241,0.03);">
              <td colspan="2">CỘNG TỔNG CÁN CÂN</td>
              <td class="text-right">${formatVND(sumOpenNo)}</td>
              <td class="text-right">${formatVND(sumOpenCo)}</td>
              <td class="text-right" style="color:var(--primary);">${formatVND(sumPerNo)}</td>
              <td class="text-right" style="color:var(--primary);">${formatVND(sumPerCo)}</td>
              <td class="text-right" style="color:#34d399;">${formatVND(sumCloseNo)}</td>
              <td class="text-right" style="color:#34d399;">${formatVND(sumCloseCo)}</td>
            </tr>
          </tbody>
        </table>
      `;

      container.innerHTML = tableHtml;

    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  /* ==========================================
     TAB VIEW: REPORT - CASH LEDGER BOOK
     ========================================== */
  async function loadCashLedgerView() {
    const fromStr = '2026-01-01';
    const toStr = '2026-12-31';

    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 24px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary);"></i>
        <p>Đang tải danh sách tài khoản kế toán...</p>
      </div>
    `;

    try {
      const acctsResult = await apiCall('/api/v1/accounts');
      const accounts = acctsResult.data;

      const acctSelectOptions = accounts.map(a => `<option value="${a.tk}">${a.tk} — ${a.ten_tk}</option>`).join('');

      tabContent.innerHTML = `
        <div class="glass-card data-table-container">
          <div class="search-container">
            <div class="form-group" style="margin-bottom:0; width: 30%;">
              <label style="font-size:12px; margin-bottom:4px;">Chọn tài khoản hạch toán</label>
              <select id="ledger-account" style="width:100%; padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
                <option value="1111" selected>1111 — Tiền Việt Nam (Quỹ TM)</option>
                <option value="1121">1121 — Tiền gửi Ngân hàng VNĐ</option>
                ${acctSelectOptions}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px; margin-bottom:4px;">Từ ngày</label>
              <input type="date" id="ledger-from-date" value="${fromStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px; margin-bottom:4px;">Đến ngày</label>
              <input type="date" id="ledger-to-date" value="${toStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
            </div>
            <button id="btn-ledger-query" class="btn btn-primary" style="margin-top: 18px;"><i class="fa-solid fa-search"></i> Xem sổ chi tiết</button>
          </div>
          <div id="ledger-report-content">
            <p style="text-align:center; padding: 40px;" class="text-muted"><i class="fa-solid fa-circle-info"></i> Vui lòng cấu hình tài khoản và thời gian để tải sổ</p>
          </div>
        </div>
      `;

      document.getElementById('btn-ledger-query').addEventListener('click', queryAccountLedger);

    } catch (err) {
      tabContent.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  async function queryAccountLedger() {
    const fromDate = document.getElementById('ledger-from-date').value;
    const toDate = document.getElementById('ledger-to-date').value;
    const account = document.getElementById('ledger-account').value;
    const container = document.getElementById('ledger-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang truy xuất dữ liệu sổ chi tiết tài khoản...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/account-ledger?fromDate=${fromDate}&toDate=${toDate}&account=${account}`);
      const data = result.data;

      const loai = data.loai_tk || '1';
      const natureText = loai === '1' ? 'Dư Nợ' : 'Dư Có';

      let rows = `
        <tr style="font-weight:600; background:rgba(255,255,255,0.01);">
          <td colspan="5">SỐ DƯ ĐẦU KỲ</td>
          <td></td>
          <td></td>
          <td class="text-right" style="color: var(--primary);">${formatVND(data.opening_balance)}</td>
        </tr>
      `;

      let sumNo = 0;
      let sumCo = 0;

      if (data.items && data.items.length > 0) {
        data.items.forEach(item => {
          const itemDate = new Date(item.ngay_ct).toLocaleDateString('vi-VN');
          sumNo += item.ps_no;
          sumCo += item.ps_co;

          rows += `
            <tr style="cursor: pointer;" class="ledger-tx-row" data-id="${item.stt_rec}" data-type="${item.ma_ct}">
              <td>${itemDate}</td>
              <td><strong>${item.so_ct}</strong></td>
              <td><span class="voucher-badge ${getVoucherBadgeClass(item.ma_ct)}">${item.ma_ct}</span></td>
              <td><code>${item.tk_du}</code></td>
              <td>${item.dien_giai || '-'}</td>
              <td class="text-right">${item.ps_no > 0 ? formatVND(item.ps_no) : '-'}</td>
              <td class="text-right">${item.ps_co > 0 ? formatVND(item.ps_co) : '-'}</td>
              <td class="text-right" style="font-weight: 500;">${formatVND(item.balance)}</td>
            </tr>
          `;
        });
      } else {
        rows += `<tr><td colspan="8" style="text-align: center;" class="text-muted">Không phát sinh giao dịch trong kỳ</td></tr>`;
      }

      rows += `
        <tr style="border-top: 2px solid var(--border-color); font-weight:700; background:rgba(255,255,255,0.02);">
          <td colspan="5">TỔNG PHÁT SINH LŨY KẾ</td>
          <td class="text-right">${formatVND(sumNo)}</td>
          <td class="text-right">${formatVND(sumCo)}</td>
          <td></td>
        </tr>
        <tr style="font-weight:700; background:rgba(52, 211, 153, 0.03);">
          <td colspan="5">SỐ DƯ CUỐI KỲ (${natureText})</td>
          <td></td>
          <td></td>
          <td class="text-right" style="color: #34d399; font-size:15px;">${formatVND(data.closing_balance)}</td>
        </tr>
      `;

      const ledgerHtml = `
        <div style="margin-top:20px; border-top:1px solid var(--border-color); padding-top:20px;">
          <h3 style="font-family:var(--font-display); font-size:16px; margin-bottom:12px;">Sổ chi tiết tài khoản: <span style="color:var(--primary);">${data.account} — ${data.account_name}</span></h3>
          <table class="data-table" style="font-size: 13px;">
            <thead>
              <tr>
                <th style="width: 10%;">Ngày CT</th>
                <th style="width: 12%;">Số CT</th>
                <th style="width: 8%;">Loại</th>
                <th style="width: 10%;">TK đối ứng</th>
                <th style="width: 30%;">Diễn giải lý do</th>
                <th style="width: 10%; text-align: right;">Phát sinh Nợ</th>
                <th style="width: 10%; text-align: right;">Phát sinh Có</th>
                <th style="width: 10%; text-align: right;">Số dư cuối</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>
      `;

      container.innerHTML = ledgerHtml;

      // Bind click to open voucher detail
      document.querySelectorAll('.ledger-tx-row').forEach(row => {
        row.addEventListener('click', () => {
          const id = row.getAttribute('data-id');
          const type = row.getAttribute('data-type');
          viewVoucherDetails(type, id);
        });
      });

    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  /* ==========================================
     TAB VIEW: REPORT - GENERAL JOURNAL
     ========================================== */
  function loadGeneralJournalView() {
    const fromStr = '2026-07-01'; // shorter period for journal to prevent massive initial table load
    const toStr = '2026-07-31';

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Từ ngày</label>
            <input type="date" id="gj-from-date" value="${fromStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đến ngày</label>
            <input type="date" id="gj-to-date" value="${toStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <button id="btn-gj-query" class="btn btn-primary" style="margin-top: 18px;"><i class="fa-solid fa-search"></i> Kết xuất nhật ký</button>
        </div>
        <div id="gj-report-content">
          <p style="text-align:center; padding: 40px;" class="text-muted"><i class="fa-solid fa-circle-info"></i> Nhấn nút Kết xuất để tải các dòng hạch toán kép trong kỳ</p>
        </div>
      </div>
    `;

    document.getElementById('btn-gj-query').addEventListener('click', queryGeneralJournal);
  }

  async function queryGeneralJournal() {
    const fromDate = document.getElementById('gj-from-date').value;
    const toDate = document.getElementById('gj-to-date').value;
    const container = document.getElementById('gj-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang tải Sổ Nhật ký chung từ sổ cái trung tâm...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/general-journal?fromDate=${fromDate}&toDate=${toDate}`);
      const data = result.data;

      let rows = '';
      let sumNo = 0, sumCo = 0;

      if (data && data.length > 0) {
        data.forEach(r => {
          const dateStr = new Date(r.ngay_ct).toLocaleDateString('vi-VN');
          const noVal = parseFloat(r.ps_no || 0);
          const coVal = parseFloat(r.ps_co || 0);
          sumNo += noVal;
          sumCo += coVal;

          rows += `
            <tr style="cursor:pointer;" class="gj-tx-row" data-id="${r.stt_rec.trim()}" data-type="${r.ma_ct.trim()}">
              <td>${dateStr}</td>
              <td><strong>${r.so_ct.trim()}</strong></td>
              <td><span class="voucher-badge ${getVoucherBadgeClass(r.ma_ct)}">${r.ma_ct.trim()}</span></td>
              <td>${r.dien_giai || '-'}</td>
              <td><strong>${r.tk.trim()}</strong></td>
              <td><code>${r.tk_du ? r.tk_du.trim() : ''}</code></td>
              <td class="text-right" style="color: #34d399;">${noVal > 0 ? formatVND(noVal) : '-'}</td>
              <td class="text-right" style="color: var(--primary);">${coVal > 0 ? formatVND(coVal) : '-'}</td>
            </tr>
          `;
        });
      } else {
        rows = `<tr><td colspan="8" style="text-align: center;" class="text-muted">Không phát sinh giao dịch nào</td></tr>`;
      }

      const tableHtml = `
        <table class="data-table" style="font-size: 12.5px; margin-top:20px;">
          <thead>
            <tr>
              <th style="width: 10%;">Ngày CT</th>
              <th style="width: 12%;">Số CT</th>
              <th style="width: 8%;">Loại</th>
              <th style="width: 30%;">Diễn giải lý do</th>
              <th style="width: 8%;">Tài khoản</th>
              <th style="width: 8%;">TK đối ứng</th>
              <th style="width: 12%; text-align: right;">Nợ (VND)</th>
              <th style="width: 12%; text-align: right;">Có (VND)</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr style="border-top: 2px solid var(--border-color); font-weight:700; background:rgba(99,102,241,0.03);">
              <td colspan="6">TỔNG CỘNG PHÁT SINH NHẬT KÝ CHUNG</td>
              <td class="text-right">${formatVND(sumNo)}</td>
              <td class="text-right">${formatVND(sumCo)}</td>
            </tr>
          </tbody>
        </table>
      `;

      container.innerHTML = tableHtml;

      // Bind click to open voucher detail
      document.querySelectorAll('.gj-tx-row').forEach(row => {
        row.addEventListener('click', () => {
          const id = row.getAttribute('data-id');
          const type = row.getAttribute('data-type');
          viewVoucherDetails(type, id);
        });
      });

    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  /* ==========================================
     TAB VIEW: REPORT - AUDIT LOGS VIEWER
     ========================================== */
  async function loadAuditLogsView(searchQuery = '') {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải nhật ký kiểm toán hệ thống...</p>
      </div>
    `;

    try {
      let url = `/api/v1/reports/audit-logs?page=${currentPage}&limit=${itemsPerPage}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;
      
      const result = await apiCall(url);
      renderAuditLogsTable(result.data, searchQuery);
    } catch (err) {
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi tải dữ liệu:</strong> ${err.message}
        </div>
      `;
    }
  }

  function renderAuditLogsTable(data, searchQuery) {
    const { items, total, page, limit } = data;

    let rows = '';
    if (items && items.length > 0) {
      items.forEach(log => {
        const timeStr = new Date(log.created_at).toLocaleString('vi-VN');
        
        let actionBadge = '';
        if (log.action === 'CREATE') actionBadge = '<span class="badge" style="background:rgba(16,185,129,0.15); color:#34d399;"><i class="fa-solid fa-circle-plus"></i> CREATE</span>';
        else if (log.action === 'UPDATE') actionBadge = '<span class="badge" style="background:rgba(99,102,241,0.15); color:#a5b4fc;"><i class="fa-solid fa-pen-to-square"></i> UPDATE</span>';
        else if (log.action === 'DELETE') actionBadge = '<span class="badge" style="background:rgba(239,68,68,0.15); color:#fca5a5;"><i class="fa-solid fa-trash-can"></i> DELETE</span>';
        else if (log.action === 'POST') actionBadge = '<span class="badge" style="background:rgba(6,182,212,0.15); color:#67e8f9;"><i class="fa-solid fa-check-double"></i> POST</span>';
        else if (log.action === 'UNPOST') actionBadge = '<span class="badge" style="background:rgba(245,158,11,0.15); color:#fde047;"><i class="fa-solid fa-reply"></i> UNPOST</span>';
        else actionBadge = `<span class="badge">${log.action}</span>`;

        rows += `
          <tr>
            <td>${timeStr}</td>
            <td><strong>${log.user_id}</strong></td>
            <td>${actionBadge}</td>
            <td><code>${log.table_name}</code></td>
            <td><code>${log.record_id}</code></td>
            <td><code>${log.ip_address || '-'}</code></td>
            <td>
              <button class="btn-action btn-view-audit" data-idx="${items.indexOf(log)}"><i class="fa-solid fa-code"></i> Xem chi tiết thay đổi</button>
            </td>
          </tr>
        `;
      });
    } else {
      rows = `<tr><td colspan="7" style="text-align: center;" class="text-muted">Không có bản ghi nhật ký nào</td></tr>`;
    }

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="search-input-wrapper">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="audit-search" placeholder="Tìm theo người thực hiện, hành động hoặc bảng..." value="${searchQuery}">
          </div>
          <button id="btn-audit-search" class="btn btn-primary"><i class="fa-solid fa-search"></i> Lọc</button>
        </div>
        <table class="data-table" style="font-size: 13px;">
          <thead>
            <tr>
              <th style="width: 18%;">Thời gian</th>
              <th style="width: 12%;">Người dùng</th>
              <th style="width: 12%;">Hành động</th>
              <th style="width: 12%;">Bảng vật lý</th>
              <th style="width: 15%;">Khóa bản ghi</th>
              <th style="width: 15%;">IP Address</th>
              <th style="width: 16%;">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <!-- Pagination -->
        <div class="pagination-footer">
          <div>Hiển thị ${items.length}/${total} bản ghi (Trang ${page}/${Math.ceil(total/limit) || 1})</div>
          <div class="pagination-controls">
            <button id="btn-prev-page" class="btn-action" ${page <= 1 ? 'disabled style="opacity: 0.5;"' : ''}><i class="fa-solid fa-chevron-left"></i> Trước</button>
            <button id="btn-next-page" class="btn-action" ${page >= Math.ceil(total/limit) ? 'disabled style="opacity: 0.5;"' : ''}>Sau <i class="fa-solid fa-chevron-right"></i></button>
          </div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById('audit-search');
    const searchBtn = document.getElementById('btn-audit-search');
    const prevPageBtn = document.getElementById('btn-prev-page');
    const nextPageBtn = document.getElementById('btn-next-page');

    const triggerSearch = () => {
      currentPage = 1;
      loadAuditLogsView(searchInput.value.trim());
    };

    searchBtn.addEventListener('click', triggerSearch);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') triggerSearch();
    });

    prevPageBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        loadAuditLogsView(searchInput.value.trim());
      }
    });

    nextPageBtn.addEventListener('click', () => {
      if (currentPage < Math.ceil(total/limit)) {
        currentPage++;
        loadAuditLogsView(searchInput.value.trim());
      }
    });

    // Bind click to view JSON details
    document.querySelectorAll('.btn-view-audit').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-idx'));
        const log = items[idx];
        viewAuditJsonDetails(log);
      });
    });
  }

  // Display JSON diffs in modal popup
  function viewAuditJsonDetails(log) {
    const timeStr = new Date(log.created_at).toLocaleString('vi-VN');
    
    let oldValHtml = '<p class="text-muted">Không có dữ liệu gốc (Tạo mới)</p>';
    let newValHtml = '<p class="text-muted">Không có dữ liệu thay đổi (Xóa)</p>';

    if (log.old_values) {
      try {
        const parsed = JSON.parse(log.old_values);
        oldValHtml = `<pre style="background:rgba(0,0,0,0.3); border:1px solid var(--border-color); padding:12px; border-radius:var(--radius-sm); color:#f87171; overflow-x:auto; font-size:12px;">${JSON.stringify(parsed, null, 2)}</pre>`;
      } catch (err) {
        oldValHtml = `<pre>${log.old_values}</pre>`;
      }
    }

    if (log.new_values) {
      try {
        const parsed = JSON.parse(log.new_values);
        newValHtml = `<pre style="background:rgba(0,0,0,0.3); border:1px solid var(--border-color); padding:12px; border-radius:var(--radius-sm); color:#34d399; overflow-x:auto; font-size:12px;">${JSON.stringify(parsed, null, 2)}</pre>`;
      } catch (err) {
        newValHtml = `<pre>${log.new_values}</pre>`;
      }
    }

    const content = `
      <div style="font-size:14px;">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:16px; font-weight:500;">
          <div>Người thực hiện: <span style="color:var(--primary);">${log.user_id}</span></div>
          <div>Thời gian: <span>${timeStr}</span></div>
          <div>Hành động: <span style="text-transform:uppercase;">${log.action}</span></div>
          <div>Khóa khóa (Record ID): <code>${log.record_id}</code></div>
          <div>Bảng tác động: <code>${log.table_name}</code></div>
          <div>Địa chỉ IP: <code>${log.ip_address || '-'}</code></div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:20px;">
          <div>
            <h5 style="font-weight:600; margin-bottom:8px; color:#fca5a5;"><i class="fa-solid fa-eraser"></i> Giá trị gốc trước sửa (Old Values)</h5>
            ${oldValHtml}
          </div>
          <div>
            <h5 style="font-weight:600; margin-bottom:8px; color:#6ee7b7;"><i class="fa-solid fa-circle-check"></i> Giá trị mới được lưu (New Values)</h5>
            ${newValHtml}
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; margin-top: 24px;">
          <button class="btn btn-action" onclick="document.getElementById('modal-container').classList.add('hidden')">Đóng cửa sổ</button>
        </div>
      </div>
    `;

    openModal(`Nhật Ký Chi Tiết #${log.id.substring(0,8)}`, content);
  }

  // Helpers for voucher list UI
  function getVoucherBadgeClass(maCt) {
    switch (maCt.trim()) {
      case 'PK1': return 'badge-pk1';
      case 'PC1': return 'badge-pc1';
      case 'PT1': return 'badge-pt1';
      case 'BN1': return 'badge-bn1';
      case 'BC1': return 'badge-bc1';
      default: return 'badge-default';
    }
  }

  function getVoucherName(maCt) {
    switch (maCt.trim()) {
      case 'PK1': return 'Phiếu kế toán';
      case 'PC1': return 'Phiếu chi tiền mặt';
      case 'PT1': return 'Phiếu thu tiền mặt';
      case 'BN1': return 'Báo nợ ngân hàng';
      case 'BC1': return 'Báo có ngân hàng';
      default: return 'Giao dịch khác';
    }
  }

  function getVoucherIcon(maCt) {
    switch (maCt.trim()) {
      case 'PK1': return 'fa-solid fa-file-invoice-dollar';
      case 'PC1': return 'fa-solid fa-wallet';
      case 'PT1': return 'fa-solid fa-money-bill-1-wave';
      case 'BN1': return 'fa-solid fa-building-columns';
      case 'BC1': return 'fa-solid fa-receipt';
      default: return 'fa-solid fa-circle-nodes';
    }
  }

});
