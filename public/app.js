/* ----------------------------------------------------
   MiniERP Frontend Application Logic (Single Page App)
   ---------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  
  // App States
  let user = null;
  let token = null;
  let activeTab = 'dashboard';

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

  // Set Current Date in Header
  const today = new Date();
  currentDateEl.innerText = today.toLocaleDateString('vi-VN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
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
  }

  // Navigate to a specific Tab View
  function navigateTo(tabId) {
    activeTab = tabId;
    
    if (tabId === 'dashboard') {
      pageTitle.innerText = 'Trang Tổng Quan';
      pageSubtitle.innerText = 'Xem báo cáo tổng hợp và số liệu tài chính hiện tại';
      loadDashboardView();
    } else {
      pageTitle.innerText = getTabTitle(tabId);
      pageSubtitle.innerText = `Phân hệ quản trị ${getTabTitle(tabId).toLowerCase()} hiện tại`;
      renderPlaceholderView(tabId);
    }
  }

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

  // Fetch metrics and render Dashboard
  async function loadDashboardView() {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 32px; color: var(--primary); margin-bottom: 16px;"></i>
        <p>Đang tải dữ liệu tài chính từ SQL Server...</p>
      </div>
    `;

    try {
      const response = await fetch('/api/v1/dashboard/metrics', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const result = await response.json();

      if (result.success) {
        renderDashboardData(result.data);
      } else {
        tabContent.innerHTML = `
          <div class="alert alert-danger">
            <strong>Lỗi tải dữ liệu:</strong> ${result.error.message}
          </div>
        `;
      }
    } catch (err) {
      console.error('Error fetching metrics:', err);
      tabContent.innerHTML = `
        <div class="alert alert-danger">
          <strong>Lỗi kết nối:</strong> Không thể truy xuất số liệu từ backend API.
        </div>
      `;
    }
  }

  // Helper to format currency VND
  function formatVND(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  }

  // Render Dashboard HTML with real metrics
  function renderDashboardData(data) {
    const { metrics, transaction_counts, recent_transactions, master_data } = data;

    // Build metrics cards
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

    // Build recent transactions table
    let transactionsRows = '';
    if (recent_transactions && recent_transactions.length > 0) {
      recent_transactions.forEach(tx => {
        const dateStr = new Date(tx.ngay_ct).toLocaleDateString('vi-VN');
        const badgeClass = getVoucherBadgeClass(tx.ma_ct);
        transactionsRows += `
          <tr>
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
          <h3>Giao dịch gần đây (Audit Sổ cái ct00)</h3>
          <span class="text-muted" style="font-size: 12px;"><i class="fa-solid fa-database"></i> SQL Server Live Data</span>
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

    // Build stats list
    let statsItems = '';
    
    // Add master stats
    statsItems += `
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

    // Add transaction stats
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
          <h3>Thống kê từ điển</h3>
        </div>
        <div class="stats-list">
          ${statsItems}
        </div>
      </div>
    `;

    // Combine into viewport
    tabContent.innerHTML = `
      ${metricsHtml}
      <div class="dashboard-details-grid">
        ${tableHtml}
        ${statsHtml}
      </div>
    `;
  }

  // Helper helper functions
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
      case 'BN1': return 'Ủy nhiệm chi / Giấy báo nợ';
      case 'BC1': return 'Giấy báo có ngân hàng';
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

  // Render placeholders for other tabs
  function renderPlaceholderView(tabId) {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 50px; text-align: center;">
        <i class="fa-solid fa-hammer" style="font-size: 48px; color: var(--warning); margin-bottom: 20px;"></i>
        <h2>Phân hệ đang được xây dựng</h2>
        <p style="color: var(--text-muted); max-width: 500px; margin: 10px auto 20px;">
          Chức năng này đã được định hình trong Bản đồ Hệ thống. Giao diện và API sẽ được triển khai đầy đủ trong các bước tiếp theo của dự án.
        </p>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <span class="badge badge-dev">GIAI ĐOẠN 2</span>
          <span class="badge" style="background: var(--primary-glow); color: var(--primary);">MÔ-ĐUN: ${tabId.toUpperCase()}</span>
        </div>
      </div>
    `;
  }

});
