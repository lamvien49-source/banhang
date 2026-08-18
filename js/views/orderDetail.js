import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { orderStatusBadge, openPicker } from '../components/ui.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatVND, formatDateTime } from '../utils.js';

export function renderHeader(headerEl, params) {
  const order = S.getOrder(params.id);
  headerEl.innerHTML = pageHeader({ title: order ? `Đơn hàng #${order.code}` : 'Đơn hàng', back: true });
  bindHeaderActions(headerEl, { back: () => history.back() });
}

export function render(contentEl, filterEl, params) {
  filterEl.innerHTML = '';
  const order = S.getOrder(params.id);
  if (!order) {
    contentEl.innerHTML = `<div class="card card-pad"><p>Không tìm thấy đơn hàng.</p></div>`;
    return;
  }
  const status = S.ORDER_STATUS_MAP[order.status];
  const store = S.getStore(order.storeId);
  const customer = order.customerId ? S.getCustomer(order.customerId) : null;
  const debt = order.total - order.paidAmount;

  contentEl.innerHTML = `
    <div class="dash-two-col">
      <div>
        <div class="card card-pad mb-10">
          <div class="flex justify-between items-center mb-10">
            <span class="fw-700">Trạng thái đơn hàng</span>
            ${orderStatusBadge(status)}
          </div>
          <div class="oc-line"><span>Cửa hàng</span><b>${store ? store.name : ''}</b></div>
          <div class="oc-line"><span>Ngày tạo</span><b>${formatDateTime(order.createdAt)}</b></div>
          <div class="oc-line"><span>Khách hàng</span><b>${customer ? customer.name : 'Khách lẻ'}</b></div>
          ${order.note ? `<div class="oc-line"><span>Ghi chú</span><b>${order.note}</b></div>` : ''}
          <div class="flex gap-8 mt-16">
            <button class="btn btn-outline btn-block" id="btn-status">${icon('refresh', 'icon-sm')} Cập nhật trạng thái</button>
            ${order.status !== 'huy' ? `<button class="btn btn-danger-outline" id="btn-cancel">${icon('xCircle', 'icon-sm')}</button>` : ''}
          </div>
        </div>

        <div class="card card-pad">
          <div class="section-head"><h2>Sản phẩm (${order.items.length})</h2></div>
          ${order.items.map((it) => {
            const p = S.getProduct(it.productId);
            return `
            <div class="list-row">
              <div class="row-main">
                <div class="row-title">${p ? p.name : 'Sản phẩm đã xóa'}</div>
                <div class="row-sub">${formatVND(it.price)} x ${it.qty}</div>
              </div>
              <div class="row-end"><div class="amount">${formatVND(it.price * it.qty)}</div></div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="card card-pad">
          <div class="section-head"><h2>Thanh toán</h2></div>
          <div class="oc-line"><span>Tạm tính</span><b>${formatVND(order.subtotal)}</b></div>
          <div class="oc-line"><span>Giảm giá</span><b>${formatVND(order.discount)}</b></div>
          <div class="oc-line" style="font-size:15px;padding-top:8px;border-top:1px dashed var(--border);margin-top:6px"><span class="fw-700">Tổng cộng</span><b style="color:var(--color-primary)">${formatVND(order.total)}</b></div>
          <div class="oc-line mt-8"><span>Hình thức</span><b>${S.PAYMENT_TYPE_MAP[order.paymentType]?.label || ''}</b></div>
          <div class="oc-line"><span>Đã thanh toán</span><b class="text-success">${formatVND(order.paidAmount)}</b></div>
          ${debt > 0 ? `<div class="oc-line"><span>Còn nợ</span><b class="text-danger">${formatVND(debt)}</b></div>` : ''}
          ${customer && customer.id !== 'cust_le' ? `<a href="#/khach-hang/${customer.id}" class="btn btn-outline btn-block mt-16">${icon('users', 'icon-sm')} Xem hồ sơ khách hàng</a>` : ''}
        </div>
      </div>
    </div>
  `;

  contentEl.querySelector('#btn-status').addEventListener('click', () => {
    openPicker({
      title: 'Cập nhật trạng thái đơn hàng',
      options: S.ORDER_STATUS.map((s) => ({ value: s.id, label: s.label })),
      selected: order.status,
      onSelect: (val) => { S.updateOrderStatus(order.id, val); toast('Đã cập nhật trạng thái đơn hàng', 'success'); },
    });
  });
  const cancelBtn = contentEl.querySelector('#btn-cancel');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      confirmDialog({
        title: 'Hủy đơn hàng?',
        message: 'Tồn kho sẽ được hoàn lại và công nợ liên quan (nếu có) sẽ được xóa.',
        confirmLabel: 'Hủy đơn hàng', danger: true,
        onConfirm: () => { S.updateOrderStatus(order.id, 'huy'); toast('Đã hủy đơn hàng', 'success'); },
      });
    });
  }
}
