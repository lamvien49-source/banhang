import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { openPicker, pillSelectHtml, emptyState } from '../components/ui.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatNumber, formatDateTime, colorFor, initials, debounce } from '../utils.js';

export const title = 'Kho hàng';
let tab = 'ton_kho';
let query = '';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Kho hàng' });
}

const TX_META = {
  nhap: { label: 'Nhập kho', icon: 'download', badge: 'badge-green', sign: '+' },
  xuat: { label: 'Xuất kho', icon: 'upload', badge: 'badge-red', sign: '-' },
  dieu_chuyen: { label: 'Chuyển kho', icon: 'swap', badge: 'badge-blue', sign: '' },
  ban_hang: { label: 'Bán hàng', icon: 'cart', badge: 'badge-gray', sign: '-' },
  hoan_kho: { label: 'Hoàn kho (hủy đơn)', icon: 'refresh', badge: 'badge-yellow', sign: '+' },
};

export function render(contentEl, filterEl) {
  const ui = S.getUi();
  filterEl.innerHTML = `
    <div class="filter-row">
      ${pillSelectHtml('pill-store', ui.storeId === 'all' ? 'Tất cả cửa hàng' : S.getStore(ui.storeId)?.name || 'Cửa hàng')}
    </div>
    <div style="padding:8px 14px 0">
      <div class="tabs">
        <button data-tab="ton_kho" class="${tab === 'ton_kho' ? 'active' : ''}">Tồn kho</button>
        <button data-tab="lich_su" class="${tab === 'lich_su' ? 'active' : ''}">Lịch sử nhập xuất</button>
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
  filterEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { tab = btn.dataset.tab; render(contentEl, filterEl); });
  });

  if (tab === 'ton_kho') renderStockTab(contentEl, ui.storeId); else renderHistoryTab(contentEl, ui.storeId);

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.innerHTML = icon('plus', 'icon-lg');
  fab.addEventListener('click', () => openStockTxForm(ui.storeId));
  document.body.appendChild(fab);
}

function renderStockTab(contentEl, storeId) {
  contentEl.innerHTML = `
    <div style="padding:0 0 10px">
      <div class="search-box">${icon('search', 'icon-sm')}<input id="search-input" placeholder="Tìm sản phẩm..." value="${query}"/></div>
    </div>
    <div class="card card-pad" id="stock-list"></div>
  `;
  const drawList = () => {
    let list = S.listProducts();
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    const listEl = contentEl.querySelector('#stock-list');
    if (!list.length) { listEl.innerHTML = emptyState({ iconName: 'warehouse', title: 'Không tìm thấy sản phẩm', message: 'Thử từ khóa khác.' }); return; }
    listEl.innerHTML = list.map((p) => {
      const qty = storeId === 'all' ? S.totalStock(p) : S.stockOf(p, storeId);
      const low = S.isLowStock(p, storeId);
      return `
      <div class="list-row" data-id="${p.id}" style="cursor:pointer">
        <div class="row-thumb" style="background:${colorFor(p.id)}">${initials(p.name)}</div>
        <div class="row-main">
          <div class="row-title">${p.name}</div>
          <div class="row-sub">${p.sku} · Tối thiểu: ${formatNumber(p.minStock)}</div>
        </div>
        <div class="row-end">
          <div class="amount ${low ? 'text-danger' : ''}">${formatNumber(qty)} ${p.unit}</div>
          ${low ? `<div class="amount-sub text-danger">${icon('alert', 'icon-sm')} Sắp hết</div>` : ''}
        </div>
      </div>`;
    }).join('');
    listEl.querySelectorAll('[data-id]').forEach((row) => {
      row.addEventListener('click', () => openStockTxForm(storeId, row.dataset.id));
    });
  };
  contentEl.querySelector('#search-input').addEventListener('input', debounce((e) => { query = e.target.value; drawList(); }, 200));
  drawList();
}

function renderHistoryTab(contentEl, storeId) {
  const list = S.listInventoryTx({ storeId }).slice(0, 100);
  contentEl.innerHTML = `
    <div class="card card-pad">
      ${list.length ? list.map((tx) => {
        const meta = TX_META[tx.type];
        const product = S.getProduct(tx.productId);
        const store = S.getStore(tx.storeId);
        const toStore = tx.toStoreId ? S.getStore(tx.toStoreId) : null;
        return `
        <div class="list-row">
          <div class="row-thumb" style="background:var(--surface-alt);color:var(--text)">${icon(meta.icon, 'icon-sm')}</div>
          <div class="row-main">
            <div class="row-title">${product ? product.name : 'Sản phẩm đã xóa'}</div>
            <div class="row-sub">${store ? store.name : ''}${toStore ? ' → ' + toStore.name : ''} · ${formatDateTime(tx.date)}${tx.note ? ' · ' + tx.note : ''}</div>
          </div>
          <div class="row-end">
            <span class="badge ${meta.badge}">${meta.label}</span>
            <div class="amount-sub mt-4">${meta.sign}${formatNumber(tx.qty)}</div>
          </div>
        </div>`;
      }).join('') : emptyState({ iconName: 'clipboard', title: 'Chưa có giao dịch', message: 'Lịch sử nhập/xuất kho sẽ hiển thị tại đây.' })}
    </div>
  `;
}

function openStockTxForm(defaultStoreId, defaultProductId) {
  const stores = S.listStores();
  const products = S.listProducts();
  let type = 'nhap';
  const fixedStore = defaultStoreId && defaultStoreId !== 'all' ? defaultStoreId : stores[0]?.id;

  const close = openModal({
    title: 'Nhập / xuất / chuyển kho',
    bodyHtml: `
      <form id="tx-form">
        <div class="field">
          <label>Loại giao dịch</label>
          <div class="radio-row" id="type-row">
            <div class="radio-opt active" data-type="nhap">${icon('download', 'icon-sm')} Nhập kho</div>
            <div class="radio-opt" data-type="xuat">${icon('upload', 'icon-sm')} Xuất kho</div>
            <div class="radio-opt" data-type="dieu_chuyen">${icon('swap', 'icon-sm')} Chuyển kho</div>
          </div>
        </div>
        <div class="field">
          <label>Sản phẩm</label>
          <select name="productId" required>
            ${products.map((p) => `<option value="${p.id}" ${p.id === defaultProductId ? 'selected' : ''}>${p.name}</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <div class="field">
            <label id="store-label">Cửa hàng</label>
            <select name="storeId">${stores.map((s) => `<option value="${s.id}" ${s.id === fixedStore ? 'selected' : ''}>${s.name}</option>`).join('')}</select>
          </div>
          <div class="field" id="to-store-field" style="display:none">
            <label>Chuyển đến</label>
            <select name="toStoreId">${stores.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field">
          <label>Số lượng</label>
          <input type="number" name="qty" min="1" value="1" required/>
        </div>
        <div class="field">
          <label>Ghi chú</label>
          <input name="note" placeholder="VD: Nhập hàng từ NCC..."/>
        </div>
      </form>
    `,
    footHtml: `<button class="btn btn-primary btn-block" id="btn-save">Lưu giao dịch</button>`,
    onMount(sheet, closeFn) {
      sheet.querySelectorAll('[data-type]').forEach((opt) => {
        opt.addEventListener('click', () => {
          type = opt.dataset.type;
          sheet.querySelectorAll('[data-type]').forEach((o) => o.classList.toggle('active', o === opt));
          sheet.querySelector('#to-store-field').style.display = type === 'dieu_chuyen' ? '' : 'none';
          sheet.querySelector('#store-label').textContent = type === 'dieu_chuyen' ? 'Chuyển từ' : 'Cửa hàng';
        });
      });
      sheet.querySelector('#btn-save').addEventListener('click', () => {
        const form = sheet.querySelector('#tx-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const storeId = fd.get('storeId');
        const toStoreId = fd.get('toStoreId');
        if (type === 'dieu_chuyen' && storeId === toStoreId) {
          toast('Cửa hàng nguồn và đích phải khác nhau', 'error');
          return;
        }
        try {
          S.createInventoryTransaction({
            type, productId: fd.get('productId'), storeId,
            toStoreId: type === 'dieu_chuyen' ? toStoreId : null,
            qty: Number(fd.get('qty')), note: fd.get('note'),
          });
          toast('Đã ghi nhận giao dịch kho', 'success');
          closeFn();
        } catch (err) {
          toast(err.message || 'Có lỗi xảy ra', 'error');
        }
      });
    },
  });
  return close;
}
