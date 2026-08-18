import * as S from './state.js';
import { buildShell, updateActiveNav } from './components/shell.js';
import { closeAllModals } from './components/modal.js';

import * as Dashboard from './views/dashboard.js';
import * as Products from './views/products.js';
import * as Inventory from './views/inventory.js';
import * as Sales from './views/sales.js';
import * as Orders from './views/orders.js';
import * as OrderDetail from './views/orderDetail.js';
import * as Customers from './views/customers.js';
import * as CustomerDetail from './views/customerDetail.js';
import * as Reports from './views/reports.js';
import * as Stores from './views/stores.js';
import * as Settings from './views/settings.js';

S.init();

const routes = [
  { re: /^#\/$/, view: Dashboard },
  { re: /^#\/san-pham$/, view: Products },
  { re: /^#\/kho$/, view: Inventory },
  { re: /^#\/ban-hang$/, view: Sales },
  { re: /^#\/don-hang$/, view: Orders },
  { re: /^#\/don-hang\/([^/]+)$/, view: OrderDetail, params: ['id'] },
  { re: /^#\/khach-hang$/, view: Customers },
  { re: /^#\/khach-hang\/([^/]+)$/, view: CustomerDetail, params: ['id'] },
  { re: /^#\/bao-cao$/, view: Reports },
  { re: /^#\/cua-hang$/, view: Stores },
  { re: /^#\/cai-dat$/, view: Settings },
];

let root;
let currentView = null;

export function navigate(hash) {
  location.hash = hash;
}

function matchRoute(hash) {
  for (const r of routes) {
    const m = hash.match(r.re);
    if (m) {
      const params = {};
      (r.params || []).forEach((name, i) => { params[name] = decodeURIComponent(m[i + 1]); });
      return { view: r.view, params };
    }
  }
  return null;
}

function clearFabs() {
  document.querySelectorAll('.fab').forEach((el) => el.remove());
}

function renderRoute() {
  let hash = location.hash || '#/';
  const match = matchRoute(hash);
  if (!match) {
    location.hash = '#/';
    return;
  }
  currentView = match.view;
  closeAllModals();
  const headerEl = document.getElementById('app-header');
  const filterEl = document.getElementById('filter-slot');
  const contentEl = document.getElementById('app-content');
  clearFabs();
  filterEl.innerHTML = '';
  contentEl.scrollTop = 0;
  window.scrollTo(0, 0);

  if (match.view.renderHeader) match.view.renderHeader(headerEl, match.params);
  match.view.render(contentEl, filterEl, match.params);
  updateActiveNav(hash);
}

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  root = document.getElementById('root');
  buildShell(root);
  renderRoute();
});

S.subscribe(() => {
  // Cập nhật lại giao diện hiện tại khi dữ liệu thay đổi (trừ khi đang trong modal thao tác)
  if (currentView) renderRoute();
});
