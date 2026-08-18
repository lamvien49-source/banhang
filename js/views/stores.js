import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader } from '../components/shell.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatVND, formatNumber, colorFor, initials } from '../utils.js';

export const title = 'Cửa hàng';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Cửa hàng' });
}

export function render(contentEl, filterEl) {
  filterEl.innerHTML = '';
  const [from, to] = S.periodRange('thang_nay');
  const stores = S.listStores();

  contentEl.innerHTML = `
    <div class="card card-pad">
      ${stores.map((s) => {
        const revenue = S.revenueTotal(from, to, s.id);
        const orders = S.listOrders({ storeId: s.id }).filter((o) => o.status !== 'huy').length;
        const lowStock = S.lowStockProducts(s.id).length;
        return `
        <div class="list-row" data-id="${s.id}" style="cursor:pointer">
          <div class="row-thumb" style="background:${colorFor(s.id)}">${icon('store', 'icon-sm')}</div>
          <div class="row-main">
            <div class="row-title">${s.name}</div>
            <div class="row-sub">${s.city} · ${formatNumber(orders)} đơn hàng${lowStock ? ` · ${lowStock} SP sắp hết` : ''}</div>
          </div>
          <div class="row-end">
            <div class="amount">${formatVND(revenue)}</div>
            <div class="amount-sub">Doanh thu th.này</div>
          </div>
        </div>`;
      }).join('')}
    </div>
  `;

  contentEl.querySelectorAll('[data-id]').forEach((row) => {
    row.addEventListener('click', () => { S.setUi({ storeId: row.dataset.id }); location.hash = '#/'; });
  });

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.innerHTML = icon('plus', 'icon-lg');
  fab.addEventListener('click', () => openStoreForm());
  document.body.appendChild(fab);
}

function openStoreForm() {
  const close = openModal({
    title: 'Thêm cửa hàng',
    bodyHtml: `
      <form id="store-form">
        <div class="field"><label>Tên cửa hàng</label><input name="name" required placeholder="VD: Việt Phát Store - Đà Nẵng"/></div>
        <div class="field"><label>Tỉnh / Thành phố</label><input name="city" placeholder="VD: Đà Nẵng"/></div>
      </form>
    `,
    footHtml: `<button class="btn btn-primary btn-block" id="btn-save">Thêm cửa hàng</button>`,
    onMount(sheet, closeFn) {
      sheet.querySelector('#btn-save').addEventListener('click', () => {
        const form = sheet.querySelector('#store-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        S.addStore({ name: fd.get('name').trim(), city: fd.get('city').trim() });
        toast('Đã thêm cửa hàng mới', 'success');
        closeFn();
      });
    },
  });
}
