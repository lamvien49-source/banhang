import { icon } from '../icons.js';
import { openModal } from './modal.js';
import { formatCompact, formatVND, formatNumber } from '../utils.js';

/** format: 'currency-compact' (mặc định) | 'currency-full' | 'number' */
export function statTile({ label, value, trend, colorClass, iconName, format = 'currency-compact' }) {
  const trendHtml = trend == null ? '' : `
    <span class="stat-trend ${trend >= 0 ? 'trend-up' : 'trend-down'}">
      ${icon(trend >= 0 ? 'arrowUp' : 'arrowDown', 'icon-sm')} ${Math.abs(trend)}%
    </span>`;
  const displayValue = format === 'number' ? formatNumber(value) : format === 'currency-full' ? formatVND(value) : formatCompact(value);
  return `
    <div class="stat-tile ${colorClass}">
      <div class="stat-icon">${icon(iconName, 'icon-sm')}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value">${displayValue}</div>
      ${trendHtml}
    </div>`;
}

export function orderStatusBadge(statusObj) {
  return `<span class="badge ${statusObj.badge}">${statusObj.label}</span>`;
}

/** Mở bottom-sheet chọn 1 giá trị từ danh sách. */
export function openPicker({ title, options, selected, onSelect }) {
  const close = openModal({
    title,
    bodyHtml: `<ul class="flex-col gap-6">${options.map((o) => `
      <li>
        <button class="list-row w-full" data-val="${o.value}" style="border:none;padding:11px 4px;background:none;text-align:left;cursor:pointer;">
          <div class="row-main"><div class="row-title" style="font-weight:${o.value === selected ? 700 : 500}">${o.label}</div></div>
          ${o.value === selected ? icon('check', 'icon-sm') : ''}
        </button>
      </li>`).join('')}</ul>`,
    onMount(sheet, closeFn) {
      sheet.querySelectorAll('[data-val]').forEach((btn) => {
        btn.addEventListener('click', () => {
          closeFn();
          onSelect(btn.dataset.val);
        });
      });
    },
  });
  return close;
}

export function pillSelectHtml(id, label) {
  return `<button class="pill-select" id="${id}">${label} ${icon('chevronDown', 'icon-sm')}</button>`;
}

export function emptyState({ iconName = 'box', title, message }) {
  return `
    <div class="empty-state">
      ${icon(iconName, 'icon-lg')}
      <h3>${title}</h3>
      <p>${message}</p>
    </div>`;
}

export const PERIOD_LABEL = {
  hom_nay: 'Hôm nay',
  '7_ngay': '7 ngày qua',
  thang_nay: 'Tháng này',
  thang_truoc: 'Tháng trước',
};
export const PERIOD_OPTIONS = Object.entries(PERIOD_LABEL).map(([value, label]) => ({ value, label }));
