import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { orderStatusBadge, emptyState } from '../components/ui.js';
import { openModal, confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatVND, formatDateTime, initials, colorFor } from '../utils.js';
import { openCustomerForm } from './customers.js';

let tab = 'orders';

export function renderHeader(headerEl, params) {
  const c = S.getCustomer(params.id);
  headerEl.innerHTML = pageHeader({ title: c ? c.name : 'Khách hàng', back: true, actions: c ? [{ action: 'edit', icon: 'edit' }] : [] });
  bindHeaderActions(headerEl, {
    back: () => history.back(),
    edit: () => openCustomerForm(c),
  });
}

export function render(contentEl, filterEl, params) {
  filterEl.innerHTML = '';
  const c = S.getCustomer(params.id);
  if (!c) { contentEl.innerHTML = `<div class="card card-pad"><p>Không tìm thấy khách hàng.</p></div>`; return; }
  const balance = S.customerDebtBalance(c.id);
  const orders = S.listOrders({ customerId: c.id });
  const debtTx = S.listDebtTx(c.id);

  contentEl.innerHTML = `
    <div class="card card-pad mb-10">
      <div class="flex items-center gap-10 mb-16">
        <div class="row-thumb" style="width:52px;height:52px;font-size:19px;background:${colorFor(c.id)}">${initials(c.name)}</div>
        <div>
          <div class="fw-700" style="font-size:16px">${c.name}</div>
          <div class="text-sm text-muted">${c.phone || 'Chưa có SĐT'}${c.address ? ' · ' + c.address : ''}</div>
        </div>
      </div>
      <div class="grid-2 mb-16">
        <div class="stat-tile ${balance > 0 ? 'c-pink' : 'c-green'}">
          <div class="stat-label">Công nợ hiện tại</div>
          <div class="stat-value">${formatVND(Math.max(0, balance))}</div>
        </div>
        <div class="stat-tile c-blue">
          <div class="stat-label">Hạn mức nợ</div>
          <div class="stat-value">${formatVND(c.debtLimit)}</div>
        </div>
      </div>
      <div class="flex gap-8">
        <button class="btn btn-outline btn-block" id="btn-ghino">${icon('plus', 'icon-sm')} Ghi nợ</button>
        <button class="btn btn-primary btn-block" id="btn-thuno">${icon('check', 'icon-sm')} Thu nợ</button>
      </div>
    </div>

    <div class="tabs mb-10">
      <button data-tab="orders" class="${tab === 'orders' ? 'active' : ''}">Đơn hàng (${orders.length})</button>
      <button data-tab="debt" class="${tab === 'debt' ? 'active' : ''}">Lịch sử công nợ</button>
    </div>

    <div class="card card-pad" id="tab-content"></div>
  `;

  function drawTab() {
    const el = contentEl.querySelector('#tab-content');
    if (tab === 'orders') {
      el.innerHTML = orders.length ? orders.map((o) => `
        <a href="#/don-hang/${o.id}" class="list-row" style="cursor:pointer">
          <div class="row-main">
            <div class="row-title">Đơn #${o.code}</div>
            <div class="row-sub">${formatDateTime(o.createdAt)}</div>
          </div>
          <div class="row-end">
            <div class="amount">${formatVND(o.total)}</div>
            ${orderStatusBadge(S.ORDER_STATUS_MAP[o.status])}
          </div>
        </a>`).join('') : emptyState({ iconName: 'receipt', title: 'Chưa có đơn hàng', message: 'Khách hàng chưa có đơn hàng nào.' });
    } else {
      el.innerHTML = debtTx.length ? debtTx.map((t) => `
        <div class="list-row">
          <div class="row-thumb" style="background:${t.type === 'ghi_no' ? 'var(--danger-bg)' : 'var(--success-bg)'};color:${t.type === 'ghi_no' ? 'var(--danger)' : '#0d6b34'}">
            ${icon(t.type === 'ghi_no' ? 'arrowUp' : 'arrowDown', 'icon-sm')}
          </div>
          <div class="row-main">
            <div class="row-title">${t.type === 'ghi_no' ? 'Ghi nợ' : 'Thu nợ'}</div>
            <div class="row-sub">${formatDateTime(t.date)}${t.note ? ' · ' + t.note : ''}</div>
          </div>
          <div class="row-end"><div class="amount ${t.type === 'ghi_no' ? 'text-danger' : 'text-success'}">${t.type === 'ghi_no' ? '+' : '-'}${formatVND(t.amount)}</div></div>
        </div>`).join('') : emptyState({ iconName: 'wallet', title: 'Chưa có giao dịch', message: 'Lịch sử ghi nợ / thu nợ sẽ hiển thị tại đây.' });
    }
  }
  drawTab();

  contentEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { tab = btn.dataset.tab; render(contentEl, filterEl, params); });
  });

  contentEl.querySelector('#btn-ghino').addEventListener('click', () => openDebtForm(c, 'ghi_no'));
  contentEl.querySelector('#btn-thuno').addEventListener('click', () => openDebtForm(c, 'thu_no', balance));
}

function openDebtForm(customer, type, currentBalance = 0) {
  const close = openModal({
    title: type === 'ghi_no' ? 'Ghi nợ khách hàng' : 'Thu nợ khách hàng',
    bodyHtml: `
      <form id="debt-form">
        ${type === 'thu_no' ? `<div class="field-hint mb-8">Công nợ hiện tại: <b>${formatVND(Math.max(0, currentBalance))}</b></div>` : ''}
        <div class="field"><label>Số tiền</label><input name="amount" type="number" min="1000" step="1000" required autofocus/></div>
        <div class="field"><label>Ghi chú</label><input name="note" placeholder="VD: Thu tiền mặt tại cửa hàng..."/></div>
      </form>
    `,
    footHtml: `<button class="btn btn-primary btn-block" id="btn-save">Xác nhận</button>`,
    onMount(sheet, closeFn) {
      sheet.querySelector('#btn-save').addEventListener('click', () => {
        const form = sheet.querySelector('#debt-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        S.createDebtTransaction({ customerId: customer.id, type, amount: fd.get('amount'), note: fd.get('note') });
        toast(type === 'ghi_no' ? 'Đã ghi nợ' : 'Đã ghi nhận thu nợ', 'success');
        closeFn();
      });
    },
  });
  return close;
}
