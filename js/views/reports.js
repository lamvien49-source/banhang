import * as S from '../state.js';
import { pageHeader } from '../components/shell.js';
import { openPicker, pillSelectHtml, PERIOD_LABEL, PERIOD_OPTIONS, emptyState } from '../components/ui.js';
import { donutChart } from '../components/charts.js';
import { formatVND, formatNumber, colorFor, colorAt } from '../utils.js';

export const title = 'Báo cáo';
let mainTab = 'doanhthu';
let subTab = 'cuahang';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Báo cáo' });
}

export function render(contentEl, filterEl) {
  const ui = S.getUi();
  filterEl.innerHTML = `
    <div class="filter-row">${pillSelectHtml('pill-period', PERIOD_LABEL[ui.period])}</div>
    <div style="padding:8px 14px 0">
      <div class="tabs mb-10">
        <button data-main="doanhthu" class="${mainTab === 'doanhthu' ? 'active' : ''}">Doanh thu</button>
        <button data-main="donhang" class="${mainTab === 'donhang' ? 'active' : ''}">Đơn hàng</button>
      </div>
      <div class="subtabs">
        <button data-sub="cuahang" class="${subTab === 'cuahang' ? 'active' : ''}">Theo cửa hàng</button>
        <button data-sub="sanpham" class="${subTab === 'sanpham' ? 'active' : ''}">Theo sản phẩm</button>
        <button data-sub="khachhang" class="${subTab === 'khachhang' ? 'active' : ''}">Theo khách hàng</button>
      </div>
    </div>
  `;
  filterEl.querySelector('#pill-period').addEventListener('click', () => {
    openPicker({ title: 'Chọn thời gian', options: PERIOD_OPTIONS, selected: ui.period, onSelect: (val) => S.setUi({ period: val }) });
  });
  filterEl.querySelectorAll('[data-main]').forEach((btn) => btn.addEventListener('click', () => { mainTab = btn.dataset.main; render(contentEl, filterEl); }));
  filterEl.querySelectorAll('[data-sub]').forEach((btn) => btn.addEventListener('click', () => { subTab = btn.dataset.sub; render(contentEl, filterEl); }));

  const [from, to] = S.periodRange(ui.period);
  if (mainTab === 'doanhthu') renderRevenue(contentEl, from, to); else renderOrders(contentEl, from, to);
}

function renderRevenue(contentEl, from, to) {
  if (subTab === 'cuahang') {
    const revByStore = S.revenueByStore(from, to).filter((r) => r.value > 0);
    const profitByStore = S.profitByStore(from, to).filter((r) => r.value > 0);
    contentEl.innerHTML = `
      <div class="dash-two-col">
        <div class="card card-pad mb-10">
          <div class="section-head"><h2>Doanh thu theo cửa hàng</h2></div>
          ${revByStore.length ? donutChart(revByStore.map((r, i) => ({ label: r.store.name, value: r.value, color: colorAt(i) }))) : emptyState({ title: 'Chưa có dữ liệu', message: 'Không có doanh thu trong kỳ này.' })}
        </div>
        <div class="card card-pad">
          <div class="section-head"><h2>Lợi nhuận theo cửa hàng</h2></div>
          ${profitByStore.length ? donutChart(profitByStore.map((r, i) => ({ label: r.store.name, value: Math.max(0, r.value), color: colorAt(i) }))) : emptyState({ title: 'Chưa có dữ liệu', message: 'Không có lợi nhuận trong kỳ này.' })}
        </div>
      </div>
    `;
  } else if (subTab === 'sanpham') {
    const top = S.topProducts(from, to, 'all', 10);
    contentEl.innerHTML = `
      <div class="card card-pad">
        <div class="section-head"><h2>Sản phẩm bán chạy</h2></div>
        ${top.length ? top.map((r, i) => `
          <div class="list-row">
            <div class="row-thumb" style="background:${colorFor(r.product.id)}">${i + 1}</div>
            <div class="row-main">
              <div class="row-title">${r.product.name}</div>
              <div class="row-sub">Đã bán: ${formatNumber(r.qty)} ${r.product.unit}</div>
            </div>
            <div class="row-end"><div class="amount">${formatVND(r.revenue)}</div></div>
          </div>`).join('') : emptyState({ iconName: 'box', title: 'Chưa có dữ liệu', message: 'Không có sản phẩm bán ra trong kỳ này.' })}
      </div>
    `;
  } else {
    const map = new Map();
    S.listOrders({}).forEach((o) => {
      const d = new Date(o.createdAt);
      if (d < from || d > to || o.status === 'huy') return;
      const key = o.customerId || 'khach_le';
      const cur = map.get(key) || { revenue: 0, orders: 0 };
      cur.revenue += o.total; cur.orders += 1;
      map.set(key, cur);
    });
    const rows = [...map.entries()].map(([id, v]) => ({ customer: S.getCustomer(id), ...v }))
      .filter((r) => r.customer).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
    contentEl.innerHTML = `
      <div class="card card-pad">
        <div class="section-head"><h2>Khách hàng mua nhiều nhất</h2></div>
        ${rows.length ? rows.map((r, i) => `
          <div class="list-row">
            <div class="row-thumb" style="background:${colorFor(r.customer.id)}">${i + 1}</div>
            <div class="row-main">
              <div class="row-title">${r.customer.name}</div>
              <div class="row-sub">${formatNumber(r.orders)} đơn hàng</div>
            </div>
            <div class="row-end"><div class="amount">${formatVND(r.revenue)}</div></div>
          </div>`).join('') : emptyState({ iconName: 'users', title: 'Chưa có dữ liệu', message: 'Không có đơn hàng trong kỳ này.' })}
      </div>
    `;
  }
}

function renderOrders(contentEl, from, to) {
  const counts = {};
  S.ORDER_STATUS.forEach((s) => { counts[s.id] = 0; });
  let inRangeTotal = 0;
  S.listOrders({}).forEach((o) => {
    const d = new Date(o.createdAt);
    if (d < from || d > to) return;
    counts[o.status] += 1;
    inRangeTotal += 1;
  });
  const segs = S.ORDER_STATUS.filter((s) => counts[s.id] > 0).map((s, i) => ({ label: s.label, value: counts[s.id], color: colorAt(i) }));

  const byStore = S.listStores().map((store) => {
    let n = 0, revenue = 0;
    S.listOrders({ storeId: store.id }).forEach((o) => {
      const d = new Date(o.createdAt);
      if (d < from || d > to) return;
      n += 1;
      if (o.status !== 'huy') revenue += o.total;
    });
    return { store, n, revenue };
  }).filter((r) => r.n > 0).sort((a, b) => b.n - a.n);

  contentEl.innerHTML = `
    <div class="dash-two-col">
      <div class="card card-pad mb-10">
        <div class="section-head"><h2>Phân bổ theo trạng thái (${inRangeTotal})</h2></div>
        ${segs.length ? donutChart(segs) : emptyState({ title: 'Chưa có dữ liệu', message: 'Không có đơn hàng trong kỳ này.' })}
      </div>
      <div class="card card-pad">
        <div class="section-head"><h2>Đơn hàng theo cửa hàng</h2></div>
        ${byStore.length ? byStore.map((r) => `
          <div class="table-store-row">
            <span class="name">${r.store.name}</span>
            <span class="val">${formatNumber(r.n)} đơn · ${formatVND(r.revenue)}</span>
          </div>`).join('') : emptyState({ title: 'Chưa có dữ liệu', message: 'Không có đơn hàng trong kỳ này.' })}
      </div>
    </div>
  `;
}
