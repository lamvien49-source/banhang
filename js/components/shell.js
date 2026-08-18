import { icon } from '../icons.js';
import { openModal } from './modal.js';

export const NAV = [
  { path: '#/', label: 'Tổng quan', icon: 'home', primary: true },
  { path: '#/san-pham', label: 'Sản phẩm', icon: 'box', primary: true },
  { path: '#/kho', label: 'Kho hàng', icon: 'warehouse', primary: true },
  { path: '#/ban-hang', label: 'Bán hàng', icon: 'cart', primary: true },
  { path: '#/don-hang', label: 'Đơn hàng', icon: 'receipt', primary: true },
  { path: '#/khach-hang', label: 'Khách hàng & Công nợ', icon: 'users', primary: false, group: 'Kinh doanh' },
  { path: '#/bao-cao', label: 'Báo cáo', icon: 'chart', primary: false, group: 'Phân tích' },
  { path: '#/cua-hang', label: 'Cửa hàng', icon: 'store', primary: false, group: 'Hệ thống' },
  { path: '#/cai-dat', label: 'Cài đặt', icon: 'settings', primary: false, group: 'Hệ thống' },
];

function matchPath(navPath, current) {
  if (navPath === '#/') return current === '#/' || current === '' || current === '#';
  return current === navPath || current.startsWith(navPath + '/');
}

export function buildShell(root) {
  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="logo-mark">VP</div>
          <div>
            <strong>Việt Phát Store</strong>
            <span>Quản lý bán hàng</span>
          </div>
        </div>
        <nav class="sidebar-nav" id="sidebar-nav"></nav>
      </aside>
      <div class="main-col">
        <header class="app-header" id="app-header"></header>
        <div id="filter-slot"></div>
        <main class="app-content" id="app-content"></main>
      </div>
      <nav class="bottom-nav" id="bottom-nav"></nav>
    </div>
  `;
  renderSidebarNav();
  renderBottomNav();
}

function renderSidebarNav() {
  const el = document.getElementById('sidebar-nav');
  let html = '';
  let lastGroup = null;
  NAV.forEach((item) => {
    if (item.group && item.group !== lastGroup) {
      html += `<div class="nav-group-title">${item.group}</div>`;
      lastGroup = item.group;
    } else if (!item.group && lastGroup !== 'main') {
      lastGroup = 'main';
    }
    html += `<a href="${item.path}" data-path="${item.path}">${icon(item.icon)}<span>${item.label}</span></a>`;
  });
  el.innerHTML = html;
}

function renderBottomNav() {
  const el = document.getElementById('bottom-nav');
  const primary = NAV.filter((n) => n.primary);
  const more = NAV.filter((n) => !n.primary);
  el.innerHTML = primary.map((item) => `
    <a href="${item.path}" data-path="${item.path}">${icon(item.icon)}<span>${item.label}</span></a>
  `).join('') + `
    <button class="more-btn" id="more-nav-btn">${icon('more')}<span>Thêm</span></button>
  `;
  el.querySelector('#more-nav-btn').addEventListener('click', () => {
    openModal({
      title: 'Thêm',
      bodyHtml: `<div class="flex-col gap-6">${more.map((item) => `
        <a href="${item.path}" data-close-more class="list-row" style="border:none;padding:10px 4px;">
          <div class="row-thumb" style="background:var(--info-bg);color:var(--color-primary-dark)">${icon(item.icon, 'icon-sm')}</div>
          <div class="row-main"><div class="row-title">${item.label}</div></div>
          ${icon('chevronRight', 'icon-sm')}
        </a>`).join('')}</div>`,
      onMount(sheet, close) {
        sheet.querySelectorAll('[data-close-more]').forEach((a) => a.addEventListener('click', close));
      },
    });
  });
}

export function updateActiveNav(hash) {
  document.querySelectorAll('.sidebar-nav a, .bottom-nav a').forEach((a) => {
    a.classList.toggle('active', matchPath(a.dataset.path, hash));
  });
  const moreBtn = document.getElementById('more-nav-btn');
  if (moreBtn) {
    const isMoreActive = NAV.some((n) => !n.primary && matchPath(n.path, hash));
    moreBtn.classList.toggle('active', isMoreActive);
  }
}

/** Render phần tiêu đề header dùng chung cho các trang danh sách. */
export function pageHeader({ title, back, actions = [] }) {
  return `
    <div class="app-header-inner flex items-center gap-8" style="width:100%">
      ${back ? `<button class="icon-btn back-btn" id="btn-back">${icon('arrowLeft')}</button>` : `<div class="avatar">VP</div>`}
      <h1>${title}</h1>
      <div class="header-actions">
        ${actions.map((a) => `<button class="icon-btn" data-action="${a.action}">${icon(a.icon)}</button>`).join('')}
      </div>
    </div>
  `;
}

export function bindHeaderActions(headerEl, handlers) {
  const backBtn = headerEl.querySelector('#btn-back');
  if (backBtn && handlers.back) backBtn.addEventListener('click', handlers.back);
  headerEl.querySelectorAll('[data-action]').forEach((btn) => {
    const act = btn.dataset.action;
    if (handlers[act]) btn.addEventListener('click', handlers[act]);
  });
}
