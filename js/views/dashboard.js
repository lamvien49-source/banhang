import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { statTile, openPicker, pillSelectHtml, PERIOD_LABEL, PERIOD_OPTIONS } from '../components/ui.js';
import { lineChartSvg } from '../components/charts.js';
import { formatVND, formatNumber, addDays, startOfDay } from '../utils.js';

export const title = 'Tổng quan';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Tổng quan', actions: [{ action: 'search', icon: 'search' }] });
  bindHeaderActions(headerEl, {
    search: () => { location.hash = '#/don-hang'; },
  });
}

function storeOptions() {
  return [{ value: 'all', label: 'Tất cả cửa hàng' }, ...S.listStores().map((s) => ({ value: s.id, label: s.name }))];
}

export function render(contentEl, filterEl) {
  const ui = S.getUi();

  filterEl.innerHTML = `
    <div class="filter-row">
      ${pillSelectHtml('pill-period', PERIOD_LABEL[ui.period])}
      ${pillSelectHtml('pill-store', ui.storeId === 'all' ? 'Tất cả cửa hàng' : S.getStore(ui.storeId)?.name || 'Cửa hàng')}
    </div>
  `;
  filterEl.querySelector('#pill-period').addEventListener('click', () => {
    openPicker({
      title: 'Chọn thời gian', options: PERIOD_OPTIONS, selected: ui.period,
      onSelect: (val) => S.setUi({ period: val }),
    });
  });
  filterEl.querySelector('#pill-store').addEventListener('click', () => {
    openPicker({
      title: 'Chọn cửa hàng', options: storeOptions(), selected: ui.storeId,
      onSelect: (val) => S.setUi({ storeId: val }),
    });
  });

  const [from, to] = S.periodRange(ui.period);
  const spanDays = Math.max(1, Math.round((to - from) / 86400000) + 1);
  const [prevFrom, prevTo] = [addDays(from, -spanDays), addDays(from, -1)];

  const revenue = S.revenueTotal(from, to, ui.storeId);
  const revenuePrev = S.revenueTotal(prevFrom, prevTo, ui.storeId) || 0;
  const revenueTrend = revenuePrev ? Math.round(((revenue - revenuePrev) / revenuePrev) * 100) : null;

  const orders = S.listOrders({ storeId: ui.storeId }).filter((o) => {
    const d = new Date(o.createdAt);
    return d >= from && d <= to && o.status !== 'huy';
  });
  const productsSold = S.productsSoldTotal(from, to, ui.storeId);
  const customerIds = new Set(orders.map((o) => o.customerId).filter(Boolean));

  const days = Math.min(14, spanDays);
  const curSeries = S.revenueSeries(days, ui.storeId).map((p) => p.value);
  const prevSeries = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(addDays(from, -(i + 1)));
    prevSeries.push(S.revenueTotal(day, addDays(day, 1), ui.storeId));
  }

  const statusCounts = S.ordersStatusCounts(ui.storeId);
  const storesRevenue = S.revenueByStore(from, to).sort((a, b) => b.value - a.value);

  contentEl.innerHTML = `
    <div class="dash-two-col">
      <div>
        <div class="section">
          <div class="grid-4 dash-stats">
            ${statTile({ label: 'Doanh thu', value: revenue, trend: revenueTrend, colorClass: 'c-green', iconName: 'wallet' })}
            ${statTile({ label: 'Đơn hàng', value: orders.length, format: 'number', colorClass: 'c-pink', iconName: 'receipt' })}
            ${statTile({ label: 'Khách hàng', value: customerIds.size, format: 'number', colorClass: 'c-blue', iconName: 'users' })}
            ${statTile({ label: 'Sản phẩm bán ra', value: productsSold, format: 'number', colorClass: 'c-purple', iconName: 'box' })}
          </div>
        </div>

        <div class="section card card-pad">
          <div class="section-head"><h2>Biểu đồ doanh thu</h2></div>
          ${lineChartSvg({ current: curSeries, previous: prevSeries })}
          <div class="chart-legend-row">
            <span><span class="dot" style="background:#2f6fed"></span>Kỳ này</span>
            <span><span class="dot" style="background:#c3c9d6"></span>Kỳ trước</span>
          </div>
        </div>
      </div>

      <div>
        <div class="section card card-pad">
          <div class="section-head">
            <h2>Đơn hàng</h2>
            <a href="#/don-hang" class="link-more">Xem tất cả</a>
          </div>
          <div class="grid-2">
            <div class="stat-tile c-blue"><div class="stat-label">Mới</div><div class="stat-value">${formatNumber(statusCounts.moi)}</div></div>
            <div class="stat-tile c-purple"><div class="stat-label">Đang xử lý</div><div class="stat-value">${formatNumber(statusCounts.xac_nhan + statusCounts.dong_goi + statusCounts.dang_giao)}</div></div>
            <div class="stat-tile c-green"><div class="stat-label">Thành công</div><div class="stat-value">${formatNumber(statusCounts.hoan_thanh)}</div></div>
            <div class="stat-tile c-pink"><div class="stat-label">Thất bại</div><div class="stat-value">${formatNumber(statusCounts.huy)}</div></div>
          </div>
        </div>

        <div class="section card card-pad">
          <div class="section-head">
            <h2>Cửa hàng</h2>
            <a href="#/cua-hang" class="link-more">Xem tất cả</a>
          </div>
          <div class="table-head-row"><span>Tên</span><span>Doanh thu</span></div>
          ${storesRevenue.map((r) => `
            <div class="table-store-row">
              <span class="name">${r.store.name}</span>
              <span class="val">${formatVND(r.value)}</span>
            </div>`).join('')}
        </div>

        ${S.lowStockProducts(ui.storeId).length ? `
        <div class="section card card-pad" style="border-color:#f3c6c4">
          <div class="section-head">
            <h2 style="color:var(--danger)">${icon('alert', 'icon-sm')} Sắp hết hàng</h2>
            <a href="#/kho" class="link-more">Xem kho</a>
          </div>
          <p class="text-sm text-muted">${S.lowStockProducts(ui.storeId).length} sản phẩm dưới định mức tồn kho tối thiểu.</p>
        </div>` : ''}
      </div>
    </div>
  `;
}
