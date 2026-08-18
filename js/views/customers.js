import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader, bindHeaderActions } from '../components/shell.js';
import { emptyState } from '../components/ui.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { formatVND, formatNumber, colorFor, initials, debounce } from '../utils.js';

export const title = 'Khách hàng & Công nợ';
let query = '';
let onlyDebt = false;

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Khách hàng & Công nợ' });
}

export function render(contentEl, filterEl) {
  const totalDebt = S.totalDebtAll();
  filterEl.innerHTML = `
    <div style="padding:10px 14px 0">
      <div class="search-box mb-8">${icon('search', 'icon-sm')}<input id="search-input" placeholder="Tìm khách hàng theo tên, SĐT..." value="${query}"/></div>
      <div class="chip-row">
        <button class="chip ${!onlyDebt ? 'active' : ''}" data-f="all">Tất cả</button>
        <button class="chip ${onlyDebt ? 'active' : ''}" data-f="debt">Đang nợ</button>
      </div>
    </div>
  `;
  filterEl.querySelector('#search-input').addEventListener('input', debounce((e) => { query = e.target.value; draw(); }, 200));
  filterEl.querySelectorAll('[data-f]').forEach((chip) => {
    chip.addEventListener('click', () => { onlyDebt = chip.dataset.f === 'debt'; render(contentEl, filterEl); });
  });

  function draw() {
    let list = S.listCustomers().filter((c) => c.id !== 'cust_le');
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
    }
    if (onlyDebt) list = list.filter((c) => S.customerDebtBalance(c.id) > 0);

    contentEl.innerHTML = `
      <div class="card card-pad mb-10" style="background:${totalDebt > 0 ? 'var(--danger-bg)' : 'var(--success-bg)'};border:none">
        <div class="text-sm" style="color:${totalDebt > 0 ? 'var(--danger)' : 'var(--success)'}">Tổng công nợ toàn hệ thống</div>
        <div class="stat-value" style="font-size:22px;color:${totalDebt > 0 ? 'var(--danger)' : '#0d6b34'}">${formatVND(totalDebt)}</div>
      </div>
      <div class="card card-pad">
        ${list.length ? list.map((c) => {
          const balance = S.customerDebtBalance(c.id);
          return `
          <div class="list-row" data-id="${c.id}" style="cursor:pointer">
            <div class="row-thumb" style="background:${colorFor(c.id)}">${initials(c.name)}</div>
            <div class="row-main">
              <div class="row-title">${c.name}</div>
              <div class="row-sub">${c.phone || 'Chưa có SĐT'}</div>
            </div>
            <div class="row-end">
              ${balance > 0 ? `<div class="amount text-danger">${formatVND(balance)}</div><div class="amount-sub">Đang nợ</div>` : `<div class="amount-sub text-success">Không nợ</div>`}
            </div>
          </div>`;
        }).join('') : emptyState({ iconName: 'users', title: 'Không có khách hàng', message: 'Thử từ khóa khác hoặc thêm khách hàng mới.' })}
      </div>
    `;
    contentEl.querySelectorAll('[data-id]').forEach((row) => {
      row.addEventListener('click', () => { location.hash = `#/khach-hang/${row.dataset.id}`; });
    });
  }
  draw();

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.innerHTML = icon('plus', 'icon-lg');
  fab.addEventListener('click', () => openCustomerForm());
  document.body.appendChild(fab);
}

export function openCustomerForm(customer) {
  const isEdit = !!customer;
  const close = openModal({
    title: isEdit ? 'Sửa khách hàng' : 'Thêm khách hàng',
    bodyHtml: `
      <form id="cust-form">
        <div class="field"><label>Họ tên</label><input name="name" required value="${customer ? esc(customer.name) : ''}"/></div>
        <div class="field-row">
          <div class="field"><label>Số điện thoại</label><input name="phone" value="${customer ? esc(customer.phone) : ''}"/></div>
          <div class="field"><label>Hạn mức nợ</label><input name="debtLimit" type="number" min="0" step="100000" value="${customer ? customer.debtLimit : 5000000}"/></div>
        </div>
        <div class="field"><label>Địa chỉ</label><input name="address" value="${customer ? esc(customer.address) : ''}"/></div>
      </form>
    `,
    footHtml: `<button class="btn btn-primary btn-block" id="btn-save">${isEdit ? 'Lưu thay đổi' : 'Thêm khách hàng'}</button>`,
    onMount(sheet, closeFn) {
      sheet.querySelector('#btn-save').addEventListener('click', () => {
        const form = sheet.querySelector('#cust-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const data = { name: fd.get('name').trim(), phone: fd.get('phone').trim(), address: fd.get('address').trim(), debtLimit: fd.get('debtLimit') };
        if (isEdit) { S.updateCustomer(customer.id, data); toast('Đã cập nhật khách hàng', 'success'); }
        else { const c = S.addCustomer(data); toast('Đã thêm khách hàng mới', 'success'); }
        closeFn();
      });
    },
  });
  return close;
}
function esc(s) { return String(s || '').replace(/"/g, '&quot;'); }
