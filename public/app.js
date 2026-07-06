/* ----------------------------------------------------
   MiniERP Frontend Application Logic (Single Page App)
   Includes Dashboard, Accounts, Partners, Vouchers,
   Trial Balance, Cash Book, General Journal, and Audit Logs
   ---------------------------------------------------- */

import {
  MENU_CONFIG, NAVIGATION_REGISTRY, ROUTE_INDEX, FEATURE_REGISTRY,
  resolveEntry, menuIdForRoute, getFeatureStatus, isFeatureUsable, isMenuVisible
} from './navigationConfig.js';

document.addEventListener('DOMContentLoaded', () => {
  
  // App States
  let user = null;
  let token = null;
  let activeMenuId = 'dashboard';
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

  // Toast thông báo ngắn (thành công/lỗi) — được gọi ở nhiều view (kể cả các
  // view sửa trong NAV-T04) nhưng trước đây chưa từng được định nghĩa ở đâu
  // trong file, nên mọi lệnh gọi showToast() đều ném ReferenceError. Đây là
  // 1 hàm tiện ích UI nhỏ, không phải API mới, không đổi nghiệp vụ.
  function showToast(message, type = 'info') {
    if (!document.getElementById('toast-style')) {
      const style = document.createElement('style');
      style.id = 'toast-style';
      style.textContent = `
        #toast-container { position: fixed; bottom: 20px; right: 20px; z-index: 9999;
          display: flex; flex-direction: column; gap: 8px; }
        .toast-item { padding: 10px 16px; border-radius: var(--radius-sm, 6px);
          background: var(--bg-card, #1f2430); color: var(--text-main, #fff);
          border: 1px solid var(--border-color, #333); font-size: 13px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.25); opacity: 0; transform: translateY(8px);
          transition: opacity .2s ease, transform .2s ease; max-width: 360px; }
        .toast-item.show { opacity: 1; transform: translateY(0); }
        .toast-item.success { border-color: var(--success, #22c55e); }
        .toast-item.error { border-color: var(--danger, #ef4444); }
      `;
      document.head.appendChild(style);
    }
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    const item = document.createElement('div');
    item.className = `toast-item ${type}`;
    item.textContent = message;
    container.appendChild(item);
    requestAnimationFrame(() => item.classList.add('show'));
    setTimeout(() => {
      item.classList.remove('show');
      setTimeout(() => item.remove(), 250);
    }, 3000);
  }

  // Check existing login session on load
  // Sau khi khởi động, gọi /api/v1/auth/me để lấy permissions mới nhất từ DB.
  // Điều này đảm bảo mọi thay đổi quyền (sau khi login) sẽ có hiệu lực ngay
  // mà không cần user đăng xuất/đăng nhập lại.
  const storedToken = localStorage.getItem('minierp_token');
  const storedUser  = localStorage.getItem('minierp_user');
  if (storedToken && storedUser) {
    token = storedToken;
    user  = JSON.parse(storedUser);
    // Silently refresh permissions from server
    setTimeout(async () => {
      try {
        const res = await fetch('/api/v1/auth/me', {
          headers: { 'Authorization': 'Bearer ' + token }
        });
        if (res.ok) {
          const result = await res.json();
          if (result.success) {
            // Update token and user with fresh permissions
            token = result.data.token;
            user  = result.data.user;
            localStorage.setItem('minierp_token', token);
            localStorage.setItem('minierp_user', JSON.stringify(user));
          }
        }
      } catch(e) {
        // Server unreachable — continue with cached session
        console.warn('[Auth] Could not refresh permissions:', e.message);
      }
      setupAppSession();
    }, 0);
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
    activeMenuId = 'dashboard';
    history.replaceState(null, '', '/');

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
    activateFromLocation();
  }

  // =====================================================
  //  MENU_CONFIG / NAVIGATION_REGISTRY / FEATURE_REGISTRY
  //  Chuyển sang public/navigationConfig.js (single source of truth,
  //  import ở đầu file) — xem ghi chú trong file đó.
  // =====================================================

  // =====================================================
  //  MENU MANAGER — accordion, search, pin, persist
  // =====================================================
  const MenuManager = {
    // LocalStorage keys
    LS_COLLAPSED:  'minierp_sidebar_collapsed',
    LS_OPEN:       'minierp_sidebar_open_groups',
    LS_PINNED:     'minierp_sidebar_pinned',

    openGroups: new Set(),
    pinnedItems: [],
    searchQuery: '',
    isCollapsed: false,

    // Flatten all leaf items for search
    _allItems: [],

    init() {
      this.isCollapsed = localStorage.getItem(this.LS_COLLAPSED) === 'true';
      try { this.openGroups = new Set(JSON.parse(localStorage.getItem(this.LS_OPEN) || '[]')); } catch(e) { this.openGroups = new Set(); }
      try { this.pinnedItems = JSON.parse(localStorage.getItem(this.LS_PINNED) || '[]'); } catch(e) { this.pinnedItems = []; }

      // Build flat item list for search
      this._allItems = [];
      const flatten = (items, parentLabel='') => {
        (items||[]).forEach(item => {
          if (item.children) {
            this._allItems.push({ ...item, _parentLabel: parentLabel });
            flatten(item.children, item.label);
          } else if (item.subGroups) {
            item.subGroups.forEach(sg => flatten(sg.children, item.label + ' › ' + sg.label));
          } else {
            this._allItems.push({ ...item, _parentLabel: parentLabel });
          }
        });
      };
      MENU_CONFIG.forEach(g => flatten(g.children || (g.subGroups ? g.subGroups.flatMap(sg=>sg.children) : []), g.label));

      if (this.isCollapsed) sidebar.classList.add('collapsed');
      this.setupToggleBtn();
      this.setupSearch();
      this.setupMobileBtn();
      this.render();
    },

    persist() {
      localStorage.setItem(this.LS_COLLAPSED, this.isCollapsed);
      localStorage.setItem(this.LS_OPEN, JSON.stringify([...this.openGroups]));
      localStorage.setItem(this.LS_PINNED, JSON.stringify(this.pinnedItems));
    },

    setupToggleBtn() {
      const btn = document.getElementById('sidebar-toggle');
      if (!btn) return;
      btn.addEventListener('click', () => {
        this.isCollapsed = !this.isCollapsed;
        sidebar.classList.toggle('collapsed', this.isCollapsed);
        this.persist();
        // re-render pinned visibility
        this.renderPinned();
      });
    },

    setupSearch() {
      const input = document.getElementById('menu-search');
      if (!input) return;
      input.addEventListener('input', () => {
        this.searchQuery = input.value.trim().toLowerCase();
        this.render();
      });
    },

    setupMobileBtn() {
      const mobileBtn = document.getElementById('mobile-menu-btn');
      const overlay   = document.getElementById('sidebar-overlay');
      if (mobileBtn) {
        mobileBtn.addEventListener('click', () => {
          sidebar.classList.add('mobile-open');
          if (overlay) overlay.classList.remove('hidden');
        });
      }
      if (overlay) {
        overlay.addEventListener('click', () => {
          sidebar.classList.remove('mobile-open');
          overlay.classList.add('hidden');
        });
      }
    },

    hasPermission(perm) {
      // Admin luôn full quyền — thấy toàn bộ menu
      if (user?.role === 'admin') return true;
      const perms = user?.permissions || [];
      if (!perm) return true;
      return perms.includes(perm);
    },


    // Find group ID that contains a given menu id
    findGroupForMenuId(menuId) {
      for (const group of MENU_CONFIG) {
        const items = group.children || (group.subGroups ? group.subGroups.flatMap(sg=>sg.children) : []);
        if (items.some(i => i.id === menuId)) return group.id;
      }
      return null;
    },

    // Auto-open group for active menu
    syncActiveGroup() {
      const gid = this.findGroupForMenuId(activeMenuId);
      if (gid) this.openGroups.add(gid);
    },

    render() {
      this.syncActiveGroup();
      sidebarMenu.innerHTML = '';
      this.renderPinned();

      const q = this.searchQuery;

      MENU_CONFIG.forEach(group => {
        if (!this.hasPermission(group.permission)) return;

        // Collect all leaf items for this group
        const allLeaves = group.children
          ? group.children
          : (group.subGroups ? group.subGroups.flatMap(sg => sg.children) : []);

        // Filter by search
        const matchLeaves = q
          ? allLeaves.filter(i => this.hasPermission(i.permission) && (i.label.toLowerCase().includes(q) || group.label.toLowerCase().includes(q)))
          : allLeaves.filter(i => this.hasPermission(i.permission));

        if (matchLeaves.length === 0) return;

        const isOpen = q ? true : this.openGroups.has(group.id);

        const groupLi = document.createElement('li');
        groupLi.className = 'menu-group' + (isOpen ? ' open' : '');
        groupLi.dataset.groupId = group.id;

        const hasActiveChild = allLeaves.some(i => i.id === activeMenuId);

        groupLi.innerHTML = `
          <div class="menu-group-header ${hasActiveChild ? 'active-group' : ''}" data-tooltip="${group.label}">
            <div class="menu-group-icon"><i class="${group.icon}"></i></div>
            <span class="menu-group-label sidebar-text">${group.label}</span>
            <i class="fa-solid fa-chevron-right menu-chevron sidebar-text"></i>
          </div>
          <ul class="menu-sub sidebar-text"></ul>
        `;

        const headerEl = groupLi.querySelector('.menu-group-header');
        const subEl    = groupLi.querySelector('.menu-sub');

        headerEl.addEventListener('click', () => {
          if (this.isCollapsed && window.innerWidth > 768) return;
          const opened = groupLi.classList.toggle('open');
          if (opened) this.openGroups.add(group.id);
          else        this.openGroups.delete(group.id);
          this.persist();
        });

        // Render children
        if (group.children) {
          group.children.forEach(item => {
            if (!this.hasPermission(item.permission)) return;
            if (q && !item.label.toLowerCase().includes(q) && !group.label.toLowerCase().includes(q)) return;
            const li = this.buildLeafItem(item);
            if (li) subEl.appendChild(li);
          });
        } else if (group.subGroups) {
          group.subGroups.forEach(sg => {
            const subItems = sg.children.filter(i => this.hasPermission(i.permission) && (!q || i.label.toLowerCase().includes(q) || group.label.toLowerCase().includes(q) || sg.label.toLowerCase().includes(q)));
            if (subItems.length === 0) return;

            const headerLi = document.createElement('li');
            headerLi.innerHTML = `<div class="menu-sub-group-header"><i class="fa-solid fa-angle-right" style="font-size:10px; color:var(--text-muted);"></i> ${sg.label}</div>`;
            subEl.appendChild(headerLi);

            const subSubUl = document.createElement('ul');
            subSubUl.className = 'sub-sub-list';
            subItems.forEach(item => {
              const li = this.buildLeafItem(item, true);
              if (li) subSubUl.appendChild(li);
            });
            const subSubLi = document.createElement('li');
            subSubLi.appendChild(subSubUl);
            subEl.appendChild(subSubLi);
          });
        }

        sidebarMenu.appendChild(groupLi);
      });
    },

    buildLeafItem(item, isSubSub = false) {
      // Mỗi menu id PHẢI có entry hợp lệ trong NAVIGATION_REGISTRY — không
      // fallback âm thầm. Nếu thiếu, báo lỗi console và KHÔNG render item.
      if (!resolveEntry(item.id)) {
        console.error(`[NAVIGATION_REGISTRY] Thiếu entry cho menu id: "${item.id}" — item bị ẩn khỏi sidebar.`);
        return null;
      }
      // NAV-T04 — status 'broken'/'hidden' luôn ẩn; 'todo'/'partial' ẩn khi
      // SHOW_DEVELOPMENT_FEATURES=false (xem navigationConfig.js).
      if (!isMenuVisible(item.id)) return null;
      const isActive = item.id === activeMenuId;
      // Trạng thái đọc từ FEATURE_REGISTRY — key LUÔN LUÔN là item.id
      const status = getFeatureStatus(item.id);
      const statusBadge = {
        partial:  '<span class="menu-item-coming">Đang hoàn thiện</span>',
        todo:     '<span class="menu-item-coming">Sắp có</span>',
        broken:   '<span class="menu-item-coming">Tạm khóa</span>',
        disabled: '<span class="menu-item-coming">Tạm khóa</span>',
      }[status] || '';

      const li = document.createElement('li');
      const div = document.createElement('div');
      div.className = 'menu-item' + (isActive ? ' active' : '');
      div.dataset.menuId = item.id;
      div.innerHTML = `
        <i class="${item.icon}"></i>
        <span>${item.label}</span>
        ${statusBadge}
      `;

      div.addEventListener('click', () => {
        this.setActive(item.id, item.label, item.voucherType);
        // Close mobile sidebar
        sidebar.classList.remove('mobile-open');
        const overlay = document.getElementById('sidebar-overlay');
        if (overlay) overlay.classList.add('hidden');
      });

      // Right-click to pin
      div.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.togglePin({ id: item.id, label: item.label, icon: item.icon, voucherType: item.voucherType });
      });

      li.appendChild(div);
      return li;
    },

    // menuId = MENU_CONFIG item.id (khoá duy nhất — KHÔNG dùng tabTarget nữa)
    setActive(menuId, label, voucherType) {
      // Cập nhật ngay lập tức lớp active trên sidebar (trước khi nội dung
      // load xong) — luôn đúng 1 mục sáng vì menuId là duy nhất theo item.id.
      document.querySelectorAll('.menu-item').forEach(el => {
        el.classList.toggle('active', el.dataset.menuId === menuId);
      });
      navigateTo(menuId, { label, voucherType });
    },

    renderPinned() {
      const section = document.getElementById('pinned-section');
      const list    = document.getElementById('pinned-menu');
      if (!section || !list) return;

      if (this.pinnedItems.length === 0 || this.isCollapsed) {
        section.classList.add('hidden');
        return;
      }
      section.classList.remove('hidden');
      list.innerHTML = '';
      this.pinnedItems.forEach(p => {
        const menuId = p.id || p.tabTarget; // p.tabTarget: tương thích ngược với pin đã lưu trước khi có id
        if (!resolveEntry(menuId)) return; // pin cũ trỏ tới menu không còn tồn tại
        const li = document.createElement('li');
        li.innerHTML = `
          <div class="pinned-item" data-menu-id="${menuId}">
            <i class="${p.icon}"></i>
            <span>${p.label}</span>
            <i class="fa-solid fa-xmark pin-remove" title="Bỏ ghim"></i>
          </div>
        `;
        li.querySelector('.pinned-item').addEventListener('click', () => this.setActive(menuId, p.label, p.voucherType));
        li.querySelector('.pin-remove').addEventListener('click', (e) => {
          e.stopPropagation();
          this.togglePin(p);
        });
        list.appendChild(li);
      });
    },

    togglePin(item) {
      const idx = this.pinnedItems.findIndex(p => p.id === item.id);
      if (idx >= 0) this.pinnedItems.splice(idx, 1);
      else if (this.pinnedItems.length < 8) this.pinnedItems.push(item);
      this.persist();
      this.renderPinned();
    },
  };

  // Render Sidebar Menu — delegates to MenuManager
  function renderSidebarMenu() {
    MenuManager.init();
  }

  // Điều hướng tới 1 menu id — tra NAVIGATION_REGISTRY, đổi URL thật (pushState),
  // rồi render nội dung tương ứng. Không fallback âm thầm: menu id không có
  // trong registry sẽ báo lỗi console và không điều hướng.
  function navigateTo(menuId, opts = {}) {
    const entry = resolveEntry(menuId);
    if (!entry) {
      console.error(`[NAVIGATION_REGISTRY] Navigation target not found: "${menuId}"`);
      return;
    }
    activeMenuId = menuId;
    if (opts.replace) history.replaceState({ menuId }, '', entry.route);
    else history.pushState({ menuId }, '', entry.route);
    renderViewContent(entry.view, { mode: entry.mode, label: opts.label, voucherType: opts.voucherType, menuId });
  }

  // Khôi phục màn hình từ URL hiện tại (F5 / mở link sâu) — dùng khi khởi
  // động app (setupAppSession) và khi Back/Forward (popstate).
  function activateFromLocation() {
    const menuId = menuIdForRoute(location.pathname) || 'dashboard';
    navigateTo(menuId, { replace: true });
    MenuManager.render();
  }

  window.addEventListener('popstate', () => {
    if (!user) return; // chưa đăng nhập — bỏ qua
    const menuId = (history.state && history.state.menuId) || menuIdForRoute(location.pathname) || 'dashboard';
    const entry = resolveEntry(menuId);
    if (!entry) return;
    activeMenuId = menuId;
    renderViewContent(entry.view, { mode: entry.mode, menuId });
    MenuManager.render();
  });

  // NAV-T04 — registry tường minh cho các view loader độc lập (không dùng
  // chung khung renderSubledgerView/loadVouchersView). Thay cho if/else rời
  // rạc: mỗi view có tiêu đề/mô tả/loader function riêng, tra cứu qua
  // NAVIGATION_REGISTRY[menuId].view. Không chuyển toàn bộ ~35 nhánh còn
  // lại sang registry này trong đợt này (ngoài phạm vi NAV-T04).
  const VIEW_LOADERS = {
    'payroll-adjustment': {
      title: 'Điều chỉnh công',
      subtitle: 'Thêm / sửa / xóa các bản ghi điều chỉnh ngày công, giờ tăng ca và tạm ứng cho từng nhân viên',
      fn: loadPayAdjView,
    },
    'payroll-slip': {
      title: 'Phiếu lương',
      subtitle: 'Xem và in phiếu lương cá nhân theo kỳ — chi tiết từng khoản thu nhập và khấu trừ',
      fn: loadPaySlipView,
    },
    'pending-vouchers': {
      title: 'UNC chờ duyệt',
      subtitle: 'Ủy nhiệm chi đang chờ phê duyệt hoặc chờ gửi ngân hàng',
      fn: loadApprovalPendingView,
    },
    'unposted-vouchers': {
      title: 'Chứng từ chưa ghi sổ',
      subtitle: 'PK1 · PT1 · PC1 · BC1 · BN1 chưa ghi sổ (status=0)',
      fn: loadUnpostedVouchersView,
    },
  };

  // Render nội dung theo "view" (khoá dispatch cũ = tabTarget) + "mode"
  // (chỉ khác null với TSCĐ/CCDC — 2 phân hệ đã tách màn hình riêng).
  function renderViewContent(tabId, { mode, label, voucherType, menuId } = {}) {
    currentPage = 1;

    if (VIEW_LOADERS[tabId]) {
      const loader = VIEW_LOADERS[tabId];
      if (typeof loader.fn !== 'function') {
        console.error(`[VIEW_LOADERS] Loader không hợp lệ cho view "${tabId}" — kiểm tra khai báo VIEW_LOADERS.`);
        return;
      }
      pageTitle.innerText = loader.title;
      pageSubtitle.innerText = loader.subtitle;
      try {
        const p = loader.fn();
        if (p && typeof p.catch === 'function') {
          p.catch((err) => {
            console.error(`[VIEW_LOADERS] Lỗi khi tải view "${tabId}":`, err);
            tabContent.innerHTML = `<div class="alert alert-danger">Lỗi tải màn hình: ${err.message}</div>`;
          });
        }
      } catch (err) {
        console.error(`[VIEW_LOADERS] Lỗi khi tải view "${tabId}":`, err);
        tabContent.innerHTML = `<div class="alert alert-danger">Lỗi tải màn hình: ${err.message}</div>`;
      }
      return;
    }

    if (tabId === 'dashboard') {
      pageTitle.innerText = 'Trang Tổng Quan';
      pageSubtitle.innerText = 'Xem báo cáo tổng hợp và số liệu tài chính hiện tại';
      loadDashboardView();
    } else if (tabId === 'accounting-flow') {
      pageTitle.innerText = 'Luồng Kế Toán Thực Tế';
      pageSubtitle.innerText = 'Quy trình vận hành: phát sinh chứng từ, hạch toán, đối chiếu và báo cáo';
      loadAccountingFlowView();
    } else if (tabId === 'reconcile-close') {
      pageTitle.innerText = 'Đối Chiếu & Khóa Sổ';
      pageSubtitle.innerText = 'Theo dõi bút toán phát sinh, kiểm tra số dư và chuẩn bị kỳ kế toán trước khi khóa sổ';
      loadReconcileCloseView();
    } else if (tabId === 'accounts') {
      pageTitle.innerText = 'Danh mục Tài khoản';
      pageSubtitle.innerText = 'Hệ thống tài chính tài khoản kế toán (Chart of Accounts)';
      loadAccountsView();
    } else if (tabId === 'partners') {
      pageTitle.innerText = 'Danh mục Đối tác';
      pageSubtitle.innerText = 'Khách hàng, nhà cung cấp, và nhân viên nội bộ';
      loadPartnersView();
    } else if (['jv', 'cash', 'bank'].includes(tabId)) {
      // Loại chứng từ hợp lệ theo tab — voucherType từ menu quyết định danh sách mở ra
      const validTypes = { jv: ['PK1'], cash: ['PT1', 'PC1'], bank: ['BC1', 'BN1'] };
      const defaults   = { jv: 'PK1', cash: 'PC1', bank: 'BN1' };
      const type = validTypes[tabId].includes(voucherType) ? voucherType : defaults[tabId];
      pageTitle.innerText = getTypeName(type);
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
    } else if (tabId === 'tt200') {
      pageTitle.innerText = 'Báo cáo tài chính';
      pageSubtitle.innerText = 'TT99/2025 cho kỳ từ 2026 — TT200/2014 cho các kỳ trước (tự động theo kỳ báo cáo)';
      loadTT200View();
    } else if (tabId === 'general-journal') {
      pageTitle.innerText = 'Sổ Nhật Ký Chung';
      pageSubtitle.innerText = 'Liệt kê trình tự thời gian các bút toán định khoản kép đã ghi sổ';
      loadGeneralJournalView();
    } else if (tabId === 'fa') {
      loadFaView(mode);
    } else if (tabId === 'ccdc') {
      loadCcdcView(mode);
    } else if (tabId === 'payroll') {
      pageTitle.innerText = 'Chấm công – Tiền lương';
      pageSubtitle.innerText = 'Hồ sơ nhân viên, bảng công, tính lương theo công thức cấu hình, duyệt và ghi sổ 334';
      loadPayrollView();
    } else if (tabId === 'insurance') {
      pageTitle.innerText = 'BHXH & Công đoàn';
      pageSubtitle.innerText = 'Phiên tính bảo hiểm tháng theo mức đóng có phiên bản, đối chiếu bảng lương, ghi sổ 338x';
      loadInsuranceView();
    } else if (tabId === 'users') {
      pageTitle.innerText = 'Người dùng & Phân quyền';
      pageSubtitle.innerText = 'Quản trị tài khoản, vai trò và quyền truy cập hệ thống';
      loadUsersView();
    } else if (tabId === 'audit-logs') {
      pageTitle.innerText = 'Nhật Ký Kiểm Toán Hệ Thống';
      pageSubtitle.innerText = 'Theo dõi chi tiết lịch sử thao tác của các thành viên kế toán';
      loadAuditLogsView();
    } else if (tabId === 'batch-post') {
      pageTitle.innerText = 'Ghi Sổ Hàng Loạt';
      pageSubtitle.innerText = 'Chọn nhiều chứng từ nháp để ghi sổ đồng thời — mỗi chứng từ xử lý độc lập, lỗi một chứng từ không ảnh hưởng các chứng từ khác';
      loadBatchPostView();
    } else if (tabId === 'reversal-history') {
      pageTitle.innerText = 'Lịch Sử Hạch Toán Đã Hủy';
      pageSubtitle.innerText = 'Toàn bộ bút toán từng ghi sổ rồi bị hủy — đọc từ ct00history, không thể xóa hay chỉnh sửa';
      loadReversalHistoryView();
    } else if (tabId === 'setup-currency') {
      pageTitle.innerText = 'Loại tiền & Tỷ giá';
      pageSubtitle.innerText = 'Quản lý danh mục ngoại tệ và bảng tỷ giá theo ngày hiệu lực';
      loadCurrencyView();
    } else if (tabId === 'fx-revalue') {
      pageTitle.innerText = 'Đánh giá lại ngoại tệ';
      pageSubtitle.innerText = 'Xem tỷ giá hiện hành — tra cứu tỷ giá hiệu lực tại một ngày bất kỳ';
      loadFxRateView();
    } else if (tabId === 'closing-entries') {
      pageTitle.innerText = 'Kết chuyển cuối kỳ';
      pageSubtitle.innerText = 'Kết chuyển doanh thu, chi phí, lãi lỗ cuối kỳ kế toán — ghi sổ tự động';
      loadClosingEntriesView();
    } else if (tabId === 'setup-company') {
      pageTitle.innerText = 'Thiết lập doanh nghiệp';
      pageSubtitle.innerText = 'Thông tin công ty, người đại diện, tài khoản ngân hàng — dùng cho đầu trang và chữ ký báo cáo TT99';
      loadCompanySettingsView();
    } else if (tabId === 'setup-period') {
      pageTitle.innerText = 'Quản lý kỳ kế toán';
      pageSubtitle.innerText = 'Khóa sổ và mở lại kỳ kế toán — kiểm soát chứng từ theo kỳ';
      loadPeriodView();
    } else if (tabId === 'bank-accounts') {
      pageTitle.innerText = 'Danh mục tài khoản ngân hàng';
      pageSubtitle.innerText = 'Tài khoản ngân hàng doanh nghiệp — số dư sổ cái, hạn mức tín dụng, liên kết TK 112x';
      loadBankAccountsView();
    } else if (tabId === 'bank-unc') {
      pageTitle.innerText = 'Ủy nhiệm chi';
      pageSubtitle.innerText = 'Lập, duyệt, gửi ngân hàng và ghi sổ UNC — bút toán qua Posting Engine, chống thanh toán trùng';
      loadUncView();
    } else if (tabId === 'bctc-b02') {
      pageTitle.innerText = 'Bảng cân đối kế toán (B02-TT200)';
      pageSubtitle.innerText = 'Tài sản / Nguồn vốn — theo TT200/2014, truy vấn theo kỳ tháng';
      loadBctcB02View();
    } else if (tabId === 'bctc-b03') {
      pageTitle.innerText = 'Báo cáo kết quả kinh doanh (B03-TT200)';
      pageSubtitle.innerText = 'Doanh thu, chi phí, lợi nhuận — theo TT200/2014, truy vấn theo kỳ tháng';
      loadBctcB03View();
    } else if (tabId === 'ar-ledger') {
      pageTitle.innerText = 'Sổ chi tiết công nợ phải thu (TK 131)';
      pageSubtitle.innerText = 'Số dư đầu kỳ, phát sinh trong kỳ, số dư cuối kỳ theo từng khách hàng';
      loadArLedgerView();
    } else if (tabId === 'ap-ledger') {
      pageTitle.innerText = 'Sổ chi tiết công nợ phải trả (TK 331)';
      pageSubtitle.innerText = 'Số dư đầu kỳ, phát sinh trong kỳ, số dư cuối kỳ theo từng nhà cung cấp';
      loadApLedgerView();
    } else {
      // Placeholder — trạng thái đọc từ FEATURE_REGISTRY theo menu id, không hard-code nhãn
      const displayLabel = label || menuId || tabId;
      const status = getFeatureStatus(menuId || tabId);
      const statusMeta = {
        partial: { badge: 'Đang hoàn thiện', icon: 'fa-solid fa-person-digging',
                   text: 'Chức năng đã có một phần (API hoặc dữ liệu). Giao diện đang được hoàn thiện — chưa đưa vào sử dụng chính thức.' },
        todo:    { badge: 'Trong backlog',   icon: 'fa-solid fa-code-branch',
                   text: 'Chức năng chưa được triển khai. Đã ghi nhận vào backlog phát triển với phạm vi và tiêu chí nghiệm thu cụ thể (docs/project-audit/07-implementation-plan.md).' },
      };
      const meta = statusMeta[status] || statusMeta.todo;
      pageTitle.innerText = displayLabel;
      pageSubtitle.innerText = status === 'partial' ? 'Chức năng đang hoàn thiện' : 'Chức năng chưa triển khai — đã vào backlog';
      tabContent.innerHTML = `
        <div class="coming-soon-card">
          <i class="${meta.icon}"></i>
          <h3>${displayLabel}</h3>
          <p>${meta.text}</p>
          <span class="phase-badge">${meta.badge}</span>
        </div>
      `;
    }
  }


  // Helper to format currency VND
  function formatVND(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  }

  // Mở popup nội dung HTML có xác thực — token gửi qua header, không qua URL
  async function openAuthPopup(url, features) {
    const win = window.open('', '_blank', features || 'width=920,height=720,scrollbars=yes');
    if (!win) { showToast('Trình duyệt chặn popup — hãy cho phép popup cho trang này.', 'error'); return; }
    try {
      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${localStorage.getItem('minierp_token') || ''}` } });
      const html = await res.text();
      if (!res.ok) throw new Error(`Không tải được nội dung (HTTP ${res.status})`);
      win.document.open(); win.document.write(html); win.document.close();
    } catch (err) {
      win.close();
      showToast(`❌ ${err.message}`, 'error');
    }
  }

  // Tải file có xác thực (Excel/PDF) — token gửi qua header, không qua URL
  async function downloadAuthFile(url, fallbackName) {
    try {
      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${localStorage.getItem('minierp_token') || ''}` } });
      if (!res.ok) {
        let msg = `Tải file thất bại (HTTP ${res.status})`;
        try { msg = (await res.json()).error?.message || msg; } catch (e) { /* body không phải JSON */ }
        throw new Error(msg);
      }
      const cd = res.headers.get('Content-Disposition') || '';
      const m = cd.match(/filename="?([^";]+)"?/);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (m && m[1]) || fallbackName || 'download.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (err) {
      showToast(`❌ ${err.message}`, 'error');
    }
  }
  // Cho onclick trong HTML sinh động gọi được (bên trong IIFE)
  window.MiniERPPrint = (type, id) => openAuthPopup(`/api/v1/print/${type}/${id}`);

  // Biến <select> dài thành ô gõ-để-lọc (dropdown tìm kiếm) — dùng cho danh mục
  // 628 tài khoản / 1.869 đối tác. Select gốc vẫn giữ giá trị; UI là input + list.
  function enhanceSelectSearch(sel, placeholder) {
    if (!sel || sel.dataset.enhanced) return;
    sel.dataset.enhanced = '1';
    sel.removeAttribute('required'); // validation thực hiện ở submit handler (select bị ẩn không focus được)

    const wrap = document.createElement('div');
    wrap.className = 'searchable-select';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.style.display = 'none';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'searchable-select-input';
    input.placeholder = placeholder || 'Gõ để tìm...';
    input.autocomplete = 'off';
    const list = document.createElement('div');
    list.className = 'searchable-select-list hidden';
    wrap.appendChild(input);
    wrap.appendChild(list);

    const options = Array.from(sel.options).map(o => ({ value: o.value, label: o.textContent.trim() }));
    const sync = () => {
      const o = sel.options[sel.selectedIndex];
      input.value = (o && o.value) ? o.textContent.trim() : '';
    };
    sync();

    function render(q) {
      const ql = (q || '').toLowerCase();
      const matches = options.filter(o => !ql || o.label.toLowerCase().includes(ql)).slice(0, 60);
      list.innerHTML = matches.length
        ? matches.map(o => `<div class="searchable-select-item" data-value="${o.value}">${o.label || '<i>-- Không chọn --</i>'}</div>`).join('')
        : '<div class="searchable-select-empty">Không có kết quả phù hợp</div>';
      list.classList.remove('hidden');
      list.querySelectorAll('.searchable-select-item').forEach(item => {
        item.addEventListener('mousedown', (e) => { // mousedown chạy trước blur
          e.preventDefault();
          sel.value = item.dataset.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
          list.classList.add('hidden');
          input.blur();
        });
      });
    }

    input.addEventListener('focus', () => { input.select(); render(''); });
    input.addEventListener('input', () => render(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { // chọn kết quả đầu tiên
        e.preventDefault();
        const first = list.querySelector('.searchable-select-item');
        if (first) first.dispatchEvent(new MouseEvent('mousedown'));
      } else if (e.key === 'Escape') {
        list.classList.add('hidden'); sync();
      }
    });
    input.addEventListener('blur', () => setTimeout(() => { list.classList.add('hidden'); sync(); }, 150));
  }

  function loadAccountingFlowView() {
    tabContent.innerHTML = `
      <div class="workflow-shell">
        <div class="glass-card workflow-hero">
          <div class="workflow-badge"><i class="fa-solid fa-route"></i> Luồng kế toán thực tế</div>
          <h3>Hệ thống đang đóng vai trò như một bộ phận kế toán vận hành</h3>
          <p>Phần này tập trung vào quy trình thực tế: phát sinh chứng từ, hạch toán, đối chiếu và báo cáo. Các bước đã có sẵn trong hệ thống được nối trực tiếp với module hiện hành.</p>
        </div>

        <div class="workflow-grid">
          <div class="glass-card workflow-card">
            <div class="workflow-step">1</div>
            <h4>Chứng từ phát sinh</h4>
            <p>Quản lý chứng từ kế toán và thu chi nội bộ từ các phân hệ PK1, PT1, PC1, BC1, BN1.</p>
            <ul class="workflow-list">
              <li>Phiếu kế toán (PK1)</li>
              <li>Phiếu thu / chi tiền mặt</li>
              <li>Báo nợ / báo có ngân hàng</li>
            </ul>
            <div class="workflow-actions">
              <button class="btn btn-primary" data-nav="jv" data-label="Phiếu kế toán (PK1)"><i class="fa-solid fa-file-invoice-dollar"></i> Mở PK1</button>
              <button class="btn btn-action" data-nav="cash-payment" data-label="Quản lý Thu Chi Tiền Mặt"><i class="fa-solid fa-wallet"></i> Thu chi</button>
            </div>
          </div>

          <div class="glass-card workflow-card">
            <div class="workflow-step">2</div>
            <h4>Hạch toán</h4>
            <p>Ghi sổ chứng từ, kiểm tra phát sinh và theo dõi bút toán trong sổ cái và sổ nhật ký chung.</p>
            <ul class="workflow-list">
              <li>Ghi sổ / hủy ghi sổ</li>
              <li>Sổ nhật ký chung</li>
              <li>Sổ chi tiết tài khoản</li>
            </ul>
            <div class="workflow-actions">
              <button class="btn btn-primary" data-nav="general-journal" data-label="Sổ nhật ký chung"><i class="fa-solid fa-book"></i> Sổ nhật ký</button>
              <button class="btn btn-action" data-nav="trial-balance" data-label="Bảng cân đối phát sinh"><i class="fa-solid fa-scale-balanced"></i> Phát sinh</button>
            </div>
          </div>

          <div class="glass-card workflow-card">
            <div class="workflow-step">3</div>
            <h4>Đối chiếu</h4>
            <p>Đối chiếu các giao dịch với số dư quỹ, ngân hàng, công nợ và bút toán tổng hợp trước khi khóa sổ.</p>
            <ul class="workflow-list">
              <li>Đối chiếu quỹ / ngân hàng</li>
              <li>Đối chiếu công nợ</li>
              <li>Cảnh báo chênh lệch trước khóa kỳ</li>
            </ul>
            <div class="workflow-actions">
              <button class="btn btn-action" data-nav="reconcile-close" data-label="Đối chiếu & Khóa sổ"><i class="fa-solid fa-scale-balanced"></i> Xem đối chiếu</button>
            </div>
          </div>

          <div class="glass-card workflow-card">
            <div class="workflow-step">4</div>
            <h4>Báo cáo & khóa sổ</h4>
            <p>Khóa kỳ kế toán sau khi đối chiếu xong và dùng báo cáo tài chính để kiểm tra tính nhất quán.</p>
            <ul class="workflow-list">
              <li>Báo cáo tài chính TT200 / TT99</li>
              <li>Bảng cân đối phát sinh</li>
              <li>Khóa sổ kỳ kế toán</li>
            </ul>
            <div class="workflow-actions">
              <button class="btn btn-primary" data-nav="tt200" data-label="Báo cáo tài chính"><i class="fa-solid fa-file-contract"></i> Báo cáo</button>
              <button class="btn btn-action" data-nav="dashboard" data-label="Dashboard kế toán"><i class="fa-solid fa-gauge"></i> Dashboard</button>
            </div>
          </div>
        </div>
      </div>
    `;

    tabContent.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        MenuManager.setActive(btn.dataset.nav, btn.dataset.label || btn.textContent.trim());
      });
    });
  }

  function loadReconcileCloseView() {
    const fromStr = '2026-01-01';
    const toStr = '2026-12-31';

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Từ ngày</label>
            <input type="date" id="rc-from-date" value="${fromStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đến ngày</label>
            <input type="date" id="rc-to-date" value="${toStr}" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đơn vị / Chi nhánh</label>
            <select id="rc-branch" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">${getBranchOptionsHtml()}</select>
          </div>
          <button id="btn-rc-query" class="btn btn-primary" style="margin-top: 18px;"><i class="fa-solid fa-search"></i> Kiểm tra kỳ</button>
        </div>
        <div id="rc-report-content">
          <p style="text-align:center; padding: 40px;" class="text-muted"><i class="fa-solid fa-circle-info"></i> Nhấn nút Kiểm tra kỳ để xem trạng thái đối chiếu và khóa sổ</p>
        </div>
      </div>
    `;

    document.getElementById('btn-rc-query').addEventListener('click', queryReconcileClose);
    queryReconcileClose();
  }

  async function queryReconcileClose() {
    const fromDate = document.getElementById('rc-from-date').value;
    const toDate = document.getElementById('rc-to-date').value;
    const branch = document.getElementById('rc-branch').value;
    const container = document.getElementById('rc-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang kiểm tra số liệu trước khi khóa sổ...</p>
      </div>
    `;

    try {
      const branchParam = branch ? `&branch=${encodeURIComponent(branch)}` : '';
      const [metricsRes, trialRes, journalRes] = await Promise.all([
        apiCall('/api/v1/dashboard/metrics'),
        apiCall(`/api/v1/reports/trial-balance?fromDate=${fromDate}&toDate=${toDate}${branchParam}`),
        apiCall(`/api/v1/reports/general-journal?fromDate=${fromDate}&toDate=${toDate}&page=1&limit=100${branchParam}`)
      ]);

      const metrics = metricsRes.data.metrics || {};
      const trialData = trialRes.data || [];
      const journalData = journalRes.data || [];

      let totalDebit = 0;
      let totalCredit = 0;
      trialData.forEach(row => {
        totalDebit += parseFloat(row.closing_debit || 0);
        totalCredit += parseFloat(row.closing_credit || 0);
      });

      const mismatch = Math.abs(totalDebit - totalCredit);
      const readyToClose = mismatch < 1;
      const statusText = readyToClose ? 'Sẵn sàng khóa sổ' : 'Cần kiểm tra lại bút toán';
      const statusClass = readyToClose ? 'status-posted' : 'status-draft';

      container.innerHTML = `
        <div class="reconcile-grid">
          <div class="glass-card reconcile-card">
            <div class="reconcile-pill ${statusClass}">${statusText}</div>
            <h4>Trạng thái kỳ kế toán</h4>
            <p>Đối chiếu tổng phát sinh giữa các tài khoản trong kỳ ${fromDate} → ${toDate}.</p>
            <ul class="workflow-list">
              <li>Số tài khoản phát sinh: <strong>${trialData.length}</strong></li>
              <li>Số dòng bút toán: <strong>${journalData.length}</strong></li>
              <li>Chênh lệch tổng Nợ/Có: <strong>${formatVND(mismatch)}</strong></li>
            </ul>
          </div>

          <div class="glass-card reconcile-card">
            <h4>Điểm số dư hiện tại</h4>
            <ul class="workflow-list">
              <li>Tiền mặt: <strong>${formatVND(metrics.cash_balance || 0)}</strong></li>
              <li>Tiền gửi ngân hàng: <strong>${formatVND(metrics.bank_balance || 0)}</strong></li>
              <li>Phải thu khách hàng: <strong>${formatVND(metrics.accounts_receivable || 0)}</strong></li>
              <li>Phải trả nhà cung cấp: <strong>${formatVND(metrics.accounts_payable || 0)}</strong></li>
            </ul>
          </div>

          <div class="glass-card reconcile-card">
            <h4>Checklist trước khi khóa sổ</h4>
            <ul class="workflow-list">
              <li>Đã đối chiếu quỹ và ngân hàng</li>
              <li>Đã xử lý công nợ đến hạn</li>
              <li>Đã lập sổ nhật ký chung và sổ chi tiết</li>
              <li>Đã kiểm tra báo cáo tài chính</li>
            </ul>
            <div class="workflow-actions">
              <button class="btn btn-primary" data-nav="general-journal" data-label="Sổ nhật ký chung"><i class="fa-solid fa-book"></i> Sổ nhật ký</button>
              <button class="btn btn-action" data-nav="tt200" data-label="Báo cáo tài chính"><i class="fa-solid fa-file-contract"></i> Báo cáo</button>
            </div>
          </div>
        </div>

        <div class="glass-card" style="padding:20px;margin-top:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <h4 style="margin:0;font-family:var(--font-display);">Đối chiếu Sổ cái ↔ Sổ chi tiết phân hệ (TSCĐ / CCDC / Lương)</h4>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="month" id="rcs-period" value="${toDate.slice(0,7)}" style="padding:8px;background:rgba(255,255,255,0.03);border:1px solid var(--border-color);color:var(--text-main);border-radius:var(--radius-sm);">
              <button id="btn-rcs-run" class="btn btn-primary" style="padding:8px 16px;font-size:12px;"><i class="fa-solid fa-scale-balanced"></i> Đối chiếu kỳ</button>
            </div>
          </div>
          <div id="rcs-result"><p class="text-muted" style="text-align:center;padding:16px;">Chọn kỳ (tháng/năm) rồi bấm Đối chiếu kỳ.</p></div>
        </div>
      `;

      container.querySelectorAll('[data-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
          MenuManager.setActive(btn.dataset.nav, btn.dataset.label || btn.textContent.trim());
        });
      });

      document.getElementById('btn-rcs-run').addEventListener('click', async () => {
        const period = document.getElementById('rcs-period').value.replace('-', ''); // YYYYMM
        const rEl = document.getElementById('rcs-result');
        rEl.innerHTML = '<div style="text-align:center;padding:16px;"><i class="fa-solid fa-spinner fa-spin"></i></div>';
        try {
          const branchQ = branch ? `&branch=${encodeURIComponent(branch)}` : '';
          const rs = await apiCall(`/api/v1/reconcile/summary?period=${period}${branchQ}`);
          const { sections, overallOk } = rs.data;
          rEl.innerHTML = `
            <div class="reconcile-pill ${overallOk ? 'status-posted' : 'status-draft'}" style="margin-bottom:12px;">
              ${overallOk ? 'Khớp toàn bộ — không có chênh lệch' : 'Phát hiện chênh lệch — xem chi tiết bên dưới'}
            </div>
            ${sections.map(s => `
              <div style="margin-bottom:12px;">
                <div style="font-weight:600;font-size:13px;margin-bottom:6px;">
                  ${s.label} <span style="font-weight:400;color:var(--text-muted);font-size:11px;">(${s.tkLabel})</span>
                  ${s.ok ? '<span style="color:#22c55e;margin-left:8px;"><i class="fa-solid fa-circle-check"></i> Khớp</span>' : `<span style="color:#ef4444;margin-left:8px;"><i class="fa-solid fa-triangle-exclamation"></i> ${s.mismatchCount} TK lệch</span>`}
                </div>
                ${s.rows.length ? `
                  <table class="data-table" style="font-size:12px;">
                    <thead><tr><th>Tài khoản</th><th style="text-align:right;">Sổ chi tiết</th><th style="text-align:right;">Sổ cái</th><th style="text-align:right;">Chênh lệch</th></tr></thead>
                    <tbody>${s.rows.map(r => `
                      <tr>
                        <td><code>${r.tk}</code></td>
                        <td style="text-align:right;">${formatVND(r.sub_amount)}</td>
                        <td style="text-align:right;">${formatVND(r.gl_amount)}</td>
                        <td style="text-align:right;font-weight:600;color:${Math.abs(r.diff) > 1 ? '#ef4444' : 'var(--text-main)'};">${formatVND(r.diff)}</td>
                      </tr>`).join('')}
                    </tbody>
                  </table>` : '<p class="text-muted" style="font-size:12px;">Không có số liệu trong kỳ.</p>'}
              </div>`).join('')}
          `;
        } catch (err) {
          rEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  // Helper to get tab readable title
  function getTabTitle(tabId) {
    switch (tabId) {
      case 'accounts': return 'Tài khoản Kế toán';
      case 'partners': return 'Danh mục Khách hàng & Đối tác';
      case 'accounting-flow': return 'Luồng Kế Toán Thực Tế';
      case 'reconcile-close': return 'Đối Chiếu & Khóa Sổ';
      case 'jv': return 'Phiếu Kế toán (PK1)';
      case 'tt200': return 'Báo cáo tài chính';
      case 'users': return 'Người dùng & Phân quyền';
      case 'fa': return 'Tài sản cố định';
      case 'ccdc': return 'Công cụ dụng cụ';
      case 'payroll': return 'Chấm công – Tiền lương';
      case 'insurance': return 'BHXH & Công đoàn';
      case 'cash': return 'Quản lý Thu Chi Tiền Mặt';
      case 'bank': return 'Quản lý Thu Chi Ngân Hàng';
      default: return 'Chức năng';
    }
  }

  // API Call helper
  // Phiên hết hạn: xóa token lưu trữ và quay về màn hình đăng nhập
  function forceRelogin() {
    localStorage.removeItem('minierp_token');
    localStorage.removeItem('minierp_user');
    user = null;
    token = null;

    appContainer.classList.add('logged-out');
    loginScreen.classList.remove('hidden');
    sidebar.classList.add('hidden');
    mainContent.classList.add('hidden');
    loginForm.reset();

    loginError.innerText = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    loginError.classList.remove('hidden');
  }

  async function apiCall(url, options = {}) {
    const defaultHeaders = { 'Authorization': `Bearer ${token}` };
    const mergedHeaders = { ...defaultHeaders, ...(options.headers || {}) };

    try {
      const response = await fetch(url, { ...options, headers: mergedHeaders });
      const result = await response.json();

      if (!response.ok) {
        // Token hết hạn hoặc không hợp lệ -> tự động đăng xuất, yêu cầu đăng nhập lại
        // (không áp dụng cho lỗi thiếu quyền PERMISSION_DENIED)
        if (response.status === 401 || result.error?.code === 'INVALID_TOKEN' || result.error?.code === 'UNAUTHORIZED') {
          forceRelogin();
        }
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
          <button class="btn-action btn-print-tx" data-id="${v.stt_rec}" title="In chứng từ" style="background:rgba(99,102,241,0.15);color:#818cf8;border:1px solid rgba(99,102,241,0.3);"><i class="fa-solid fa-print"></i></button>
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

    document.querySelectorAll('.btn-print-tx').forEach(btn => {
      btn.addEventListener('click', () => openAuthPopup(`/api/v1/print/${type}/${btn.getAttribute('data-id')}`));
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
            <button class="btn btn-secondary" style="gap:6px;" onclick="window.MiniERPPrint('${type}', '${id}')">
              <i class="fa-solid fa-print"></i> In chứng từ
            </button>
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
      const branchesResult = await apiCall('/api/v1/branches');

      const accountsList = acctsResult.data;
      const partnersList = partnersResult.data.items;
      const branchListForForm = branchesResult.data;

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
            <div class="form-group">
              <label for="v-branch"><i class="fa-solid fa-building"></i> Đơn vị / Chi nhánh</label>
              <select id="v-branch" style="width:100%; padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">
                ${branchListForForm.map(b => `<option value="${b.ma_dvcs}" ${(header.ma_dvcs || 'CTY').trim() === b.ma_dvcs ? 'selected' : ''}>${b.ma_dvcs} — ${b.ten_dvcs}</option>`).join('')}
              </select>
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

      // Dropdown gõ-để-lọc cho TK quỹ/NH và đối tác ở phần header
      enhanceSelectSearch(document.getElementById('v-head-tk'), 'Gõ số hiệu hoặc tên TK quỹ/NH...');
      enhanceSelectSearch(document.getElementById('v-head-kh'), 'Gõ mã hoặc tên đối tác...');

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

        // Dropdown gõ-để-lọc cho TK và đối tác của dòng
        enhanceSelectSearch(tr.querySelector('.row-tk'), 'Gõ số hiệu hoặc tên TK...');
        enhanceSelectSearch(tr.querySelector('.row-kh'), 'Gõ mã hoặc tên đối tác...');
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

        let vHeader = { ngay_ct: ngayCt, so_ct: soCt, dien_giai: dienGiai, t_tien: 0, ma_dvcs: document.getElementById('v-branch').value };
        if (type !== 'PK1') {
          vHeader.tk = document.getElementById('v-head-tk').value;
          vHeader.ma_kh = document.getElementById('v-head-kh').value;
          // Validation thay cho native required (select đã được enhance thành ô tìm kiếm)
          if (!vHeader.tk) {
            errEl.innerText = 'Bắt buộc phải chọn tài khoản Quỹ / Ngân hàng!';
            errEl.classList.remove('hidden');
            return;
          }
          if (!vHeader.ma_kh) {
            errEl.innerText = 'Bắt buộc phải chọn đối tác giao dịch!';
            errEl.classList.remove('hidden');
            return;
          }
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
  // Cache danh mục đơn vị cơ sở (dmdvcs) dùng chung cho các bộ lọc báo cáo
  let branchOptionsCache = null;
  async function getBranchOptionsHtml() {
    if (branchOptionsCache === null) {
      try {
        const res = await apiCall('/api/v1/branches');
        branchOptionsCache = res.data
          .map(b => `<option value="${b.ma_dvcs}">${b.ma_dvcs} — ${b.ten_dvcs}</option>`)
          .join('');
      } catch (e) {
        branchOptionsCache = '';
      }
    }
    return `<option value="">Tất cả đơn vị</option>` + branchOptionsCache;
  }

  async function loadTrialBalanceView() {
    const fromStr = '2026-01-01';
    const toStr = '2026-12-31';
    const branchOpts = await getBranchOptionsHtml();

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
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đơn vị / Chi nhánh</label>
            <select id="tb-branch" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">${branchOpts}</select>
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
    const branch = document.getElementById('tb-branch').value;
    const container = document.getElementById('tb-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang lập bảng cân đối phát sinh tài khoản từ Ledger...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/trial-balance?fromDate=${fromDate}&toDate=${toDate}${branch ? `&branch=${encodeURIComponent(branch)}` : ''}`);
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

      container.innerHTML = tableHtml + `
        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <button id="btn-export-tb-excel" class="btn btn-primary" style="padding:6px 16px;font-size:12px;gap:6px;">
            <i class="fa-solid fa-file-excel"></i> Xuất Excel
          </button>
        </div>`;
      document.getElementById('btn-export-tb-excel')?.addEventListener('click', () => {
        const branchQ = branch ? `&branch=${encodeURIComponent(branch)}` : '';
        downloadAuthFile(`/api/v1/export/tb?fromDate=${fromDate}&toDate=${toDate}${branchQ}`, 'CDPS.xlsx');
      });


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
      const branchOpts = await getBranchOptionsHtml();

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
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px; margin-bottom:4px;">Đơn vị / Chi nhánh</label>
              <select id="ledger-branch" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">${branchOpts}</select>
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
    const branch = document.getElementById('ledger-branch').value;
    const container = document.getElementById('ledger-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang truy xuất dữ liệu sổ chi tiết tài khoản...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/account-ledger?fromDate=${fromDate}&toDate=${toDate}&account=${account}${branch ? `&branch=${encodeURIComponent(branch)}` : ''}`);
      const data = result.data;

      // Quy ước dấu: dương = Dư Nợ, âm = Dư Có (thống nhất với bảng cân đối)
      const natureText = data.closing_balance >= 0 ? 'Dư Nợ' : 'Dư Có';

      const openNature = data.opening_balance >= 0 ? 'Dư Nợ' : 'Dư Có';
      let rows = `
        <tr style="font-weight:600; background:rgba(255,255,255,0.01);">
          <td colspan="5">SỐ DƯ ĐẦU KỲ (${openNature})</td>
          <td></td>
          <td></td>
          <td class="text-right" style="color: var(--primary);">${formatVND(Math.abs(data.opening_balance))}</td>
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
          <td class="text-right" style="color: #34d399; font-size:15px;">${formatVND(Math.abs(data.closing_balance))}</td>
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
  async function loadGeneralJournalView() {
    const fromStr = '2026-07-01'; // shorter period for journal to prevent massive initial table load
    const toStr = '2026-07-31';
    const branchOpts = await getBranchOptionsHtml();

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
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đơn vị / Chi nhánh</label>
            <select id="gj-branch" style="padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;">${branchOpts}</select>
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
    const branch = document.getElementById('gj-branch').value;
    const container = document.getElementById('gj-report-content');

    container.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary); margin-bottom:12px;"></i>
        <p>Đang tải Sổ Nhật ký chung từ sổ cái trung tâm...</p>
      </div>
    `;

    try {
      const result = await apiCall(`/api/v1/reports/general-journal?fromDate=${fromDate}&toDate=${toDate}${branch ? `&branch=${encodeURIComponent(branch)}` : ''}`);
      const data = result.data;
      const meta = result.meta || null;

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
        ${meta && meta.total > data.length ? `<p class="text-muted" style="margin-top:10px; font-size:12px;"><i class="fa-solid fa-circle-info"></i> Hiển thị ${data.length.toLocaleString('vi-VN')} / ${meta.total.toLocaleString('vi-VN')} dòng đầu tiên. Thu hẹp khoảng thời gian để xem đầy đủ.</p>` : ''}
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
     TAB VIEW: REPORT - TT200 FINANCIAL STATEMENTS
     ========================================== */
  async function loadTT200View() {
    const branchOpts = await getBranchOptionsHtml();
    const curYear = new Date().getFullYear();
    const inputStyle = 'padding:10px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); color:var(--text-main); border-radius:var(--radius-sm); outline:none;';

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container" style="flex-wrap:wrap; gap:12px;">
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Loại báo cáo</label>
            <select id="tt200-type" style="${inputStyle}">
              <option value="B01">B01-DN — Báo cáo tình hình tài chính</option>
              <option value="B02">B02-DN — Kết quả hoạt động kinh doanh</option>
              <option value="B03">B03-DN — Lưu chuyển tiền tệ (trực tiếp)</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Kỳ báo cáo</label>
            <select id="tt200-period-preset" style="${inputStyle}">
              <optgroup label="Năm đủ">
                <option value="annual-${curYear}">Năm ${curYear}</option>
                <option value="annual-${curYear-1}">Năm ${curYear-1}</option>
              </optgroup>
              <optgroup label="Giữa niên độ — Đầy đủ (TT99)">
                <option value="interim_full-Q1-${curYear}">Quý I/${curYear} (Q1)</option>
                <option value="interim_full-H1-${curYear}">6 tháng đầu năm ${curYear}</option>
                <option value="interim_full-Q3-${curYear}">9 tháng đầu năm ${curYear}</option>
              </optgroup>
              <optgroup label="Giữa niên độ — Tóm lược (TT99)">
                <option value="interim_summary-Q1-${curYear}">Quý I/${curYear} (tóm lược)</option>
                <option value="interim_summary-H1-${curYear}">6 tháng đầu năm ${curYear} (tóm lược)</option>
                <option value="interim_summary-Q3-${curYear}">9 tháng đầu năm ${curYear} (tóm lược)</option>
              </optgroup>
              <optgroup label="Tùy chọn">
                <option value="custom">Tùy chọn khoảng ngày...</option>
              </optgroup>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0; display:none;" id="tt200-from-group">
            <label style="font-size:12px; margin-bottom:4px;">Từ ngày</label>
            <input type="date" id="tt200-from" value="${curYear}-01-01" style="${inputStyle}">
          </div>
          <div class="form-group" style="margin-bottom:0; display:none;" id="tt200-to-group">
            <label style="font-size:12px; margin-bottom:4px;" id="tt200-to-label">Đến ngày</label>
            <input type="date" id="tt200-to" value="${curYear}-12-31" style="${inputStyle}">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px; margin-bottom:4px;">Đơn vị / Chi nhánh</label>
            <select id="tt200-branch" style="${inputStyle}">${branchOpts}</select>
          </div>
          <button id="btn-tt200-query" class="btn btn-primary" style="margin-top:18px;">
            <i class="fa-solid fa-file-contract"></i> Lập báo cáo
          </button>
        </div>
        <div id="tt200-content">
          <p style="text-align:center; padding:40px;" class="text-muted">
            <i class="fa-solid fa-circle-info"></i> Chọn loại báo cáo và kỳ, sau đó nhấn Lập báo cáo
          </p>
        </div>
      </div>
    `;

    // Tính from/to từ preset
    function resolveDates(preset) {
      if (!preset || preset === 'custom') return null;
      const [ptType, period, yearStr] = preset.split('-');
      const year = parseInt(yearStr || period); // annual-YYYY hoặc interim-TYPE-YYYY
      if (ptType === 'annual') {
        return { from: `${year}-01-01`, to: `${year}-12-31`, periodType: 'annual' };
      }
      // interim_full-Q1-2026 → split by first dash gives [interim_full, Q1, 2026]
      // But split('-') on 'interim_full-Q1-2026' gives ['interim', 'full', 'Q1', '2026']
      // Handle via indexOf
      const dashIdx = preset.indexOf('-');
      const ptKey   = preset.substring(0, dashIdx);           // interim_full / interim_summary
      const rest    = preset.substring(dashIdx + 1);          // Q1-2026 / H1-2026 / Q3-2026
      const lastDash = rest.lastIndexOf('-');
      const rangeKey = rest.substring(0, lastDash);            // Q1 / H1 / Q3
      const yr       = parseInt(rest.substring(lastDash + 1)); // 2026

      const ranges = {
        'Q1':  { from: `${yr}-01-01`, to: `${yr}-03-31` },
        'H1':  { from: `${yr}-01-01`, to: `${yr}-06-30` },
        'Q3':  { from: `${yr}-01-01`, to: `${yr}-09-30` },
      };
      return ranges[rangeKey] ? { ...ranges[rangeKey], periodType: ptKey } : null;
    }

    const presetSel = document.getElementById('tt200-period-preset');
    const typeSel   = document.getElementById('tt200-type');

    function syncInputs() {
      const preset = presetSel.value;
      const isCustom = preset === 'custom';
      const isBS = typeSel.value === 'B01';
      document.getElementById('tt200-from-group').style.display = (isCustom && !isBS) ? '' : 'none';
      document.getElementById('tt200-to-group').style.display   = isCustom ? '' : 'none';
      document.getElementById('tt200-to-label').innerText = isBS ? 'Tại ngày' : 'Đến ngày';
    }

    presetSel.addEventListener('change', syncInputs);
    typeSel.addEventListener('change', syncInputs);
    syncInputs();

    document.getElementById('btn-tt200-query').addEventListener('click', queryTT200);
  }

  function fmtTT200(v) {
    if (!v) return '-';
    return v < 0 ? `(${formatVND(-v)})` : formatVND(v);
  }

  async function queryTT200() {
    const type    = document.getElementById('tt200-type').value;
    const preset  = document.getElementById('tt200-period-preset').value;
    const branch  = document.getElementById('tt200-branch').value;
    const container = document.getElementById('tt200-content');
    const branchParam = branch ? `&branch=${encodeURIComponent(branch)}` : '';

    // Resolve dates from preset
    let fromDate, toDate, periodType;
    if (preset === 'custom') {
      fromDate   = document.getElementById('tt200-from').value;
      toDate     = document.getElementById('tt200-to').value;
      periodType = 'annual';
    } else {
      const resolved = resolveDates(preset);
      if (!resolved) { container.innerHTML = `<div class="alert alert-danger">Không xác định được khoảng kỳ.</div>`; return; }
      fromDate   = resolved.from;
      toDate     = resolved.to;
      periodType = resolved.periodType;
    }
    if (!toDate) { container.innerHTML = `<div class="alert alert-danger">Vui lòng chọn ngày báo cáo.</div>`; return; }

    container.innerHTML = `
      <div style="text-align:center; padding:40px;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size:24px; color:var(--primary); margin-bottom:12px;"></i>
        <p>Đang lập báo cáo tài chính...</p>
      </div>
    `;

    const periodYear = new Date(toDate).getFullYear();
    const isInterim  = periodType && periodType.startsWith('interim');
    const periodBadge = isInterim ? 'Giữa niên độ' : 'Năm đủ';

    // Kỳ từ 2026: dùng API hợp nhất /reports/fs (khung TT99); kỳ trước: engine TT200
    if (periodYear >= 2026) {
      try {
        const ptParam = `&period_type=${encodeURIComponent(periodType)}`;
        const qs = type === 'B01'
          ? `report=B01&date=${toDate}`
          : `report=${type}&fromDate=${fromDate}&toDate=${toDate}`;
        const result = await apiCall(`/api/v1/reports/fs?${qs}${branchParam}${ptParam}`);
        const { framework, template_code, template_name, columns, rows, meta } = result.data;

        const provIcon = (r) => r.is_provisional
          ? ` <i class="fa-solid fa-circle-question" title="${(r.provisional_note || 'Mapping tạm - chờ kế toán xác nhận').replace(/"/g, '&quot;')}" style="color:#fbbf24;"></i>`
          : '';

        let warnHtml = '';
        if (meta && meta.unmapped_accounts && meta.unmapped_accounts.length > 0) {
          const unmappedRows = meta.unmapped_accounts
            .map(u => `<tr><td><code>${u.tk}</code></td><td class="text-right">${fmtTT200(u.so_du_net)}</td></tr>`).join('');
          warnHtml += `
            <div class="alert alert-danger" style="margin-top:16px;">
              <strong><i class="fa-solid fa-triangle-exclamation"></i> ${meta.unmapped_accounts.length} tài khoản chưa được phân loại vào chỉ tiêu:</strong>
              <table class="data-table" style="font-size:12px; margin-top:8px; max-width:420px;">
                <thead><tr><th>Tài khoản</th><th class="text-right">Số dư ròng</th></tr></thead>
                <tbody>${unmappedRows}</tbody>
              </table>
            </div>`;
        }
        if (meta && meta.check_70_vs_actual && Math.abs(meta.check_70_vs_actual.chenh_lech) > 1000) {
          const c = meta.check_70_vs_actual;
          warnHtml += `
            <div class="alert" style="margin-top:16px; border:1px solid #fbbf24; border-radius:8px; padding:12px;">
              <i class="fa-solid fa-circle-info" style="color:#fbbf24;"></i>
              Kiểm tra tự động: chỉ tiêu 70 = ${fmtTT200(c.line_70)} | số dư tiền thực tế = ${fmtTT200(c.actual_closing_cash)}
              | chênh lệch = <strong>${fmtTT200(c.chenh_lech)}</strong>. ${c.note}
            </div>`;
        }

        const colHeaders = type === 'B01'
          ? `<th style="width:20%; text-align:right;">${columns[1]}</th><th style="width:20%; text-align:right;">${columns[0]}</th>`
          : `<th style="width:20%; text-align:right;">${columns[0]}</th><th style="width:20%; text-align:right;">${columns[1]}</th>`;

        const renderRows = (type === 'B01')
          ? rows.filter(r => !r.is_detail).map(r => `
              <tr style="${r.bold ? 'font-weight:700; background:rgba(99,102,241,0.04);' : ''}">
                <td style="text-align:center;"><code>${r.line_code}</code></td>
                <td>${r.line_name || ''}${provIcon(r)}</td>
                <td class="text-right">${fmtTT200(r.col2)}</td>
                <td class="text-right">${fmtTT200(r.col1)}</td>
              </tr>`).join('')
          : rows.filter(r => !r.is_detail).map(r => `
              <tr style="${r.bold ? 'font-weight:700; background:rgba(99,102,241,0.04);' : ''}">
                <td style="text-align:center;"><code>${r.line_code}</code></td>
                <td>${r.line_name || ''}${provIcon(r)}</td>
                <td class="text-right">${fmtTT200(r.col1)}</td>
                <td class="text-right">${fmtTT200(r.col2)}</td>
              </tr>`).join('');

        const periodDesc = type === 'B01'
          ? `Tại ngày ${new Date(toDate).toLocaleDateString('vi-VN')}`
          : `Từ ${new Date(fromDate).toLocaleDateString('vi-VN')} đến ${new Date(toDate).toLocaleDateString('vi-VN')}`;

        container.innerHTML = `
          <div style="margin-top:16px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
              <h3 style="font-family:var(--font-display); font-size:16px; margin:0;">${template_name.toUpperCase()}</h3>
              <button id="btn-export-fs-excel" class="btn btn-primary" style="padding:6px 16px;font-size:12px;gap:6px;">
                <i class="fa-solid fa-file-excel"></i> Xuất Excel
              </button>
            </div>
            <p class="text-muted" style="text-align:center; font-size:12px;">
              <span class="voucher-badge badge-pk1">${framework.code}</span>
              <span class="voucher-badge" style="background:rgba(99,102,241,0.12); color:#a5b4fc;">${periodBadge}</span>
              ${framework.legal_document || framework.name} — ${periodDesc}
              ${meta && meta.note ? `<br>${meta.note}` : ''}
            </p>
            <table class="data-table" style="font-size:13px; margin-top:12px;">
              <thead>
                <tr>
                  <th style="width:8%; text-align:center;">Mã số</th>
                  <th style="width:52%;">Chỉ tiêu</th>
                  ${colHeaders}
                </tr>
              </thead>
              <tbody>${renderRows}</tbody>
            </table>
            ${warnHtml}
          </div>
        `;

        // Wire export button
        const exportBtn = document.getElementById('btn-export-fs-excel');
        if (exportBtn) {
          exportBtn.addEventListener('click', () => {
            const qs = type === 'B01'
              ? `report=${type}&date=${toDate}&period_type=${periodType}${branchParam}`
              : `report=${type}&fromDate=${fromDate}&toDate=${toDate}&period_type=${periodType}${branchParam}`;
            downloadAuthFile(`/api/v1/export/fs?${qs}`, `${type}_TT99.xlsx`);
          });
        }
      } catch (err) {
        container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
      return;
    }

    if (type === 'B03') {
      container.innerHTML = `<div class="alert alert-danger">Báo cáo lưu chuyển tiền tệ chỉ áp dụng cho kỳ từ 2026 (khung TT99). Với kỳ ≤ 2025 hệ thống chưa hỗ trợ B03 theo TT200.</div>`;
      return;
    }

    try {
      if (type === 'B01') {
        const result = await apiCall(`/api/v1/reports/tt200/balance-sheet?date=${toDate}${branchParam}`);
        const { rows, balance_check, meta } = result.data;

        let bodyRows = '';
        rows.filter(r => !r.is_detail).forEach(r => {
          bodyRows += `
            <tr style="${r.bold ? 'font-weight:700; background:rgba(99,102,241,0.04);' : ''}">
              <td style="text-align:center;"><code>${r.ma_so}</code></td>
              <td>${r.chi_tieu || ''}</td>
              <td class="text-right">${fmtTT200(r.dau_nam)}</td>
              <td class="text-right">${fmtTT200(r.cuoi_ky)}</td>
            </tr>
          `;
        });

        const balanced = Math.abs(balance_check.chenh_lech || 0) < 1000;
        let warnHtml = '';
        if (!balanced && meta.unmapped_accounts.length > 0) {
          const unmappedRows = meta.unmapped_accounts
            .map(u => `<tr><td><code>${u.tk}</code></td><td class="text-right">${fmtTT200(u.so_du_net)}</td></tr>`)
            .join('');
          warnHtml = `
            <div class="alert alert-danger" style="margin-top:16px;">
              <strong><i class="fa-solid fa-triangle-exclamation"></i> Chênh lệch TS − NV: ${fmtTT200(balance_check.chenh_lech)}</strong><br>
              Nguyên nhân: ${meta.unmapped_accounts.length} tài khoản tự mở chưa được phân loại vào chỉ tiêu của mẫu báo cáo
              (cần kế toán trưởng quyết định bổ sung mapping):
              <table class="data-table" style="font-size:12px; margin-top:8px; max-width:420px;">
                <thead><tr><th>Tài khoản</th><th class="text-right">Số dư ròng (Nợ−Có)</th></tr></thead>
                <tbody>${unmappedRows}</tbody>
              </table>
            </div>
          `;
        }

        container.innerHTML = `
          <div style="margin-top:16px;">
            <h3 style="font-family:var(--font-display); font-size:16px; text-align:center;">BẢNG CÂN ĐỐI KẾ TOÁN (B01-DN)</h3>
            <p class="text-muted" style="text-align:center; font-size:12px;">Tại ngày ${new Date(toDate).toLocaleDateString('vi-VN')} — ${meta.note}</p>
            <table class="data-table" style="font-size:13px; margin-top:12px;">
              <thead>
                <tr>
                  <th style="width:8%; text-align:center;">Mã số</th>
                  <th style="width:52%;">Chỉ tiêu</th>
                  <th style="width:20%; text-align:right;">Số đầu năm</th>
                  <th style="width:20%; text-align:right;">Số cuối kỳ</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
            ${warnHtml}
          </div>
        `;
      } else {
        const result = await apiCall(`/api/v1/reports/tt200/income-statement?fromDate=${fromDate}&toDate=${toDate}${branchParam}`);
        const rows = result.data.rows;

        let bodyRows = '';
        rows.filter(r => !r.is_detail).forEach(r => {
          bodyRows += `
            <tr style="${r.bold ? 'font-weight:700; background:rgba(99,102,241,0.04);' : ''}">
              <td style="text-align:center;"><code>${r.ma_so}</code></td>
              <td>${r.chi_tieu || ''}</td>
              <td class="text-right">${fmtTT200(r.ky_nay)}</td>
              <td class="text-right">${fmtTT200(r.ky_truoc)}</td>
            </tr>
          `;
        });

        container.innerHTML = `
          <div style="margin-top:16px;">
            <h3 style="font-family:var(--font-display); font-size:16px; text-align:center;">BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH (B02-DN)</h3>
            <p class="text-muted" style="text-align:center; font-size:12px;">Từ ${new Date(fromDate).toLocaleDateString('vi-VN')} đến ${new Date(toDate).toLocaleDateString('vi-VN')} (cột so sánh: cùng kỳ năm trước)</p>
            <table class="data-table" style="font-size:13px; margin-top:12px;">
              <thead>
                <tr>
                  <th style="width:8%; text-align:center;">Mã số</th>
                  <th style="width:52%;">Chỉ tiêu</th>
                  <th style="width:20%; text-align:right;">Kỳ này</th>
                  <th style="width:20%; text-align:right;">Kỳ trước</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        `;
      }
    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  /* ==========================================
     TAB VIEW: USER MANAGEMENT (admin.manage)
     ========================================== */
  let rolesCache = null;
  async function getRolesList() {
    if (!rolesCache) {
      const res = await apiCall('/api/v1/roles');
      rolesCache = res.data;
    }
    return rolesCache;
  }

  /* ==========================================
     TAB VIEW: TÀI SẢN CỐ ĐỊNH & CÔNG CỤ DỤNG CỤ
     ========================================== */
  const canManageAssets = () => (user?.permissions || []).includes('assets.manage');
  const currentPeriodStr = () => {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const periodInputToStr = (val) => (val || '').replace('-', ''); // input type=month "2026-06" -> 202606
  const fmtNum = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(parseFloat(n || 0)));

  function assetStatusBadge(st) {
    const map = {
      ACTIVE: ['badge-success', 'Đang khấu hao'], ALLOCATING: ['badge-success', 'Đang phân bổ'],
      SUSPENDED: ['badge-warning', 'Tạm dừng'], FULLY_DEP: ['badge-info', 'Đã KH đủ'],
      DONE: ['badge-info', 'Đã phân bổ hết'], DISPOSED: ['badge-danger', 'Đã thanh lý'],
      LOST: ['badge-danger', 'Báo mất']
    };
    const [cls, label] = map[st] || ['badge-info', st];
    return `<span class="badge ${cls}">${label}</span>`;
  }

  // ---------- Khung view chung cho FA / CCDC ----------
  // Mỗi "mode" ứng với 1 màn hình/route riêng (xem navigationConfig.js) —
  // chỉ hiển thị đúng phần điều khiển + nội dung của mode đó, không còn
  // subtab dùng chung khiến nhiều menu mở cùng 1 màn hình.
  const SUBLEDGER_SCHEDULE_MODES = ['depreciation-posting', 'allocation-posting', 'depreciation-schedule', 'allocation-schedule'];
  const SUBLEDGER_ACTION_MODES   = ['transfer-suspension', 'disposal', 'broken-lost']; // list + modal nghiệp vụ giới hạn loại

  async function renderSubledgerView(cfg) {
    const mode = cfg.mode;
    const branchOptions = await getBranchOptionsHtml();
    const defaultPeriod = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const manage = canManageAssets();

    const section = SUBLEDGER_SCHEDULE_MODES.includes(mode) ? 'schedule'
      : (mode === 'reconciliation' ? 'reconcile' : 'list'); // master, opening-balances, transfer-suspension, disposal, broken-lost
    const needsPeriod = section !== 'list' || mode === 'opening-balances';
    const showComputeControls = manage && (mode === 'depreciation-posting' || mode === 'allocation-posting');
    const showImportControl = manage && mode === 'opening-balances';

    pageTitle.innerText = cfg.pageTitle;
    pageSubtitle.innerText = cfg.pageSubtitle;

    tabContent.innerHTML = `
      <div class="glass-card" style="padding:16px; margin-bottom:16px;">
        <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end;">
          <div class="form-group" style="margin:0;">
            <label>Đơn vị</label>
            <select id="sl-branch">${branchOptions}</select>
          </div>
          ${needsPeriod ? `
          <div class="form-group" style="margin:0;">
            <label>Kỳ (tháng)</label>
            <input type="month" id="sl-period" value="${defaultPeriod}">
          </div>` : ''}
          <button class="btn btn-secondary" id="sl-refresh"><i class="fa-solid fa-rotate"></i> Xem</button>
          ${showComputeControls ? `
            <button class="btn btn-primary" id="sl-compute"><i class="fa-solid fa-calculator"></i> Tính ${cfg.runLabel}</button>
            <button class="btn btn-primary" id="sl-post"><i class="fa-solid fa-book"></i> Ghi sổ kỳ</button>
            <button class="btn btn-secondary" id="sl-unpost"><i class="fa-solid fa-rotate-left"></i> Hoàn tác kỳ</button>
          ` : ''}
          ${showImportControl ? `<button class="btn btn-secondary" id="sl-import"><i class="fa-solid fa-upload"></i> Nhập đầu kỳ</button>` : ''}
        </div>
        ${cfg.modeNote ? `<div class="alert alert-info" style="margin-top:10px;">${cfg.modeNote}</div>` : ''}
        <div id="sl-msg" style="margin-top:10px;"></div>
      </div>
      <div class="glass-card" style="padding:16px;">
        <div id="sl-body"><p>Đang tải...</p></div>
      </div>
    `;

    const msg = (html) => { document.getElementById('sl-msg').innerHTML = html; };
    const getBranch = () => document.getElementById('sl-branch').value || '';
    const getPeriod = () => (needsPeriod ? periodInputToStr(document.getElementById('sl-period').value) || currentPeriodStr() : currentPeriodStr());

    async function renderBody() {
      const body = document.getElementById('sl-body');
      body.innerHTML = '<p><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</p>';
      try {
        if (section === 'list') {
          const res = await apiCall(`${cfg.api.list}?branch=${encodeURIComponent(getBranch())}`);
          body.innerHTML = cfg.renderList(res.data, manage, mode);
          cfg.bindListActions && cfg.bindListActions(body, res.data, refreshAll, mode);
        } else if (section === 'schedule') {
          const res = await apiCall(`${cfg.api.schedule}?period=${getPeriod()}&branch=${encodeURIComponent(getBranch())}`);
          body.innerHTML = cfg.renderSchedule(res.data, getPeriod());
        } else {
          const res = await apiCall(`${cfg.api.reconcile}?period=${getPeriod()}&branch=${encodeURIComponent(getBranch())}`);
          if (!res.data.length) {
            body.innerHTML = '<div class="alert alert-info">Kỳ này chưa có bút toán đã ghi sổ để đối chiếu.</div>';
          } else {
            const allOk = res.data.every((x) => Math.abs(x.diff) < 0.01);
            body.innerHTML = `
              ${allOk ? '<div class="alert alert-success"><i class="fa-solid fa-circle-check"></i> Sổ phụ khớp sổ cái từng tài khoản.</div>'
                      : '<div class="alert alert-danger"><i class="fa-solid fa-triangle-exclamation"></i> CÓ CHÊNH LỆCH giữa sổ phụ và sổ cái!</div>'}
              <div class="table-responsive"><table class="data-table"><thead>
                <tr><th>Tài khoản</th><th style="text-align:right;">Sổ phụ</th><th style="text-align:right;">Sổ cái (${cfg.maCt})</th><th style="text-align:right;">Chênh lệch</th></tr>
              </thead><tbody>
                ${res.data.map((x) => `<tr><td>${x.tk}</td><td style="text-align:right;">${fmtNum(x.sub_amount)}</td>
                  <td style="text-align:right;">${fmtNum(x.gl_amount)}</td>
                  <td style="text-align:right; ${Math.abs(x.diff) < 0.01 ? '' : 'color:var(--danger); font-weight:bold;'}">${fmtNum(x.diff)}</td></tr>`).join('')}
              </tbody></table></div>`;
          }
        }
      } catch (err) {
        body.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    }
    async function refreshAll() { await renderBody(); }

    document.getElementById('sl-refresh').addEventListener('click', renderBody);

    if (showComputeControls) {
      document.getElementById('sl-compute').addEventListener('click', async () => {
        msg('<i class="fa-solid fa-spinner fa-spin"></i> Đang tính...');
        try {
          const res = await apiCall(cfg.api.compute, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ period: getPeriod(), branch: getBranch() || null })
          });
          msg(`<div class="alert alert-success">Đã tính ${res.data.count} dòng nháp, tổng ${fmtNum(res.data.total)} đ. Soát lại bên dưới rồi bấm Ghi sổ kỳ.</div>`);
          renderBody();
        } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
      });
      document.getElementById('sl-post').addEventListener('click', async () => {
        try {
          const pv = await apiCall(`${cfg.api.preview}?period=${getPeriod()}&branch=${encodeURIComponent(getBranch())}`);
          if (!pv.data.length) { msg('<div class="alert alert-danger">Không có dòng nháp để ghi sổ. Bấm Tính trước.</div>'); return; }
          const linesHtml = pv.data.map((g) => `<tr><td>${g.ma_dvcs}</td><td>Nợ ${g.tk_cp.trim()} / Có ${(g.tk_kh || g.tk_tt).trim()}</td>
            <td style="text-align:right;">${fmtNum(g.amount)}</td></tr>`).join('');
          openModal(`Xem trước bút toán kỳ ${getPeriod()}`, `
            <div class="table-responsive"><table class="data-table">
              <thead><tr><th>Đơn vị</th><th>Định khoản</th><th style="text-align:right;">Số tiền</th></tr></thead>
              <tbody>${linesHtml}</tbody></table></div>
            <div id="pv-error" class="alert alert-danger hidden" style="margin-top:10px;"></div>
            <button class="btn btn-primary" id="pv-confirm" style="width:100%; margin-top:12px;">
              <i class="fa-solid fa-book"></i> Xác nhận ghi sổ (${cfg.maCt})</button>
          `);
          document.getElementById('pv-confirm').addEventListener('click', async () => {
            try {
              const res = await apiCall(cfg.api.post, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ period: getPeriod(), branch: getBranch() || null })
              });
              closeModal();
              msg(`<div class="alert alert-success">Đã ghi sổ: ${res.data.map((e) => `${e.ma_dvcs} → ${e.sttRec} (${fmtNum(e.totalAmount)} đ)`).join('; ')}</div>`);
              renderBody();
            } catch (err) {
              const el = document.getElementById('pv-error');
              el.innerText = err.message; el.classList.remove('hidden');
            }
          });
        } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
      });
      document.getElementById('sl-unpost').addEventListener('click', async () => {
        if (!confirm(`Hoàn tác toàn bộ bút toán ${cfg.runLabel} kỳ ${getPeriod()}?`)) return;
        try {
          const res = await apiCall(cfg.api.unpost, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ period: getPeriod(), branch: getBranch() || null })
          });
          msg(`<div class="alert alert-success">Đã hoàn tác ${res.data.reversed} bút toán.</div>`);
          renderBody();
        } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
      });
    }
    if (showImportControl) {
      document.getElementById('sl-import').addEventListener('click', () => cfg.openImportModal(refreshAll));
    }

    renderBody();
  }

  // ---------- Modal nghiệp vụ (điều chuyển / tạm dừng / thanh lý / báo mất) ----------
  // allowedTypes: giới hạn loại nghiệp vụ hiển thị trong modal theo màn hình
  // gọi tới (vd màn "Thanh lý" chỉ cho chọn DISPOSAL) — không hiển thị
  // toàn bộ loại nghiệp vụ trên mọi màn hình như trước.
  function openMovementModal(kind, item, refresh, allowedTypes) {
    const isFa = kind === 'fa';
    const allTypes = isFa
      ? [['TRANSFER', 'Điều chuyển'], ['SUSPEND', 'Tạm dừng KH'], ['RESUME', 'Tiếp tục KH'], ['DISPOSAL', 'Thanh lý']]
      : [['TRANSFER', 'Điều chuyển'], ['SUSPEND', 'Tạm dừng PB'], ['RESUME', 'Tiếp tục PB'], ['LOST', 'Báo mất'], ['DISPOSAL', 'Thanh lý']];
    const types = allowedTypes ? allTypes.filter(([v]) => allowedTypes.includes(v)) : allTypes;
    openModal(`Nghiệp vụ: ${isFa ? item.asset_code : item.tool_code} — ${isFa ? item.asset_name : item.tool_name}`, `
      <form id="mv-form">
        <div class="form-group"><label>Loại nghiệp vụ *</label>
          <select id="mv-type">${types.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
        <div class="form-group"><label>Ngày</label><input type="date" id="mv-date" value="${new Date().toISOString().substring(0, 10)}"></div>
        <div class="form-group" id="mv-dept-group"><label>Bộ phận đích (khi điều chuyển)</label><input type="text" id="mv-to-dept" placeholder="VD: VP, KD..."></div>
        ${!isFa ? '<div class="form-group"><label>TK phải thu cá nhân (khi báo mất, bỏ trống = 1381 chờ xử lý)</label><input type="text" id="mv-loss-tk" placeholder="VD: 13888"></div>' : ''}
        <div class="form-group"><label>Lý do * (bắt buộc, lưu vết phê duyệt)</label><input type="text" id="mv-reason" required></div>
        <div id="mv-error" class="alert alert-danger hidden"></div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><i class="fa-solid fa-check"></i> Thực hiện</button>
      </form>
    `);
    document.getElementById('mv-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('mv-error');
      errEl.classList.add('hidden');
      const payload = {
        mv_type: document.getElementById('mv-type').value,
        mv_date: document.getElementById('mv-date').value,
        to_dept: document.getElementById('mv-to-dept').value.trim() || null,
        reason: document.getElementById('mv-reason').value.trim()
      };
      if (!isFa) {
        const lossTk = document.getElementById('mv-loss-tk');
        if (lossTk && lossTk.value.trim()) payload.loss_receivable_tk = lossTk.value.trim();
      }
      try {
        await apiCall(`/api/v1/${isFa ? 'fa/assets' : 'tools'}/${item.id}/movements`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
        closeModal();
        refresh();
      } catch (err) {
        errEl.innerText = err.message; errEl.classList.remove('hidden');
      }
    });
  }

  // ---------- Modal nhập đầu kỳ (dán từ Excel, phân cách TAB) ----------
  function openImportModalGeneric({ title, columns, apiUrl, refresh }) {
    openModal(title, `
      <p style="font-size:13px; color:var(--text-muted); margin-bottom:8px;">
        Dán dữ liệu từ Excel (mỗi dòng một bản ghi, cột phân cách bằng TAB) theo đúng thứ tự cột:</p>
      <p style="font-size:12px; font-family:monospace; background:rgba(128,128,128,.15); padding:8px; border-radius:6px; overflow-x:auto;">
        ${columns.map((c) => c.key + (c.required ? '*' : '')).join(' | ')}</p>
      <textarea id="imp-data" rows="8" style="width:100%; font-family:monospace; font-size:12px;"
        placeholder="Dán dữ liệu tại đây..."></textarea>
      <div id="imp-result" style="margin-top:10px; max-height:220px; overflow:auto;"></div>
      <button class="btn btn-primary" id="imp-submit" style="width:100%; margin-top:10px;">
        <i class="fa-solid fa-upload"></i> Kiểm tra & Nhập</button>
    `);
    document.getElementById('imp-submit').addEventListener('click', async () => {
      const raw = document.getElementById('imp-data').value.trim();
      const resultEl = document.getElementById('imp-result');
      if (!raw) { resultEl.innerHTML = '<div class="alert alert-danger">Chưa có dữ liệu.</div>'; return; }
      const rows = raw.split('\n').filter((l) => l.trim()).map((line) => {
        const cells = line.split('\t').map((c) => c.trim());
        const row = {};
        columns.forEach((c, i) => { if (cells[i] !== undefined && cells[i] !== '') row[c.key] = cells[i]; });
        return row;
      });
      resultEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang nhập...';
      try {
        const res = await apiCall(apiUrl, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows })
        });
        const d = res.data;
        resultEl.innerHTML = `
          <div class="alert ${d.failed ? 'alert-danger' : 'alert-success'}">Thành công ${d.success}/${d.total}${d.failed ? `, lỗi ${d.failed}` : ''}.</div>
          ${d.failed ? `<ul style="font-size:12px; color:var(--danger);">${d.results.filter((r) => !r.success)
            .map((r) => `<li><b>${r.asset_code || r.tool_code}</b>: ${r.error}</li>`).join('')}</ul>` : ''}`;
        if (!d.failed) setTimeout(() => { closeModal(); refresh(); }, 1200);
      } catch (err) {
        resultEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    });
  }

  const FA_IMPORT_COLUMNS = [
    { key: 'asset_code', required: true }, { key: 'asset_name', required: true },
    { key: 'ma_dvcs' }, { key: 'dept_code' }, { key: 'dep_start_date', required: true },
    { key: 'original_cost', required: true }, { key: 'opening_accum_dep' }, { key: 'opening_period' },
    { key: 'useful_life_months', required: true }, { key: 'tk_ts', required: true },
    { key: 'tk_kh', required: true }, { key: 'tk_cp', required: true }, { key: 'adj_note' }
  ];
  const TOOL_IMPORT_COLUMNS = [
    { key: 'tool_code', required: true }, { key: 'tool_name', required: true },
    { key: 'ma_dvcs' }, { key: 'dept_code' }, { key: 'alloc_start_period', required: true },
    { key: 'original_cost', required: true }, { key: 'opening_allocated' }, { key: 'opening_period' },
    { key: 'alloc_method' }, { key: 'alloc_periods', required: true },
    { key: 'tk_tt', required: true }, { key: 'tk_cp', required: true }, { key: 'adj_note' }
  ];

  // Tiêu đề/mô tả + ghi chú riêng cho từng màn hình (mode) — không còn 1 tiêu
  // đề dùng chung cho cả 7/8 menu như trước.
  const FA_MODE_META = {
    'master':                { title: 'Danh mục & hồ sơ tài sản',        subtitle: 'Danh sách tài sản, nguyên giá, hao mòn lũy kế và giá trị còn lại' },
    'opening-balances':      { title: 'Nhập số dư đầu kỳ (TSCĐ)',        subtitle: 'Nhập/ghi tăng tài sản từ Excel — nguyên giá và khấu hao lũy kế đầu kỳ',
      note: 'Chưa có API lưu lịch sử các lần nhập đầu kỳ riêng — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'depreciation-posting':  { title: 'Tính & ghi sổ khấu hao',          subtitle: 'Tính khấu hao kỳ, xem trước bút toán, ghi sổ hoặc hoàn tác — qua Posting Engine' },
    'depreciation-schedule': { title: 'Bảng tính khấu hao',              subtitle: 'Chi tiết khấu hao từng tài sản theo kỳ đã chọn' },
    'transfer-suspension':   { title: 'Điều chuyển / Tạm dừng (TSCĐ)',   subtitle: 'Điều chuyển bộ phận, tạm dừng và tiếp tục khấu hao',
      note: 'Chưa có API đọc lại lịch sử điều chuyển/tạm dừng theo tài sản — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'disposal':              { title: 'Thanh lý, nhượng bán (TSCĐ)',      subtitle: 'Ghi nhận thanh lý/nhượng bán tài sản — bút toán qua Posting Engine',
      note: 'Chưa có API đọc lại danh sách đề nghị/lịch sử thanh lý — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'reconciliation':        { title: 'Đối chiếu tài sản với sổ cái',     subtitle: 'So sánh nguyên giá/khấu hao giữa sổ phụ TSCĐ và sổ cái' },
  };
  const CCDC_MODE_META = {
    'master':                { title: 'Danh mục & hồ sơ CCDC',           subtitle: 'Danh sách CCDC, giá trị, phương pháp và số kỳ phân bổ' },
    'opening-balances':      { title: 'Nhập số dư đầu kỳ (CCDC)',        subtitle: 'Nhập/ghi tăng CCDC từ Excel — giá trị và phân bổ lũy kế đầu kỳ',
      note: 'Chưa có API lưu lịch sử các lần nhập đầu kỳ riêng — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'allocation-posting':    { title: 'Tính & ghi sổ phân bổ',           subtitle: 'Tính phân bổ kỳ, xem trước bút toán, ghi sổ hoặc hoàn tác — qua Posting Engine' },
    'allocation-schedule':   { title: 'Bảng phân bổ CCDC',               subtitle: 'Chi tiết phân bổ từng CCDC theo kỳ đã chọn' },
    'transfer-suspension':   { title: 'Điều chuyển / Tạm dừng (CCDC)',   subtitle: 'Điều chuyển bộ phận, tạm dừng và tiếp tục phân bổ',
      note: 'Chưa có API đọc lại lịch sử điều chuyển/tạm dừng theo CCDC — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'broken-lost':           { title: 'Báo hỏng, mất CCDC',              subtitle: 'Ghi nhận CCDC hỏng/mất — theo dõi công nợ phải thu cá nhân nếu có',
      note: 'Chưa có API đọc lại lịch sử báo hỏng/mất — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'disposal':              { title: 'Thanh lý công cụ',                subtitle: 'Ghi nhận thanh lý CCDC — bút toán qua Posting Engine',
      note: 'Chưa có API đọc lại danh sách đề nghị/lịch sử thanh lý — đang đề xuất bổ sung, xem docs/decisions/DECISION-fa-ccdc-movement-history-api.md.' },
    'reconciliation':        { title: 'Đối chiếu CCDC với sổ cái',        subtitle: 'So sánh giá trị/phân bổ giữa sổ phụ CCDC và sổ cái' },
  };
  // Loại nghiệp vụ được phép chọn trong modal theo từng mode — màn "Thanh lý"
  // chỉ cho chọn DISPOSAL, màn "Điều chuyển/Tạm dừng" không cho chọn DISPOSAL.
  const FA_MOVEMENT_TYPES_BY_MODE = {
    'transfer-suspension': ['TRANSFER', 'SUSPEND', 'RESUME'],
    'disposal':            ['DISPOSAL'],
  };
  const CCDC_MOVEMENT_TYPES_BY_MODE = {
    'transfer-suspension': ['TRANSFER', 'SUSPEND', 'RESUME'],
    'broken-lost':         ['LOST'],
    'disposal':            ['DISPOSAL'],
  };

  async function loadFaView(mode) {
    const meta = FA_MODE_META[mode];
    if (!meta) { console.error(`[FA] Mode không hợp lệ: "${mode}"`); return; }
    await renderSubledgerView({
      mode, pageTitle: meta.title, pageSubtitle: meta.subtitle, modeNote: meta.note,
      maCt: 'KH1', runLabel: 'khấu hao',
      api: {
        list: '/api/v1/fa/assets', schedule: '/api/v1/fa/depreciation/schedule',
        compute: '/api/v1/fa/depreciation/compute', preview: '/api/v1/fa/depreciation/preview',
        post: '/api/v1/fa/depreciation/post', unpost: '/api/v1/fa/depreciation/unpost',
        reconcile: '/api/v1/fa/reconcile'
      },
      renderList(data, manage, curMode) {
        if (!data.length) return '<div class="alert alert-info">Chưa có tài sản. Dùng nút "Nhập đầu kỳ" để đưa danh sách từ Excel của kế toán vào.</div>';
        const showActionCol = manage && !!FA_MOVEMENT_TYPES_BY_MODE[curMode];
        return `<div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã TS</th><th>Tên tài sản</th><th>ĐV</th><th>BP</th><th>TK NG/KH/CP</th>
            <th style="text-align:right;">Nguyên giá</th><th style="text-align:right;">KH lũy kế</th>
            <th style="text-align:right;">GTCL</th><th>Trạng thái</th>${showActionCol ? '<th></th>' : ''}
          </tr></thead><tbody>
          ${data.map((a) => `<tr>
            <td><b>${a.asset_code}</b></td><td>${a.asset_name}</td><td>${(a.ma_dvcs || '').trim()}</td>
            <td>${a.dept_code || ''}</td><td style="font-size:11px;">${a.tk_ts.trim()}/${a.tk_kh.trim()}/${a.tk_cp.trim()}</td>
            <td style="text-align:right;">${fmtNum(a.original_cost)}</td>
            <td style="text-align:right;">${fmtNum(a.accum_dep)}</td>
            <td style="text-align:right;">${fmtNum(a.carrying_amount)}</td>
            <td>${assetStatusBadge(a.accounting_status)}</td>
            ${showActionCol ? `<td><button class="btn btn-secondary btn-sm fa-mv-btn" data-id="${a.id}"><i class="fa-solid fa-ellipsis"></i></button></td>` : ''}
          </tr>`).join('')}
          </tbody></table></div>`;
      },
      bindListActions(body, data, refresh, curMode) {
        const allowedTypes = FA_MOVEMENT_TYPES_BY_MODE[curMode];
        if (!allowedTypes) return;
        body.querySelectorAll('.fa-mv-btn').forEach((b) => b.addEventListener('click', () => {
          const item = data.find((x) => x.id === parseInt(b.dataset.id, 10));
          openMovementModal('fa', item, refresh, allowedTypes);
        }));
      },
      renderSchedule(rows, period) {
        if (!rows.length) return `<div class="alert alert-info">Kỳ ${period} chưa có bảng khấu hao. Bấm "Tính khấu hao".</div>`;
        const total = rows.reduce((s, r) => s + parseFloat(r.actual_amount), 0);
        return `<div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã TS</th><th>Tên</th><th style="text-align:right;">Nguyên giá</th>
            <th style="text-align:right;">KH lũy kế ĐK</th><th style="text-align:right;">KH trong kỳ</th>
            <th style="text-align:right;">KH lũy kế CK</th><th style="text-align:right;">GTCL</th>
            <th>TK chi phí</th><th>Trạng thái</th>
          </tr></thead><tbody>
          ${rows.map((r) => `<tr>
            <td><b>${r.asset_code}</b></td><td>${r.asset_name}</td>
            <td style="text-align:right;">${fmtNum(r.original_cost)}</td>
            <td style="text-align:right;">${fmtNum(r.opening_accum)}</td>
            <td style="text-align:right;"><b>${fmtNum(r.actual_amount)}</b></td>
            <td style="text-align:right;">${fmtNum(r.closing_accum)}</td>
            <td style="text-align:right;">${fmtNum(r.carrying_amount)}</td>
            <td>${r.tk_cp.trim()}</td>
            <td>${r.status === '2' ? '<span class="badge badge-success">Đã ghi sổ</span>' : '<span class="badge badge-warning">Nháp</span>'}</td>
          </tr>`).join('')}
          <tr style="font-weight:bold;"><td colspan="4">TỔNG</td><td style="text-align:right;">${fmtNum(total)}</td><td colspan="4"></td></tr>
          </tbody></table></div>`;
      },
      openImportModal(refresh) {
        openImportModalGeneric({
          title: 'Nhập đầu kỳ / ghi tăng TSCĐ (dán từ Excel)',
          columns: FA_IMPORT_COLUMNS, apiUrl: '/api/v1/fa/assets/import', refresh
        });
      }
    });
  }

  async function loadCcdcView(mode) {
    const meta = CCDC_MODE_META[mode];
    if (!meta) { console.error(`[CCDC] Mode không hợp lệ: "${mode}"`); return; }
    await renderSubledgerView({
      mode, pageTitle: meta.title, pageSubtitle: meta.subtitle, modeNote: meta.note,
      maCt: 'PB1', runLabel: 'phân bổ',
      api: {
        list: '/api/v1/tools', schedule: '/api/v1/tools/allocation/schedule',
        compute: '/api/v1/tools/allocation/compute', preview: '/api/v1/tools/allocation/preview',
        post: '/api/v1/tools/allocation/post', unpost: '/api/v1/tools/allocation/unpost',
        reconcile: '/api/v1/tools/reconcile'
      },
      renderList(data, manage, curMode) {
        if (!data.length) return '<div class="alert alert-info">Chưa có CCDC. Dùng nút "Nhập đầu kỳ" để đưa danh sách đang phân bổ (TK 242) vào.</div>';
        const showActionCol = manage && !!CCDC_MOVEMENT_TYPES_BY_MODE[curMode];
        return `<div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã CCDC</th><th>Tên</th><th>ĐV</th><th>BP</th><th>PP/Số kỳ</th><th>TK 242/CP</th>
            <th style="text-align:right;">Giá trị</th><th style="text-align:right;">Đã phân bổ</th>
            <th style="text-align:right;">Còn lại</th><th>Trạng thái</th>${showActionCol ? '<th></th>' : ''}
          </tr></thead><tbody>
          ${data.map((t) => `<tr>
            <td><b>${t.tool_code}</b></td><td>${t.tool_name}</td><td>${(t.ma_dvcs || '').trim()}</td>
            <td>${t.dept_code || ''}</td>
            <td>${t.alloc_method === 'once' ? '1 lần' : `${t.alloc_periods} kỳ`}</td>
            <td style="font-size:11px;">${t.tk_tt.trim()}/${t.tk_cp.trim()}</td>
            <td style="text-align:right;">${fmtNum(t.original_cost)}</td>
            <td style="text-align:right;">${fmtNum(t.allocated_amount)}</td>
            <td style="text-align:right;">${fmtNum(t.remaining_amount)}</td>
            <td>${assetStatusBadge(t.alloc_status)} ${['LOST', 'DISPOSED'].includes(t.physical_status) ? assetStatusBadge(t.physical_status) : ''}</td>
            ${showActionCol ? `<td><button class="btn btn-secondary btn-sm tool-mv-btn" data-id="${t.id}"><i class="fa-solid fa-ellipsis"></i></button></td>` : ''}
          </tr>`).join('')}
          </tbody></table></div>`;
      },
      bindListActions(body, data, refresh, curMode) {
        const allowedTypes = CCDC_MOVEMENT_TYPES_BY_MODE[curMode];
        if (!allowedTypes) return;
        body.querySelectorAll('.tool-mv-btn').forEach((b) => b.addEventListener('click', () => {
          const item = data.find((x) => x.id === parseInt(b.dataset.id, 10));
          openMovementModal('tool', item, refresh, allowedTypes);
        }));
      },
      renderSchedule(rows, period) {
        if (!rows.length) return `<div class="alert alert-info">Kỳ ${period} chưa có bảng phân bổ. Bấm "Tính phân bổ".</div>`;
        const total = rows.reduce((s, r) => s + parseFloat(r.actual_amount), 0);
        return `<div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã CCDC</th><th>Tên</th><th style="text-align:right;">Giá trị</th>
            <th style="text-align:right;">PB lũy kế ĐK</th><th style="text-align:right;">PB trong kỳ</th>
            <th style="text-align:right;">PB lũy kế CK</th><th style="text-align:right;">Còn lại</th>
            <th>TK chi phí</th><th>Trạng thái</th>
          </tr></thead><tbody>
          ${rows.map((r) => `<tr>
            <td><b>${r.tool_code}</b></td><td>${r.tool_name}</td>
            <td style="text-align:right;">${fmtNum(r.original_cost)}</td>
            <td style="text-align:right;">${fmtNum(r.opening_allocated)}</td>
            <td style="text-align:right;"><b>${fmtNum(r.actual_amount)}</b></td>
            <td style="text-align:right;">${fmtNum(r.closing_allocated)}</td>
            <td style="text-align:right;">${fmtNum(r.remaining_amount)}</td>
            <td>${r.tk_cp.trim()}</td>
            <td>${r.status === '2' ? '<span class="badge badge-success">Đã ghi sổ</span>' : '<span class="badge badge-warning">Nháp</span>'}</td>
          </tr>`).join('')}
          <tr style="font-weight:bold;"><td colspan="4">TỔNG</td><td style="text-align:right;">${fmtNum(total)}</td><td colspan="4"></td></tr>
          </tbody></table></div>`;
      },
      openImportModal(refresh) {
        openImportModalGeneric({
          title: 'Nhập đầu kỳ / ghi tăng CCDC (dán từ Excel)',
          columns: TOOL_IMPORT_COLUMNS, apiUrl: '/api/v1/tools/import', refresh
        });
      }
    });
  }

  /* ==========================================
     TAB VIEW: CHẤM CÔNG - TIỀN LƯƠNG
     ========================================== */
  const canManagePayroll = () => (user?.permissions || []).includes('payroll.manage');
  const canManageInsurance = () => (user?.permissions || []).includes('insurance.manage');

  const EMP_IMPORT_COLUMNS = [
    { key: 'emp_code', required: true }, { key: 'full_name', required: true },
    { key: 'ma_dvcs' }, { key: 'dept_code' }, { key: 'position' }, { key: 'hire_date' },
    { key: 'labor_type', required: true }, { key: 'salary', required: true },
    { key: 'insurance_salary' }, { key: 'allowance' }, { key: 'tk_cp', required: true },
    { key: 'tk_334' }, { key: 'union_member' }, { key: 'insurance_participate' }
  ];
  const ATT_IMPORT_COLUMNS = [
    { key: 'emp_code', required: true }, { key: 'code', required: true }, { key: 'qty', required: true }
  ];

  function runStatusBadge(st) {
    return st === '2' ? '<span class="badge badge-success">Đã ghi sổ</span>'
      : st === '1' ? '<span class="badge badge-info">Đã duyệt</span>'
      : '<span class="badge badge-warning">Nháp</span>';
  }

  async function loadPayrollView() {
    const branchOptions = await getBranchOptionsHtml();
    const defaultPeriod = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const manage = canManagePayroll();
    tabContent.innerHTML = `
      <div class="glass-card" style="padding:16px; margin-bottom:16px;">
        <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end;">
          <div class="form-group" style="margin:0;"><label>Đơn vị</label><select id="pr-branch">${branchOptions}</select></div>
          <div class="form-group" style="margin:0;"><label>Kỳ (tháng)</label><input type="month" id="pr-period" value="${defaultPeriod}"></div>
          <div class="form-group" style="margin:0;"><label>Ngày công chuẩn</label><input type="number" id="pr-std" value="26" min="1" max="31" style="width:90px;"></div>
          <button class="btn btn-secondary" id="pr-refresh"><i class="fa-solid fa-rotate"></i> Xem</button>
          ${manage ? `
            <button class="btn btn-secondary" id="pr-import-emp"><i class="fa-solid fa-users"></i> Nhập nhân viên</button>
            <button class="btn btn-secondary" id="pr-import-att"><i class="fa-solid fa-file-import"></i> Nhập bảng công</button>
            <button class="btn btn-primary" id="pr-compute"><i class="fa-solid fa-calculator"></i> Tính lương kỳ</button>
          ` : ''}
        </div>
        <div id="pr-msg" style="margin-top:10px;"></div>
      </div>
      <div class="glass-card" style="padding:16px;">
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <button class="btn btn-secondary pr-subtab active" data-sub="emps">Nhân viên</button>
          <button class="btn btn-secondary pr-subtab" data-sub="att">Bảng công</button>
          <button class="btn btn-secondary pr-subtab" data-sub="runs">Kỳ lương</button>
        </div>
        <div id="pr-body"><p>Đang tải...</p></div>
      </div>
    `;
    let activeSub = 'emps';
    const msg = (h) => { document.getElementById('pr-msg').innerHTML = h; };
    const getBranch = () => document.getElementById('pr-branch').value || '';
    const getPeriod = () => periodInputToStr(document.getElementById('pr-period').value) || currentPeriodStr();

    async function renderBody() {
      const body = document.getElementById('pr-body');
      body.innerHTML = '<p><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</p>';
      try {
        if (activeSub === 'emps') {
          const res = await apiCall(`/api/v1/hr/employees?branch=${encodeURIComponent(getBranch())}`);
          if (!res.data.length) { body.innerHTML = '<div class="alert alert-info">Chưa có nhân viên. Dùng "Nhập nhân viên" để dán danh sách từ Excel.</div>'; return; }
          body.innerHTML = `<div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Mã NV</th><th>Họ tên</th><th>ĐV</th><th>BP</th><th>Tính chất</th>
              <th style="text-align:right;">Lương</th><th style="text-align:right;">Lương đóng BH</th>
              <th>TK CP</th><th>ĐV công đoàn</th><th>Trạng thái</th>
            </tr></thead><tbody>
            ${res.data.map((e) => `<tr>
              <td><b>${e.emp_code}</b></td><td>${e.full_name}</td><td>${(e.ma_dvcs || '').trim()}</td>
              <td>${e.dept_code || ''}</td><td>${e.labor_type}</td>
              <td style="text-align:right;">${fmtNum(e.salary)}</td>
              <td style="text-align:right;">${fmtNum(e.insurance_salary)}</td>
              <td>${e.tk_cp.trim()}</td>
              <td>${e.union_member ? 'Đoàn viên' : ''}</td>
              <td>${e.status === '1' ? '<span class="badge badge-success">Đang làm</span>' : '<span class="badge badge-danger">Nghỉ việc</span>'}</td>
            </tr>`).join('')}
            </tbody></table></div>`;
        } else if (activeSub === 'att') {
          const res = await apiCall(`/api/v1/hr/attendance?period=${getPeriod()}&branch=${encodeURIComponent(getBranch())}`);
          if (!res.data.length) { body.innerHTML = `<div class="alert alert-info">Kỳ ${getPeriod()} chưa có bảng công.</div>`; return; }
          // pivot theo nhân viên
          const byEmp = new Map();
          const codes = [...new Set(res.data.map((x) => x.code.trim()))].sort();
          for (const x of res.data) {
            if (!byEmp.has(x.emp_code)) byEmp.set(x.emp_code, { name: x.full_name, cells: {} });
            byEmp.get(x.emp_code).cells[x.code.trim()] = parseFloat(x.qty);
          }
          body.innerHTML = `<div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Mã NV</th><th>Họ tên</th>${codes.map((c) => `<th style="text-align:right;">${c}</th>`).join('')}
            </tr></thead><tbody>
            ${[...byEmp].map(([code, e]) => `<tr><td><b>${code}</b></td><td>${e.name}</td>
              ${codes.map((c) => `<td style="text-align:right;">${e.cells[c] !== undefined ? e.cells[c] : ''}</td>`).join('')}</tr>`).join('')}
            </tbody></table></div>`;
        } else {
          const res = await apiCall(`/api/v1/payroll/runs?branch=${encodeURIComponent(getBranch())}`);
          if (!res.data.length) { body.innerHTML = '<div class="alert alert-info">Chưa có kỳ lương nào. Bấm "Tính lương kỳ".</div>'; return; }
          body.innerHTML = `<div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Kỳ</th><th>ĐV</th><th style="text-align:right;">Số NV</th>
              <th style="text-align:right;">Tổng thu nhập</th><th style="text-align:right;">Khấu trừ</th>
              <th style="text-align:right;">Thực lĩnh</th><th>Trạng thái</th><th></th>
            </tr></thead><tbody>
            ${res.data.map((run) => `<tr>
              <td><b>${run.period}</b></td><td>${(run.ma_dvcs || '').trim()}</td>
              <td style="text-align:right;">${run.emp_count}</td>
              <td style="text-align:right;">${fmtNum(run.total_earning)}</td>
              <td style="text-align:right;">${fmtNum(run.total_deduction)}</td>
              <td style="text-align:right;"><b>${fmtNum(run.total_net)}</b></td>
              <td>${runStatusBadge(run.status)}</td>
              <td style="white-space:nowrap;">
                <button class="btn btn-secondary btn-sm pr-run-detail" data-id="${run.id}">Chi tiết</button>
                ${manage && run.status === '0' ? `<button class="btn btn-primary btn-sm pr-run-approve" data-id="${run.id}">Duyệt</button>` : ''}
                ${manage && run.status === '1' ? `<button class="btn btn-primary btn-sm pr-run-post" data-id="${run.id}">Ghi sổ</button>` : ''}
                ${manage && run.status !== '0' ? `<button class="btn btn-secondary btn-sm pr-run-unpost" data-id="${run.id}">Hoàn tác</button>` : ''}
              </td>
            </tr>`).join('')}
            </tbody></table></div>`;
          body.querySelectorAll('.pr-run-detail').forEach((b) => b.addEventListener('click', () => openRunDetailModal(b.dataset.id)));
          body.querySelectorAll('.pr-run-approve').forEach((b) => b.addEventListener('click', async () => {
            try { await apiCall(`/api/v1/payroll/runs/${b.dataset.id}/approve`, { method: 'POST' }); renderBody(); }
            catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
          }));
          body.querySelectorAll('.pr-run-post').forEach((b) => b.addEventListener('click', async () => {
            try {
              const res2 = await apiCall(`/api/v1/payroll/runs/${b.dataset.id}/post`, { method: 'POST' });
              msg(`<div class="alert alert-success">Đã ghi sổ: lương ${res2.data.salary.sttRec}${res2.data.deduct ? ', khấu trừ ' + res2.data.deduct.sttRec : ''}</div>`);
              renderBody();
            } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
          }));
          body.querySelectorAll('.pr-run-unpost').forEach((b) => b.addEventListener('click', async () => {
            if (!confirm('Hoàn tác kỳ lương này một bậc trạng thái?')) return;
            try { await apiCall(`/api/v1/payroll/runs/${b.dataset.id}/unpost`, { method: 'POST' }); renderBody(); }
            catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
          }));
        }
      } catch (err) {
        body.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    }

    async function openRunDetailModal(runId) {
      try {
        const res = await apiCall(`/api/v1/payroll/runs/${runId}`);
        const { run, lines } = res.data;
        const byEmp = new Map();
        for (const l of lines) {
          if (!byEmp.has(l.emp_code)) byEmp.set(l.emp_code, { name: l.full_name, earning: 0, deduction: 0, comps: [] });
          const e = byEmp.get(l.emp_code);
          const amt = parseFloat(l.amount) + parseFloat(l.adjustment || 0);
          if (l.comp_type === 'EARNING') e.earning += amt; else e.deduction += amt;
          e.comps.push(`${l.comp_code}: ${fmtNum(amt)}`);
        }
        openModal(`Bảng lương kỳ ${run.period} (${(run.ma_dvcs || '').trim()}) — ${runStatusBadge(run.status).replace(/<[^>]+>/g, '')}`, `
          <div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã NV</th><th>Họ tên</th><th>Chi tiết khoản</th>
            <th style="text-align:right;">Thu nhập</th><th style="text-align:right;">Khấu trừ</th>
            <th style="text-align:right;">Thực lĩnh</th>
          </tr></thead><tbody>
          ${[...byEmp].map(([code, e]) => `<tr>
            <td><b>${code}</b></td><td>${e.name}</td>
            <td style="font-size:11px;">${e.comps.join('<br>')}</td>
            <td style="text-align:right;">${fmtNum(e.earning)}</td>
            <td style="text-align:right;">${fmtNum(e.deduction)}</td>
            <td style="text-align:right;"><b>${fmtNum(e.earning - e.deduction)}</b></td>
          </tr>`).join('')}
          </tbody></table></div>
          <p style="font-size:12px; color:var(--text-muted); margin-top:8px;">
            Khoản BHXH/BHYT/BHTN phần người lao động được khấu trừ qua phân hệ "BHXH & Công đoàn" (không tính trùng ở đây).</p>
        `);
      } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
    }

    document.querySelectorAll('.pr-subtab').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.pr-subtab').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      activeSub = b.dataset.sub;
      renderBody();
    }));
    document.getElementById('pr-refresh').addEventListener('click', renderBody);
    if (manage) {
      document.getElementById('pr-import-emp').addEventListener('click', () => openImportModalGeneric({
        title: 'Nhập nhân viên (dán từ Excel; labor_type: DIRECT/INDIRECT/SALES/ADMIN)',
        columns: EMP_IMPORT_COLUMNS, apiUrl: '/api/v1/hr/employees/import', refresh: renderBody
      }));
      document.getElementById('pr-import-att').addEventListener('click', () => {
        const period = getPeriod();
        openModal(`Nhập bảng công kỳ ${period} (dán từ Excel)`, `
          <p style="font-size:13px; color:var(--text-muted);">Mỗi dòng: <b>emp_code [TAB] mã công [TAB] số lượng</b>.
            Mã công: X, P, L, CT, KL, OM, TS (ngày); OT150, OT200, OT300 (giờ).</p>
          <textarea id="att-data" rows="8" style="width:100%; font-family:monospace; font-size:12px;"></textarea>
          <div id="att-result" style="margin-top:10px; max-height:200px; overflow:auto;"></div>
          <button class="btn btn-primary" id="att-submit" style="width:100%; margin-top:10px;"><i class="fa-solid fa-upload"></i> Nhập bảng công</button>
        `);
        document.getElementById('att-submit').addEventListener('click', async () => {
          const raw = document.getElementById('att-data').value.trim();
          const el = document.getElementById('att-result');
          if (!raw) { el.innerHTML = '<div class="alert alert-danger">Chưa có dữ liệu.</div>'; return; }
          const rows = raw.split('\n').filter((l) => l.trim()).map((line) => {
            const c = line.split('\t').map((x) => x.trim());
            return { emp_code: c[0], code: c[1], qty: c[2] };
          });
          try {
            const res = await apiCall('/api/v1/hr/attendance/import', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ period, rows })
            });
            const d = res.data;
            el.innerHTML = `<div class="alert ${d.failed ? 'alert-danger' : 'alert-success'}">Thành công ${d.success}/${d.total}.</div>
              ${d.failed ? `<ul style="font-size:12px; color:var(--danger);">${d.results.filter((r) => !r.success)
                .map((r) => `<li><b>${r.emp_code}/${r.code}</b>: ${r.error}</li>`).join('')}</ul>` : ''}`;
            if (!d.failed) setTimeout(() => { closeModal(); activeSub = 'att'; renderBody(); }, 1200);
          } catch (err) { el.innerHTML = `<div class="alert alert-danger">${err.message}</div>`; }
        });
      });
      document.getElementById('pr-compute').addEventListener('click', async () => {
        msg('<i class="fa-solid fa-spinner fa-spin"></i> Đang tính lương...');
        try {
          const res = await apiCall('/api/v1/payroll/runs/compute', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              period: getPeriod(), branch: getBranch() || 'CTY',
              std_workdays: document.getElementById('pr-std').value
            })
          });
          msg(`<div class="alert alert-success">Đã tính ${res.data.emp_count} nhân viên, thực lĩnh ${fmtNum(res.data.total_net)} đ. Sang tab "Kỳ lương" để duyệt và ghi sổ.</div>`);
          activeSub = 'runs';
          document.querySelectorAll('.pr-subtab').forEach((x) => x.classList.toggle('active', x.dataset.sub === 'runs'));
          renderBody();
        } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
      });
    }
    renderBody();
  }

  /* ==========================================
     TAB VIEW: BHXH & CÔNG ĐOÀN
     ========================================== */
  async function loadInsuranceView() {
    const branchOptions = await getBranchOptionsHtml();
    const defaultPeriod = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const manage = canManageInsurance();
    tabContent.innerHTML = `
      <div class="glass-card" style="padding:16px; margin-bottom:16px;">
        <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end;">
          <div class="form-group" style="margin:0;"><label>Đơn vị</label><select id="ins-branch">${branchOptions}</select></div>
          <div class="form-group" style="margin:0;"><label>Kỳ (tháng)</label><input type="month" id="ins-period" value="${defaultPeriod}"></div>
          <button class="btn btn-secondary" id="ins-refresh"><i class="fa-solid fa-rotate"></i> Xem</button>
          ${manage ? `<button class="btn btn-primary" id="ins-compute"><i class="fa-solid fa-calculator"></i> Tính phiên bảo hiểm</button>` : ''}
        </div>
        <div id="ins-msg" style="margin-top:10px;"></div>
      </div>
      <div class="glass-card" style="padding:16px;">
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <button class="btn btn-secondary ins-subtab active" data-sub="runs">Phiên bảo hiểm</button>
          <button class="btn btn-secondary ins-subtab" data-sub="rates">Tỷ lệ đóng</button>
          <button class="btn btn-secondary ins-subtab" data-sub="reconcile">Đối chiếu bảng lương</button>
        </div>
        <div id="ins-body"><p>Đang tải...</p></div>
      </div>
    `;
    let activeSub = 'runs';
    const msg = (h) => { document.getElementById('ins-msg').innerHTML = h; };
    const getBranch = () => document.getElementById('ins-branch').value || '';
    const getPeriod = () => periodInputToStr(document.getElementById('ins-period').value) || currentPeriodStr();

    async function renderBody() {
      const body = document.getElementById('ins-body');
      body.innerHTML = '<p><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</p>';
      try {
        if (activeSub === 'rates') {
          const res = await apiCall(`/api/v1/insurance/rules?period=${getPeriod()}`);
          body.innerHTML = `<div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Khoản</th><th>Tên</th><th style="text-align:right;">NLĐ</th><th style="text-align:right;">DN</th>
              <th>Áp dụng</th><th>TK phải nộp</th><th>Hiệu lực từ</th><th>Căn cứ pháp lý</th>
            </tr></thead><tbody>
            ${res.data.map((r) => `<tr>
              <td><b>${r.ins_code}</b></td><td>${r.ins_name}</td>
              <td style="text-align:right;">${(parseFloat(r.employee_rate) * 100).toFixed(1)}%</td>
              <td style="text-align:right;">${(parseFloat(r.employer_rate) * 100).toFixed(1)}%</td>
              <td>${r.applies_to === 'UNION_MEMBER' ? 'Đoàn viên' : 'Tất cả'}</td>
              <td>${r.tk_payable.trim()}</td>
              <td>${new Date(r.effective_from).toLocaleDateString('vi-VN')}</td>
              <td style="font-size:11px;">${r.legal_document || ''}</td>
            </tr>`).join('')}
            </tbody></table></div>
            <p style="font-size:12px; color:var(--text-muted); margin-top:8px;">
              Tỷ lệ là dữ liệu cấu hình theo phiên bản hiệu lực (bảng ins_rule_versions) — thay đổi pháp lý thì thêm phiên bản mới, không sửa code.</p>`;
        } else if (activeSub === 'runs') {
          const res = await apiCall(`/api/v1/insurance/runs?branch=${encodeURIComponent(getBranch())}`);
          if (!res.data.length) { body.innerHTML = '<div class="alert alert-info">Chưa có phiên bảo hiểm. Bấm "Tính phiên bảo hiểm".</div>'; return; }
          body.innerHTML = `<div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Kỳ</th><th>ĐV</th><th style="text-align:right;">Số NLĐ đóng</th><th style="text-align:right;">Không đóng</th>
              <th style="text-align:right;">Phần NLĐ</th><th style="text-align:right;">Phần DN</th><th>Trạng thái</th><th></th>
            </tr></thead><tbody>
            ${res.data.map((run) => `<tr>
              <td><b>${run.period}</b></td><td>${(run.ma_dvcs || '').trim()}</td>
              <td style="text-align:right;">${run.emp_count}</td>
              <td style="text-align:right;">${run.skipped_count}</td>
              <td style="text-align:right;">${fmtNum(run.total_employee)}</td>
              <td style="text-align:right;">${fmtNum(run.total_employer)}</td>
              <td>${runStatusBadge(run.status)}</td>
              <td style="white-space:nowrap;">
                <button class="btn btn-secondary btn-sm ins-run-detail" data-id="${run.id}">Chi tiết</button>
                ${manage && run.status === '0' ? `<button class="btn btn-primary btn-sm ins-run-post" data-id="${run.id}">Ghi sổ</button>` : ''}
                ${manage && run.status === '2' ? `<button class="btn btn-secondary btn-sm ins-run-unpost" data-id="${run.id}">Hoàn tác</button>` : ''}
              </td>
            </tr>`).join('')}
            </tbody></table></div>`;
          body.querySelectorAll('.ins-run-detail').forEach((b) => b.addEventListener('click', () => openInsDetailModal(b.dataset.id)));
          body.querySelectorAll('.ins-run-post').forEach((b) => b.addEventListener('click', async () => {
            try {
              const res2 = await apiCall(`/api/v1/insurance/runs/${b.dataset.id}/post`, { method: 'POST' });
              msg(`<div class="alert alert-success">Đã ghi sổ: DN ${res2.data.employer?.sttRec || '-'}, NLĐ ${res2.data.employee?.sttRec || '-'}</div>`);
              renderBody();
            } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
          }));
          body.querySelectorAll('.ins-run-unpost').forEach((b) => b.addEventListener('click', async () => {
            if (!confirm('Hoàn tác bút toán phiên bảo hiểm này?')) return;
            try { await apiCall(`/api/v1/insurance/runs/${b.dataset.id}/unpost`, { method: 'POST' }); renderBody(); }
            catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
          }));
        } else {
          const res = await apiCall(`/api/v1/insurance/reconcile?period=${getPeriod()}&branch=${encodeURIComponent(getBranch() || 'CTY')}`);
          const { rows, mismatches } = res.data;
          if (!rows.length) { body.innerHTML = '<div class="alert alert-info">Kỳ này chưa có dữ liệu lương/bảo hiểm để đối chiếu.</div>'; return; }
          body.innerHTML = `
            ${mismatches.length
              ? `<div class="alert alert-danger"><i class="fa-solid fa-triangle-exclamation"></i> ${mismatches.length} nhân viên lệch giữa bảng lương và bảng bảo hiểm — kiểm tra trước khi chốt kỳ.</div>`
              : '<div class="alert alert-success"><i class="fa-solid fa-circle-check"></i> Danh sách đóng bảo hiểm khớp với bảng lương.</div>'}
            <div class="table-responsive"><table class="data-table"><thead><tr>
              <th>Mã NV</th><th>Họ tên</th><th>Có trong bảng lương</th><th>Có trong bảng BH</th>
              <th style="text-align:right;">BH phần NLĐ</th>
            </tr></thead><tbody>
            ${rows.map((r) => `<tr ${r.in_insurance !== r.in_payroll ? 'style="color:var(--danger);"' : ''}>
              <td><b>${r.emp_code}</b></td><td>${r.full_name}</td>
              <td>${r.in_payroll ? '✔' : '—'}</td><td>${r.in_insurance ? '✔' : '—'}</td>
              <td style="text-align:right;">${fmtNum(r.insurance_employee_amount)}</td>
            </tr>`).join('')}
            </tbody></table></div>`;
        }
      } catch (err) {
        body.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    }

    async function openInsDetailModal(runId) {
      try {
        const res = await apiCall(`/api/v1/insurance/runs/${runId}`);
        const { run, lines } = res.data;
        const byEmp = new Map();
        for (const l of lines) {
          if (!byEmp.has(l.emp_code)) byEmp.set(l.emp_code, { name: l.full_name, emp: 0, er: 0, notes: [], comps: [] });
          const e = byEmp.get(l.emp_code);
          if (l.ins_code === 'SKIP') { e.notes.push(l.note); continue; }
          e.emp += parseFloat(l.employee_amount);
          e.er += parseFloat(l.employer_amount);
          e.comps.push(`${l.ins_code}: NLĐ ${fmtNum(l.employee_amount)} / DN ${fmtNum(l.employer_amount)}`);
        }
        openModal(`Bảng tính bảo hiểm kỳ ${run.period} (${(run.ma_dvcs || '').trim()})`, `
          <div class="table-responsive"><table class="data-table"><thead><tr>
            <th>Mã NV</th><th>Họ tên</th><th>Chi tiết</th>
            <th style="text-align:right;">NLĐ đóng</th><th style="text-align:right;">DN đóng</th>
          </tr></thead><tbody>
          ${[...byEmp].map(([code, e]) => `<tr>
            <td><b>${code}</b></td><td>${e.name}</td>
            <td style="font-size:11px;">${e.notes.length ? `<span class="badge badge-warning">${e.notes.join('; ')}</span>` : e.comps.join('<br>')}</td>
            <td style="text-align:right;">${fmtNum(e.emp)}</td>
            <td style="text-align:right;">${fmtNum(e.er)}</td>
          </tr>`).join('')}
          </tbody></table></div>
        `);
      } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
    }

    document.querySelectorAll('.ins-subtab').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.ins-subtab').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      activeSub = b.dataset.sub;
      renderBody();
    }));
    document.getElementById('ins-refresh').addEventListener('click', renderBody);
    if (manage) {
      document.getElementById('ins-compute').addEventListener('click', async () => {
        msg('<i class="fa-solid fa-spinner fa-spin"></i> Đang tính...');
        try {
          const res = await apiCall('/api/v1/insurance/runs/compute', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ period: getPeriod(), branch: getBranch() || 'CTY' })
          });
          msg(`<div class="alert alert-success">Đã tính: ${res.data.emp_count} NLĐ đóng (${res.data.skipped_count} không đóng), NLĐ ${fmtNum(res.data.total_employee)} đ, DN ${fmtNum(res.data.total_employer)} đ.</div>`);
          renderBody();
        } catch (err) { msg(`<div class="alert alert-danger">${err.message}</div>`); }
      });
    }
    renderBody();
  }

  async function loadUsersView() {
    tabContent.innerHTML = `
      <div class="glass-card" style="padding: 40px; text-align: center;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; color: var(--primary);"></i>
        <p>Đang tải danh sách người dùng...</p>
      </div>
    `;
    try {
      const [usersRes, roles] = await Promise.all([apiCall('/api/v1/users'), getRolesList()]);
      const users = usersRes.data;

      const rows = users.map(u => `
        <tr>
          <td><strong>${u.username}</strong></td>
          <td>${u.email || '-'}</td>
          <td>${u.roles.map(r => `<span class="voucher-badge badge-pk1" style="margin-right:4px;">${r.name}</span>`).join('') || '-'}</td>
          <td>${u.status === '1'
            ? '<span style="color:#34d399;"><i class="fa-solid fa-circle-check"></i> Hoạt động</span>'
            : '<span style="color:#f87171;"><i class="fa-solid fa-ban"></i> Đã khóa</span>'}</td>
          <td>${u.created_at ? new Date(u.created_at).toLocaleDateString('vi-VN') : '-'}</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-action btn-user-roles" data-id="${u.id}" data-name="${u.username}" title="Đổi vai trò" style="padding:4px 8px;"><i class="fa-solid fa-user-tag"></i></button>
            <button class="btn btn-action btn-user-pass" data-id="${u.id}" data-name="${u.username}" title="Đặt lại mật khẩu" style="padding:4px 8px;"><i class="fa-solid fa-key"></i></button>
            <button class="btn btn-action btn-user-status" data-id="${u.id}" data-name="${u.username}" data-status="${u.status}" title="${u.status === '1' ? 'Khóa tài khoản' : 'Mở khóa'}" style="padding:4px 8px;">
              <i class="fa-solid ${u.status === '1' ? 'fa-lock' : 'fa-lock-open'}"></i>
            </button>
          </td>
        </tr>
      `).join('');

      const roleLegend = roles.map(r =>
        `<div style="margin-bottom:6px;"><span class="voucher-badge badge-pk1">${r.name}</span> <span class="text-muted" style="font-size:12px;">${r.description || ''} — ${r.permissions.length} quyền</span></div>`
      ).join('');

      tabContent.innerHTML = `
        <div class="glass-card data-table-container">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <h3 style="font-family:var(--font-display); font-size:16px;">Danh sách người dùng (${users.length})</h3>
            <button id="btn-add-user" class="btn btn-primary"><i class="fa-solid fa-user-plus"></i> Thêm người dùng</button>
          </div>
          <table class="data-table" style="font-size:13px;">
            <thead>
              <tr>
                <th>Tên đăng nhập</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th style="width:130px;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div style="margin-top:20px; border-top:1px solid var(--border-color); padding-top:14px;">
            <h4 style="font-size:13px; margin-bottom:8px;" class="text-muted">Vai trò hệ thống</h4>
            ${roleLegend}
            <p class="text-muted" style="font-size:12px; margin-top:8px;"><i class="fa-solid fa-circle-info"></i> Người dùng cần đăng nhập lại để thay đổi vai trò/quyền có hiệu lực.</p>
          </div>
        </div>
      `;

      document.getElementById('btn-add-user').addEventListener('click', () => openUserCreateModal(roles));
      document.querySelectorAll('.btn-user-status').forEach(b => b.addEventListener('click', async () => {
        const newStatus = b.getAttribute('data-status') === '1' ? '0' : '1';
        const name = b.getAttribute('data-name');
        if (!confirm(`${newStatus === '0' ? 'Khóa' : 'Mở khóa'} tài khoản "${name}"?`)) return;
        try {
          await apiCall(`/api/v1/users/${b.getAttribute('data-id')}/status`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: newStatus })
          });
          loadUsersView();
        } catch (err) { alert(err.message); }
      }));
      document.querySelectorAll('.btn-user-roles').forEach(b => b.addEventListener('click', () =>
        openUserRolesModal(b.getAttribute('data-id'), b.getAttribute('data-name'), users, roles)));
      document.querySelectorAll('.btn-user-pass').forEach(b => b.addEventListener('click', () =>
        openResetPasswordModal(b.getAttribute('data-id'), b.getAttribute('data-name'))));

    } catch (err) {
      tabContent.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }

  function roleCheckboxes(roles, selectedCodes = []) {
    return roles.map(r => `
      <label style="display:block; margin-bottom:6px; cursor:pointer;">
        <input type="checkbox" class="role-cb" value="${r.code}" ${selectedCodes.includes(r.code) ? 'checked' : ''}>
        ${r.name} <span class="text-muted" style="font-size:11px;">(${r.code})</span>
      </label>
    `).join('');
  }

  function openUserCreateModal(roles) {
    openModal('Thêm người dùng mới', `
      <form id="user-create-form">
        <div class="form-group"><label>Tên đăng nhập *</label><input type="text" id="nu-username" required></div>
        <div class="form-group"><label>Email</label><input type="email" id="nu-email"></div>
        <div class="form-group"><label>Mật khẩu * (tối thiểu 6 ký tự)</label><input type="password" id="nu-password" required minlength="6"></div>
        <div class="form-group"><label>Vai trò *</label>${roleCheckboxes(roles)}</div>
        <div id="nu-error" class="alert alert-danger hidden"></div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><i class="fa-solid fa-user-plus"></i> Tạo người dùng</button>
      </form>
    `);
    document.getElementById('user-create-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('nu-error');
      errEl.classList.add('hidden');
      const role_codes = [...document.querySelectorAll('#user-create-form .role-cb:checked')].map(c => c.value);
      try {
        await apiCall('/api/v1/users', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: document.getElementById('nu-username').value.trim(),
            email: document.getElementById('nu-email').value.trim(),
            password: document.getElementById('nu-password').value,
            role_codes
          })
        });
        closeModal();
        loadUsersView();
      } catch (err) {
        errEl.innerText = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  function openUserRolesModal(userId, username, users, roles) {
    const u = users.find(x => x.id === userId);
    const current = u ? u.roles.map(r => r.code) : [];
    openModal(`Vai trò của "${username}"`, `
      <form id="user-roles-form">
        <div class="form-group">${roleCheckboxes(roles, current)}</div>
        <div id="ur-error" class="alert alert-danger hidden"></div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><i class="fa-solid fa-floppy-disk"></i> Lưu vai trò</button>
      </form>
    `);
    document.getElementById('user-roles-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('ur-error');
      errEl.classList.add('hidden');
      const role_codes = [...document.querySelectorAll('#user-roles-form .role-cb:checked')].map(c => c.value);
      try {
        await apiCall(`/api/v1/users/${userId}/roles`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role_codes })
        });
        closeModal();
        loadUsersView();
      } catch (err) {
        errEl.innerText = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  function openResetPasswordModal(userId, username) {
    openModal(`Đặt lại mật khẩu cho "${username}"`, `
      <form id="user-pass-form">
        <div class="form-group"><label>Mật khẩu mới * (tối thiểu 6 ký tự)</label><input type="password" id="np-password" required minlength="6"></div>
        <div id="np-error" class="alert alert-danger hidden"></div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><i class="fa-solid fa-key"></i> Đặt lại mật khẩu</button>
      </form>
    `);
    document.getElementById('user-pass-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('np-error');
      errEl.classList.add('hidden');
      try {
        await apiCall(`/api/v1/users/${userId}/reset-password`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ new_password: document.getElementById('np-password').value })
        });
        closeModal();
        alert('Đặt lại mật khẩu thành công.');
      } catch (err) {
        errEl.innerText = err.message;
        errEl.classList.remove('hidden');
      }
    });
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

  // ═══════════════════════════════════════════════════════════════════════════
  //  BATCH POST — Ghi sổ hàng loạt
  // ═══════════════════════════════════════════════════════════════════════════
  async function loadBatchPostView(type = 'PK1') {
    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="form-group" style="margin:0;"><label>Loại chứng từ</label>
            <select id="bp-type">
              <option value="PK1" ${type === 'PK1' ? 'selected' : ''}>Phiếu kế toán (PK1)</option>
              <option value="PT1" ${type === 'PT1' ? 'selected' : ''}>Phiếu thu (PT1)</option>
              <option value="PC1" ${type === 'PC1' ? 'selected' : ''}>Phiếu chi (PC1)</option>
              <option value="BC1" ${type === 'BC1' ? 'selected' : ''}>Báo Có (BC1)</option>
              <option value="BN1" ${type === 'BN1' ? 'selected' : ''}>Báo Nợ (BN1)</option>
            </select></div>
          <button id="btn-bp-load" class="btn btn-primary" style="align-self:flex-end;"><i class="fa-solid fa-rotate"></i> Tải danh sách nháp</button>
          <button id="btn-bp-post" class="btn btn-primary" style="align-self:flex-end;margin-left:auto;" disabled><i class="fa-solid fa-check-double"></i> Ghi sổ đã chọn (<span id="bp-count">0</span>)</button>
        </div>
        <div id="bp-results"><div style="text-align:center;padding:24px;color:var(--text-muted);">Chọn loại chứng từ rồi bấm Tải danh sách nháp.</div></div>
      </div>`;

    async function loadDraftList() {
      const t = document.getElementById('bp-type').value;
      const results = document.getElementById('bp-results');
      results.innerHTML = '<div style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i></div>';
      try {
        const res = await apiCall(`/api/v1/vouchers/${t}?page=1&limit=200`);
        const drafts = res.data.items.filter(v => v.status !== '2');
        if (!drafts.length) {
          results.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-muted);">Không có chứng từ nháp nào.</div>';
          updateCount();
          return;
        }
        results.innerHTML = `
          <table class="data-table" style="font-size:13px;">
            <thead><tr>
              <th style="width:32px;"><input type="checkbox" id="bp-check-all"></th>
              <th>Số chứng từ</th><th>Ngày HT</th><th>Diễn giải</th><th style="text-align:right;">Số tiền</th>
            </tr></thead>
            <tbody>${drafts.map(v => `
              <tr>
                <td><input type="checkbox" class="bp-check" value="${v.stt_rec}"></td>
                <td><strong style="color:var(--primary);">${v.so_ct}</strong></td>
                <td>${new Date(v.ngay_ct).toLocaleDateString('vi-VN')}</td>
                <td>${v.dien_giai || ''}</td>
                <td style="text-align:right;">${formatVND(v.t_tien)}</td>
              </tr>`).join('')}
            </tbody>
          </table>`;
        document.getElementById('bp-check-all').addEventListener('change', (e) => {
          document.querySelectorAll('.bp-check').forEach(c => c.checked = e.target.checked);
          updateCount();
        });
        document.querySelectorAll('.bp-check').forEach(c => c.addEventListener('change', updateCount));
        updateCount();
      } catch (err) {
        results.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    }

    function updateCount() {
      const n = document.querySelectorAll('.bp-check:checked').length;
      document.getElementById('bp-count').textContent = n;
      document.getElementById('btn-bp-post').disabled = n === 0;
    }

    document.getElementById('btn-bp-load').addEventListener('click', loadDraftList);
    document.getElementById('btn-bp-post').addEventListener('click', async () => {
      const t = document.getElementById('bp-type').value;
      const ids = [...document.querySelectorAll('.bp-check:checked')].map(c => c.value);
      if (!ids.length) return;
      if (!confirm(`Ghi sổ ${ids.length} chứng từ đã chọn?`)) return;
      try {
        const r = await apiCall(`/api/v1/vouchers/${t}/batch-post`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const { results, message } = r.data;
        const failed = results.filter(x => !x.success);
        showToast(failed.length ? `⚠️ ${message}` : `✅ ${message}`, failed.length ? 'error' : 'success');
        if (failed.length) {
          const details = failed.map(f => `${f.id}: ${f.message}`).join('\n');
          alert(`Các chứng từ ghi sổ thất bại:\n${details}`);
        }
        loadDraftList();
      } catch (err) { showToast(`❌ ${err.message}`, 'error'); }
    });

    await loadDraftList();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  REVERSAL HISTORY — Lịch sử hạch toán đã hủy (đọc ct00history)
  // ═══════════════════════════════════════════════════════════════════════════
  async function loadReversalHistoryView() {
    const today = new Date().toISOString().slice(0, 10);
    const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="search-container">
          <div class="form-group" style="margin:0;"><label>Từ ngày hủy</label>
            <input type="date" id="rvh-from" value="${monthAgo}"></div>
          <div class="form-group" style="margin:0;"><label>Đến ngày hủy</label>
            <input type="date" id="rvh-to" value="${today}"></div>
          <div class="form-group" style="margin:0;"><label>Số chứng từ (stt_rec, tùy chọn)</label>
            <input type="text" id="rvh-sttrec" placeholder="VD: APK10079281"></div>
          <button id="btn-rvh-search" class="btn btn-primary" style="align-self:flex-end;"><i class="fa-solid fa-search"></i> Tra cứu</button>
        </div>
        <div id="rvh-results">
          <div style="text-align:center;padding:24px;color:var(--text-muted);">Chọn khoảng ngày hoặc nhập số chứng từ rồi bấm Tra cứu.</div>
        </div>
      </div>`;

    async function runSearch() {
      const from = document.getElementById('rvh-from').value;
      const to = document.getElementById('rvh-to').value;
      const sttRec = document.getElementById('rvh-sttrec').value.trim();
      const results = document.getElementById('rvh-results');
      results.innerHTML = '<div style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i></div>';

      try {
        const qs = sttRec ? `sttRec=${encodeURIComponent(sttRec)}` : `fromDate=${from}&toDate=${to}`;
        const res = await apiCall(`/api/v1/reports/reversal-history?${qs}&limit=500`);
        const { items, total } = res.data;
        if (!items.length) {
          results.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-muted);">Không có bút toán nào bị hủy ghi sổ trong phạm vi tra cứu.</div>';
          return;
        }
        const rows = items.map(r => `
          <tr>
            <td>${new Date(r.date_del).toLocaleDateString('vi-VN')} ${r.time_del || ''}</td>
            <td><code>${r.stt_rec.trim()}</code></td>
            <td>${r.ma_ct.trim()}</td>
            <td>${new Date(r.ngay_ct).toLocaleDateString('vi-VN')}</td>
            <td>${r.so_ct || ''}</td>
            <td><code>${r.tk.trim()}</code></td>
            <td><code>${(r.tk_du || '').trim()}</code></td>
            <td style="text-align:right;">${parseFloat(r.ps_no) > 0 ? formatVND(r.ps_no) : ''}</td>
            <td style="text-align:right;">${parseFloat(r.ps_co) > 0 ? formatVND(r.ps_co) : ''}</td>
            <td>${r.dien_giai || ''}</td>
          </tr>`).join('');
        results.innerHTML = `
          <table class="data-table" style="font-size:12px;">
            <thead><tr>
              <th>Thời điểm hủy</th><th>Số CT (stt_rec)</th><th>Loại</th><th>Ngày HT gốc</th><th>Số CT</th>
              <th>TK</th><th>TK đối ứng</th><th style="text-align:right;">Nợ</th><th style="text-align:right;">Có</th><th>Diễn giải</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="pagination-footer"><div>Tổng ${total} dòng bút toán đã hủy ghi sổ</div></div>`;
      } catch (err) {
        results.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    }

    document.getElementById('btn-rvh-search').addEventListener('click', runSearch);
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

  // ============================================================
  //  PERIOD MANAGEMENT — Kỳ kế toán / Khóa sổ (setup-period)
  // ============================================================

  async function loadPeriodView() {
    const curYear = new Date().getFullYear();
    tabContent.innerHTML = `
      <div class="glass-card data-table-container">
        <div class="panel-toolbar" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; gap:10px; align-items:center;">
            <label style="font-size:13px; color:var(--text-muted);">Năm tài chính:</label>
            <select id="period-year-sel" class="form-control" style="width:110px;">
              ${[curYear+1, curYear, curYear-1, curYear-2, curYear-3].map(y =>
                `<option value="${y}" ${y===curYear?'selected':''}>${y}</option>`).join('')}
            </select>
            <button id="btn-period-load" class="btn btn-secondary btn-sm">
              <i class="fa-solid fa-arrows-rotate"></i> Tải lại
            </button>
          </div>
          <div style="display:flex; gap:8px; font-size:12px; color:var(--text-muted); align-items:center;">
            <span style="display:flex; gap:4px; align-items:center;"><span style="width:10px;height:10px;border-radius:50%;background:#22c55e;display:inline-block;"></span> Mở</span>
            <span style="display:flex; gap:4px; align-items:center;"><span style="width:10px;height:10px;border-radius:50%;background:#ef4444;display:inline-block;"></span> Đã khóa</span>
          </div>
        </div>
        <div id="period-grid-wrap" style="padding:0 0 16px;">
          <div style="text-align:center; padding:40px;" class="text-muted">
            <i class="fa-solid fa-spinner fa-spin"></i> Đang tải...
          </div>
        </div>
      </div>
    `;

    async function loadPeriods() {
      const year = document.getElementById('period-year-sel').value;
      const wrap = document.getElementById('period-grid-wrap');
      wrap.innerHTML = `<div style="text-align:center;padding:32px;" class="text-muted"><i class="fa-solid fa-spinner fa-spin"></i></div>`;
      try {
        const res = await apiCall(`/api/v1/periods?year=${year}&type=monthly`);
        const periods = res.data;

        if (!periods.length) {
          wrap.innerHTML = `<p class="text-muted" style="text-align:center;padding:24px;">Không có dữ liệu kỳ cho năm ${year}.</p>`;
          return;
        }

        const MONTHS = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12'];
        const rows = periods.sort((a,b) => a.period_month - b.period_month).map(p => {
          const isLocked = p.status === 'locked';
          const fromD    = new Date(p.from_date).toLocaleDateString('vi-VN');
          const toD      = new Date(p.to_date).toLocaleDateString('vi-VN');
          const lockedBy = p.locked_by ? `Bởi ${p.locked_by}${p.locked_at ? ` lúc ${new Date(p.locked_at).toLocaleDateString('vi-VN')}` : ''}` : '—';
          const badge    = isLocked
            ? `<span style="background:#fee2e2;color:#dc2626;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;">🔒 Đã khóa</span>`
            : `<span style="background:#dcfce7;color:#16a34a;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;">✓ Mở</span>`;
          const actionBtn = isLocked
            ? `<button class="btn btn-sm" style="background:rgba(250,204,21,0.15);color:#fbbf24;border:1px solid rgba(250,204,21,0.3);font-size:12px;"
                data-period-id="${p.id}" data-action="unlock">
                 <i class="fa-solid fa-lock-open"></i> Mở lại
               </button>`
            : `<button class="btn btn-sm" style="background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.25);font-size:12px;"
                data-period-id="${p.id}" data-action="lock">
                 <i class="fa-solid fa-lock"></i> Khóa sổ
               </button>`;
          return `
            <tr>
              <td style="text-align:center; font-weight:700;">${MONTHS[p.period_month-1]} ${p.period_year}</td>
              <td style="color:var(--text-muted); font-size:12px;">${fromD} — ${toD}</td>
              <td style="text-align:center;">${badge}</td>
              <td style="font-size:12px; color:var(--text-muted);">${lockedBy}</td>
              <td style="font-size:12px; color:var(--text-muted); max-width:160px; overflow:hidden; text-overflow:ellipsis;" title="${p.lock_note||''}">${p.lock_note||'—'}</td>
              <td style="text-align:center;">${actionBtn}</td>
            </tr>`;
        }).join('');

        wrap.innerHTML = `
          <table class="data-table" style="font-size:13px;">
            <thead>
              <tr>
                <th style="width:90px; text-align:center;">Kỳ</th>
                <th>Khoảng thời gian</th>
                <th style="width:110px; text-align:center;">Trạng thái</th>
                <th style="width:170px;">Khóa bởi</th>
                <th style="width:160px;">Ghi chú</th>
                <th style="width:100px; text-align:center;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        `;

        // Event listeners for lock/unlock buttons
        wrap.querySelectorAll('[data-action]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const periodId = btn.dataset.periodId;
            const action   = btn.dataset.action;

            if (action === 'lock') {
              const note = prompt('Ghi chú khóa sổ (tùy chọn):') ?? '';
              if (note === null) return;
              try {
                await apiCall(`/api/v1/periods/${periodId}/lock`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ note })
                });
                showToast('Khóa sổ thành công!', 'success');
                loadPeriods();
              } catch (e) { showToast(e.message, 'error'); }
            } else {
              const reason = prompt('Lý do mở lại kỳ (bắt buộc, ≥ 5 ký tự):');
              if (!reason || reason.trim().length < 5) {
                showToast('Vui lòng nhập lý do hợp lệ.', 'error');
                return;
              }
              try {
                await apiCall(`/api/v1/periods/${periodId}/unlock`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ reason })
                });
                showToast('Đã mở lại kỳ kế toán!', 'success');
                loadPeriods();
              } catch (e) { showToast(e.message, 'error'); }
            }
          });
        });

      } catch (e) {
        wrap.innerHTML = `<div class="alert alert-danger">${e.message}</div>`;
      }
    }

    document.getElementById('btn-period-load').addEventListener('click', loadPeriods);
    document.getElementById('period-year-sel').addEventListener('change', loadPeriods);
    loadPeriods();
  }

  // ============================================================
  //  CURRENCY MANAGEMENT — Loại tiền & Tỷ giá (setup-currency)
  // ============================================================

  async function loadCurrencyView() {
    tabContent.innerHTML = `
      <div class="currency-page">
        <!-- Tab bar -->
        <div class="currency-tabs">
          <button class="cur-tab active" data-tab="currencies" id="tab-currencies">
            <i class="fa-solid fa-coins"></i> Danh mục loại tiền
          </button>
          <button class="cur-tab" data-tab="rates" id="tab-rates">
            <i class="fa-solid fa-chart-line"></i> Bảng tỷ giá
          </button>
        </div>

        <!-- ──── Panel: Danh mục loại tiền ──── -->
        <div class="cur-panel" id="panel-currencies">
          <div class="panel-toolbar">
            <div class="panel-toolbar-left">
              <span class="panel-info" id="cur-count">Đang tải…</span>
            </div>
            <div class="panel-toolbar-right">
              <button class="btn btn-primary btn-sm" id="btn-add-currency">
                <i class="fa-solid fa-plus"></i> Thêm loại tiền
              </button>
            </div>
          </div>
          <div class="table-wrapper" id="currencies-table-wrapper">
            <div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải…</div>
          </div>
        </div>

        <!-- ──── Panel: Bảng tỷ giá ──── -->
        <div class="cur-panel hidden" id="panel-rates">
          <div class="panel-toolbar">
            <div class="panel-toolbar-left" style="gap:8px;display:flex;align-items:center;flex-wrap:wrap;">
              <select id="rate-filter-currency" class="form-select form-select-sm" style="width:130px;">
                <option value="">Tất cả loại tiền</option>
              </select>
              <input type="date" id="rate-filter-from" class="form-control form-control-sm" style="width:140px;" title="Từ ngày">
              <input type="date" id="rate-filter-to"   class="form-control form-control-sm" style="width:140px;" title="Đến ngày">
              <button class="btn btn-secondary btn-sm" id="btn-rate-search">
                <i class="fa-solid fa-magnifying-glass"></i> Lọc
              </button>
            </div>
            <div class="panel-toolbar-right">
              <button class="btn btn-primary btn-sm" id="btn-add-rate">
                <i class="fa-solid fa-plus"></i> Nhập tỷ giá
              </button>
            </div>
          </div>
          <div class="table-wrapper" id="rates-table-wrapper">
            <div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải…</div>
          </div>
          <div class="pagination-bar" id="rates-pagination"></div>
        </div>
      </div>

      <!-- ── Modal: Thêm/Sửa loại tiền ── -->
      <div class="modal-overlay hidden" id="modal-currency">
        <div class="modal-box" style="max-width:480px;">
          <div class="modal-header">
            <h3 id="modal-currency-title"><i class="fa-solid fa-coins"></i> Thêm loại tiền</h3>
            <button class="btn-close-modal" id="btn-close-currency-modal"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form id="form-currency" class="modal-body" autocomplete="off">
            <div class="form-row">
              <div class="form-group" style="flex:1;">
                <label class="form-label">Mã loại tiền <span class="required">*</span></label>
                <input type="text" id="cur-ma" class="form-control" placeholder="USD" maxlength="10" style="text-transform:uppercase;">
              </div>
              <div class="form-group" style="flex:1;">
                <label class="form-label">Ký hiệu</label>
                <input type="text" id="cur-ky" class="form-control" placeholder="$" maxlength="10">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Tên loại tiền <span class="required">*</span></label>
              <input type="text" id="cur-ten" class="form-control" placeholder="Đô la Mỹ">
            </div>
            <div class="form-row">
              <div class="form-group" style="flex:1;">
                <label class="form-label">Số chữ số thập phân</label>
                <select id="cur-cs" class="form-select">
                  <option value="0">0</option>
                  <option value="2" selected>2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                </select>
              </div>
              <div class="form-group" style="flex:1;">
                <label class="form-label">Trạng thái</label>
                <select id="cur-status" class="form-select">
                  <option value="1">Đang dùng</option>
                  <option value="0">Tạm ngưng</option>
                </select>
              </div>
            </div>
            <div id="form-currency-error" class="form-error hidden"></div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-currency-modal">Hủy</button>
              <button type="submit" class="btn btn-primary" id="btn-save-currency">
                <i class="fa-solid fa-floppy-disk"></i> Lưu
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- ── Modal: Nhập/Sửa tỷ giá ── -->
      <div class="modal-overlay hidden" id="modal-rate">
        <div class="modal-box" style="max-width:520px;">
          <div class="modal-header">
            <h3 id="modal-rate-title"><i class="fa-solid fa-chart-line"></i> Nhập tỷ giá</h3>
            <button class="btn-close-modal" id="btn-close-rate-modal"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form id="form-rate" class="modal-body" autocomplete="off">
            <div class="form-row">
              <div class="form-group" style="flex:1;">
                <label class="form-label">Loại tiền <span class="required">*</span></label>
                <select id="rate-ma" class="form-select">
                  <option value="">-- Chọn --</option>
                </select>
              </div>
              <div class="form-group" style="flex:1;">
                <label class="form-label">Ngày hiệu lực <span class="required">*</span></label>
                <input type="date" id="rate-ngay" class="form-control">
              </div>
            </div>
            <div class="rate-grid">
              <div class="form-group">
                <label class="form-label"><i class="fa-solid fa-arrow-down" style="color:var(--success);"></i> Tỷ giá mua vào</label>
                <input type="number" id="rate-mua" class="form-control" min="0" step="any" placeholder="0">
                <small class="form-hint">Số VNĐ mua 1 đơn vị ngoại tệ</small>
              </div>
              <div class="form-group">
                <label class="form-label"><i class="fa-solid fa-arrow-up" style="color:var(--danger);"></i> Tỷ giá bán ra</label>
                <input type="number" id="rate-ban" class="form-control" min="0" step="any" placeholder="0">
                <small class="form-hint">Số VNĐ bán 1 đơn vị ngoại tệ</small>
              </div>
              <div class="form-group">
                <label class="form-label"><i class="fa-solid fa-right-left" style="color:var(--primary);"></i> Tỷ giá chuyển khoản <span class="required">*</span></label>
                <input type="number" id="rate-ck" class="form-control" min="0" step="any" placeholder="0">
                <small class="form-hint">Tỷ giá dùng để hạch toán kế toán</small>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Ghi chú</label>
              <input type="text" id="rate-note" class="form-control" placeholder="Nguồn: NHNN, Vietcombank…">
            </div>
            <div id="form-rate-error" class="form-error hidden"></div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-rate-modal">Hủy</button>
              <button type="submit" class="btn btn-primary" id="btn-save-rate">
                <i class="fa-solid fa-floppy-disk"></i> Lưu
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    // ── State ──
    let currenciesList = [];
    let editingCurrencyMa = null;
    let editingRateId = null;
    let ratePage = 1;
    const rateLimit = 20;

    // ── Tabs ──
    document.querySelectorAll('.cur-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cur-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.cur-panel').forEach(p => p.classList.add('hidden'));
        btn.classList.add('active');
        document.getElementById(`panel-${btn.dataset.tab}`).classList.remove('hidden');
        if (btn.dataset.tab === 'rates') loadRatesData();
      });
    });

    // ── Format helpers ──
    const fmtRate = v => {
      const n = parseFloat(v);
      if (!n) return '—';
      return n.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 6 });
    };
    const fmtDate = d => d ? new Date(d).toLocaleDateString('vi-VN') : '—';

    // ── Load currencies list ──
    async function loadCurrenciesData() {
      const wrapper = document.getElementById('currencies-table-wrapper');
      wrapper.innerHTML = '<div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải…</div>';
      try {
        const res = await apiCall('/api/v1/currencies');
        if (!res.success) throw new Error(res.error?.message);
        currenciesList = res.data;
        document.getElementById('cur-count').textContent = `${currenciesList.length} loại tiền`;

        if (currenciesList.length === 0) {
          wrapper.innerHTML = '<div class="empty-state"><i class="fa-solid fa-coins"></i><p>Chưa có loại tiền nào.</p></div>';
          return;
        }

        wrapper.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên loại tiền</th>
                <th style="text-align:center;">Ký hiệu</th>
                <th style="text-align:center;">Chữ số TP</th>
                <th style="text-align:center;">Loại</th>
                <th style="text-align:center;">Trạng thái</th>
                <th style="text-align:center; width:100px;">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${currenciesList.map(c => `
                <tr>
                  <td><strong>${c.ma_nt}</strong></td>
                  <td>${c.ten_nt}</td>
                  <td style="text-align:center;font-size:1.1em;">${c.ky_hieu || '—'}</td>
                  <td style="text-align:center;">${c.so_chu_so}</td>
                  <td style="text-align:center;">
                    ${c.is_base
                      ? '<span class="badge badge-info"><i class="fa-solid fa-star"></i> Tiền gốc</span>'
                      : '<span class="badge badge-secondary">Ngoại tệ</span>'}
                  </td>
                  <td style="text-align:center;">
                    ${c.status === '1'
                      ? '<span class="badge badge-success">Đang dùng</span>'
                      : '<span class="badge badge-warning">Tạm ngưng</span>'}
                  </td>
                  <td style="text-align:center;">
                    <div class="action-btns">
                      <button class="btn-icon btn-edit" title="Sửa" data-ma="${c.ma_nt}">
                        <i class="fa-solid fa-pen-to-square"></i>
                      </button>
                      ${c.is_base ? '' : `
                        <button class="btn-icon btn-delete" title="Xóa" data-ma="${c.ma_nt}">
                          <i class="fa-solid fa-trash-can"></i>
                        </button>
                      `}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;

        // Populate selects for rate filter & rate modal
        const rateFilterSel = document.getElementById('rate-filter-currency');
        const rateMaSel     = document.getElementById('rate-ma');
        if (rateFilterSel) {
          rateFilterSel.innerHTML = '<option value="">Tất cả loại tiền</option>' +
            currenciesList.filter(c => !c.is_base).map(c =>
              `<option value="${c.ma_nt}">${c.ma_nt} — ${c.ten_nt}</option>`
            ).join('');
        }
        if (rateMaSel) {
          rateMaSel.innerHTML = '<option value="">-- Chọn loại tiền --</option>' +
            currenciesList.filter(c => !c.is_base && c.status === '1').map(c =>
              `<option value="${c.ma_nt}">${c.ma_nt} — ${c.ten_nt}</option>`
            ).join('');
        }

        // Edit buttons
        wrapper.querySelectorAll('.btn-edit').forEach(btn => {
          btn.addEventListener('click', () => openCurrencyModal(btn.dataset.ma));
        });
        // Delete buttons
        wrapper.querySelectorAll('.btn-delete').forEach(btn => {
          btn.addEventListener('click', () => deleteCurrencyRow(btn.dataset.ma));
        });
      } catch (e) {
        wrapper.innerHTML = `<div class="error-state"><i class="fa-solid fa-circle-exclamation"></i><p>${e.message}</p></div>`;
      }
    }

    // ── Open currency modal ──
    function openCurrencyModal(ma = null) {
      editingCurrencyMa = ma;
      const modal = document.getElementById('modal-currency');
      const title = document.getElementById('modal-currency-title');
      const errEl = document.getElementById('form-currency-error');
      errEl.classList.add('hidden');

      if (ma) {
        const c = currenciesList.find(x => x.ma_nt === ma);
        title.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Sửa loại tiền: ${ma}`;
        document.getElementById('cur-ma').value = c.ma_nt;
        document.getElementById('cur-ma').disabled = true;
        document.getElementById('cur-ten').value = c.ten_nt;
        document.getElementById('cur-ky').value = c.ky_hieu || '';
        document.getElementById('cur-cs').value = String(c.so_chu_so);
        document.getElementById('cur-status').value = c.status;
      } else {
        title.innerHTML = `<i class="fa-solid fa-plus"></i> Thêm loại tiền mới`;
        document.getElementById('cur-ma').value = '';
        document.getElementById('cur-ma').disabled = false;
        document.getElementById('cur-ten').value = '';
        document.getElementById('cur-ky').value = '';
        document.getElementById('cur-cs').value = '2';
        document.getElementById('cur-status').value = '1';
      }
      modal.classList.remove('hidden');
      document.getElementById(ma ? 'cur-ten' : 'cur-ma').focus();
    }

    document.getElementById('btn-add-currency').addEventListener('click', () => openCurrencyModal());
    document.getElementById('btn-close-currency-modal').addEventListener('click', () => {
      document.getElementById('modal-currency').classList.add('hidden');
    });
    document.getElementById('btn-cancel-currency-modal').addEventListener('click', () => {
      document.getElementById('modal-currency').classList.add('hidden');
    });

    document.getElementById('cur-ma').addEventListener('input', e => {
      e.target.value = e.target.value.toUpperCase();
    });

    document.getElementById('form-currency').addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = document.getElementById('form-currency-error');
      errEl.classList.add('hidden');
      const btn = document.getElementById('btn-save-currency');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu…';

      const payload = {
        ma_nt:     document.getElementById('cur-ma').value.trim().toUpperCase(),
        ten_nt:    document.getElementById('cur-ten').value.trim(),
        ky_hieu:   document.getElementById('cur-ky').value.trim(),
        so_chu_so: parseInt(document.getElementById('cur-cs').value),
        status:    document.getElementById('cur-status').value
      };

      try {
        let res;
        if (editingCurrencyMa) {
          res = await apiCall(`/api/v1/currencies/${editingCurrencyMa}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } else {
          res = await apiCall('/api/v1/currencies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }

        if (!res.success) throw new Error(res.error?.message || 'Lỗi không xác định');
        document.getElementById('modal-currency').classList.add('hidden');
        await loadCurrenciesData();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu';
      }
    });

    // ── Delete currency ──
    async function deleteCurrencyRow(ma) {
      if (!confirm(`Xóa loại tiền '${ma}'? Hành động này không thể hoàn tác.`)) return;
      try {
        const res = await apiCall(`/api/v1/currencies/${ma}`, { method: 'DELETE' });
        if (!res.success) throw new Error(res.error?.message);
        await loadCurrenciesData();
      } catch (e) {
        alert('Lỗi: ' + e.message);
      }
    }

    // ── Load exchange rates ──
    async function loadRatesData() {
      const wrapper = document.getElementById('rates-table-wrapper');
      wrapper.innerHTML = '<div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải…</div>';

      const maNt = document.getElementById('rate-filter-currency')?.value || '';
      const from = document.getElementById('rate-filter-from')?.value || '';
      const to   = document.getElementById('rate-filter-to')?.value || '';

      let qs = `page=${ratePage}&limit=${rateLimit}`;
      if (maNt) qs += `&ma_nt=${maNt}`;
      if (from) qs += `&from=${from}`;
      if (to)   qs += `&to=${to}`;

      try {
        const res = await apiCall(`/api/v1/exchange-rates?${qs}`);
        if (!res.success) throw new Error(res.error?.message);
        const { items, total } = res.data;

        if (items.length === 0) {
          wrapper.innerHTML = '<div class="empty-state"><i class="fa-solid fa-chart-line"></i><p>Không có dữ liệu tỷ giá.</p></div>';
          document.getElementById('rates-pagination').innerHTML = '';
          return;
        }

        wrapper.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Ngày hiệu lực</th>
                <th>Loại tiền</th>
                <th style="text-align:right;">Tỷ giá mua</th>
                <th style="text-align:right;">Tỷ giá bán</th>
                <th style="text-align:right;">Tỷ giá CK</th>
                <th>Ghi chú</th>
                <th>Người nhập</th>
                <th style="text-align:center;width:80px;">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(r => `
                <tr>
                  <td><strong>${fmtDate(r.ngay_hl)}</strong></td>
                  <td>
                    <span class="currency-badge">${r.ky_hieu || ''} ${r.ma_nt}</span>
                    <small style="color:var(--text-muted);margin-left:4px;">${r.ten_nt}</small>
                  </td>
                  <td style="text-align:right;color:var(--success);">${fmtRate(r.ty_gia_mua)}</td>
                  <td style="text-align:right;color:var(--danger);">${fmtRate(r.ty_gia_ban)}</td>
                  <td style="text-align:right;font-weight:600;color:var(--primary);">${fmtRate(r.ty_gia_ck)}</td>
                  <td style="text-align:center;">
                    <div class="action-btns">
                      <button class="btn-icon btn-edit" title="Sửa" data-id="${r.id}" data-ma="${r.ma_nt}" data-ngay="${r.ngay_hl?.slice(0,10)}" data-mua="${r.ty_gia_mua}" data-ban="${r.ty_gia_ban}" data-ck="${r.ty_gia_ck}" data-note="${r.ghi_chu || ''}">
                        <i class="fa-solid fa-pen-to-square"></i>
                      </button>
                      <button class="btn-icon btn-delete" title="Xóa" data-id="${r.id}">
                        <i class="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;

        // Pagination
        const totalPages = Math.ceil(total / rateLimit);
        const pag = document.getElementById('rates-pagination');
        pag.innerHTML = totalPages <= 1 ? '' : `
          <button class="btn btn-secondary btn-sm" ${ratePage <= 1 ? 'disabled' : ''} id="rate-prev">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          <span style="font-size:13px;color:var(--text-muted);">Trang ${ratePage} / ${totalPages} (${total} bản ghi)</span>
          <button class="btn btn-secondary btn-sm" ${ratePage >= totalPages ? 'disabled' : ''} id="rate-next">
            <i class="fa-solid fa-chevron-right"></i>
          </button>
        `;
        pag.querySelector('#rate-prev')?.addEventListener('click', () => { ratePage--; loadRatesData(); });
        pag.querySelector('#rate-next')?.addEventListener('click', () => { ratePage++; loadRatesData(); });

        // Edit / delete
        wrapper.querySelectorAll('.btn-edit').forEach(btn => {
          btn.addEventListener('click', () => {
            const d = btn.dataset;
            openRateModal(d.id, d.ma, d.ngay, d.mua, d.ban, d.ck, d.note);
          });
        });
        wrapper.querySelectorAll('.btn-delete').forEach(btn => {
          btn.addEventListener('click', () => deleteRateRow(btn.dataset.id));
        });
      } catch (e) {
        wrapper.innerHTML = `<div class="error-state"><i class="fa-solid fa-circle-exclamation"></i><p>${e.message}</p></div>`;
      }
    }

    // ── Rate filter ──
    document.getElementById('btn-rate-search').addEventListener('click', () => {
      ratePage = 1;
      loadRatesData();
    });

    // ── Rate modal ──
    function openRateModal(id = null, ma = '', ngay = '', mua = '', ban = '', ck = '', note = '') {
      editingRateId = id;
      const modal = document.getElementById('modal-rate');
      const title = document.getElementById('modal-rate-title');
      const errEl = document.getElementById('form-rate-error');
      errEl.classList.add('hidden');

      if (id) {
        title.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Sửa tỷ giá ${ma}`;
        document.getElementById('rate-ma').value = ma;
        document.getElementById('rate-ma').disabled = true;
        document.getElementById('rate-ngay').value = ngay;
        document.getElementById('rate-ngay').disabled = true;
        document.getElementById('rate-mua').value = mua;
        document.getElementById('rate-ban').value = ban;
        document.getElementById('rate-ck').value = ck;
        document.getElementById('rate-note').value = note;
      } else {
        title.innerHTML = `<i class="fa-solid fa-plus"></i> Nhập tỷ giá mới`;
        document.getElementById('rate-ma').value = '';
        document.getElementById('rate-ma').disabled = false;
        document.getElementById('rate-ngay').value = new Date().toISOString().slice(0, 10);
        document.getElementById('rate-ngay').disabled = false;
        document.getElementById('rate-mua').value = '';
        document.getElementById('rate-ban').value = '';
        document.getElementById('rate-ck').value = '';
        document.getElementById('rate-note').value = '';
      }
      modal.classList.remove('hidden');
    }

    document.getElementById('btn-add-rate').addEventListener('click', () => openRateModal());
    document.getElementById('btn-close-rate-modal').addEventListener('click', () => {
      document.getElementById('modal-rate').classList.add('hidden');
    });
    document.getElementById('btn-cancel-rate-modal').addEventListener('click', () => {
      document.getElementById('modal-rate').classList.add('hidden');
    });

    // Auto-fill mua/ban when CK changes (only if empty)
    document.getElementById('rate-ck').addEventListener('input', e => {
      const v = e.target.value;
      const mua = document.getElementById('rate-mua');
      const ban = document.getElementById('rate-ban');
      if (!mua.value) mua.value = v;
      if (!ban.value) ban.value = v;
    });

    document.getElementById('form-rate').addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = document.getElementById('form-rate-error');
      errEl.classList.add('hidden');
      const btn = document.getElementById('btn-save-rate');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu…';

      const payload = {
        ma_nt:      document.getElementById('rate-ma').value,
        ngay_hl:    document.getElementById('rate-ngay').value,
        ty_gia_mua: document.getElementById('rate-mua').value,
        ty_gia_ban: document.getElementById('rate-ban').value,
        ty_gia_ck:  document.getElementById('rate-ck').value,
        ghi_chu:    document.getElementById('rate-note').value
      };

      try {
        let res;
        if (editingRateId) {
          res = await apiCall(`/api/v1/exchange-rates/${editingRateId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } else {
          res = await apiCall('/api/v1/exchange-rates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }
        if (!res.success) throw new Error(res.error?.message || 'Lỗi không xác định');
        document.getElementById('modal-rate').classList.add('hidden');
        await loadRatesData();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu';
      }
    });

    async function deleteRateRow(id) {
      if (!confirm('Xóa bản ghi tỷ giá này?')) return;
      try {
        const res = await apiCall(`/api/v1/exchange-rates/${id}`, { method: 'DELETE' });
        if (!res.success) throw new Error(res.error?.message);
        await loadRatesData();
      } catch (e) {
        alert('Lỗi: ' + e.message);
      }
    }

    // ── Click outside modal to close ──
    document.getElementById('modal-currency').addEventListener('click', e => {
      if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
    });
    document.getElementById('modal-rate').addEventListener('click', e => {
      if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
    });

    // ── Initial load ──
    await loadCurrenciesData();
  }

  // ============================================================
  //  FX REVALUE — Đánh giá lại ngoại tệ (fx-revalue)
  //  Tra cứu tỷ giá hiệu lực hiện hành cho mọi ngoại tệ
  // ============================================================

  async function loadFxRateView() {
    const today = new Date().toISOString().slice(0, 10);
    tabContent.innerHTML = `
      <div class="fx-page">
        <div class="fx-lookup-bar">
          <div class="fx-lookup-label">
            <i class="fa-solid fa-calendar-day"></i> Tra tỷ giá hiệu lực tại ngày:
          </div>
          <input type="date" id="fx-date-picker" class="form-control" value="${today}" style="width:180px;">
          <button class="btn btn-primary" id="btn-fx-lookup">
            <i class="fa-solid fa-magnifying-glass"></i> Tra cứu
          </button>
          <button class="btn btn-secondary" id="btn-goto-setup">
            <i class="fa-solid fa-gear"></i> Quản lý tỷ giá
          </button>
        </div>

        <div class="fx-summary-grid" id="fx-card-grid">
          <div class="loading-spinner" style="grid-column:1/-1;">
            <i class="fa-solid fa-spinner fa-spin"></i> Đang tải…
          </div>
        </div>

        <div id="fx-note" style="text-align:center;font-size:12px;color:var(--text-muted);margin-top:8px;"></div>
      </div>
    `;

    document.getElementById('btn-goto-setup').addEventListener('click', () => {
      MenuManager.setActive('setup-currency', 'Loại tiền & Tỷ giá');
    });

    async function loadFxCards(date) {
      const grid = document.getElementById('fx-card-grid');
      const noteEl = document.getElementById('fx-note');
      grid.innerHTML = '<div class="loading-spinner" style="grid-column:1/-1;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải…</div>';

      try {
        const res = await apiCall(`/api/v1/exchange-rates/current?date=${date}`);
        if (!res.success) throw new Error(res.error?.message);
        const rates = res.data;

        if (rates.length === 0) {
          grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
            <i class="fa-solid fa-triangle-exclamation"></i>
            <p>Không tìm thấy tỷ giá hiệu lực tại ngày <strong>${date}</strong>.</p>
            <p style="font-size:12px;">Hãy vào <em>Thiết lập → Loại tiền & Tỷ giá</em> để nhập tỷ giá.</p>
          </div>`;
          noteEl.textContent = '';
          return;
        }

        const fmtRate = v => parseFloat(v).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 6 });
        const fmtDateShort = d => d ? new Date(d).toLocaleDateString('vi-VN') : '—';

        grid.innerHTML = rates.map(r => `
          <div class="fx-card">
            <div class="fx-card-header">
              <span class="fx-symbol">${r.ky_hieu || ''}</span>
              <div>
                <div class="fx-code">${r.ma_nt}</div>
                <div class="fx-name">${r.ten_nt}</div>
              </div>
            </div>
            <div class="fx-card-body">
              <div class="fx-rate-row">
                <span class="fx-rate-label"><i class="fa-solid fa-arrow-down fx-buy-icon"></i> Mua vào</span>
                <span class="fx-rate-val fx-buy">${fmtRate(r.ty_gia_mua)}</span>
              </div>
              <div class="fx-rate-row">
                <span class="fx-rate-label"><i class="fa-solid fa-right-left fx-ck-icon"></i> Chuyển khoản</span>
                <span class="fx-rate-val fx-ck">${fmtRate(r.ty_gia_ck)}</span>
              </div>
              <div class="fx-rate-row">
                <span class="fx-rate-label"><i class="fa-solid fa-arrow-up fx-sell-icon"></i> Bán ra</span>
                <span class="fx-rate-val fx-sell">${fmtRate(r.ty_gia_ban)}</span>
              </div>
            </div>
            <div class="fx-card-footer">Hiệu lực: ${fmtDateShort(r.ngay_hl)}</div>
          </div>
        `).join('');

        noteEl.textContent = `Tỷ giá hiệu lực gần nhất tại ngày ${date} — ${rates.length} loại tiền`;
      } catch (e) {
        grid.innerHTML = `<div class="error-state" style="grid-column:1/-1;"><i class="fa-solid fa-circle-exclamation"></i><p>${e.message}</p></div>`;
      }
    }

    document.getElementById('btn-fx-lookup').addEventListener('click', () => {
      const d = document.getElementById('fx-date-picker').value;
      if (d) loadFxCards(d);
    });

    await loadFxCards(today);

    // ── Thêm tab Đánh giá lại ngoại tệ vào giao diện hiện có ──────────────
    // Inject tab bar và panel 2 vào ngay sau .fx-lookup-bar
    const fxPage = tabContent.querySelector('.fx-page');
    if (fxPage) {
      // Thêm tab bar vào đầu
      const tabBar = document.createElement('div');
      tabBar.className = 'currency-tabs';
      tabBar.style.marginBottom = '16px';
      tabBar.innerHTML = `
        <button class="cur-tab active" data-fxtab="lookup">
          <i class="fa-solid fa-magnifying-glass"></i> Tra cứu tỷ giá
        </button>
        <button class="cur-tab" data-fxtab="revalue">
          <i class="fa-solid fa-scale-balanced"></i> Đánh giá lại ngoại tệ
        </button>`;
      fxPage.insertBefore(tabBar, fxPage.firstChild);

      // Bọc nội dung hiện tại vào panel 1
      const panel1 = document.createElement('div');
      panel1.id = 'fxpanel-lookup';
      const existingChildren = [...fxPage.children].slice(1); // bỏ tab bar
      existingChildren.forEach(c => panel1.appendChild(c));
      fxPage.appendChild(panel1);

      // Thêm panel 2
      const curYear2 = new Date().getFullYear();
      const panel2 = document.createElement('div');
      panel2.id = 'fxpanel-revalue';
      panel2.style.display = 'none';
      panel2.innerHTML = `
        <div class="glass-card data-table-container">
          <div class="search-container" style="flex-wrap:wrap;gap:12px;">
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px;margin-bottom:4px;">Từ ngày</label>
              <input type="date" id="fxrv-from" class="form-control" value="${curYear2}-01-01" style="width:160px;">
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px;margin-bottom:4px;">Ngày đánh giá lại</label>
              <input type="date" id="fxrv-to" class="form-control" value="${today}" style="width:160px;">
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label style="font-size:12px;margin-bottom:4px;">Loại tiền</label>
              <select id="fxrv-currency" class="form-control" style="width:130px;">
                <option value="">Tất cả</option>
                <option value="USD">USD</option><option value="EUR">EUR</option>
                <option value="JPY">JPY</option><option value="CNY">CNY</option>
                <option value="GBP">GBP</option><option value="HKD">HKD</option>
                <option value="SGD">SGD</option><option value="AUD">AUD</option><option value="KRW">KRW</option>
              </select>
            </div>
            <button id="btn-fxrv-compute" class="btn btn-primary" style="margin-top:18px;">
              <i class="fa-solid fa-calculator"></i> Tính chênh lệch
            </button>
          </div>
          <div id="fxrv-result" style="margin-top:16px;">
            <p style="text-align:center;padding:32px;" class="text-muted">
              <i class="fa-solid fa-circle-info"></i>
              Chọn kỳ và nhấn <strong>Tính chênh lệch</strong> để xem kết quả đánh giá lại tỷ giá
            </p>
          </div>
        </div>`;
      fxPage.appendChild(panel2);

      // Tab switching
      tabBar.querySelectorAll('[data-fxtab]').forEach(btn => {
        btn.addEventListener('click', () => {
          tabBar.querySelectorAll('[data-fxtab]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const t = btn.dataset.fxtab;
          panel1.style.display = t === 'lookup'  ? '' : 'none';
          panel2.style.display = t === 'revalue' ? '' : 'none';
        });
      });

      // Nút Tính chênh lệch
      document.getElementById('btn-fxrv-compute').addEventListener('click', async () => {
        const fromDate = document.getElementById('fxrv-from').value;
        const toDate2  = document.getElementById('fxrv-to').value;
        const maNt2    = document.getElementById('fxrv-currency').value;
        const resultEl = document.getElementById('fxrv-result');
        if (!toDate2) { showToast('Vui lòng chọn ngày đánh giá.', 'error'); return; }

        resultEl.innerHTML = `<div style="text-align:center;padding:32px;" class="text-muted">
          <i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);margin-bottom:10px;"></i><p>Đang tính toán...</p>
        </div>`;

        try {
          const qs  = `toDate=${toDate2}&fromDate=${fromDate}${maNt2 ? '&ma_nt='+encodeURIComponent(maNt2) : ''}`;
          const res = await apiCall(`/api/v1/reports/fx-revalue?${qs}`);
          const { lines, summary } = res.data;

          if (!lines || !lines.length) {
            resultEl.innerHTML = `<div class="alert" style="border:1px solid #6366f1;border-radius:8px;padding:16px;text-align:center;">
              <i class="fa-solid fa-circle-info" style="color:#6366f1;"></i>
              Không có số dư ngoại tệ nào cần đánh giá lại${maNt2 ? ' cho ' + maNt2 : ''}.
            </div>`;
            return;
          }

          const fmt = v => Math.round(v).toLocaleString('vi-VN');
          const byNt = {};
          lines.forEach(l => {
            if (!byNt[l.ma_nt]) byNt[l.ma_nt] = { ten: l.ten_nt, items: [], lai: 0, lo: 0 };
            byNt[l.ma_nt].items.push(l);
            if (l.chenh_lech > 0) byNt[l.ma_nt].lai += l.chenh_lech;
            else                   byNt[l.ma_nt].lo  += l.chenh_lech;
          });

          let rows = '';
          for (const [nt, grp] of Object.entries(byNt)) {
            rows += `<tr style="background:rgba(99,102,241,0.08);font-weight:700;">
              <td colspan="3"><i class="fa-solid fa-coins" style="color:#818cf8;margin-right:6px;"></i>${nt} — ${grp.ten}</td>
              <td class="text-right" style="color:#22c55e;">${grp.lai > 0 ? '+'+fmt(grp.lai) : '—'}</td>
              <td class="text-right" style="color:#ef4444;">${grp.lo < 0 ? '('+fmt(Math.abs(grp.lo))+')' : '—'}</td>
              <td colspan="3"></td>
            </tr>`;
            grp.items.forEach(l => {
              const isLai = l.chenh_lech > 0;
              rows += `<tr>
                <td style="padding-left:24px;"><code>${l.tk}</code></td>
                <td class="text-right">${l.sodu_nt.toLocaleString('vi-VN',{maximumFractionDigits:2})}</td>
                <td class="text-right">${fmt(l.sodu_vnd_so_sach)}</td>
                <td class="text-right" style="color:${isLai?'#22c55e':''};">${isLai?'+'+fmt(l.chenh_lech):'—'}</td>
                <td class="text-right" style="color:${!isLai?'#ef4444':''};">${!isLai?'('+fmt(Math.abs(l.chenh_lech))+')':'—'}</td>
                <td class="text-right" style="font-size:11px;">${l.ty_gia_danh_gia.toLocaleString('vi-VN')}</td>
                <td style="font-size:11px;text-align:center;"><code>${l.dk_no}</code>/<code>${l.dk_co}</code></td>
                <td class="text-right" style="font-size:11px;">${fmt(l.so_tien_dk)}</td>
              </tr>`;
            });
          }

          const net  = summary.chenh_lech_thuan;
          const netC = net >= 0 ? '#22c55e' : '#ef4444';
          const netL = net >= 0 ? `+${fmt(net)} VND (Lãi thuần)` : `(${fmt(Math.abs(net))}) VND (Lỗ thuần)`;

          resultEl.innerHTML = `<div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
              <div class="glass-card" style="flex:1;min-width:130px;padding:16px;text-align:center;">
                <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">Số TK đánh giá</div>
                <div style="font-size:24px;font-weight:700;color:#818cf8;">${summary.so_dong}</div>
              </div>
              <div class="glass-card" style="flex:1;min-width:130px;padding:16px;text-align:center;">
                <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">Lãi tỷ giá</div>
                <div style="font-size:16px;font-weight:700;color:#22c55e;">+${fmt(summary.tong_lai)}</div>
                <div style="font-size:10px;color:var(--text-muted);">Nợ TK / Có 5157</div>
              </div>
              <div class="glass-card" style="flex:1;min-width:130px;padding:16px;text-align:center;">
                <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">Lỗ tỷ giá</div>
                <div style="font-size:16px;font-weight:700;color:#ef4444;">(${fmt(summary.tong_lo)})</div>
                <div style="font-size:10px;color:var(--text-muted);">Nợ 6357 / Có TK</div>
              </div>
              <div class="glass-card" style="flex:1;min-width:130px;padding:16px;text-align:center;">
                <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">Chênh lệch thuần</div>
                <div style="font-size:13px;font-weight:700;color:${netC};">${netL}</div>
              </div>
            </div>
            <p class="text-muted" style="font-size:12px;text-align:center;margin-bottom:12px;">
              Đánh giá tại <strong>${new Date(toDate2+'T00:00:00').toLocaleDateString('vi-VN')}</strong>
              &nbsp;|&nbsp; Kỳ từ ${new Date(fromDate+'T00:00:00').toLocaleDateString('vi-VN')}
              &nbsp;|&nbsp; Lãi → Nợ TK/Có <strong>5157</strong> &nbsp;·&nbsp; Lỗ → Nợ <strong>6357</strong>/Có TK
            </p>
            <table class="data-table" style="font-size:12px;">
              <thead><tr>
                <th>Tài khoản</th><th class="text-right">Số dư NT</th><th class="text-right">Số dư VND (sổ)</th>
                <th class="text-right" style="color:#22c55e;">Lãi TG</th>
                <th class="text-right" style="color:#ef4444;">Lỗ TG</th>
                <th class="text-right">Tỷ giá ĐG</th>
                <th style="text-align:center;">Định khoản</th>
                <th class="text-right">Số tiền</th>
              </tr></thead>
              <tbody>${rows}</tbody>
              <tfoot><tr style="font-weight:700;background:rgba(99,102,241,0.1);">
                <td colspan="3">Tổng cộng (${summary.so_dong} dòng)</td>
                <td class="text-right" style="color:#22c55e;">${summary.tong_lai > 0 ? '+'+fmt(summary.tong_lai) : '—'}</td>
                <td class="text-right" style="color:#ef4444;">${summary.tong_lo  > 0 ? '('+fmt(summary.tong_lo)+')' : '—'}</td>
                <td colspan="3" class="text-right" style="color:${netC};">${netL}</td>
              </tr></tfoot>
            </table>
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
              <button id="btn-fxrv-unpost" class="btn btn-unpost"><i class="fa-solid fa-reply"></i> Hủy ghi sổ</button>
              <button id="btn-fxrv-post" class="btn btn-primary"><i class="fa-solid fa-book"></i> Ghi sổ đánh giá lại</button>
            </div>
            <div class="alert" style="margin-top:12px;border:1px solid rgba(250,204,21,0.3);border-radius:8px;padding:12px;font-size:12px;">
              <i class="fa-solid fa-circle-info" style="color:#fbbf24;"></i>
              Bấm <strong>Ghi sổ đánh giá lại</strong> để tự động sinh bút toán qua Posting Engine theo đúng
              định khoản đề xuất ở trên (không cần lập PK1 thủ công). Có thể <strong>Hủy ghi sổ</strong> nếu
              cần điều chỉnh lại số liệu trước khi khóa kỳ.
            </div>
          </div>`;

          document.getElementById('btn-fxrv-post').addEventListener('click', async () => {
            if (!confirm(`Ghi sổ đánh giá lại ngoại tệ đến ngày ${toDate2}?`)) return;
            try {
              const r = await apiCall('/api/v1/reports/fx-revalue/post', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ toDate: toDate2, fromDate }),
              });
              showToast(`✅ ${r.data.message}`, 'success');
            } catch (err) { showToast(`❌ ${err.message}`, 'error'); }
          });
          document.getElementById('btn-fxrv-unpost').addEventListener('click', async () => {
            if (!confirm(`Hủy ghi sổ đánh giá lại ngoại tệ đến ngày ${toDate2}?`)) return;
            try {
              const r = await apiCall('/api/v1/reports/fx-revalue/unpost', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ toDate: toDate2 }),
              });
              showToast(`✅ ${r.data.message}`, 'success');
            } catch (err) { showToast(`❌ ${err.message}`, 'error'); }
          });
        } catch (err) {
          resultEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
        }
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  BANK ACCOUNTS — Danh mục tài khoản ngân hàng (BANK-MASTER)
  // ═══════════════════════════════════════════════════════════════════════════

  async function loadBankAccountsView() {
    tabContent.innerHTML = '<div style="text-align:center;padding:40px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i><p style="margin-top:8px;color:var(--text-muted);">Đang tải danh mục...</p></div>';

    try {
      const res = await apiCall('/api/v1/bank-accounts');
      const items = res.data.items;

      const rows = items.length ? items.map(b => {
        const bal = b.ledger_balance || 0;
        const limitCell = b.credit_limit === null
          ? '<span class="text-muted">—</span>'
          : formatVND(b.credit_limit);
        const overLimit = b.credit_limit !== null && bal < 0 && Math.abs(bal) > b.credit_limit;
        const balColor = bal < 0 ? (overLimit ? '#ef4444' : 'var(--warning)') : 'var(--text-main)';
        const statusBadge = b.status === '1'
          ? '<span class="status-badge status-posted"><i class="fa-solid fa-circle-check"></i> Hoạt động</span>'
          : '<span class="status-badge status-draft"><i class="fa-solid fa-lock"></i> Đã khóa</span>';
        return `
          <tr>
            <td><strong>${b.bank_name}</strong>${b.bank_branch ? `<br><span class="text-muted" style="font-size:11px;">${b.bank_branch}</span>` : ''}</td>
            <td><code>${b.account_no}</code></td>
            <td>${(b.ma_nt || '').trim()}</td>
            <td><code>${(b.tk || '').trim()}</code></td>
            <td>${(b.ma_dvcs || '').trim()}</td>
            <td style="text-align:right;">${limitCell}</td>
            <td style="text-align:right;font-weight:600;color:${balColor};">${formatVND(bal)}${overLimit ? ' <i class="fa-solid fa-triangle-exclamation" title="Vượt hạn mức!"></i>' : ''}</td>
            <td>${statusBadge}</td>
            <td>
              <div class="action-buttons">
                <button class="btn-action btn-ba-edit" data-id="${b.id}"><i class="fa-solid fa-pen-to-square"></i> Sửa</button>
                <button class="btn-action ${b.status === '1' ? 'btn-delete' : 'btn-post'} btn-ba-status" data-id="${b.id}" data-status="${b.status === '1' ? '0' : '1'}">
                  <i class="fa-solid ${b.status === '1' ? 'fa-lock' : 'fa-lock-open'}"></i> ${b.status === '1' ? 'Khóa' : 'Mở'}
                </button>
              </div>
            </td>
          </tr>`;
      }).join('') : '<tr><td colspan="9" style="text-align:center;" class="text-muted">Chưa có tài khoản ngân hàng nào — bấm "Thêm tài khoản" để tạo</td></tr>';

      tabContent.innerHTML = `
        <div class="glass-card data-table-container">
          <div class="search-container" style="justify-content:flex-end;">
            <button id="btn-ba-create" class="btn btn-primary"><i class="fa-solid fa-plus"></i> Thêm tài khoản</button>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Ngân hàng</th><th>Số tài khoản</th><th>Loại tiền</th><th>TK kế toán</th>
                <th>Đơn vị</th><th style="text-align:right;">Hạn mức</th><th style="text-align:right;">Số dư sổ cái</th>
                <th>Trạng thái</th><th>Thao tác</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;

      document.getElementById('btn-ba-create').addEventListener('click', () => openBankAccountModal());
      document.querySelectorAll('.btn-ba-edit').forEach(btn => {
        const item = items.find(i => String(i.id) === btn.dataset.id);
        btn.addEventListener('click', () => openBankAccountModal(item));
      });
      document.querySelectorAll('.btn-ba-status').forEach(btn => {
        btn.addEventListener('click', async () => {
          const action = btn.dataset.status === '0' ? 'khóa' : 'mở';
          if (!confirm(`Bạn có chắc muốn ${action} tài khoản ngân hàng này?`)) return;
          try {
            const r = await apiCall(`/api/v1/bank-accounts/${btn.dataset.id}/status`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: btn.dataset.status }),
            });
            showToast(`✅ ${r.data.message}`, 'success');
            loadBankAccountsView();
          } catch (err) { showToast(`❌ ${err.message}`, 'error'); }
        });
      });
    } catch (err) {
      tabContent.innerHTML = `<div class="alert alert-danger"><strong>Lỗi tải dữ liệu:</strong> ${err.message}</div>`;
    }
  }

  async function openBankAccountModal(item = null) {
    const isEdit = item !== null;
    openModal('Đang khởi tạo...', '<div style="text-align:center;padding:20px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i></div>');

    try {
      const [acctsRes, curRes, branchRes] = await Promise.all([
        apiCall('/api/v1/accounts'),
        apiCall('/api/v1/exchange-rates/current'),
        apiCall('/api/v1/branches'),
      ]);
      // TK chi tiết nhóm 112 (không có TK con)
      const all = acctsRes.data;
      const tk112 = all.filter(a => a.tk.trim().startsWith('112') &&
        !all.some(o => o.tk.trim() !== a.tk.trim() && o.tk.trim().startsWith(a.tk.trim())));
      // Tỷ giá hiện hành trả về các ngoại tệ (không gồm đồng cơ sở VND)
      const foreignCurrencies = (Array.isArray(curRes.data) ? curRes.data : [])
        .map(c => (c.ma_nt || '').toString().trim()).filter(Boolean);
      const currencies = ['VND', ...foreignCurrencies.filter(c => c !== 'VND')];
      const curOpts = currencies
        .map(c => `<option value="${c}" ${isEdit && (item.ma_nt || '').trim() === c ? 'selected' : ''}>${c}</option>`).join('');
      const branches = branchRes.data;

      const inputStyle = 'width:100%;padding:10px;background:rgba(255,255,255,0.03);border:1px solid var(--border-color);color:var(--text-main);border-radius:var(--radius-sm);outline:none;';
      const html = `
        <form id="bank-account-form">
          <div class="form-row">
            <div class="form-group">
              <label>Tên ngân hàng *</label>
              <input type="text" id="ba-bank" style="${inputStyle}" value="${isEdit ? item.bank_name : ''}" required>
            </div>
            <div class="form-group">
              <label>Chi nhánh</label>
              <input type="text" id="ba-branch" style="${inputStyle}" value="${isEdit ? (item.bank_branch || '') : ''}">
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Số tài khoản *</label>
              <input type="text" id="ba-no" style="${inputStyle}" value="${isEdit ? item.account_no : ''}" required>
            </div>
            <div class="form-group">
              <label>Loại tiền</label>
              <select id="ba-nt" style="${inputStyle}">${curOpts}</select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Tài khoản kế toán (112x chi tiết) *</label>
              <select id="ba-tk" style="${inputStyle}">
                <option value="">-- Chọn TK 112x --</option>
                ${tk112.map(a => `<option value="${a.tk.trim()}" ${isEdit && (item.tk || '').trim() === a.tk.trim() ? 'selected' : ''}>${a.tk.trim()} — ${a.ten_tk}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Đơn vị</label>
              <select id="ba-dvcs" style="${inputStyle}">
                ${branches.map(b => `<option value="${b.ma_dvcs}" ${isEdit && (item.ma_dvcs || 'CTY').trim() === b.ma_dvcs ? 'selected' : ''}>${b.ma_dvcs} — ${b.ten_dvcs}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Hạn mức tín dụng / thấu chi (để trống nếu không theo dõi)</label>
              <input type="number" id="ba-limit" style="${inputStyle}" min="0" step="1000000" value="${isEdit && item.credit_limit !== null ? item.credit_limit : ''}">
            </div>
            <div class="form-group">
              <label>Ghi chú</label>
              <input type="text" id="ba-note" style="${inputStyle}" value="${isEdit ? (item.note || '') : ''}">
            </div>
          </div>
          <div id="ba-form-error" class="alert alert-danger hidden" style="margin-top:12px;"></div>
          <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:20px;border-top:1px solid var(--border-color);padding-top:16px;">
            <button type="button" class="btn btn-action" id="ba-cancel">Hủy</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> ${isEdit ? 'Cập nhật' : 'Tạo tài khoản'}</button>
          </div>
        </form>`;

      openModal(isEdit ? 'Sửa tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng', html);
      enhanceSelectSearch(document.getElementById('ba-tk'), 'Gõ số hiệu hoặc tên TK 112x...');
      document.getElementById('ba-cancel').addEventListener('click', closeModal);

      document.getElementById('bank-account-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('ba-form-error');
        errEl.classList.add('hidden');
        const limitVal = document.getElementById('ba-limit').value;
        const payload = {
          bank_name:   document.getElementById('ba-bank').value.trim(),
          bank_branch: document.getElementById('ba-branch').value.trim() || null,
          account_no:  document.getElementById('ba-no').value.trim(),
          ma_nt:       document.getElementById('ba-nt').value,
          tk:          document.getElementById('ba-tk').value,
          ma_dvcs:     document.getElementById('ba-dvcs').value,
          credit_limit: limitVal === '' ? null : parseFloat(limitVal),
          note:        document.getElementById('ba-note').value.trim() || null,
        };
        if (!payload.tk) {
          errEl.innerText = 'Bắt buộc phải chọn tài khoản kế toán 112x!';
          errEl.classList.remove('hidden');
          return;
        }
        try {
          const r = await apiCall(isEdit ? `/api/v1/bank-accounts/${item.id}` : '/api/v1/bank-accounts', {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          showToast(`✅ ${r.data.message}`, 'success');
          closeModal();
          loadBankAccountsView();
        } catch (err) {
          errEl.innerText = err.message;
          errEl.classList.remove('hidden');
        }
      });
    } catch (err) {
      openModal('Lỗi', `<div class="alert alert-danger">${err.message}</div>`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  UNC — Ủy nhiệm chi (BANK-UNC)
  // ═══════════════════════════════════════════════════════════════════════════

  const UNC_STATUS = {
    draft:     { label: 'Nháp',           cls: 'status-draft' },
    pending:   { label: 'Chờ duyệt',      cls: 'status-draft' },
    approved:  { label: 'Đã duyệt',       cls: 'status-posted' },
    sent:      { label: 'Đã gửi NH',      cls: 'status-posted' },
    paid:      { label: 'Đã thanh toán',  cls: 'status-posted' },
    posted:    { label: 'Đã ghi sổ',      cls: 'status-posted' },
    cancelled: { label: 'Đã hủy',         cls: 'status-draft' },
  };
  let uncFilterStatus = '';

  async function loadUncView(page = 1) {
    tabContent.innerHTML = '<div style="text-align:center;padding:40px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i><p style="margin-top:8px;color:var(--text-muted);">Đang tải danh sách UNC...</p></div>';
    try {
      const q = uncFilterStatus ? `&status=${uncFilterStatus}` : '';
      const res = await apiCall(`/api/v1/unc?page=${page}&limit=15${q}`);
      const { items, total, limit } = res.data;
      const totalPages = Math.ceil(total / limit) || 1;

      const filterTabs = ['', 'draft', 'pending', 'approved', 'sent', 'paid', 'posted', 'cancelled'].map(s => `
        <button class="btn ${uncFilterStatus === s ? 'btn-primary' : 'btn-action'} unc-filter" data-st="${s}" style="padding:5px 12px;font-size:12px;">
          ${s === '' ? 'Tất cả' : UNC_STATUS[s].label}
        </button>`).join('');

      const rows = items.length ? items.map(u => {
        const st = UNC_STATUS[u.status] || { label: u.status, cls: 'status-draft' };
        const actions = [];
        actions.push(`<button class="btn-action unc-view" data-id="${u.id}"><i class="fa-solid fa-eye"></i></button>`);
        actions.push(`<button class="btn-action unc-print" data-id="${u.id}" title="In UNC"><i class="fa-solid fa-print"></i></button>`);
        if (u.status === 'draft') {
          actions.push(`<button class="btn-action unc-edit" data-id="${u.id}"><i class="fa-solid fa-pen-to-square"></i> Sửa</button>`);
          actions.push(`<button class="btn-action btn-post unc-act" data-id="${u.id}" data-act="submit" data-txt="gửi duyệt"><i class="fa-solid fa-paper-plane"></i> Gửi duyệt</button>`);
          actions.push(`<button class="btn-action btn-delete unc-del" data-id="${u.id}"><i class="fa-solid fa-trash"></i></button>`);
        } else if (u.status === 'pending') {
          actions.push(`<button class="btn-action btn-post unc-act" data-id="${u.id}" data-act="approve" data-txt="duyệt"><i class="fa-solid fa-check"></i> Duyệt</button>`);
          actions.push(`<button class="btn-action btn-delete unc-act" data-id="${u.id}" data-act="cancel" data-txt="hủy"><i class="fa-solid fa-ban"></i></button>`);
        } else if (u.status === 'approved') {
          actions.push(`<button class="btn-action btn-post unc-act" data-id="${u.id}" data-act="send" data-txt="đánh dấu đã gửi ngân hàng"><i class="fa-solid fa-building-columns"></i> Gửi NH</button>`);
          actions.push(`<button class="btn-action btn-delete unc-act" data-id="${u.id}" data-act="cancel" data-txt="hủy"><i class="fa-solid fa-ban"></i></button>`);
        } else if (u.status === 'sent') {
          actions.push(`<button class="btn-action btn-post unc-act" data-id="${u.id}" data-act="paid" data-txt="xác nhận ngân hàng đã thanh toán"><i class="fa-solid fa-money-check"></i> Đã TT</button>`);
          actions.push(`<button class="btn-action btn-delete unc-act" data-id="${u.id}" data-act="cancel" data-txt="hủy"><i class="fa-solid fa-ban"></i></button>`);
        } else if (u.status === 'paid') {
          actions.push(`<button class="btn-action btn-post unc-act" data-id="${u.id}" data-act="post" data-txt="ghi sổ"><i class="fa-solid fa-book"></i> Ghi sổ</button>`);
        } else if (u.status === 'posted') {
          actions.push(`<button class="btn-action btn-unpost unc-act" data-id="${u.id}" data-act="unpost" data-txt="hủy ghi sổ"><i class="fa-solid fa-reply"></i> Hủy GS</button>`);
        }
        actions.push(`<button class="btn-action unc-copy" data-id="${u.id}" title="Sao chép"><i class="fa-solid fa-copy"></i></button>`);
        return `
          <tr>
            <td><strong style="color:var(--primary);">${u.so_unc}</strong></td>
            <td>${new Date(u.ngay_ct).toLocaleDateString('vi-VN')}</td>
            <td>${u.beneficiary_name}</td>
            <td style="font-size:11px;">${u.bank_name}<br><code>${u.bank_account_no}</code></td>
            <td style="text-align:right;font-weight:600;">${formatVND(u.so_tien_qd)}</td>
            <td><code>${(u.tk_no || '').trim()}</code> / <code>${u.bank_tk}</code></td>
            <td><span class="status-badge ${st.cls}">${st.label}</span></td>
            <td><div class="action-buttons">${actions.join('')}</div></td>
          </tr>`;
      }).join('') : '<tr><td colspan="8" style="text-align:center;" class="text-muted">Không có UNC nào ở trạng thái này</td></tr>';

      tabContent.innerHTML = `
        <div class="glass-card data-table-container">
          <div class="search-container" style="flex-wrap:wrap;gap:8px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${filterTabs}</div>
            <button id="btn-unc-create" class="btn btn-primary" style="margin-left:auto;"><i class="fa-solid fa-plus"></i> Lập UNC mới</button>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Số UNC</th><th>Ngày HT</th><th>Người thụ hưởng</th><th>NH trả tiền</th>
                <th style="text-align:right;">Số tiền (VND)</th><th>Nợ / Có</th><th>Trạng thái</th><th>Thao tác</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="pagination-footer">
            <div>Hiển thị ${items.length}/${total} UNC (Trang ${page}/${totalPages})</div>
            <div class="pagination-controls">
              <button id="unc-prev" class="btn-action" ${page <= 1 ? 'disabled style="opacity:0.5;"' : ''}><i class="fa-solid fa-chevron-left"></i></button>
              <button id="unc-next" class="btn-action" ${page >= totalPages ? 'disabled style="opacity:0.5;"' : ''}><i class="fa-solid fa-chevron-right"></i></button>
            </div>
          </div>
        </div>`;

      document.querySelectorAll('.unc-filter').forEach(b => b.addEventListener('click', () => { uncFilterStatus = b.dataset.st; loadUncView(1); }));
      document.getElementById('btn-unc-create').addEventListener('click', () => openUncModal());
      document.getElementById('unc-prev').addEventListener('click', () => loadUncView(page - 1));
      document.getElementById('unc-next').addEventListener('click', () => loadUncView(page + 1));
      document.querySelectorAll('.unc-view').forEach(b => b.addEventListener('click', () => viewUncDetail(b.dataset.id)));
      document.querySelectorAll('.unc-print').forEach(b => b.addEventListener('click', () => openAuthPopup(`/api/v1/unc/${b.dataset.id}/print`)));
      document.querySelectorAll('.unc-edit').forEach(b => b.addEventListener('click', () => openUncModal(b.dataset.id)));
      document.querySelectorAll('.unc-copy').forEach(b => b.addEventListener('click', async () => {
        try { const r = await apiCall(`/api/v1/unc/${b.dataset.id}/copy`, { method: 'POST' }); showToast(`✅ ${r.data.message}`, 'success'); uncFilterStatus = 'draft'; loadUncView(1); }
        catch (err) { showToast(`❌ ${err.message}`, 'error'); }
      }));
      document.querySelectorAll('.unc-del').forEach(b => b.addEventListener('click', async () => {
        if (!confirm('Xóa UNC nháp này?')) return;
        try { const r = await apiCall(`/api/v1/unc/${b.dataset.id}`, { method: 'DELETE' }); showToast(`✅ ${r.data.message}`, 'success'); loadUncView(page); }
        catch (err) { showToast(`❌ ${err.message}`, 'error'); }
      }));
      document.querySelectorAll('.unc-act').forEach(b => b.addEventListener('click', async () => {
        if (!confirm(`Bạn có chắc muốn ${b.dataset.txt} UNC này?`)) return;
        try { const r = await apiCall(`/api/v1/unc/${b.dataset.id}/${b.dataset.act}`, { method: 'POST' }); showToast(`✅ ${r.data.message}`, 'success'); loadUncView(page); }
        catch (err) { showToast(`❌ ${err.message}`, 'error'); }
      }));
    } catch (err) {
      tabContent.innerHTML = `<div class="alert alert-danger"><strong>Lỗi tải dữ liệu:</strong> ${err.message}</div>`;
    }
  }

  const UNC_REF_TYPES = [
    ['invoice', 'Hóa đơn mua hàng'], ['debt', 'Công nợ phải trả'], ['payment_request', 'Đề nghị thanh toán'],
    ['advance', 'Tạm ứng'], ['refund', 'Hoàn ứng'], ['contract', 'Hợp đồng'], ['loan', 'Khoản vay'], ['manual', 'Thủ công'],
  ];

  async function openUncModal(id = null) {
    const isEdit = id !== null;
    openModal('Đang khởi tạo...', '<div style="text-align:center;padding:20px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i></div>');
    try {
      const [baRes, acctsRes, partnersRes, branchRes] = await Promise.all([
        apiCall('/api/v1/bank-accounts?status=1'),
        apiCall('/api/v1/accounts'),
        apiCall('/api/v1/partners?limit=500'),
        apiCall('/api/v1/branches'),
      ]);
      const bankAccounts = baRes.data.items;
      if (!bankAccounts.length) {
        openModal('Chưa có tài khoản ngân hàng', '<div class="alert alert-danger">Hãy tạo tài khoản trong "Danh mục TK ngân hàng" trước khi lập UNC.</div>');
        return;
      }
      const allAccts = acctsRes.data;
      const detailAccts = allAccts.filter(a => !allAccts.some(o => o.tk.trim() !== a.tk.trim() && o.tk.trim().startsWith(a.tk.trim())));
      const partners = partnersRes.data.items;

      let h = null, refs = [];
      if (isEdit) {
        const d = await apiCall(`/api/v1/unc/${id}`);
        h = d.data.header; refs = d.data.refs;
      }
      const today = new Date().toISOString().slice(0, 10);
      const val = (f, dflt = '') => (h ? (h[f] ?? dflt) : dflt);
      const inputStyle = 'width:100%;padding:10px;background:rgba(255,255,255,0.03);border:1px solid var(--border-color);color:var(--text-main);border-radius:var(--radius-sm);outline:none;';

      const html = `
        <form id="unc-form">
          <div class="form-row">
            <div class="form-group"><label>Ngày lập *</label>
              <input type="date" id="unc-ngay-lap" style="${inputStyle}" value="${isEdit ? String(val('ngay_lap')).slice(0, 10) : today}" required></div>
            <div class="form-group"><label>Ngày hạch toán *</label>
              <input type="date" id="unc-ngay-ct" style="${inputStyle}" value="${isEdit ? String(val('ngay_ct')).slice(0, 10) : today}" required></div>
            <div class="form-group"><label>Đơn vị</label>
              <select id="unc-dvcs" style="${inputStyle}">
                ${branchRes.data.map(b => `<option value="${b.ma_dvcs}" ${(val('ma_dvcs', 'CTY') || 'CTY').trim() === b.ma_dvcs ? 'selected' : ''}>${b.ma_dvcs} — ${b.ten_dvcs}</option>`).join('')}
              </select></div>
          </div>
          <div class="form-row">
            <div class="form-group" style="flex:2;"><label>Tài khoản ngân hàng trả tiền *</label>
              <select id="unc-ba" style="${inputStyle}">
                ${bankAccounts.map(b => `<option value="${b.id}" ${isEdit && val('bank_account_id') === b.id ? 'selected' : ''}>${b.bank_name} — ${b.account_no} (${(b.tk || '').trim()}, dư ${formatVND(b.ledger_balance)})</option>`).join('')}
              </select></div>
            <div class="form-group"><label>TK Nợ đối ứng *</label>
              <select id="unc-tkno" style="${inputStyle}">
                <option value="">-- Chọn TK Nợ --</option>
                ${detailAccts.map(a => `<option value="${a.tk.trim()}" ${isEdit && (val('tk_no') || '').trim() === a.tk.trim() ? 'selected' : ''}>${a.tk.trim()} — ${a.ten_tk}</option>`).join('')}
              </select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Đối tác (danh mục)</label>
              <select id="unc-makh" style="${inputStyle}">
                <option value="">-- Không chọn --</option>
                ${partners.map(p => `<option value="${p.ma_kh}" ${isEdit && (val('beneficiary_ma_kh') || '').trim() === p.ma_kh.trim() ? 'selected' : ''}>${p.ma_kh} — ${p.ten_kh}</option>`).join('')}
              </select></div>
            <div class="form-group" style="flex:2;"><label>Người thụ hưởng *</label>
              <input type="text" id="unc-bname" style="${inputStyle}" value="${val('beneficiary_name')}" required></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Ngân hàng thụ hưởng</label>
              <input type="text" id="unc-bbank" style="${inputStyle}" value="${val('beneficiary_bank') || ''}"></div>
            <div class="form-group"><label>Chi nhánh</label>
              <input type="text" id="unc-bbranch" style="${inputStyle}" value="${val('beneficiary_branch') || ''}"></div>
            <div class="form-group"><label>Số TK thụ hưởng</label>
              <input type="text" id="unc-bacc" style="${inputStyle}" value="${val('beneficiary_account') || ''}"></div>
          </div>
          <div class="form-group"><label>Nội dung thanh toán *</label>
            <input type="text" id="unc-nd" style="${inputStyle}" value="${val('noi_dung')}" required></div>
          <div class="form-row">
            <div class="form-group"><label>Số tiền *</label>
              <input type="number" id="unc-tien" style="${inputStyle}" min="1" value="${isEdit ? parseFloat(val('so_tien', 0)) : ''}" required></div>
            <div class="form-group"><label>Loại tiền</label>
              <input type="text" id="unc-nt" style="${inputStyle}" value="${(val('ma_nt', 'VND') || 'VND').trim()}"></div>
            <div class="form-group"><label>Tỷ giá</label>
              <input type="number" id="unc-tg" style="${inputStyle}" min="0" step="0.0001" value="${isEdit ? parseFloat(val('ty_gia', 1)) : 1}"></div>
            <div class="form-group"><label>Quy đổi VND</label>
              <input type="text" id="unc-qd" style="${inputStyle}" disabled></div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;">
            <h4 style="font-family:var(--font-display);font-size:14px;font-weight:600;">Chứng từ nguồn (hóa đơn, đề nghị TT, hợp đồng...)</h4>
            <button type="button" id="unc-add-ref" class="btn btn-action" style="padding:4px 8px;font-size:12px;"><i class="fa-solid fa-plus"></i> Thêm dòng</button>
          </div>
          <table class="detail-table-edit">
            <thead><tr><th style="width:22%;">Loại</th><th style="width:28%;">Số chứng từ</th><th style="width:22%;">Số tiền</th><th>Ghi chú</th><th style="width:36px;"></th></tr></thead>
            <tbody id="unc-refs-tbody"></tbody>
          </table>

          <div id="unc-form-error" class="alert alert-danger hidden" style="margin-top:12px;"></div>
          <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:20px;border-top:1px solid var(--border-color);padding-top:16px;">
            <button type="button" class="btn btn-action" id="unc-cancel-btn">Hủy</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> ${isEdit ? 'Cập nhật UNC' : 'Lưu UNC (Nháp)'}</button>
          </div>
        </form>`;

      openModal(isEdit ? `Sửa ${h.so_unc}` : 'Lập Ủy nhiệm chi mới', html);
      enhanceSelectSearch(document.getElementById('unc-tkno'), 'Gõ số hiệu hoặc tên TK Nợ...');
      enhanceSelectSearch(document.getElementById('unc-makh'), 'Gõ mã hoặc tên đối tác...');

      // Quy đổi tự động
      const recalcQd = () => {
        const t = parseFloat(document.getElementById('unc-tien').value || 0);
        const g = parseFloat(document.getElementById('unc-tg').value || 1);
        document.getElementById('unc-qd').value = formatVND(Math.round(t * g * 100) / 100);
      };
      ['unc-tien', 'unc-tg'].forEach(i => {
        document.getElementById(i).addEventListener('input', recalcQd);
      });
      recalcQd();

      // Đối tác chọn từ danh mục → tự điền tên thụ hưởng nếu trống
      document.getElementById('unc-makh').addEventListener('change', (e) => {
        const p = partners.find(x => x.ma_kh === e.target.value);
        const nameEl = document.getElementById('unc-bname');
        if (p && !nameEl.value.trim()) nameEl.value = p.ten_kh;
      });

      const refsTbody = document.getElementById('unc-refs-tbody');
      function addRefRow(data = null) {
        const tr = document.createElement('tr');
        tr.className = 'unc-ref-row';
        tr.innerHTML = `
          <td><select class="ref-type">${UNC_REF_TYPES.map(([v, l]) => `<option value="${v}" ${data && data.ref_type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><input type="text" class="ref-no" value="${data ? data.ref_no : ''}"></td>
          <td><input type="number" class="ref-amt" min="1" value="${data ? parseFloat(data.ref_amount) : ''}"></td>
          <td><input type="text" class="ref-note" value="${data ? (data.note || '') : ''}"></td>
          <td><button type="button" class="btn-remove-row"><i class="fa-solid fa-trash"></i></button></td>`;
        tr.querySelector('.btn-remove-row').addEventListener('click', () => tr.remove());
        refsTbody.appendChild(tr);
      }
      refs.forEach(r => addRefRow(r));
      document.getElementById('unc-add-ref').addEventListener('click', () => addRefRow());
      document.getElementById('unc-cancel-btn').addEventListener('click', closeModal);

      document.getElementById('unc-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('unc-form-error');
        errEl.classList.add('hidden');
        const payload = {
          ngay_lap: document.getElementById('unc-ngay-lap').value,
          ngay_ct:  document.getElementById('unc-ngay-ct').value,
          ma_dvcs:  document.getElementById('unc-dvcs').value,
          bank_account_id: parseInt(document.getElementById('unc-ba').value, 10),
          beneficiary_ma_kh: document.getElementById('unc-makh').value || null,
          beneficiary_name:  document.getElementById('unc-bname').value.trim(),
          beneficiary_bank:  document.getElementById('unc-bbank').value.trim() || null,
          beneficiary_branch: document.getElementById('unc-bbranch').value.trim() || null,
          beneficiary_account: document.getElementById('unc-bacc').value.trim() || null,
          noi_dung: document.getElementById('unc-nd').value.trim(),
          so_tien:  parseFloat(document.getElementById('unc-tien').value || 0),
          ma_nt:    document.getElementById('unc-nt').value.trim() || 'VND',
          ty_gia:   parseFloat(document.getElementById('unc-tg').value || 1),
          tk_no:    document.getElementById('unc-tkno').value,
          refs: Array.from(document.querySelectorAll('.unc-ref-row')).map(tr => ({
            ref_type: tr.querySelector('.ref-type').value,
            ref_no:   tr.querySelector('.ref-no').value.trim(),
            ref_amount: parseFloat(tr.querySelector('.ref-amt').value || 0),
            note:     tr.querySelector('.ref-note').value.trim() || null,
          })).filter(r => r.ref_no),
        };
        if (!payload.tk_no) {
          errEl.innerText = 'Bắt buộc phải chọn tài khoản Nợ đối ứng!';
          errEl.classList.remove('hidden');
          return;
        }
        try {
          const r = await apiCall(isEdit ? `/api/v1/unc/${id}` : '/api/v1/unc', {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          showToast(`✅ ${r.data.message}`, 'success');
          closeModal();
          loadUncView(1);
        } catch (err) {
          errEl.innerText = err.message;
          errEl.classList.remove('hidden');
        }
      });
    } catch (err) {
      openModal('Lỗi', `<div class="alert alert-danger">${err.message}</div>`);
    }
  }

  async function viewUncDetail(id) {
    try {
      const d = await apiCall(`/api/v1/unc/${id}`);
      const h = d.data.header, refs = d.data.refs;
      const st = UNC_STATUS[h.status] || { label: h.status, cls: 'status-draft' };
      const typeLabel = Object.fromEntries(UNC_REF_TYPES);
      const row = (l, v) => `<div style="display:flex;padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.04);"><span style="width:190px;color:var(--text-muted);font-size:13px;">${l}</span><span style="font-size:13px;">${v ?? '—'}</span></div>`;
      const html = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;font-family:var(--font-display);">${h.so_unc}</h3>
          <span class="status-badge ${st.cls}">${st.label}</span>
        </div>
        ${row('Ngày lập / hạch toán', `${new Date(h.ngay_lap).toLocaleDateString('vi-VN')} / ${new Date(h.ngay_ct).toLocaleDateString('vi-VN')}`)}
        ${row('NH trả tiền', `${h.bank_name} — ${h.bank_account_no} (TK ${h.bank_tk})`)}
        ${row('Người thụ hưởng', `${h.beneficiary_name}${h.beneficiary_ma_kh ? ' (' + h.beneficiary_ma_kh.trim() + ')' : ''}`)}
        ${row('NH thụ hưởng', `${h.beneficiary_bank || '—'} ${h.beneficiary_account ? '— ' + h.beneficiary_account : ''}`)}
        ${row('Nội dung', h.noi_dung)}
        ${row('Số tiền', `${parseFloat(h.so_tien).toLocaleString('vi-VN')} ${(h.ma_nt || '').trim()} × ${parseFloat(h.ty_gia).toLocaleString('vi-VN')} = ${formatVND(h.so_tien_qd)}`)}
        ${row('Định khoản', `Nợ ${(h.tk_no || '').trim()} / Có ${h.bank_tk}`)}
        ${row('Người lập / kiểm soát / duyệt', `${h.nguoi_lap || '—'} / ${h.nguoi_kiem_soat || '—'} / ${h.nguoi_duyet || '—'}`)}
        ${h.acc_event_id ? row('Sự kiện kế toán', '#' + h.acc_event_id) : ''}
        ${refs.length ? `
          <h4 style="margin:14px 0 6px;font-size:13px;font-family:var(--font-display);">Chứng từ nguồn</h4>
          <table class="data-table" style="font-size:12px;">
            <thead><tr><th>Loại</th><th>Số CT</th><th style="text-align:right;">Số tiền</th><th>Ghi chú</th></tr></thead>
            <tbody>${refs.map(r => `<tr><td>${typeLabel[r.ref_type] || r.ref_type}</td><td>${r.ref_no}</td><td style="text-align:right;">${formatVND(r.ref_amount)}</td><td>${r.note || ''}</td></tr>`).join('')}</tbody>
          </table>` : ''}
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
          <button class="btn btn-secondary" onclick="window.MiniERPPrintUnc(${h.id})"><i class="fa-solid fa-print"></i> In UNC</button>
          <button class="btn btn-action" onclick="document.getElementById('modal-container').classList.add('hidden')">Đóng</button>
        </div>`;
      openModal(`Chi tiết Ủy nhiệm chi`, html);
    } catch (err) {
      showToast(`❌ ${err.message}`, 'error');
    }
  }
  window.MiniERPPrintUnc = (id) => openAuthPopup(`/api/v1/unc/${id}/print`);

  // ═══════════════════════════════════════════════════════════════════════════
  // ═══════════════════════════════════════════════════════════════════════════
  //  COMPANY SETTINGS — Thiết lập doanh nghiệp
  // ═══════════════════════════════════════════════════════════════════════════

  async function loadCompanySettingsView() {
    tabContent.innerHTML = '<div style="text-align:center;padding:40px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i><p style="margin-top:8px;color:var(--text-muted);">Đang tải thiết lập...</p></div>';

    try {
      const res = await apiCall('/api/v1/company/settings');
      const { groups } = res.data;

      const groupLabels = {
        general:    { icon: 'fa-building',         title: 'Thông tin chung',           desc: 'Tên công ty, địa chỉ, mã số thuế — hiển thị trên đầu trang báo cáo TT99' },
        officers:   { icon: 'fa-user-tie',          title: 'Người ký báo cáo',          desc: 'Tên người ký — hiển thị ở khối chữ ký cuối báo cáo tài chính' },
        banking:    { icon: 'fa-building-columns',  title: 'Thông tin ngân hàng',        desc: 'Tài khoản ngân hàng chính — in trên chứng từ thanh toán' },
        accounting: { icon: 'fa-calculator',        title: 'Phương pháp kế toán',        desc: 'Cấu hình năm tài chính và phương pháp tính thuế' },
      };

      let formHtml = '';
      for (const [groupKey, items] of Object.entries(groups)) {
        const meta = groupLabels[groupKey] || { icon: 'fa-cog', title: groupKey, desc: '' };

        const fieldsHtml = items.map(item => {
          const inputId = `cs-${item.key}`;
          return `
            <div style="display:grid;grid-template-columns:200px 1fr;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.04);">
              <label for="${inputId}" style="font-size:13px;color:var(--text-secondary);font-weight:500;">${item.label}</label>
              <input id="${inputId}" type="text" class="cs-input" data-key="${item.key}"
                     value="${(item.value || '').replace(/"/g, '&quot;')}"
                     style="width:100%;padding:9px 14px;background:rgba(255,255,255,0.04);border:1px solid var(--border-color);
                            color:var(--text-main);border-radius:var(--radius-sm);font-size:13px;outline:none;
                            transition:border-color 0.2s,box-shadow 0.2s;"
                     onfocus="this.style.borderColor='var(--primary)';this.style.boxShadow='0 0 0 2px rgba(99,102,241,0.15)'"
                     onblur="this.style.borderColor='var(--border-color)';this.style.boxShadow='none'"
              />
            </div>`;
        }).join('');

        formHtml += `
          <div class="glass-card" style="padding:24px;margin-bottom:20px;">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
              <div style="width:40px;height:40px;border-radius:var(--radius-sm);background:linear-gradient(135deg,rgba(99,102,241,0.15),rgba(139,92,246,0.15));
                          display:flex;align-items:center;justify-content:center;">
                <i class="fa-solid ${meta.icon}" style="color:var(--primary);font-size:16px;"></i>
              </div>
              <div>
                <h4 style="margin:0;font-family:var(--font-display);font-size:15px;font-weight:600;">${meta.title}</h4>
                <p style="margin:0;font-size:11px;color:var(--text-muted);">${meta.desc}</p>
              </div>
            </div>
            ${fieldsHtml}
          </div>`;
      }

      tabContent.innerHTML = `
        <form id="company-settings-form" autocomplete="off">
          ${formHtml}
          <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:8px;">
            <button type="button" id="cs-reset-btn" class="btn" style="background:rgba(255,255,255,0.06);border:1px solid var(--border-color);color:var(--text-secondary);">
              <i class="fa-solid fa-rotate-left"></i> Đặt lại
            </button>
            <button type="submit" id="cs-save-btn" class="btn btn-primary" style="padding:10px 32px;font-size:14px;font-weight:600;">
              <i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi
            </button>
          </div>
        </form>
        <div style="margin-top:16px;padding:12px 16px;background:rgba(99,102,241,0.06);border-radius:var(--radius-sm);border:1px solid rgba(99,102,241,0.15);">
          <i class="fa-solid fa-circle-info" style="color:var(--primary);"></i>
          <span style="font-size:12px;color:var(--text-muted);">
            Thông tin này sẽ tự động hiển thị trên <strong>đầu trang</strong> (Đơn vị, Địa chỉ, MST) và
            <strong>chữ ký cuối</strong> (Người lập biểu, Kế toán trưởng, Giám đốc) của tất cả
            báo cáo tài chính xuất Excel theo TT99.
          </span>
        </div>
      `;

      // Store originals for reset
      const originals = {};
      document.querySelectorAll('.cs-input').forEach(el => {
        originals[el.dataset.key] = el.value;
      });

      // Reset button
      document.getElementById('cs-reset-btn').addEventListener('click', () => {
        document.querySelectorAll('.cs-input').forEach(el => {
          el.value = originals[el.dataset.key] || '';
        });
        showToast('Đã đặt lại giá trị ban đầu.', 'info');
      });

      // Save
      document.getElementById('company-settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const saveBtn = document.getElementById('cs-save-btn');
        const settings = {};
        let changed = 0;
        document.querySelectorAll('.cs-input').forEach(el => {
          if (el.value !== originals[el.dataset.key]) {
            settings[el.dataset.key] = el.value;
            changed++;
          }
        });

        if (changed === 0) {
          showToast('Không có thay đổi nào.', 'info');
          return;
        }

        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';

        try {
          const result = await apiCall('/api/v1/company/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ settings }),
          });
          showToast(`✅ ${result.data.message}`, 'success');
          // Update originals
          for (const [k, v] of Object.entries(settings)) {
            originals[k] = v;
          }
        } catch (err) {
          showToast(`❌ ${err.message}`, 'error');
        } finally {
          saveBtn.disabled = false;
          saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi';
        }
      });

    } catch (err) {
      tabContent.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${err.message}</div>`;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CLOSING ENTRIES — Kết chuyển cuối kỳ
  // ═══════════════════════════════════════════════════════════════════════════

  async function loadClosingEntriesView() {
    // 1. Load periods first
    let periods = [];
    try {
      const pRes = await apiCall('/api/v1/periods');
      periods = pRes.data || [];
    } catch (e) {
      tabContent.innerHTML = `<div class="alert alert-danger">Lỗi tải kỳ kế toán: ${e.message}</div>`;
      return;
    }

    // Sort newest first
    periods.sort((a, b) => {
      if (a.period_year !== b.period_year) return b.period_year - a.period_year;
      return (b.period_month || 0) - (a.period_month || 0);
    });

    const periodOptions = periods
      .filter(p => p.period_type === 'monthly')
      .map(p => `<option value="${p.id}">Tháng ${String(p.period_month).padStart(2,'0')}/${p.period_year} ${p.status === 'locked' ? '🔒' : ''}</option>`)
      .join('');

    tabContent.innerHTML = `
      <div style="margin-bottom:20px;">
        <div class="panel-toolbar" style="flex-wrap:wrap;gap:12px;">
          <div class="panel-toolbar-left" style="gap:10px;">
            <label style="font-weight:600;font-size:13px;white-space:nowrap;">Chọn kỳ:</label>
            <select id="ce-period-select" class="form-select" style="min-width:200px;">${periodOptions}</select>
            <button id="ce-preview-btn" class="btn btn-primary" style="white-space:nowrap;">
              <i class="fa-solid fa-magnifying-glass"></i> Xem trước
            </button>
          </div>
        </div>
      </div>
      <div id="ce-result"></div>
    `;

    document.getElementById('ce-preview-btn').addEventListener('click', loadClosingPreview);
    // Auto-load first period
    loadClosingPreview();
  }

  async function loadClosingPreview() {
    const periodId = document.getElementById('ce-period-select')?.value;
    const resultEl = document.getElementById('ce-result');
    if (!periodId || !resultEl) return;

    resultEl.innerHTML = '<div style="text-align:center;padding:30px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:var(--primary);"></i><p style="margin-top:8px;color:var(--text-muted);">Đang tính toán...</p></div>';

    try {
      const res = await apiCall(`/api/v1/closing/${periodId}/preview`);
      const d = res.data;

      // Build KPI cards
      const isProfitable = d.summary.isProfitable;
      const pnlIcon = isProfitable ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
      const pnlColor = isProfitable ? 'var(--success)' : 'var(--danger)';
      const pnlLabel = isProfitable ? 'Lãi' : 'Lỗ';

      let existingBadge = '';
      if (d.existingClosing) {
        existingBadge = `
          <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);border-radius:var(--radius-sm);padding:12px 16px;margin-bottom:16px;display:flex;align-items:center;gap:12px;">
            <i class="fa-solid fa-check-circle" style="color:var(--success);font-size:18px;"></i>
            <div>
              <strong style="color:var(--success);">Kỳ này đã có bút toán kết chuyển</strong>
              <span style="color:var(--text-muted);font-size:12px;margin-left:8px;">
                ${d.existingClosing.sttRec} — bởi ${d.existingClosing.createdBy} lúc ${new Date(d.existingClosing.createdAt).toLocaleString('vi-VN')}
              </span>
            </div>
            <button id="ce-reverse-btn" class="btn btn-danger" style="margin-left:auto;white-space:nowrap;">
              <i class="fa-solid fa-rotate-left"></i> Hoàn tác
            </button>
          </div>`;
      }

      let lockedWarning = '';
      if (d.period.status === 'locked') {
        lockedWarning = `
          <div style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);border-radius:var(--radius-sm);padding:10px 16px;margin-bottom:16px;">
            <i class="fa-solid fa-lock" style="color:#f59e0b;"></i>
            <strong style="color:#f59e0b;">Kỳ đã khóa</strong> — mở lại kỳ trước khi thực hiện kết chuyển hoặc hoàn tác.
          </div>`;
      }

      // Build lines table
      let linesHtml = '';
      if (d.lines.length > 0) {
        const rows = d.lines.map((l, i) => `
          <tr>
            <td style="text-align:center;">${i+1}</td>
            <td><code>${l.tk_no}</code></td>
            <td><code>${l.tk_co}</code></td>
            <td style="text-align:right;font-weight:500;">${formatVND(l.amount)}</td>
            <td style="color:var(--text-secondary);font-size:12px;">${l.dien_giai}</td>
          </tr>`).join('');

        const totalAmount = d.lines.reduce((s, l) => s + l.amount, 0);

        linesHtml = `
          <table class="data-table" style="font-size:13px;margin-top:16px;">
            <thead>
              <tr>
                <th style="width:40px;">STT</th>
                <th style="width:90px;">TK Nợ</th>
                <th style="width:90px;">TK Có</th>
                <th style="width:130px;text-align:right;">Số tiền</th>
                <th>Diễn giải</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
            <tfoot>
              <tr style="border-top:2px solid var(--border-color);font-weight:700;">
                <td colspan="3">Tổng cộng (${d.lines.length} bút toán)</td>
                <td style="text-align:right;color:var(--primary);">${formatVND(totalAmount)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>`;
      } else {
        linesHtml = '<div style="text-align:center;padding:30px;color:var(--text-muted);"><i class="fa-solid fa-check-circle" style="font-size:24px;color:var(--success);"></i><p style="margin-top:8px;">Không có số dư cần kết chuyển trong kỳ này.</p></div>';
      }

      resultEl.innerHTML = `
        ${existingBadge}
        ${lockedWarning}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:20px;">
          <div class="glass-card stat-card" style="padding:16px;">
            <div class="stat-label"><i class="fa-solid fa-arrow-up" style="color:#34d399;"></i> Tổng doanh thu</div>
            <div class="stat-value" style="color:#34d399;font-size:18px;">${formatVND(d.summary.totalRevenue)}</div>
          </div>
          <div class="glass-card stat-card" style="padding:16px;">
            <div class="stat-label"><i class="fa-solid fa-arrow-down" style="color:#f87171;"></i> Tổng chi phí</div>
            <div class="stat-value" style="color:#f87171;font-size:18px;">${formatVND(d.summary.totalExpense)}</div>
          </div>
          <div class="glass-card stat-card" style="padding:16px;">
            <div class="stat-label"><i class="fa-solid ${pnlIcon}" style="color:${pnlColor};"></i> ${pnlLabel} trong kỳ</div>
            <div class="stat-value" style="color:${pnlColor};font-size:18px;">${formatVND(Math.abs(d.summary.profitLoss))}</div>
          </div>
          <div class="glass-card stat-card" style="padding:16px;">
            <div class="stat-label"><i class="fa-solid fa-list" style="color:var(--primary);"></i> Số bút toán</div>
            <div class="stat-value" style="color:var(--primary);font-size:18px;">${d.summary.lineCount}</div>
          </div>
        </div>
        <h4 style="font-size:14px;font-weight:600;margin-bottom:8px;display:flex;align-items:center;gap:8px;">
          <i class="fa-solid fa-book"></i> Chi tiết bút toán kết chuyển — Tháng ${String(d.period.month).padStart(2,'0')}/${d.period.year}
        </h4>
        ${linesHtml}

        ${!d.existingClosing && d.lines.length > 0 ? `
        <div style="display:flex;justify-content:flex-end;margin-top:20px;">
          <button id="ce-execute-btn" class="btn btn-primary" style="padding:10px 28px;font-size:14px;font-weight:600;" ${d.period.status === 'locked' ? 'disabled' : ''}>
            <i class="fa-solid fa-play"></i> Thực hiện kết chuyển
          </button>
        </div>` : ''}
      `;

      // Wire execute button
      const execBtn = document.getElementById('ce-execute-btn');
      if (execBtn) {
        execBtn.addEventListener('click', async () => {
          if (!confirm(`Bạn có chắc muốn thực hiện kết chuyển cuối kỳ ${d.period.month}/${d.period.year}?\n\nHệ thống sẽ ghi ${d.lines.length} bút toán kết chuyển vào sổ cái.`)) return;
          execBtn.disabled = true;
          execBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý...';
          try {
            const exRes = await apiCall(`/api/v1/closing/${periodId}/execute`, { method: 'POST' });
            showToast(`✅ ${exRes.data.message}`, 'success');
            loadClosingPreview();
          } catch (err) {
            showToast(`❌ ${err.message}`, 'error');
            execBtn.disabled = false;
            execBtn.innerHTML = '<i class="fa-solid fa-play"></i> Thực hiện kết chuyển';
          }
        });
      }

      // Wire reverse button
      const revBtn = document.getElementById('ce-reverse-btn');
      if (revBtn) {
        revBtn.addEventListener('click', async () => {
          if (!confirm(`Bạn có chắc muốn HOÀN TÁC kết chuyển kỳ ${d.period.month}/${d.period.year}?\n\nTất cả bút toán kết chuyển (${d.existingClosing.sttRec}) sẽ bị xóa khỏi sổ cái.`)) return;
          revBtn.disabled = true;
          revBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang hoàn tác...';
          try {
            const rvRes = await apiCall(`/api/v1/closing/${periodId}/reverse`, { method: 'POST' });
            showToast(`✅ ${rvRes.data.message}`, 'success');
            loadClosingPreview();
          } catch (err) {
            showToast(`❌ ${err.message}`, 'error');
            revBtn.disabled = false;
            revBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Hoàn tác';
          }
        });
      }

    } catch (err) {
      resultEl.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${err.message}</div>`;
    }
  }

// =====================================================
// TICKET 8 — RPT-B02 / B03: Báo cáo tài chính TT200
// =====================================================

// Tạo danh sách option kỳ tháng (12 tháng gần nhất, default = tháng hiện tại - 1)
function buildPeriodOptions(selectId, defaultPeriod) {
  const now = new Date();
  let dYear = now.getFullYear();
  let dMonth = now.getMonth(); // 0-indexed, tháng trước = month() không cộng 1
  if (dMonth === 0) { dMonth = 12; dYear -= 1; } // tháng 1 → tháng 12 năm trước
  const defVal = defaultPeriod || (String(dYear) + String(dMonth).padStart(2, '0'));

  let html = '';
  let y = now.getFullYear();
  let m = now.getMonth() + 1; // 1-indexed
  for (let i = 0; i < 24; i++) {
    const val = String(y) + String(m).padStart(2, '0');
    const label = String(m).padStart(2, '0') + '/' + String(y);
    const sel = val === defVal ? ' selected' : '';
    html += `<option value="${val}"${sel}>${label}</option>`;
    m--;
    if (m === 0) { m = 12; y--; }
  }
  return html;
}

async function loadBctcB02View() {
  // Tính kỳ mặc định = tháng hiện tại - 1
  const now = new Date();
  let defMonth = now.getMonth(); // 0-indexed → tháng trước
  let defYear  = now.getFullYear();
  if (defMonth === 0) { defMonth = 12; defYear -= 1; }
  const defPeriod = String(defYear) + String(defMonth).padStart(2, '0');

  tabContent.innerHTML = `
    <div class="report-toolbar" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:20px;padding:16px;background:var(--bg-card);border-radius:12px;border:1px solid var(--border-color);">
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Kỳ báo cáo</label>
        <select id="b02-period" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:120px;">
          ${buildPeriodOptions('b02-period', defPeriod)}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Chi nhánh</label>
        <select id="b02-branch" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:160px;">
          <option value="">-- Toàn công ty --</option>
        </select>
      </div>
      <button id="b02-run" class="btn btn-primary" style="padding:8px 20px;"><i class="fa-solid fa-play"></i> Xem báo cáo</button>
      <button id="b02-export" class="btn btn-outline-secondary" style="padding:8px 16px;" title="Xuất Excel">
        <i class="fa-solid fa-file-excel"></i> Excel
      </button>
    </div>
    <div id="b02-result" style="min-height:200px;"></div>
  `;

  // Load branches
  try {
    const br = await apiCall('/api/v1/branches');
    const sel = document.getElementById('b02-branch');
    if (br.success && br.data) {
      br.data.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.ma_dvcs || b.id || '';
        opt.textContent = (b.ten_dvcs || b.name || b.ma_dvcs || '').trim();
        sel.appendChild(opt);
      });
    }
  } catch(e) { /* không bắt buộc */ }

  async function runReport() {
    const periodVal = document.getElementById('b02-period').value; // YYYYMM
    const branchVal = document.getElementById('b02-branch').value;
    const resultEl  = document.getElementById('b02-result');
    const btn       = document.getElementById('b02-run');

    // Ngày cuối tháng từ YYYYMM
    const yr = parseInt(periodVal.substring(0, 4));
    const mo = parseInt(periodVal.substring(4, 6));
    const lastDay = new Date(yr, mo, 0); // cuối tháng
    const dateStr = lastDay.toISOString().split('T')[0];

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang tải...';
    resultEl.innerHTML = '<div class="loading-spinner" style="text-align:center;padding:60px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem;"></i></div>';

    try {
      const params = new URLSearchParams({ date: dateStr });
      if (branchVal) params.append('branch', branchVal);
      const res = await apiCall('/api/v1/reports/tt200/balance-sheet?' + params.toString());
      if (!res.success) throw new Error(res.error?.message || 'Lỗi truy vấn');

      const { rows, balance_check, meta } = res.data;
      const periodLabel = String(mo).padStart(2,'0') + '/' + yr;

      // Tách tài sản (ma_so < 300) và nguồn vốn (ma_so >= 300)
      const assets     = rows.filter(r => parseInt(r.ma_so) < 300);
      const equity     = rows.filter(r => parseInt(r.ma_so) >= 300);

      const fmt = v => (v == null ? '' : Number(v).toLocaleString('vi-VN'));
      const sign = balance_check?.chenh_lech != null
        ? (Math.abs(balance_check.chenh_lech) < 1 ? '✅ Cân đối' : `⚠️ Chênh lệch: ${fmt(balance_check.chenh_lech)}`)
        : '';

      const buildRows = (list) => list.map(r => {
        const isHeader = !r.ten_khoan || r.ma_so === r.ten_khoan;
        const bold = r.ten_khoan && (r.ma_so === '100' || r.ma_so === '200' || r.ma_so === '270' || r.ma_so === '300' || r.ma_so === '400' || r.ma_so === '440') ? 'font-weight:700;' : '';
        return `<tr style="${bold}">
          <td style="padding:5px 10px;font-size:0.82rem;color:var(--text-muted);">${r.ma_so}</td>
          <td style="padding:5px 10px;font-size:0.85rem;">${r.ten_khoan || ''}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.85rem;">${fmt(r.cuoi_ky)}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.85rem;color:var(--text-muted);">${fmt(r.dau_ky)}</td>
        </tr>`;
      }).join('');

      resultEl.innerHTML = `
        <div style="margin-bottom:12px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
          <span style="font-weight:700;font-size:1.05rem;color:var(--primary);">BẢNG CÂN ĐỐI KẾ TOÁN — Kỳ: ${periodLabel}</span>
          <span style="font-size:0.85rem;padding:4px 12px;border-radius:20px;background:${Math.abs(balance_check?.chenh_lech||0)<1?'var(--success-bg,#d1fae5)':'var(--warning-bg,#fef3c7)'};color:${Math.abs(balance_check?.chenh_lech||0)<1?'#065f46':'#92400e'};">${sign}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;overflow-x:auto;">
          <div>
            <div style="background:var(--primary);color:#fff;padding:8px 14px;border-radius:8px 8px 0 0;font-weight:700;font-size:0.9rem;">TÀI SẢN</div>
            <table style="width:100%;border-collapse:collapse;background:var(--bg-card);border:1px solid var(--border-color);border-top:none;">
              <thead><tr style="background:var(--bg-hover,rgba(0,0,0,0.04));font-size:0.78rem;color:var(--text-muted);">
                <th style="padding:6px 10px;text-align:left;">Mã số</th>
                <th style="padding:6px 10px;text-align:left;">Chỉ tiêu</th>
                <th style="padding:6px 14px;text-align:right;">Cuối kỳ</th>
                <th style="padding:6px 14px;text-align:right;">Đầu kỳ</th>
              </tr></thead>
              <tbody>${buildRows(assets)}</tbody>
              <tfoot><tr style="font-weight:700;background:var(--bg-hover,rgba(0,0,0,0.06));border-top:2px solid var(--border-color);">
                <td colspan="2" style="padding:8px 10px;">TỔNG TÀI SẢN (270)</td>
                <td style="padding:8px 14px;text-align:right;">${fmt(balance_check?.tong_tai_san)}</td><td></td>
              </tr></tfoot>
            </table>
          </div>
          <div>
            <div style="background:var(--accent,#7c3aed);color:#fff;padding:8px 14px;border-radius:8px 8px 0 0;font-weight:700;font-size:0.9rem;">NGUỒN VỐN</div>
            <table style="width:100%;border-collapse:collapse;background:var(--bg-card);border:1px solid var(--border-color);border-top:none;">
              <thead><tr style="background:var(--bg-hover,rgba(0,0,0,0.04));font-size:0.78rem;color:var(--text-muted);">
                <th style="padding:6px 10px;text-align:left;">Mã số</th>
                <th style="padding:6px 10px;text-align:left;">Chỉ tiêu</th>
                <th style="padding:6px 14px;text-align:right;">Cuối kỳ</th>
                <th style="padding:6px 14px;text-align:right;">Đầu kỳ</th>
              </tr></thead>
              <tbody>${buildRows(equity)}</tbody>
              <tfoot><tr style="font-weight:700;background:var(--bg-hover,rgba(0,0,0,0.06));border-top:2px solid var(--border-color);">
                <td colspan="2" style="padding:8px 10px;">TỔNG NGUỒN VỐN (440)</td>
                <td style="padding:8px 14px;text-align:right;">${fmt(balance_check?.tong_nguon_von)}</td><td></td>
              </tr></tfoot>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      resultEl.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${err.message}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-play"></i> Xem báo cáo';
    }
  }

  document.getElementById('b02-run').addEventListener('click', runReport);

  document.getElementById('b02-export').addEventListener('click', async () => {
    const periodVal = document.getElementById('b02-period').value;
    const branchVal = document.getElementById('b02-branch').value;
    const yr = parseInt(periodVal.substring(0, 4));
    const mo = parseInt(periodVal.substring(4, 6));
    const dateStr = new Date(yr, mo, 0).toISOString().split('T')[0];
    const params = new URLSearchParams({ report: 'B01', date: dateStr, period_type: 'monthly' });
    if (branchVal) params.append('branch', branchVal);
    await downloadAuthFile('/api/v1/export/fs?' + params.toString(), `BCDKT_${periodVal}.xlsx`);
  });

  runReport();
}

async function loadBctcB03View() {
  const now = new Date();
  let defMonth = now.getMonth();
  let defYear  = now.getFullYear();
  if (defMonth === 0) { defMonth = 12; defYear -= 1; }
  const defPeriod = String(defYear) + String(defMonth).padStart(2, '0');

  tabContent.innerHTML = `
    <div class="report-toolbar" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:20px;padding:16px;background:var(--bg-card);border-radius:12px;border:1px solid var(--border-color);">
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Từ kỳ</label>
        <select id="b03-from" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:120px;">
          ${buildPeriodOptions('b03-from', defPeriod)}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Đến kỳ</label>
        <select id="b03-to" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:120px;">
          ${buildPeriodOptions('b03-to', defPeriod)}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Chi nhánh</label>
        <select id="b03-branch" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:160px;">
          <option value="">-- Toàn công ty --</option>
        </select>
      </div>
      <button id="b03-run" class="btn btn-primary" style="padding:8px 20px;"><i class="fa-solid fa-play"></i> Xem báo cáo</button>
      <button id="b03-export" class="btn btn-outline-secondary" style="padding:8px 16px;" title="Xuất Excel">
        <i class="fa-solid fa-file-excel"></i> Excel
      </button>
    </div>
    <div id="b03-result" style="min-height:200px;"></div>
  `;

  // Load branches
  try {
    const br = await apiCall('/api/v1/branches');
    const sel = document.getElementById('b03-branch');
    if (br.success && br.data) {
      br.data.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.ma_dvcs || b.id || '';
        opt.textContent = (b.ten_dvcs || b.name || b.ma_dvcs || '').trim();
        sel.appendChild(opt);
      });
    }
  } catch(e) { /* không bắt buộc */ }

  async function runReport() {
    const fromPeriod = document.getElementById('b03-from').value;  // YYYYMM
    const toPeriod   = document.getElementById('b03-to').value;    // YYYYMM
    const branchVal  = document.getElementById('b03-branch').value;
    const resultEl   = document.getElementById('b03-result');
    const btn        = document.getElementById('b03-run');

    // Tính fromDate = ngày đầu fromPeriod, toDate = ngày cuối toPeriod
    const fromYr = parseInt(fromPeriod.substring(0, 4));
    const fromMo = parseInt(fromPeriod.substring(4, 6));
    const toYr   = parseInt(toPeriod.substring(0, 4));
    const toMo   = parseInt(toPeriod.substring(4, 6));
    const fromDate = `${fromYr}-${String(fromMo).padStart(2,'0')}-01`;
    const toDateObj = new Date(toYr, toMo, 0);
    const toDate   = toDateObj.toISOString().split('T')[0];

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang tải...';
    resultEl.innerHTML = '<div class="loading-spinner" style="text-align:center;padding:60px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem;"></i></div>';

    try {
      const params = new URLSearchParams({ fromDate, toDate });
      if (branchVal) params.append('branch', branchVal);
      const res = await apiCall('/api/v1/reports/tt200/income-statement?' + params.toString());
      if (!res.success) throw new Error(res.error?.message || 'Lỗi truy vấn');

      const rows = res.data?.rows || [];
      const fmt  = v => (v == null ? '' : Number(v).toLocaleString('vi-VN'));
      const periodLabel = `${String(fromMo).padStart(2,'0')}/${fromYr} – ${String(toMo).padStart(2,'0')}/${toYr}`;

      // Phân loại: doanh thu (ma_so <= 30), chi phí (31-60), lợi nhuận (60+)
      const categorize = r => {
        const n = parseInt(r.ma_so || 0);
        if (n <= 10)  return 'doanh-thu';
        if (n <= 30)  return 'chi-phi-dt';
        if (n <= 60)  return 'chi-phi';
        return 'loi-nhuan';
      };

      const SECTION_COLORS = {
        'doanh-thu':  { bg: '#e0f2fe', text: '#0c4a6e', label: 'Doanh thu' },
        'chi-phi-dt': { bg: '#fef3c7', text: '#92400e', label: 'Chi phí doanh thu' },
        'chi-phi':    { bg: '#fee2e2', text: '#991b1b', label: 'Chi phí hoạt động' },
        'loi-nhuan':  { bg: '#d1fae5', text: '#064e3b', label: 'Lợi nhuận' },
      };

      const tableRows = rows.map(r => {
        const cat   = categorize(r);
        const style = SECTION_COLORS[cat] || {};
        const isTotal = r.ma_so === '10' || r.ma_so === '20' || r.ma_so === '30' || r.ma_so === '40' || r.ma_so === '50' || r.ma_so === '60' || r.ma_so === '70';
        const bold = isTotal ? 'font-weight:700;' : '';
        return `<tr style="${bold}">
          <td style="padding:5px 10px;font-size:0.82rem;color:var(--text-muted);width:60px;">${r.ma_so}</td>
          <td style="padding:5px 10px;font-size:0.85rem;">${r.ten_chi_tieu || ''}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.85rem;">${fmt(r.ky_nay)}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.85rem;color:var(--text-muted);">${fmt(r.ky_truoc)}</td>
        </tr>`;
      }).join('');

      resultEl.innerHTML = `
        <div style="margin-bottom:12px;">
          <span style="font-weight:700;font-size:1.05rem;color:var(--primary);">KẾT QUẢ HOẠT ĐỘNG KINH DOANH — Kỳ: ${periodLabel}</span>
        </div>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;background:var(--bg-card);border:1px solid var(--border-color);border-radius:8px;overflow:hidden;">
            <thead>
              <tr style="background:var(--primary);color:#fff;">
                <th style="padding:9px 10px;text-align:left;font-size:0.82rem;width:60px;">Mã số</th>
                <th style="padding:9px 10px;text-align:left;font-size:0.82rem;">Chỉ tiêu</th>
                <th style="padding:9px 14px;text-align:right;font-size:0.82rem;">Kỳ này</th>
                <th style="padding:9px 14px;text-align:right;font-size:0.82rem;">Kỳ trước</th>
              </tr>
            </thead>
            <tbody>${tableRows || '<tr><td colspan="4" style="text-align:center;padding:40px;color:var(--text-muted);">Không có dữ liệu cho kỳ này</td></tr>'}</tbody>
          </table>
        </div>
      `;
    } catch (err) {
      resultEl.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${err.message}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-play"></i> Xem báo cáo';
    }
  }

  document.getElementById('b03-run').addEventListener('click', runReport);

  document.getElementById('b03-export').addEventListener('click', async () => {
    const fromPeriod = document.getElementById('b03-from').value;
    const toPeriod   = document.getElementById('b03-to').value;
    const branchVal  = document.getElementById('b03-branch').value;
    const fromYr = parseInt(fromPeriod.substring(0, 4)), fromMo = parseInt(fromPeriod.substring(4, 6));
    const toYr   = parseInt(toPeriod.substring(0, 4)),   toMo   = parseInt(toPeriod.substring(4, 6));
    const fromDate = `${fromYr}-${String(fromMo).padStart(2,'0')}-01`;
    const toDate   = new Date(toYr, toMo, 0).toISOString().split('T')[0];
    const params = new URLSearchParams({ report: 'B02', fromDate, toDate, period_type: 'monthly' });
    if (branchVal) params.append('branch', branchVal);
    await downloadAuthFile('/api/v1/export/fs?' + params.toString(), `KQHKD_${fromPeriod}_${toPeriod}.xlsx`);
  });

  runReport();
}

// =====================================================
// TICKET 9 — RPT-SoCN: Sổ chi tiết công nợ
// =====================================================

// Hàm dùng chung để render sổ công nợ (AR hoặc AP)
async function loadArApLedgerView(tk, defaultTitle) {
  const now = new Date();
  let defMonth = now.getMonth();
  let defYear  = now.getFullYear();
  if (defMonth === 0) { defMonth = 12; defYear -= 1; }
  const defPeriod = String(defYear) + String(defMonth).padStart(2, '0');

  tabContent.innerHTML = `
    <div class="report-toolbar" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:20px;padding:16px;background:var(--bg-card);border-radius:12px;border:1px solid var(--border-color);">
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Từ kỳ</label>
        <select id="cn-from" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:120px;">
          ${buildPeriodOptions('cn-from', defPeriod)}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Đến kỳ</label>
        <select id="cn-to" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:120px;">
          ${buildPeriodOptions('cn-to', defPeriod)}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Mã đối tác (để trống = tất cả)</label>
        <input id="cn-kh" type="text" placeholder="VD: KH001" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;width:160px;">
      </div>
      <div>
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Chi nhánh</label>
        <select id="cn-branch" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-primary);font-size:0.9rem;min-width:160px;">
          <option value="">-- Toàn công ty --</option>
        </select>
      </div>
      <button id="cn-run" class="btn btn-primary" style="padding:8px 20px;"><i class="fa-solid fa-play"></i> Xem sổ</button>
    </div>
    <div id="cn-result" style="min-height:200px;"></div>
  `;

  // Load branches
  try {
    const br = await apiCall('/api/v1/branches');
    const sel = document.getElementById('cn-branch');
    if (br.success && br.data) {
      br.data.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.ma_dvcs || b.id || '';
        opt.textContent = (b.ten_dvcs || b.name || b.ma_dvcs || '').trim();
        sel.appendChild(opt);
      });
    }
  } catch(e) { /* không bắt buộc */ }

  async function runReport() {
    const fromPeriod = document.getElementById('cn-from').value;
    const toPeriod   = document.getElementById('cn-to').value;
    const maKh       = document.getElementById('cn-kh').value.trim();
    const branchVal  = document.getElementById('cn-branch').value;
    const resultEl   = document.getElementById('cn-result');
    const btn        = document.getElementById('cn-run');

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang tải...';
    resultEl.innerHTML = '<div class="loading-spinner" style="text-align:center;padding:60px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem;"></i></div>';

    try {
      const params = new URLSearchParams({ tk, from_period: fromPeriod, to_period: toPeriod });
      if (maKh)      params.append('ma_kh',    maKh);
      if (branchVal) params.append('ma_dvcs', branchVal);
      const res = await apiCall('/api/v1/reports/ar-ap-ledger?' + params.toString());
      if (!res.success) throw new Error(res.error?.message || 'Lỗi truy vấn');

      const { header, opening_balance, items, closing_balance } = res.data;
      const fmt   = v => (v == null || v === 0 ? '' : Number(v).toLocaleString('vi-VN'));
      const fmtZ  = v => (v == null ? '' : Number(v).toLocaleString('vi-VN'));

      const isAR   = tk === '131';
      const color  = isAR ? 'var(--primary)' : '#7c3aed';
      const fromMo = fromPeriod.substring(4,6), fromYr = fromPeriod.substring(0,4);
      const toMo   = toPeriod.substring(4,6),   toYr   = toPeriod.substring(0,4);
      const label  = `${String(fromMo).padStart(2,'0')}/${fromYr} – ${String(toMo).padStart(2,'0')}/${toYr}`;

      // Tổng phát sinh
      let totalNo = 0, totalCo = 0;
      items.forEach(r => { totalNo += r.ps_no || 0; totalCo += r.ps_co || 0; });

      const dataRows = items.map(r => {
        const dt = r.ngay_ct ? new Date(r.ngay_ct).toLocaleDateString('vi-VN') : '';
        return `<tr>
          <td style="padding:5px 10px;font-size:0.82rem;">${dt}</td>
          <td style="padding:5px 10px;font-size:0.82rem;"><code>${r.so_ct}</code></td>
          <td style="padding:5px 10px;font-size:0.82rem;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${r.dien_giai||''}">${r.dien_giai||''}</td>
          <td style="padding:5px 10px;font-size:0.82rem;color:var(--text-muted);">${r.ma_kh||''}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.82rem;">${fmt(r.ps_no)}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.82rem;">${fmt(r.ps_co)}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.82rem;font-weight:600;">${fmt(r.bal_debit)}</td>
          <td style="padding:5px 14px;text-align:right;font-size:0.82rem;font-weight:600;">${fmt(r.bal_credit)}</td>
        </tr>`;
      }).join('') || `<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-muted);">Không có phát sinh trong kỳ</td></tr>`;

      resultEl.innerHTML = `
        <div style="margin-bottom:12px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
          <span style="font-weight:700;font-size:1.05rem;color:${color};">SỔ CHI TIẾT CÔNG NỢ TK ${tk} — Kỳ: ${label}</span>
          ${header.ma_kh ? `<span style="font-size:0.85rem;padding:3px 10px;border-radius:12px;background:var(--bg-hover,#f0f4ff);border:1px solid var(--border-color);">Đối tác: <strong>${header.ma_kh}</strong></span>` : ''}
        </div>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;background:var(--bg-card);border:1px solid var(--border-color);border-radius:8px;overflow:hidden;">
            <thead>
              <tr style="background:${color};color:#fff;font-size:0.82rem;">
                <th style="padding:9px 10px;text-align:left;">Ngày CT</th>
                <th style="padding:9px 10px;text-align:left;">Số CT</th>
                <th style="padding:9px 10px;text-align:left;">Diễn giải</th>
                <th style="padding:9px 10px;text-align:left;">Mã KH</th>
                <th style="padding:9px 14px;text-align:right;">Nợ phát sinh</th>
                <th style="padding:9px 14px;text-align:right;">Có phát sinh</th>
                <th style="padding:9px 14px;text-align:right;">Dư Nợ</th>
                <th style="padding:9px 14px;text-align:right;">Dư Có</th>
              </tr>
            </thead>
            <tbody>
              <!-- Số dư đầu kỳ -->
              <tr style="background:var(--bg-hover,rgba(0,0,0,0.04));font-weight:700;font-style:italic;">
                <td colspan="4" style="padding:7px 10px;font-size:0.83rem;">Số dư đầu kỳ</td>
                <td></td><td></td>
                <td style="padding:7px 14px;text-align:right;font-size:0.83rem;">${fmtZ(opening_balance.debit)}</td>
                <td style="padding:7px 14px;text-align:right;font-size:0.83rem;">${fmtZ(opening_balance.credit)}</td>
              </tr>
              ${dataRows}
              <!-- Tổng cộng + Số dư cuối kỳ -->
              <tr style="border-top:2px solid var(--border-color);font-weight:700;background:var(--bg-hover,rgba(0,0,0,0.06));">
                <td colspan="4" style="padding:8px 10px;font-size:0.85rem;">Tổng phát sinh trong kỳ</td>
                <td style="padding:8px 14px;text-align:right;">${fmtZ(totalNo)}</td>
                <td style="padding:8px 14px;text-align:right;">${fmtZ(totalCo)}</td>
                <td colspan="2"></td>
              </tr>
              <tr style="font-weight:700;background:var(--bg-hover,rgba(0,0,0,0.06));font-style:italic;">
                <td colspan="4" style="padding:8px 10px;font-size:0.85rem;">Số dư cuối kỳ</td>
                <td colspan="2"></td>
                <td style="padding:8px 14px;text-align:right;">${fmtZ(closing_balance.debit)}</td>
                <td style="padding:8px 14px;text-align:right;">${fmtZ(closing_balance.credit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      resultEl.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${err.message}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-play"></i> Xem sổ';
    }
  }

  document.getElementById('cn-run').addEventListener('click', runReport);
  runReport();
}

async function loadArLedgerView() {
  await loadArApLedgerView('131', 'Sổ chi tiết công nợ phải thu (TK 131)');
}

async function loadApLedgerView() {
  await loadArApLedgerView('331', 'Sổ chi tiết công nợ phải trả (TK 331)');
}


  // --- Di chuyển vào trong closure (NAV-T04) — trước đây khai báo ngoài closure,
  //     tham chiếu tabContent/apiCall/showToast/menuNav không tồn tại ở scope đó ---
async function loadApprovalPendingView(){var UNC_ST={pending:{label:'Chờ duyệt',cls:'badge bg-warning text-dark'},approved:{label:'Đã duyệt',cls:'badge bg-info text-dark'}};tabContent.innerHTML='<div class="view-toolbar" style="display:flex;gap:12px;align-items:center;margin-bottom:16px;"><input id="ap-search" type="text" placeholder="Tìm số UNC..." class="form-control" style="max-width:340px;"><button id="ap-refresh" class="btn btn-outline-secondary btn-sm"><i class="fa-solid fa-rotate-right"></i> Làm mới</button><span id="ap-count" style="margin-left:auto;color:var(--text-muted);font-size:0.85rem;"></span></div><div id="ap-result"></div>';var se=document.getElementById('ap-search'),re=document.getElementById('ap-result'),ce=document.getElementById('ap-count');async function fetchAndRender(){var q=se.value.trim();re.innerHTML='<div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</div>';try{var res=await apiCall('/api/v1/vouchers/approval-pending'+(q?'?search='+encodeURIComponent(q):''));if(!res.success)throw new Error(res.error&&res.error.message||'Lỗi');var items=res.data&&res.data.items||[];ce.textContent=items.length+' UNC đang chờ xử lý';if(!items.length){re.innerHTML='<div class="empty-state" style="text-align:center;padding:60px 20px;"><i class="fa-solid fa-circle-check" style="font-size:3rem;color:var(--success);margin-bottom:16px;display:block;"></i><h3>Không có UNC nào đang chờ duyệt</h3><p>Tất cả ủy nhiệm chi đã được xử lý.</p></div>';return;}var rows=items.map(function(v){var st=UNC_ST[v.status]||{label:v.status,cls:'badge bg-secondary'};var ngay=v.ngay_ct?new Date(v.ngay_ct).toLocaleDateString('vi-VN'):'';var tien=v.so_tien!=null?Number(v.so_tien).toLocaleString('vi-VN')+' '+(v.ma_nt||'VND'):'';var wD=Math.floor((Date.now()-new Date(v.created_at).getTime())/86400000);var wS=wD>0?wD+' ngày':'Hôm nay';var na=v.status==='pending'?(v.nguoi_kiem_soat?'Chờ: '+v.nguoi_kiem_soat:'Chờ người duyệt'):'Chờ gửi NH';return'<tr><td><span class="'+st.cls+'" style="font-size:0.78rem;padding:3px 8px;">'+st.label+'</span></td><td>'+ngay+'</td><td><code>'+(v.so_unc||'')+'</code></td><td>'+(v.beneficiary_name||'')+'</td><td style="text-align:right;font-weight:500;">'+tien+'</td><td style="font-size:0.82rem;color:var(--text-muted);">'+na+'</td><td>'+wS+'</td><td><button class="btn btn-sm btn-outline-primary ap-goto" data-id="'+v.id+'" title="Mở UNC"><i class="fa-solid fa-arrow-up-right-from-square"></i></button>'+(v.status==='pending'?'<button class="btn btn-sm btn-outline-success ap-approve" data-id="'+v.id+'" data-so="'+(v.so_unc||'')+'" title="Duyệt"><i class="fa-solid fa-check"></i></button>':'')+'</td></tr>';}).join('');re.innerHTML='<div class="table-responsive"><table class="data-table" style="width:100%"><thead><tr><th>Trạng thái</th><th>Ngày CT</th><th>Số UNC</th><th>Người thụ hưởng</th><th>Số tiền</th><th>Người xử lý</th><th>Chờ</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>';re.querySelectorAll('.ap-goto').forEach(function(b){b.addEventListener('click',function(){MenuManager.setActive('bank-transfer-order',null,null);});});re.querySelectorAll('.ap-approve').forEach(function(b){b.addEventListener('click',async function(){var id=b.dataset.id,so=b.dataset.so;if(!confirm('Duyệt UNC "'+so+'"?'))return;b.disabled=true;b.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i>';try{var r=await apiCall('/api/v1/unc/'+id+'/approve',{method:'POST'});showToast('OK '+(r.data&&r.data.message||'Đã duyệt'),'success');fetchAndRender();}catch(e){showToast('ERR '+e.message,'error');b.disabled=false;b.innerHTML='<i class="fa-solid fa-check"></i>';}});});}
catch(err){re.innerHTML='<div class="alert alert-danger">'+err.message+'</div>';}}var apT;se.addEventListener('input',function(){clearTimeout(apT);apT=setTimeout(fetchAndRender,350);});document.getElementById('ap-refresh').addEventListener('click',fetchAndRender);fetchAndRender();}

async function loadUnpostedVouchersView(){var TM={PK1:{label:'Phiếu kế toán',cls:'badge bg-secondary',tab:'jv',vt:'PK1'},PT1:{label:'Phiếu thu',cls:'badge bg-success',tab:'cash-payment',vt:'PT1'},PC1:{label:'Phiếu chi',cls:'badge bg-danger',tab:'cash-payment',vt:'PC1'},BC1:{label:'Báo Có (NH)',cls:'badge bg-primary',tab:'bank-credit',vt:'BC1'},BN1:{label:'Báo Nợ (NH)',cls:'badge bg-warning text-dark',tab:'bank-credit',vt:'BN1'}};var AK=Object.keys(TM),af=[];if(!document.getElementById('uv-chip-style')){var cs=document.createElement('style');cs.id='uv-chip-style';cs.textContent='.uv-chip{border:1px solid var(--border-color);background:var(--bg-card);color:var(--text-muted);}.uv-chip.active{background:var(--primary);color:#fff;border-color:var(--primary);}';document.head.appendChild(cs);}tabContent.innerHTML='<div class="view-toolbar" style="display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap;"><input id="uv-search" type="text" placeholder="Tìm số CT, diễn giải..." class="form-control" style="max-width:300px;"><div id="uv-type-filters" style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-sm uv-chip active" data-type="">Tất cả</button>'+AK.map(function(t){return'<button class="btn btn-sm uv-chip" data-type="'+t+'">'+TM[t].label+'</button>';}).join('')+'</div><button id="uv-refresh" class="btn btn-outline-secondary btn-sm"><i class="fa-solid fa-rotate-right"></i></button><span id="uv-count" style="margin-left:auto;color:var(--text-muted);font-size:0.85rem;"></span></div><div id="uv-result"></div>';var se=document.getElementById('uv-search'),re=document.getElementById('uv-result'),ce=document.getElementById('uv-count');async function fetchAndRender(){var q=se.value.trim(),pp=new URLSearchParams();if(q)pp.set('search',q);if(af.length)pp.set('type_filter',af.join(','));var url='/api/v1/vouchers/unposted'+(pp.toString()?'?'+pp.toString():'');re.innerHTML='<div class="loading-spinner"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</div>';try{var res=await apiCall(url);if(!res.success)throw new Error(res.error&&res.error.message||'Lỗi');var items=res.data&&res.data.items||[];ce.textContent=items.length+' chứng từ chưa ghi sổ';if(!items.length){re.innerHTML='<div class="empty-state" style="text-align:center;padding:60px 20px;"><i class="fa-solid fa-circle-check" style="font-size:3rem;color:var(--success);margin-bottom:16px;display:block;"></i><h3>Không có chứng từ chưa ghi sổ</h3></div>';return;}var rows=items.map(function(v){var mc=String(v._typeMaCt||v.ma_ct||'').trim().toUpperCase(),m=TM[mc]||{label:mc,cls:'badge bg-secondary',tab:'jv',vt:mc};var ng=v.ngay_ct?new Date(v.ngay_ct).toLocaleDateString('vi-VN'):'';var tt=v.t_tien!=null?Number(v.t_tien).toLocaleString('vi-VN')+' đ':'';var sr=String(v.stt_rec||'').trim(),sc=String(v.so_ct||'').trim(),dg=String(v.dien_giai||'').trim(),lp=v.nguoi_lap?String(v.nguoi_lap).trim():'';return'<tr><td><span class="'+m.cls+'" style="font-size:0.78rem;padding:3px 8px;">'+m.label+'</span></td><td>'+ng+'</td><td><code>'+sc+'</code></td><td style="text-align:right;font-weight:500;">'+tt+'</td><td style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+dg+'">'+dg+'</td><td style="font-size:0.82rem;color:var(--text-muted);">'+lp+'</td><td style="white-space:nowrap;"><button class="btn btn-sm btn-outline-primary uv-open" data-tab="'+m.tab+'" data-vt="'+m.vt+'" title="Mở"><i class="fa-solid fa-arrow-up-right-from-square"></i></button> <button class="btn btn-sm btn-outline-success uv-post" data-type="'+mc+'" data-id="'+sr+'" data-so="'+sc+'" title="Ghi sổ"><i class="fa-solid fa-check"></i></button></td></tr>';}).join('');re.innerHTML='<div class="table-responsive"><table class="data-table" style="width:100%"><thead><tr><th>Loại CT</th><th>Ngày CT</th><th>Số CT</th><th>Số tiền</th><th>Diễn giải</th><th>Người lập</th><th style="width:80px;"></th></tr></thead><tbody>'+rows+'</tbody></table></div>';re.querySelectorAll('.uv-open').forEach(function(b){b.addEventListener('click',function(){MenuManager.setActive(b.dataset.tab,null,b.dataset.vt);});});re.querySelectorAll('.uv-post').forEach(function(b){b.addEventListener('click',async function(){var t=b.dataset.type,i=b.dataset.id,s=b.dataset.so;if(!confirm('Ghi sổ "'+s+'" ('+t+')?'))return;b.disabled=true;b.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i>';try{var r=await apiCall('/api/v1/vouchers/'+t+'/'+i+'/post',{method:'POST'});if(r.success){showToast('OK Đã ghi sổ '+s,'success');fetchAndRender();}else{showToast('ERR '+(r.error&&r.error.message||'Lỗi'),'error');b.disabled=false;b.innerHTML='<i class="fa-solid fa-check"></i>';}}catch(e){showToast('ERR '+e.message,'error');b.disabled=false;b.innerHTML='<i class="fa-solid fa-check"></i>';}});});}catch(err){re.innerHTML='<div class="alert alert-danger">'+err.message+'</div>';}}document.querySelectorAll('.uv-chip').forEach(function(c){c.addEventListener('click',function(){document.querySelectorAll('.uv-chip').forEach(function(x){x.classList.remove('active');});c.classList.add('active');af=c.dataset.type?[c.dataset.type]:[];fetchAndRender();});});var uvT;se.addEventListener('input',function(){clearTimeout(uvT);uvT=setTimeout(fetchAndRender,350);});document.getElementById('uv-refresh').addEventListener('click',fetchAndRender);fetchAndRender();}

// ═══════════════════════════════════════════════════════════════════════════
//  PAY-ADJ-T01 — Điều chỉnh công (hr_attendance_adjustments)
// ═══════════════════════════════════════════════════════════════════════════
async function loadPayAdjView() {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const ADJ_TYPES = [
    { value: 'THEM_CONG',   label: 'Thêm ngày công' },
    { value: 'TRU_CONG',    label: 'Trừ ngày công' },
    { value: 'THEM_GIO_OT', label: 'Thêm giờ OT' },
    { value: 'TAM_UNG',     label: 'Tạm ứng lương' },
    { value: 'KHAC',        label: 'Khác' },
  ];
  const adjTypeLabel = v => (ADJ_TYPES.find(t => t.value === v) || { label: v }).label;
  const IS = 'padding:8px 12px;background:rgba(255,255,255,0.04);border:1px solid var(--border-color);color:var(--text-main);border-radius:var(--radius-sm);outline:none;font-size:13px;';

  tabContent.innerHTML = `
    <div class="glass-card data-table-container">
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:16px;">
        <div style="display:flex;flex-direction:column;">
          <label style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Kỳ (tháng/năm)</label>
          <input type="month" id="adj-period" value="${thisMonth}" style="${IS}">
        </div>
        <div style="display:flex;flex-direction:column;">
          <label style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Mã nhân viên</label>
          <input type="text" id="adj-emp" placeholder="Để trống = tất cả" style="${IS}min-width:160px;">
        </div>
        <button id="btn-adj-search" class="btn btn-secondary"><i class="fa-solid fa-search"></i> Tìm</button>
        <button id="btn-adj-add" class="btn btn-primary" style="margin-left:auto;">
          <i class="fa-solid fa-plus"></i> Thêm điều chỉnh
        </button>
      </div>
      <div id="adj-table-wrap">
        <div style="text-align:center;padding:32px;color:var(--text-muted);">
          <i class="fa-solid fa-spinner fa-spin"></i> Đang tải...
        </div>
      </div>
    </div>`;

  async function loadAdjTable() {
    const wrap = document.getElementById('adj-table-wrap');
    if (!wrap) return;
    wrap.innerHTML = '<div style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i></div>';
    const periodRaw = document.getElementById('adj-period').value;
    const period = periodRaw ? periodRaw.replace('-', '') : '';
    const emp = document.getElementById('adj-emp').value.trim();
    let qs = '';
    if (period) qs += `period=${period}`;
    if (emp) qs += `${qs ? '&' : ''}employee_id=${encodeURIComponent(emp)}`;
    try {
      const res = await apiCall(`/api/v1/payroll/adjustments${qs ? '?' + qs : ''}`);
      const items = res.data || [];
      if (!items.length) {
        wrap.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted);">
          <i class="fa-solid fa-sliders" style="font-size:2rem;opacity:0.3;"></i>
          <p style="margin-top:8px;">Chưa có bản ghi điều chỉnh nào.</p></div>`;
        return;
      }
      const rows = items.map(r => `<tr>
        <td><code>${r.emp_code}</code><br><small style="color:var(--text-muted);">${r.full_name}</small></td>
        <td><strong>${r.period ? r.period.slice(4,6) + '/' + r.period.slice(0,4) : ''}</strong></td>
        <td>${adjTypeLabel(r.adj_type)}</td>
        <td style="text-align:right;font-weight:600;">${Number(r.adj_days).toLocaleString('vi-VN')}</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${r.note||''}">${r.note || '—'}</td>
        <td style="font-size:12px;color:var(--text-muted);">${r.created_by || '—'}</td>
        <td>
          <div class="action-btns">
            <button class="btn-icon btn-edit adj-edit-btn" title="Sửa"
              data-id="${r.id}" data-type="${r.adj_type}" data-days="${r.adj_days}"
              data-note="${(r.note||'').replace(/"/g,'&quot;')}" data-emp="${r.emp_code}" data-period="${r.period}">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="btn-icon btn-delete adj-del-btn" title="Xóa" data-id="${r.id}" data-emp="${r.emp_code}">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>`).join('');
      wrap.innerHTML = `
        <table class="data-table" style="font-size:13px;">
          <thead><tr>
            <th>Nhân viên</th><th>Kỳ</th><th>Loại điều chỉnh</th>
            <th style="text-align:right;">Số ngày/giờ</th>
            <th>Ghi chú</th><th>Người lập</th>
            <th style="width:80px;text-align:center;">Thao tác</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="padding:8px 4px;font-size:12px;color:var(--text-muted);">${items.length} bản ghi</div>`;
      wrap.querySelectorAll('.adj-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => openAdjModal({
          id: btn.dataset.id, adj_type: btn.dataset.type,
          adj_days: btn.dataset.days, note: btn.dataset.note,
          emp_code: btn.dataset.emp, period: btn.dataset.period,
        }));
      });
      wrap.querySelectorAll('.adj-del-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteAdj(btn.dataset.id, btn.dataset.emp));
      });
    } catch (e) {
      wrap.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}</div>`;
    }
  }

  function openAdjModal(data = {}) {
    const isEdit = !!data.id;
    const periodVal = data.period
      ? data.period.slice(0, 4) + '-' + data.period.slice(4, 6)
      : document.getElementById('adj-period').value;
    const IS2 = 'width:100%;' + IS + 'margin-top:4px;display:block;';
    const typeOpts = ADJ_TYPES.map(t =>
      `<option value="${t.value}" ${data.adj_type === t.value ? 'selected' : ''}>${t.label}</option>`).join('');
    const html = `<form id="adj-form" autocomplete="off">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div><label style="font-size:12px;color:var(--text-muted);">Mã nhân viên *</label>
          <input id="adj-f-emp" type="text" style="${IS2}" value="${data.emp_code||''}" ${isEdit?'readonly':''} required></div>
        <div><label style="font-size:12px;color:var(--text-muted);">Kỳ *</label>
          <input id="adj-f-period" type="month" style="${IS2}" value="${periodVal}" ${isEdit?'readonly':''} required></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
        <div><label style="font-size:12px;color:var(--text-muted);">Loại điều chỉnh *</label>
          <select id="adj-f-type" style="${IS2}" required>${typeOpts}</select></div>
        <div><label style="font-size:12px;color:var(--text-muted);">Số ngày / giờ *</label>
          <input id="adj-f-days" type="number" step="0.001" style="${IS2}" value="${data.adj_days||''}" required></div>
      </div>
      <div style="margin-top:12px;"><label style="font-size:12px;color:var(--text-muted);">Ghi chú</label>
        <input id="adj-f-note" type="text" style="${IS2}" value="${data.note||''}" maxlength="300"></div>
      <div id="adj-form-err" class="alert alert-danger hidden" style="margin-top:10px;font-size:13px;"></div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;border-top:1px solid var(--border-color);padding-top:14px;">
        <button type="button" class="btn btn-action" id="adj-cancel-btn">Hủy</button>
        <button type="submit" class="btn btn-primary" id="adj-save-btn">
          <i class="fa-solid fa-floppy-disk"></i> ${isEdit ? 'Cập nhật' : 'Lưu'}
        </button>
      </div>
    </form>`;
    openModal(isEdit ? 'Sửa điều chỉnh công' : 'Thêm điều chỉnh công', html);
    document.getElementById('adj-cancel-btn').addEventListener('click', closeModal);
    document.getElementById('adj-form').addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = document.getElementById('adj-form-err');
      errEl.classList.add('hidden');
      const saveBtn = document.getElementById('adj-save-btn');
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu…';
      const periodStr = (document.getElementById('adj-f-period').value || '').replace('-', '');
      const payload = {
        period:   periodStr,
        emp_code: document.getElementById('adj-f-emp').value.trim(),
        adj_type: document.getElementById('adj-f-type').value,
        adj_days: document.getElementById('adj-f-days').value,
        note:     document.getElementById('adj-f-note').value.trim(),
      };
      try {
        let res;
        if (isEdit) {
          res = await apiCall(`/api/v1/payroll/adjustments/${data.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } else {
          res = await apiCall('/api/v1/payroll/adjustments', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        }
        if (!res.success) throw new Error(res.error?.message || 'Lỗi không xác định');
        closeModal();
        showToast(`✅ ${isEdit ? 'Đã cập nhật' : 'Đã thêm'} điều chỉnh công`, 'success');
        loadAdjTable();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> ${isEdit ? 'Cập nhật' : 'Lưu'}`;
      }
    });
  }

  async function deleteAdj(id, empCode) {
    if (!confirm(`Xóa bản ghi điều chỉnh của nhân viên ${empCode}?`)) return;
    try {
      const res = await apiCall(`/api/v1/payroll/adjustments/${id}`, { method: 'DELETE' });
      if (!res.success) throw new Error(res.error?.message);
      showToast('✅ Đã xóa bản ghi điều chỉnh', 'success');
      loadAdjTable();
    } catch (e) {
      showToast(`❌ ${e.message}`, 'error');
    }
  }

  document.getElementById('btn-adj-search').addEventListener('click', loadAdjTable);
  document.getElementById('adj-period').addEventListener('change', loadAdjTable);
  document.getElementById('btn-adj-add').addEventListener('click', () => openAdjModal());
  document.getElementById('adj-emp').addEventListener('keypress', e => { if (e.key === 'Enter') loadAdjTable(); });
  await loadAdjTable();
}

// ═══════════════════════════════════════════════════════════════════════════
//  PAY-SLIP-T01 — Phiếu lương cá nhân (xem + in)
// ═══════════════════════════════════════════════════════════════════════════
async function loadPaySlipView() {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const fmtVND = v => Number(v || 0).toLocaleString('vi-VN') + ' ₫';
  const RUN_STATUS = { '0': 'Nháp', '1': 'Đã duyệt', '2': 'Đã ghi sổ' };
  const IS = 'padding:8px 12px;background:rgba(255,255,255,0.04);border:1px solid var(--border-color);color:var(--text-main);border-radius:var(--radius-sm);outline:none;font-size:13px;';

  tabContent.innerHTML = `
    <div class="glass-card data-table-container">
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:16px;">
        <div style="display:flex;flex-direction:column;">
          <label style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Kỳ *</label>
          <input type="month" id="slip-period" value="${thisMonth}" style="${IS}">
        </div>
        <div style="display:flex;flex-direction:column;">
          <label style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Mã nhân viên</label>
          <input type="text" id="slip-emp" placeholder="Để trống = tất cả" style="${IS}min-width:160px;">
        </div>
        <button id="btn-slip-search" class="btn btn-primary">
          <i class="fa-solid fa-search"></i> Tìm
        </button>
      </div>
      <div id="slip-table-wrap">
        <div style="text-align:center;padding:32px;color:var(--text-muted);">
          <i class="fa-solid fa-spinner fa-spin"></i> Đang tải...
        </div>
      </div>
    </div>`;

  async function loadSlipTable() {
    const wrap = document.getElementById('slip-table-wrap');
    if (!wrap) return;
    wrap.innerHTML = '<div style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i></div>';
    const periodRaw = document.getElementById('slip-period').value;
    const period = periodRaw ? periodRaw.replace('-', '') : '';
    const emp = document.getElementById('slip-emp').value.trim();
    let qs = '';
    if (period) qs += `period=${period}`;
    if (emp) qs += `${qs ? '&' : ''}employee_id=${encodeURIComponent(emp)}`;
    try {
      const res = await apiCall(`/api/v1/payroll/slips${qs ? '?' + qs : ''}`);
      const items = res.data || [];
      if (!items.length) {
        wrap.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted);">
          <i class="fa-solid fa-file-lines" style="font-size:2rem;opacity:0.3;"></i>
          <p style="margin-top:8px;">Không tìm thấy phiếu lương. Hãy tính lương trước ở tab Kỳ lương.</p>
        </div>`;
        return;
      }
      const rows = items.map(r => {
        const statusLbl = RUN_STATUS[String(r.run_status)] || String(r.run_status);
        const statusColor = r.run_status == 2 ? '#4ade80' : r.run_status == 1 ? '#a5b4fc' : '#fbbf24';
        return `<tr style="cursor:pointer;" class="slip-row"
            data-run="${r.run_id}" data-emp="${r.emp_id}"
            data-name="${r.full_name}" data-code="${r.emp_code}">
          <td><code>${r.emp_code}</code></td>
          <td>${r.full_name}</td>
          <td>${r.dept_code || ''}</td>
          <td style="text-align:right;">${fmtVND(r.base_salary)}</td>
          <td style="text-align:right;">${fmtVND(r.allowance)}</td>
          <td style="text-align:right;color:#f87171;">${fmtVND(r.total_deduction)}</td>
          <td style="text-align:right;font-weight:700;color:#4ade80;">${fmtVND(r.net_pay)}</td>
          <td><span style="background:rgba(0,0,0,0.2);color:${statusColor};padding:3px 8px;border-radius:99px;font-size:11px;">${statusLbl}</span></td>
        </tr>`;
      }).join('');
      wrap.innerHTML = `
        <table class="data-table" style="font-size:13px;">
          <thead><tr>
            <th>Mã NV</th><th>Họ tên</th><th>Phòng ban</th>
            <th style="text-align:right;">Lương CB</th>
            <th style="text-align:right;">Phụ cấp</th>
            <th style="text-align:right;">Khấu trừ</th>
            <th style="text-align:right;">Thực lĩnh</th>
            <th>Trạng thái</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="padding:8px 4px;font-size:12px;color:var(--text-muted);">${items.length} nhân viên — Click vào hàng để xem chi tiết & in phiếu</div>`;
      wrap.querySelectorAll('.slip-row').forEach(row => {
        row.addEventListener('click', () => openSlipModal(
          row.dataset.run, row.dataset.emp, row.dataset.name, row.dataset.code));
      });
    } catch (e) {
      wrap.innerHTML = `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}</div>`;
    }
  }

  async function openSlipModal(runId, empId, fullName, empCode) {
    openModal(`Phiếu lương — ${empCode}: ${fullName}`,
      '<div style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</div>');
    try {
      const res = await apiCall(`/api/v1/payroll/slips/${runId}/${empId}`);
      const d = res.data;
      const em = d.emp;
      const periodStr = em.period
        ? String(em.period).slice(4, 6) + '/' + String(em.period).slice(0, 4) : '';
      const earningRows = (d.earnings || []).map(l => `
        <tr>
          <td>${l.comp_code}</td>
          <td style="color:var(--success);text-align:right;font-weight:600;">
            ${fmtVND(parseFloat(l.amount||0) + parseFloat(l.adjustment||0))}
          </td>
          <td style="font-size:11px;color:var(--text-muted);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${l.trace||''}">${l.trace||''}</td>
        </tr>`).join('');
      const deductRows = (d.deductions || []).map(l => `
        <tr>
          <td>${l.comp_code}</td>
          <td style="color:#f87171;text-align:right;font-weight:600;">
            (${fmtVND(parseFloat(l.amount||0) + parseFloat(l.adjustment||0))})
          </td>
          <td style="font-size:11px;color:var(--text-muted);">${l.trace||''}</td>
        </tr>`).join('');
      const bodyHtml = `
        <div id="slip-print-content">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;border-bottom:2px solid var(--border-color);padding-bottom:12px;">
            <div>
              <h4 style="margin:0;font-size:16px;">PHIẾU LƯƠNG THÁNG ${periodStr}</h4>
              <div style="font-size:13px;color:var(--text-muted);margin-top:4px;">
                <strong>${em.emp_code}</strong> — ${em.full_name}
                ${em.dept_code ? ' | Phòng ban: ' + em.dept_code : ''}
                ${em.position ? ' | ' + em.position : ''}
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                Ngày công tiêu chuẩn: <strong>${em.std_workdays}</strong> ngày
              </div>
            </div>
            <button id="btn-print-slip" class="btn btn-secondary" style="font-size:12px;padding:6px 14px;white-space:nowrap;">
              <i class="fa-solid fa-print"></i> In phiếu
            </button>
          </div>
          <table class="data-table" style="font-size:13px;margin-bottom:16px;">
            <thead><tr><th>Khoản mục</th><th style="text-align:right;">Số tiền</th><th>Diễn giải</th></tr></thead>
            <tbody>
              ${(d.earnings||[]).length ? `
              <tr><td colspan="3" style="background:rgba(99,102,241,0.08);font-weight:600;padding:5px 10px;font-size:12px;">THU NHẬP</td></tr>
              ${earningRows}` : ''}
              ${(d.deductions||[]).length ? `
              <tr><td colspan="3" style="background:rgba(239,68,68,0.08);font-weight:600;padding:5px 10px;font-size:12px;">KHẤU TRỪ</td></tr>
              ${deductRows}` : ''}
            </tbody>
            <tfoot>
              <tr style="background:rgba(34,197,94,0.1);">
                <td colspan="2" style="text-align:right;font-weight:800;font-size:15px;padding:14px 10px;">
                  THỰC LĨNH: <span style="color:#4ade80;font-size:17px;">${fmtVND(d.netPay)}</span>
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          <div style="display:flex;gap:24px;font-size:12px;color:var(--text-muted);padding-top:4px;">
            <span>Tổng thu nhập: <strong style="color:#4ade80;">${fmtVND(d.totalEarning)}</strong></span>
            <span>Tổng khấu trừ: <strong style="color:#f87171;">${fmtVND(d.totalDeduction)}</strong></span>
          </div>
        </div>`;
      const modalBody = document.getElementById('modal-body');
      if (modalBody) modalBody.innerHTML = bodyHtml;
      document.getElementById('btn-print-slip')?.addEventListener('click', () => {
        const content = document.getElementById('slip-print-content').innerHTML;
        const win = window.open('', '_blank', 'width=780,height=900,scrollbars=yes');
        win.document.write(`<!DOCTYPE html><html><head><title>Phiếu lương ${em.emp_code}</title>
          <style>
            body{font-family:Arial,sans-serif;margin:0;padding:24px;color:#111;font-size:13px;}
            table{width:100%;border-collapse:collapse;margin:12px 0;}
            th,td{border:1px solid #ddd;padding:7px 10px;}
            th{background:#f3f4f6;font-size:12px;}
            h4{font-size:16px;margin:0 0 4px;}
            @media print{button{display:none!important;}}
          </style></head><body>${content}
          <script>window.onload=()=>{window.print();};<\/script></body></html>`);
        win.document.close();
      });
    } catch (e) {
      const modalBody = document.getElementById('modal-body');
      if (modalBody) modalBody.innerHTML =
        `<div class="alert alert-danger"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}</div>`;
    }
  }

  document.getElementById('btn-slip-search').addEventListener('click', loadSlipTable);
  document.getElementById('slip-period').addEventListener('change', loadSlipTable);
  document.getElementById('slip-emp').addEventListener('keypress', e => { if (e.key === 'Enter') loadSlipTable(); });
  await loadSlipTable();
}
});

