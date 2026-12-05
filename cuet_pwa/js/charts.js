import { esc } from './store.js';

export function progressRingSVG(pct, size = 104, stroke = 8, color = 'var(--accent)', label = '') {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, pct)) / 100) * c;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${stroke}" />
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset .4s ease" />
      <text x="50%" y="${label ? '47%' : '52%'}" text-anchor="middle" dominant-baseline="middle"
        fill="var(--ink)" font-size="${Math.round(size * 0.21)}" font-weight="650" class="tnum">${pct}%</text>
      ${label ? `<text x="50%" y="65%" text-anchor="middle" fill="var(--muted)" font-size="10.5">${esc(label)}</text>` : ''}
    </svg>`;
}

export function barChartSVG(items, { height = 160, unit = '', emptyText = 'No data in this period' } = {}) {
  if (!items.length || items.every((i) => i.value === 0)) {
    return `<div class="empty-state" style="padding:28px 12px">${esc(emptyText)}</div>`;
  }
  const w = 540;
  const padL = 34;
  const padB = 26;
  const padT = 14;
  const plotW = w - padL - 10;
  const plotH = height - padB - padT;
  const maxVal = Math.max(...items.map((i) => i.value), 1);
  const step = plotW / items.length;
  const barW = Math.min(28, Math.max(8, step * 0.56));

  const gridLines = [0, 0.5, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    const val = Math.round(maxVal * f);
    return `
      <line x1="${padL}" y1="${y}" x2="${w - 8}" y2="${y}" stroke="var(--border)" stroke-dasharray="${f === 0 ? '' : '3 3'}" />
      <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="var(--muted)" class="tnum">${val}${unit}</text>`;
  }).join('');

  const bars = items.map((item, idx) => {
    const bh = (item.value / maxVal) * plotH;
    const x = padL + idx * step + (step - barW) / 2;
    const y = padT + plotH - bh;
    const color = item.color || 'var(--accent)';
    return `
      <g>
        <title>${esc(item.label)}: ${item.value}${unit}</title>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}"
          rx="4" fill="${color}" opacity="0.9" />
        ${items.length <= 14 || idx % Math.ceil(items.length / 8) === 0
          ? `<text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(item.shortLabel || item.label)}</text>`
          : ''}
      </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${w} ${height}" width="100%" style="display:block;overflow:visible">${gridLines}${bars}</svg>`;
}

export function lineChartSVG(points, { height = 180, unit = '%', maxY = 100, color = 'var(--accent)', emptyText = 'Add at least 1 record to see trends' } = {}) {
  if (!points.length) {
    return `<div class="empty-state" style="padding:28px 12px">${esc(emptyText)}</div>`;
  }
  const w = 560;
  const padL = 36;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = height - padT - padB;
  const topVal = Math.max(maxY, ...points.map((p) => p.value), 10);

  const coords = points.map((p, idx) => {
    const x = points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
    const y = padT + plotH - (Math.max(0, p.value) / topVal) * plotH;
    return { ...p, x, y };
  });

  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    const val = Math.round(topVal * f);
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${f === 0 ? '' : '3 3'}" />
      <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="var(--muted)" class="tnum">${val}${unit}</text>`;
  }).join('');

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = coords.length > 1
    ? `M ${coords[0].x.toFixed(1)},${padT + plotH} L ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')} L ${coords[coords.length - 1].x.toFixed(1)},${padT + plotH} Z`
    : '';

  const dots = coords.map((c, idx) => `
    <g>
      <title>${esc(c.label)}: ${c.value}${unit}</title>
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="var(--surface)" stroke="${color}" stroke-width="2.2" />
      ${coords.length <= 10 || idx % Math.ceil(coords.length / 7) === 0 || idx === coords.length - 1
        ? `<text x="${c.x.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(c.shortLabel || c.label)}</text>`
        : ''}
    </g>`).join('');

  return `
    <svg viewBox="0 0 ${w} ${height}" width="100%" style="display:block;overflow:visible">
      ${grid}
      ${area ? `<path d="${area}" fill="${color}" opacity="0.09" />` : ''}
      ${coords.length > 1 ? `<polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />` : ''}
      ${dots}
    </svg>`;
}
