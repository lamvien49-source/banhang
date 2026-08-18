import { formatNumber } from '../utils.js';

/**
 * Vẽ biểu đồ đường so sánh 2 chuỗi số liệu (vd: tháng này / tháng trước).
 * Trả về chuỗi SVG (string).
 */
export function lineChartSvg({ current = [], previous = [], width = 320, height = 168 }) {
  const padL = 38, padR = 10, padT = 12, padB = 10;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const n = Math.max(current.length, previous.length, 2);
  const allVals = [...current, ...previous, 0];
  const max = Math.max(...allVals, 1);

  const xAt = (i) => padL + (i * innerW) / (n - 1);
  const yAt = (v) => padT + innerH - (v / max) * innerH;

  const toPoints = (arr) => arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
  const curPoints = toPoints(current);
  const prevPoints = toPoints(previous);

  const areaPath = current.length
    ? `M${xAt(0)},${yAt(0)} L${toPoints(current).split(' ').join(' L')} L${xAt(current.length - 1)},${padT + innerH} L${xAt(0)},${padT + innerH} Z`
    : '';

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + innerH * (1 - f);
    const val = Math.round(max * f);
    return `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border)" stroke-width="1"/>
      <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#9aa3b2">${formatNumber(val)}</text>`;
  }).join('');

  return `
  <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="none" style="overflow:visible">
    <defs>
      <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2f6fed" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#2f6fed" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${gridLines}
    ${areaPath ? `<path d="${areaPath}" fill="url(#areaFill)"/>` : ''}
    ${prevPoints ? `<polyline points="${prevPoints}" fill="none" stroke="#c3c9d6" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    ${curPoints ? `<polyline points="${curPoints}" fill="none" stroke="#2f6fed" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  </svg>`;
}

/**
 * Vẽ biểu đồ tròn (donut) bằng CSS conic-gradient + danh sách chú thích.
 * segments: [{label, value, color}]
 */
export function donutChart(segments) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  const stops = segments.map((s) => {
    const from = (acc / total) * 100;
    acc += s.value;
    const to = (acc / total) * 100;
    return `${s.color} ${from.toFixed(2)}% ${to.toFixed(2)}%`;
  }).join(', ');

  const legend = segments.map((s) => {
    const pct = total ? ((s.value / total) * 100).toFixed(1) : '0.0';
    return `<div class="legend-item">
      <span class="legend-dot" style="background:${s.color}"></span>
      <span class="li-name">${s.label}</span>
      <span class="li-val">${pct}%</span>
    </div>`;
  }).join('');

  return `
  <div class="pie-wrap">
    <div class="pie-donut" style="background:conic-gradient(${stops || '#e6e9f2 0 100%'})"></div>
    <div class="legend-list" style="flex:1">${legend}</div>
  </div>`;
}
