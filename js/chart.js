// Cash-flow chart drawn as plain SVG — no chart library.
// Each month gets two bars: income (solid ink) and spending (stacked by category),
// plus a dashed line for average monthly spend.

import { money, monthShort, escapeHTML } from './format.js';
import { category } from './categories.js';

const H = 260;
const PAD = { top: 12, right: 8, bottom: 26, left: 46 };

function niceMax(v) {
  if (v <= 0) return 100_00;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10;
  return step * exp;
}

export function renderChart(el, months) {
  const W = Math.max(280, el.clientWidth);
  const hasData = months.some(m => m.income || m.expense);
  if (!hasData) {
    el.innerHTML = '<div class="chart-empty">Your monthly cash flow appears here once you add entries.</div>';
    return;
  }

  const max = niceMax(Math.max(...months.map(m => Math.max(m.income, m.expense))));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const y = v => PAD.top + innerH - (v / max) * innerH;
  const colW = innerW / months.length;
  const barW = Math.min(18, colW * 0.22);
  const gap = 4;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max);
  const grid = ticks.map(v => `
    <line class="grid-line" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y(v)}" y2="${y(v)}"/>
    <text class="axis-text" x="${PAD.left - 10}" y="${y(v) + 3.5}" text-anchor="end">${v ? money(v, { compact: true }) : '0'}</text>`).join('');

  const cols = months.map((m, i) => {
    const cx = PAD.left + colW * i + colW / 2;
    const xIn = cx - barW - gap / 2;
    const xOut = cx + gap / 2;

    let acc = 0;
    const stack = m.byCat.map(([id, sum], j) => {
      const top = y(acc + sum);
      const h = y(acc) - top;
      acc += sum;
      const last = j === m.byCat.length - 1;
      return `<rect x="${xOut}" y="${top}" width="${barW}" height="${Math.max(0, h - (last ? 0 : 1))}" fill="${category(id).color}" rx="${last ? 2 : 0}"/>`;
    }).join('');

    const inH = y(0) - y(m.income);
    return `<g class="col" data-i="${i}">
      <rect class="col-bg" x="${cx - colW / 2 + 4}" y="${PAD.top}" width="${colW - 8}" height="${innerH}" rx="6"/>
      ${m.income ? `<rect class="bar-in" x="${xIn}" y="${y(m.income)}" width="${barW}" height="${inH}" rx="2"/>` : ''}
      ${stack}
      <text class="axis-text${m.current ? ' is-current' : ''}" x="${cx}" y="${H - 6}" text-anchor="middle">${monthShort(m.date).toUpperCase()}</text>
      <rect class="col-hit" x="${cx - colW / 2}" y="${PAD.top}" width="${colW}" height="${innerH}"/>
    </g>`;
  }).join('');

  const spent = months.filter(m => m.expense);
  const avg = spent.reduce((s, m) => s + m.expense, 0) / (spent.length || 1);
  const avgLine = avg ? `
    <line class="avg-line" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y(avg)}" y2="${y(avg)}"/>
    <rect x="${W - PAD.right - 74}" y="${y(avg) - 18}" width="74" height="15" rx="3" fill="var(--surface)"/>
    <text class="avg-label" x="${W - PAD.right - 2}" y="${y(avg) - 7}" text-anchor="end">${money(avg, { compact: true })} avg</text>` : '';

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly income and spending for the last ${months.length} months">${grid}${cols}${avgLine}</svg>
    <div class="chart-tip" hidden></div>`;

  const tip = el.querySelector('.chart-tip');
  el.querySelectorAll('.col').forEach(g => {
    g.addEventListener('mouseenter', () => {
      const m = months[+g.dataset.i];
      const cx = PAD.left + colW * +g.dataset.i + colW / 2;
      const top3 = m.byCat.slice().sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([id, s]) => `<div><span>${escapeHTML(category(id).label)}</span><b>${money(s)}</b></div>`).join('');
      tip.innerHTML = `<h4>${monthShort(m.date)} ${m.date.getFullYear()}</h4>
        <div><span>Income</span><b>${money(m.income)}</b></div>
        <div><span>Spent</span><b>${money(m.expense)}</b></div>
        <div><span>Net</span><b>${money(m.income - m.expense, { sign: true })}</b></div>
        ${top3 ? `<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">${top3}` : ''}`;
      tip.hidden = false;
      const left = Math.min(Math.max(cx / W * el.clientWidth, 95), el.clientWidth - 95);
      tip.style.left = `${left}px`;
      tip.style.top = `${Math.max(y(Math.max(m.income, m.expense)) - 8, 120)}px`;
    });
    g.addEventListener('mouseleave', () => { tip.hidden = true; });
  });
}
