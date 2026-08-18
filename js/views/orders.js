import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { orderStatusBadge, emptyState, openPicker, pillSelectHtml } from '../components/ui.js';
import { formatVND, formatDateTime, debounce } from '../utils.js';

export const title = 'Đơn hàng';
let activeStatus = 'all';
let query = '';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Đơn hàng', actions: [{ action: 'search', icon: 'search' }] });
  bindHeaderActions(headerEl, {
    search: () => { document.getElementById('search-input')?.focus(); },
  });
}

export function render(contentEl, filterEl) {
  const ui = S.getUi();
  const counts = S.ordersStatusCounts(ui.storeId);
  const chips = [{ id: 'all', label: 'Tất cả', count: Object.values(counts).reduce((a, b) => a + b, 0) }, ...S.ORDER_STATUS.map((s) => ({ id: s.id, label: s.label, count: counts[s.id] }))];

  filterEl.innerHTML = `
    <div class="filter-row">
      ${pillSelectHtml('pill-store', ui.storeId === 'all' ? 'Tất cả cửa hàng' : S.getStore(ui.storeId)?.name || 'Cửa hàng')}
    </div>
    <div style="padding:8px 14px 0">
      <div class="search-box mb-8">${icon('search', 'icon-sm')}<input id="search-input" placeholder="Tìm theo mã đơn, tên khách..." value="${query}"/></div>
      <div class="chip-row">
        ${chips.map((c) => `<button class="chip ${activeStatus === c.id ? 'active' : ''}" data-status="${c.id}">${c.label} (${c.count})</button>`).join('')}
      </div>
    </div>
  `;
  filterEl.querySelector('#pill-store').addEventListener('click', () => {
    openPicker({
      title: 'Chọn cửa hàng',
      options: [{ value: 'all', label: 'Tất cả cửa hàng' }, ...S.listStores().map((s) => ({ value: s.id, label: s.name }))],
      selected: ui.storeId,
      onSelect: (val) => S.setUi({ storeId: val }),
    });
  });
  filterEl.querySelectorAll('[data-status]').forEach((chip) => {
    chip.addEventListener('click', () => { activeStatus = chip.dataset.status; render(contentEl, filterEl); });
  });
  filterEl.querySelector('#search-input').addEventListener('input', debounce((e) => { query = e.target.value; drawList(contentEl, ui); }, 200));

  drawList(contentEl, ui);

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.innerHTML = icon('plus', 'icon-lg');
  fab.addEventListener('click', () => { location.hash = '#/ban-hang'; });
  document.body.appendChild(fab);
}

function drawList(contentEl, ui) {
  const list = S.listOrders({ storeId: ui.storeId, status: activeStatus, q: query.trim().toLowerCase() });
  contentEl.innerHTML = list.length ? list.map((o) => {
    const status = S.ORDER_STATUS_MAP[o.status];
    const customer = o.customerId ? S.getCustomer(o.customerId) : null;
    const store = S.getStore(o.storeId);
    return `
    <div class="card order-card">
      <div class="oc-top">
        <span class="oc-code">Mã đơn hàng: ${o.code}</span>
        ${orderStatusBadge(status)}
      </div>
      <div class="oc-line"><span>Cửa hàng</span><b>${store ? store.name : ''}</b></div>
      <div class="oc-line"><span>Tổng thu</span><b>${formatVND(o.total)}</b></div>
      <div class="oc-line"><span>Khách hàng</span><b>${customer ? customer.name : 'Khách lẻ'}</b></div>
      <div class="oc-line"><span>Ngày tạo</span><b>${formatDateTime(o.createdAt)}</b></div>
      <div class="oc-foot"><a href="#/don-hang/${o.id}" class="link-more">Xem chi tiết →</a></div>
    </div>`;
  }).join('') : `<div class="card card-pad">${emptyState({ iconName: 'receipt', title: 'Không có đơn hàng', message: 'Chưa có đơn hàng nào phù hợp với bộ lọc.' })}</div>`;
}
