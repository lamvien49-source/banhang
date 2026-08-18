import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { emptyState } from '../components/ui.js';
import { openModal, confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatVND, formatNumber, colorFor, initials, debounce } from '../utils.js';

export const title = 'Sản phẩm';
let query = '';
let activeCategory = 'all';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Sản phẩm' });
}

function productRow(p) {
  const stock = S.totalStock(p);
  const low = S.isLowStock(p, 'all');
  const cat = S.listCategories().find((c) => c.id === p.categoryId);
  return `
    <div class="list-row" data-id="${p.id}" style="cursor:pointer">
      <div class="row-thumb" style="background:${colorFor(p.id)}">${initials(p.name)}</div>
      <div class="row-main">
        <div class="row-title">${p.name}</div>
        <div class="row-sub">${p.sku} · ${cat ? cat.name : 'Chưa phân loại'} · ${p.unit}</div>
      </div>
      <div class="row-end">
        <div class="amount">${formatVND(p.price)}</div>
        <div class="amount-sub ${low ? 'text-danger' : ''}">${low ? icon('alert', 'icon-sm') : ''} Tồn: ${formatNumber(stock)}</div>
      </div>
    </div>`;
}

export function render(contentEl, filterEl) {
  filterEl.innerHTML = `
    <div style="padding:10px 14px 0">
      <div class="search-box">${icon('search', 'icon-sm')}<input id="search-input" placeholder="Tìm sản phẩm theo tên, mã SKU..." value="${query}"/></div>
    </div>
    <div class="chip-row" style="padding:10px 14px 6px" id="cat-chips">
      <button class="chip ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">Tất cả</button>
      ${S.listCategories().map((c) => `<button class="chip ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">${c.name}</button>`).join('')}
    </div>
  `;

  const doFilter = () => {
    let list = S.listProducts();
    if (activeCategory !== 'all') list = list.filter((p) => p.categoryId === activeCategory);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    return list;
  };

  function draw() {
    const list = doFilter();
    contentEl.innerHTML = `
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-8">
          <span class="text-sm text-muted">${list.length} sản phẩm</span>
        </div>
        ${list.length ? list.map(productRow).join('') : emptyState({ iconName: 'box', title: 'Không có sản phẩm', message: 'Thử từ khóa khác hoặc thêm sản phẩm mới.' })}
      </div>
    `;
    contentEl.querySelectorAll('[data-id]').forEach((row) => {
      row.addEventListener('click', () => openProductForm(S.getProduct(row.dataset.id)));
    });
  }

  filterEl.querySelector('#search-input').addEventListener('input', debounce((e) => { query = e.target.value; draw(); }, 200));
  filterEl.querySelectorAll('[data-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.cat;
      filterEl.querySelectorAll('[data-cat]').forEach((c) => c.classList.toggle('active', c === chip));
      draw();
    });
  });

  draw();

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.innerHTML = icon('plus', 'icon-lg');
  fab.addEventListener('click', () => openProductForm(null));
  document.body.appendChild(fab);
}

function openProductForm(product) {
  const isEdit = !!product;
  const stores = S.listStores();
  const close = openModal({
    title: isEdit ? 'Sửa sản phẩm' : 'Thêm sản phẩm',
    bodyHtml: `
      <form id="product-form">
        <div class="field">
          <label>Tên sản phẩm</label>
          <input name="name" required value="${product ? escapeAttr(product.name) : ''}" placeholder="VD: Nước suối Lavie 500ml"/>
        </div>
        <div class="field-row">
          <div class="field">
            <label>Mã SKU</label>
            <input name="sku" value="${product ? escapeAttr(product.sku) : ''}" placeholder="Tự tạo nếu để trống"/>
          </div>
          <div class="field">
            <label>Đơn vị tính</label>
            <input name="unit" value="${product ? escapeAttr(product.unit) : 'cái'}"/>
          </div>
        </div>
        <div class="field">
          <label>Danh mục</label>
          <select name="categoryId">
            <option value="">-- Chọn danh mục --</option>
            ${S.listCategories().map((c) => `<option value="${c.id}" ${product?.categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <div class="field">
            <label>Giá vốn</label>
            <input name="costPrice" type="number" min="0" step="1000" value="${product ? product.costPrice : ''}"/>
          </div>
          <div class="field">
            <label>Giá bán</label>
            <input name="price" type="number" min="0" step="1000" required value="${product ? product.price : ''}"/>
          </div>
        </div>
        <div class="field">
          <label>Tồn kho tối thiểu (cảnh báo)</label>
          <input name="minStock" type="number" min="0" value="${product ? product.minStock : 10}"/>
        </div>
        ${isEdit ? `
          <div class="field-hint">Tồn kho hiện tại theo cửa hàng — điều chỉnh tại mục <b>Kho hàng</b>.</div>
          <div class="flex-col gap-6 mt-8">
            ${stores.map((s) => `<div class="table-store-row"><span class="name">${s.name}</span><span class="val">${formatNumber(S.stockOf(product, s.id))}</span></div>`).join('')}
          </div>
        ` : `
          <div class="field-hint mb-8">Nhập số lượng tồn kho ban đầu cho từng cửa hàng (có thể để trống).</div>
          <div class="flex-col gap-6" id="init-stock-rows">
            ${stores.map((s) => `
              <div class="field" style="margin-bottom:8px">
                <label>${s.name}</label>
                <input type="number" min="0" name="stock_${s.id}" value="0"/>
              </div>`).join('')}
          </div>
        `}
      </form>
    `,
    footHtml: `
      ${isEdit ? `<button class="btn btn-danger-outline" id="btn-delete">${icon('trash', 'icon-sm')}</button>` : ''}
      <button class="btn btn-primary btn-block" id="btn-save">${isEdit ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</button>
    `,
    onMount(sheet, closeFn) {
      sheet.querySelector('#btn-save').addEventListener('click', () => {
        const form = sheet.querySelector('#product-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const data = {
          name: fd.get('name').trim(),
          sku: fd.get('sku').trim(),
          unit: fd.get('unit').trim() || 'cái',
          categoryId: fd.get('categoryId') || null,
          costPrice: fd.get('costPrice'),
          price: fd.get('price'),
          minStock: fd.get('minStock'),
        };
        if (isEdit) {
          S.updateProduct(product.id, data);
          toast('Đã cập nhật sản phẩm', 'success');
        } else {
          const stockByStore = {};
          stores.forEach((s) => {
            const v = Number(fd.get(`stock_${s.id}`)) || 0;
            if (v > 0) stockByStore[s.id] = 0;
          });
          const newProduct = S.addProduct(data);
          stores.forEach((s) => {
            const v = Number(fd.get(`stock_${s.id}`)) || 0;
            if (v > 0) {
              S.createInventoryTransaction({ type: 'nhap', productId: newProduct.id, storeId: s.id, qty: v, note: 'Nhập kho ban đầu' });
            }
          });
          toast('Đã thêm sản phẩm mới', 'success');
        }
        closeFn();
      });
      const delBtn = sheet.querySelector('#btn-delete');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          closeFn();
          confirmDialog({
            title: 'Xóa sản phẩm?',
            message: `Bạn chắc chắn muốn xóa "${product.name}"? Lịch sử đơn hàng liên quan sẽ vẫn được giữ lại.`,
            confirmLabel: 'Xóa sản phẩm', danger: true,
            onConfirm: () => { S.deleteProduct(product.id); toast('Đã xóa sản phẩm', 'success'); },
          });
        });
      }
    },
  });
  return close;
}

function escapeAttr(s) { return String(s).replace(/"/g, '&quot;'); }
