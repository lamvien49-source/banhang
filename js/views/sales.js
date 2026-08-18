import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader } from '../components/shell.js';
import { openPicker, pillSelectHtml, emptyState } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { formatVND, formatNumber, colorFor, initials, debounce } from '../utils.js';

export const title = 'Bán hàng';

let cart = { storeId: null, customerId: 'cust_le', items: {}, discount: 0, paymentType: 'tien_mat', paidAmount: 0, note: '' };
let query = '';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Bán hàng' });
}

export function render(contentEl, filterEl) {
  const stores = S.listStores();
  if (!cart.storeId || !stores.find((s) => s.id === cart.storeId)) {
    cart.storeId = S.getUi().storeId !== 'all' ? S.getUi().storeId : stores[0]?.id;
  }

  filterEl.innerHTML = `<div class="filter-row">${pillSelectHtml('pill-store', S.getStore(cart.storeId)?.name || 'Chọn cửa hàng')}</div>`;
  filterEl.querySelector('#pill-store').addEventListener('click', () => {
    openPicker({
      title: 'Bán hàng tại cửa hàng',
      options: stores.map((s) => ({ value: s.id, label: s.name })),
      selected: cart.storeId,
      onSelect: (val) => { cart.storeId = val; cart.items = {}; render(contentEl, filterEl); },
    });
  });

  draw(contentEl);
}

function customerLabel() {
  const c = S.getCustomer(cart.customerId);
  return c ? c.name : 'Khách lẻ';
}

function cartLines() {
  return Object.values(cart.items).filter((it) => it.qty > 0);
}
function subtotal() { return cartLines().reduce((s, it) => s + it.qty * it.price, 0); }

