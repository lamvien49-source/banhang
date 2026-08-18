import * as S from '../state.js';
import { icon } from '../icons.js';
import { pageHeader } from '../components/shell.js';
import { openModal, confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';

export const title = 'Cài đặt';

export function renderHeader(headerEl) {
  headerEl.innerHTML = pageHeader({ title: 'Cài đặt' });
}

export function render(contentEl, filterEl) {
  filterEl.innerHTML = '';
  contentEl.innerHTML = `
    <div class="card card-pad mb-10">
      <div class="section-head"><h2>Danh mục sản phẩm</h2></div>
      <div class="chip-row mb-8">
        ${S.listCategories().map((c) => `<span class="chip" style="cursor:default">${c.name}</span>`).join('')}
      </div>
      <button class="btn btn-outline btn-sm" id="btn-add-cat">${icon('plus', 'icon-sm')} Thêm danh mục</button>
    </div>

    <div class="card card-pad mb-10">
      <div class="section-head"><h2>Dữ liệu ứng dụng</h2></div>
      <p class="text-sm text-muted mb-8">Toàn bộ dữ liệu được lưu ngay trên trình duyệt này (localStorage), chưa đồng bộ lên máy chủ.</p>
      <button class="btn btn-danger-outline btn-block" id="btn-reset">${icon('refresh', 'icon-sm')} Tạo lại dữ liệu mẫu</button>
    </div>

    <div class="card card-pad">
      <div class="section-head"><h2>Về ứng dụng</h2></div>
      <div class="oc-line"><span>Phiên bản</span><b>1.0.0</b></div>
      <div class="oc-line"><span>Nền tảng</span><b>Web App (PWA)</b></div>
      <p class="text-sm text-muted mt-8">Ứng dụng quản lý bán hàng: theo dõi kho, đơn hàng, bán hàng tại quầy và công nợ khách hàng cho chuỗi cửa hàng nhiều chi nhánh.</p>
    </div>
  `;

  contentEl.querySelector('#btn-add-cat').addEventListener('click', () => {
    const close = openModal({
      title: 'Thêm danh mục',
      bodyHtml: `<form id="cat-form"><div class="field"><label>Tên danh mục</label><input name="name" required/></div></form>`,
      footHtml: `<button class="btn btn-primary btn-block" id="btn-save">Thêm</button>`,
      onMount(sheet, closeFn) {
        sheet.querySelector('#btn-save').addEventListener('click', () => {
          const form = sheet.querySelector('#cat-form');
          if (!form.reportValidity()) return;
          S.addCategory(new FormData(form).get('name').trim());
          toast('Đã thêm danh mục', 'success');
          closeFn();
        });
      },
    });
  });

  contentEl.querySelector('#btn-reset').addEventListener('click', () => {
    confirmDialog({
      title: 'Tạo lại dữ liệu mẫu?',
      message: 'Toàn bộ dữ liệu hiện tại (sản phẩm, đơn hàng, khách hàng, công nợ...) sẽ bị xóa và thay bằng dữ liệu mẫu mới.',
      confirmLabel: 'Tạo lại dữ liệu', danger: true,
      onConfirm: () => { S.resetDemoData(); toast('Đã tạo lại dữ liệu mẫu', 'success'); location.hash = '#/'; },
    });
  });
}