function draw(contentEl) {
  const lines = cartLines();
  const sub = subtotal();
  const discount = Math.min(cart.discount, sub);
  const total = Math.max(0, sub - discount);
  if (cart.paymentType === 'tien_mat') cart.paidAmount = total;
  if (cart.paymentType === 'no') cart.paidAmount = 0;
  const debt = total - (cart.paymentType === 'mot_phan' ? Math.min(cart.paidAmount, total) : cart.paidAmount);

  let products = S.listProducts();
  if (query.trim()) {
    const q = query.trim().toLowerCase();
    products = products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }

  contentEl.innerHTML = `
    <div class="dash-two-col">
      <div>
        <div class="card card-pad mb-10">
          <button class="list-row w-full" id="btn-customer" style="border:none;background:none;cursor:pointer;padding:2px 0">
            <div class="row-thumb" style="background:var(--info-bg);color:var(--color-primary-dark)">${icon('users', 'icon-sm')}</div>
            <div class="row-main">
              <div class="row-sub">Khách hàng</div>
              <div class="row-title">${customerLabel()}</div>
            </div>
            ${icon('chevronRight', 'icon-sm')}
          </button>
        </div>

        <div class="card card-pad">
          <div class="search-box mb-10">${icon('search', 'icon-sm')}<input id="search-input" placeholder="Tìm sản phẩm để thêm vào đơn..." value="${query}"/></div>
          <div id="product-pick-list" style="max-height:420px;overflow-y:auto">
            ${products.length ? products.map((p) => {
              const stock = S.stockOf(p, cart.storeId);
              return `
              <div class="list-row" data-add="${p.id}" style="cursor:${stock > 0 ? 'pointer' : 'not-allowed'};opacity:${stock > 0 ? 1 : .45}">
                <div class="row-thumb" style="background:${colorFor(p.id)}">${initials(p.name)}</div>
                <div class="row-main">
                  <div class="row-title">${p.name}</div>
                  <div class="row-sub">${formatVND(p.price)} · Tồn: ${formatNumber(stock)} ${p.unit}</div>
                </div>
                ${icon('plus', 'icon-sm')}
              </div>`;
            }).join('') : emptyState({ iconName: 'box', title: 'Không tìm thấy', message: 'Thử từ khóa khác.' })}
          </div>
        </div>
      </div>

      <div>
        <div class="card card-pad">
          <div class="section-head"><h2>Giỏ hàng (${lines.length})</h2></div>
          ${lines.length ? lines.map((it) => {
            const p = S.getProduct(it.productId);
            return `
            <div class="list-row">
              <div class="row-thumb" style="background:${colorFor(it.productId)}">${initials(p.name)}</div>
              <div class="row-main">
                <div class="row-title">${p.name}</div>
                <div class="row-sub">${formatVND(it.price)} x ${it.qty}</div>
              </div>
              <div class="flex items-center gap-6">
                <button class="icon-btn" data-dec="${it.productId}" style="width:26px;height:26px;border:1px solid var(--border-strong)">${icon('minus', 'icon-sm')}</button>
                <span class="fw-700" style="min-width:18px;text-align:center">${it.qty}</span>
                <button class="icon-btn" data-inc="${it.productId}" style="width:26px;height:26px;border:1px solid var(--border-strong)">${icon('plus', 'icon-sm')}</button>
              </div>
            </div>`;
          }).join('') : emptyState({ iconName: 'cart', title: 'Giỏ hàng trống', message: 'Chọn sản phẩm bên trái để thêm vào đơn.' })}
        </div>

        <div class="card card-pad mt-16">
          <div class="oc-line"><span>Tạm tính</span><b>${formatVND(sub)}</b></div>
          <div class="oc-line items-center">
            <span>Giảm giá</span>
            <input type="number" id="discount-input" min="0" step="1000" value="${cart.discount}" style="width:120px;text-align:right;border:1px solid var(--border-strong);border-radius:8px;padding:5px 8px;font-size:13px"/>
          </div>
          <div class="oc-line" style="font-size:15px;padding-top:8px;border-top:1px dashed var(--border);margin-top:6px"><span class="fw-700">Tổng cộng</span><b style="color:var(--color-primary)">${formatVND(total)}</b></div>

          <div class="field mt-16">
            <label>Hình thức thanh toán</label>
            <div class="radio-row">
              <div class="radio-opt ${cart.paymentType === 'tien_mat' ? 'active' : ''}" data-pay="tien_mat">Tiền mặt</div>
              <div class="radio-opt ${cart.paymentType === 'no' ? 'active' : ''}" data-pay="no">Ghi nợ toàn bộ</div>
              <div class="radio-opt ${cart.paymentType === 'mot_phan' ? 'active' : ''}" data-pay="mot_phan">Thanh toán một phần</div>
            </div>
          </div>
          ${cart.paymentType === 'mot_phan' ? `
            <div class="field">
              <label>Số tiền khách trả trước</label>
              <input type="number" id="paid-input" min="0" step="1000" max="${total}" value="${cart.paidAmount}"/>
            </div>` : ''}
          ${debt > 0 ? `<div class="field-hint text-danger mb-8">Khách còn nợ lại: ${formatVND(debt)}</div>` : ''}

          <button class="btn btn-primary btn-block" id="btn-checkout" ${!lines.length ? 'disabled' : ''}>
            ${icon('check', 'icon-sm')} Tạo đơn hàng · ${formatVND(total)}
          </button>
        </div>
      </div>
    </div>
  `;

  contentEl.querySelector('#btn-customer').addEventListener('click', () => {
    openPicker({
      title: 'Chọn khách hàng',
      options: S.listCustomers().map((c) => ({ value: c.id, label: c.name + (c.phone ? ` · ${c.phone}` : '') })),
      selected: cart.customerId,
      onSelect: (val) => { cart.customerId = val; draw(contentEl); },
    });
  });

  contentEl.querySelector('#search-input').addEventListener('input', debounce((e) => { query = e.target.value; draw(contentEl); }, 200));

  contentEl.querySelectorAll('[data-add]').forEach((row) => {
    row.addEventListener('click', () => {
      const p = S.getProduct(row.dataset.add);
      const stock = S.stockOf(p, cart.storeId);
      const cur = cart.items[p.id] || { productId: p.id, qty: 0, price: p.price };
      if (cur.qty >= stock) { toast('Không đủ tồn kho', 'error'); return; }
      cur.qty += 1;
      cart.items[p.id] = cur;
      draw(contentEl);
    });
  });
  contentEl.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = S.getProduct(btn.dataset.inc);
      const stock = S.stockOf(p, cart.storeId);
      if (cart.items[p.id].qty >= stock) { toast('Không đủ tồn kho', 'error'); return; }
      cart.items[p.id].qty += 1;
      draw(contentEl);
    });
  });
  contentEl.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.dec;
      cart.items[id].qty -= 1;
      if (cart.items[id].qty <= 0) delete cart.items[id];
      draw(contentEl);
    });
  });

  const discountInput = contentEl.querySelector('#discount-input');
  if (discountInput) discountInput.addEventListener('change', (e) => { cart.discount = Number(e.target.value) || 0; draw(contentEl); });
  const paidInput = contentEl.querySelector('#paid-input');
  if (paidInput) paidInput.addEventListener('change', (e) => { cart.paidAmount = Number(e.target.value) || 0; draw(contentEl); });

  contentEl.querySelectorAll('[data-pay]').forEach((opt) => {
    opt.addEventListener('click', () => { cart.paymentType = opt.dataset.pay; draw(contentEl); });
  });

  const checkoutBtn = contentEl.querySelector('#btn-checkout');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      try {
        const order = S.createOrder({
          storeId: cart.storeId,
          customerId: cart.customerId,
          items: cartLines().map((it) => ({ productId: it.productId, qty: it.qty, price: it.price })),
          discount: cart.discount,
          paymentType: cart.paymentType,
          paidAmount: cart.paidAmount,
          note: cart.note,
        });
        cart = { storeId: cart.storeId, customerId: 'cust_le', items: {}, discount: 0, paymentType: 'tien_mat', paidAmount: 0, note: '' };
        toast(`Đã tạo đơn hàng #${order.code}`, 'success');
        location.hash = `#/don-hang/${order.id}`;
      } catch (err) {
        toast(err.message || 'Có lỗi khi tạo đơn hàng', 'error');
      }
    });
  }
}
