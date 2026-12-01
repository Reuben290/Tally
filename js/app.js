// Tally — the whole app follows one loop:
//   state  ->  render(state)  ->  user acts  ->  update state  ->  save + render
// Nothing in the DOM is the source of truth; it is always redrawn from `state`.

import * as store from './store.js';
import { sampleTransactions } from './sample.js';
import { renderChart } from './chart.js';
import { toCSV, fromCSV, download } from './csv.js';
import { CATEGORIES, category, categoriesFor, icon } from './categories.js';
import {
  money, parseAmount, pct, setCurrency, currencySymbol,
  todayISO, toISO, fromISO, addMonths, dayLabel, escapeHTML,
} from './format.js';

const $ = sel => document.querySelector(sel);

// ---------------------------------------------------------------- state ----

const saved = store.load();
const state = {
  transactions: saved.transactions,
  currency: saved.currency,
};

// UI-only state (not persisted)
const view = {
  period: 'month',   // month | quarter | year | all
  type: 'all',       // all | income | expense
  category: 'all',
  query: '',
  editingId: null,
  justAdded: null,
};

setCurrency(state.currency);

function commit() {
  store.save(state);
  render();
}

// --------------------------------------------------------------- periods ----

/** [start, end) as ISO strings for the current period and the one before it. */
function periodRange(period, offset = 0) {
  const now = new Date();
  if (period === 'all') return null;
  if (period === 'month') {
    const s = addMonths(now, offset);
    return [toISO(s), toISO(addMonths(s, 1))];
  }
  if (period === 'quarter') {
    const s = addMonths(now, -2 + offset * 3);
    return [toISO(s), toISO(addMonths(s, 3))];
  }
  const y = now.getFullYear() + offset;
  return [`${y}-01-01`, `${y + 1}-01-01`];
}

const inRange = (tx, range) => !range || (tx.date >= range[0] && tx.date < range[1]);

function totals(list) {
  let income = 0, expense = 0;
  for (const tx of list) {
    if (tx.type === 'income') income += tx.amount;
    else expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}

const PERIOD_WORDS = {
  month: ['this month', 'last month'],
  quarter: ['the last 3 months', 'the 3 months before'],
  year: ['this year', 'last year'],
  all: ['all time', ''],
};

// ---------------------------------------------------------------- render ----

function render() {
  const range = periodRange(view.period);
  const inPeriod = state.transactions.filter(tx => inRange(tx, range));
  const prev = view.period === 'all'
    ? null
    : totals(state.transactions.filter(tx => inRange(tx, periodRange(view.period, -1))));

  const t = totals(inPeriod);
  const all = totals(state.transactions);

  renderStats(t, all, prev, inPeriod);
  renderSummary(t, prev);
  renderBreakdown(inPeriod, t.expense);
  renderMeter(t);
  renderList(inPeriod);
  drawChart();
  $('#nav-count').textContent = state.transactions.length;
}

function monthlySeries(count = 6) {
  const now = new Date();
  const months = Array.from({ length: count }, (_, i) => {
    const date = addMonths(now, i - count + 1);
    return { date, key: toISO(date).slice(0, 7), income: 0, expense: 0, cats: new Map(), current: i === count - 1 };
  });
  const idx = new Map(months.map((m, i) => [m.key, i]));
  for (const tx of state.transactions) {
    const m = months[idx.get(tx.date.slice(0, 7))];
    if (!m) continue;
    if (tx.type === 'income') m.income += tx.amount;
    else {
      m.expense += tx.amount;
      m.cats.set(tx.category, (m.cats.get(tx.category) ?? 0) + tx.amount);
    }
  }
  // stack largest categories at the bottom so the bars read consistently
  return months.map(m => ({ ...m, byCat: [...m.cats].sort((a, b) => b[1] - a[1]) }));
}

function drawChart() {
  renderChart($('#chart'), monthlySeries());
}

function deltaHTML(now, before, goodWhenUp) {
  if (!before) return '';
  const d = (now - before) / before;
  if (!Number.isFinite(d) || Math.abs(d) < 0.005) return '<span class="delta">±0%</span>';
  const up = d > 0;
  const cls = up === goodWhenUp ? 'good' : 'bad';
  return `<span class="delta ${cls}">${up ? '+' : '−'}${pct(Math.abs(d))}</span>`;
}

function renderStats(t, all, prev, list) {
  const [nowWord, prevWord] = PERIOD_WORDS[view.period];

  $('#stat-balance').textContent = money(all.net);
  $('#stat-balance-foot').innerHTML = state.transactions.length
    ? `${money(t.net, { sign: true })} ${nowWord}`
    : 'Income minus expenses';

  $('#stat-income').textContent = money(t.income);
  $('#stat-expense').textContent = money(t.expense);

  const incomeCount = list.filter(x => x.type === 'income').length;
  const expenseCount = list.length - incomeCount;
  $('#stat-income-foot').innerHTML = prev && prev.income
    ? `${deltaHTML(t.income, prev.income, true)} vs ${prevWord}`
    : `${incomeCount} ${incomeCount === 1 ? 'entry' : 'entries'}`;
  $('#stat-expense-foot').innerHTML = prev && prev.expense
    ? `${deltaHTML(t.expense, prev.expense, false)} vs ${prevWord}`
    : `${expenseCount} ${expenseCount === 1 ? 'entry' : 'entries'}`;

  const largest = list.filter(x => x.type === 'expense').sort((a, b) => b.amount - a.amount)[0];
  $('#stat-largest').textContent = largest ? largest.name : '—';
  $('#stat-largest-foot').textContent = largest
    ? `${money(largest.amount)} · ${category(largest.category).label}`
    : 'No spending yet';
}

function renderSummary(t, prev) {
  const el = $('#summary');
  if (!state.transactions.length) {
    el.textContent = 'Nothing logged yet. Add your first entry, or load sample data to look around.';
    return;
  }
  const [nowWord, prevWord] = PERIOD_WORDS[view.period];
  if (!t.income && !t.expense) {
    el.textContent = `Nothing logged for ${nowWord} yet.`;
    return;
  }
  let s = `You brought in <b>${money(t.income)}</b> and spent <b>${money(t.expense)}</b> ${nowWord}`;
  if (prev && prev.expense) {
    const d = (t.expense - prev.expense) / prev.expense;
    s += Math.abs(d) < 0.01
      ? `, about the same as ${prevWord}.`
      : `, spending <b>${pct(Math.abs(d))} ${d < 0 ? 'less' : 'more'}</b> than ${prevWord}.`;
  } else {
    s += '.';
  }
  if (t.income && t.net > 0) s += ` You kept <b>${pct(t.net / t.income)}</b> of what came in.`;
  else if (t.net < 0) s += ` You're <b>${money(-t.net)}</b> over what came in.`;
  el.innerHTML = s;
}

function renderBreakdown(list, totalExpense) {
  const el = $('#breakdown');
  const sums = new Map();
  for (const tx of list) {
    if (tx.type !== 'expense') continue;
    sums.set(tx.category, (sums.get(tx.category) ?? 0) + tx.amount);
  }
  const rows = [...sums].sort((a, b) => b[1] - a[1]);
  $('#breakdown-sub').textContent = `Spending by category, ${PERIOD_WORDS[view.period][0]}`;

  if (!rows.length) {
    el.innerHTML = '<li class="breakdown-empty">No spending in this period.</li>';
    return;
  }
  const max = rows[0][1];
  el.innerHTML = rows.slice(0, 7).map(([id, sum], i) => {
    const c = category(id);
    return `<li>
      <span class="b-name"><i style="background:${c.color}"></i>${c.label}</span>
      <span class="b-val">${money(sum)}<small>${pct(sum / totalExpense)}</small></span>
      <span class="b-track"><span class="b-fill" style="width:${(sum / max) * 100}%;background:${c.color};animation-delay:${i * 40}ms"></span></span>
    </li>`;
  }).join('');
}

function renderMeter(t) {
  const rate = t.income ? Math.max(0, t.net / t.income) : NaN;
  $('#meter-value').textContent = Number.isFinite(rate) ? `${(rate * 100).toFixed(1)}%` : '—';
  const on = Number.isFinite(rate) ? Math.round(rate * 30) : 0;
  $('#meter-ticks').innerHTML = Array.from({ length: 30 }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('');
}

function visibleTransactions(list) {
  return list
    .filter(tx => view.type === 'all' || tx.type === view.type)
    .filter(tx => view.category === 'all' || tx.category === view.category)
    .filter(tx => {
      if (!view.query) return true;
      const q = view.query.toLowerCase();
      return tx.name.toLowerCase().includes(q)
        || (tx.note ?? '').toLowerCase().includes(q)
        || category(tx.category, tx.type).label.toLowerCase().includes(q);
    })
    .sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

function rowHTML(tx) {
  const c = category(tx.category, tx.type);
  const isIn = tx.type === 'income';
  return `<div class="tx-row${tx.id === view.justAdded ? ' is-new' : ''}" data-id="${tx.id}">
    <div class="tx-main">
      <span class="tx-icon" style="background:${c.color}1f;color:${c.color}">${icon(c)}</span>
      <div class="tx-text">
        <div class="tx-name">${escapeHTML(tx.name)}</div>
        <div class="tx-meta">${tx.note ? escapeHTML(tx.note) : (isIn ? 'Money in' : 'Money out')}</div>
      </div>
    </div>
    <div class="tx-cat"><span class="chip"><i style="background:${c.color}"></i>${c.label}</span></div>
    <div class="amount ${isIn ? 'in' : 'out'}">${money(isIn ? tx.amount : -tx.amount, { sign: true })}</div>
    <div class="tx-actions">
      <button class="icon-btn" type="button" data-action="edit" aria-label="Edit ${escapeHTML(tx.name)}" title="Edit">
        <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>
      </button>
      <button class="icon-btn del" type="button" data-action="delete" aria-label="Delete ${escapeHTML(tx.name)}" title="Delete">
        <svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>
      </button>
    </div>
  </div>`;
}

function renderList(inPeriod) {
  const list = visibleTransactions(inPeriod);
  const el = $('#tx-list');

  $('#tab-all').textContent = inPeriod.length;
  $('#tab-income').textContent = inPeriod.filter(t => t.type === 'income').length;
  $('#tab-expense').textContent = inPeriod.filter(t => t.type === 'expense').length;

  if (!list.length) {
    el.innerHTML = state.transactions.length
      ? `<div class="empty"><h3>Nothing matches</h3><p>${view.query ? `No entries match “${escapeHTML(view.query)}”` : 'No entries for these filters'} ${PERIOD_WORDS[view.period][0]}.</p>
          <div class="actions"><button class="btn btn-ghost" type="button" data-action="reset">Clear filters</button></div></div>`
      : `<div class="empty">
          <h3>Your ledger is empty</h3>
          <p>Add income or an expense and your balance updates instantly.</p>
          <div class="actions">
            <button class="btn btn-dark" type="button" data-action="new">New entry</button>
            <button class="btn btn-ghost" type="button" data-action="seed">Load sample data</button>
          </div>
        </div>`;
    return;
  }

  // group by day, newest first
  const groups = [];
  for (const tx of list) {
    const last = groups[groups.length - 1];
    if (last && last.date === tx.date) last.items.push(tx);
    else groups.push({ date: tx.date, items: [tx] });
  }
  el.innerHTML = groups.map(g => {
    const net = totals(g.items).net;
    return `<div class="tx-group"><span>${dayLabel(g.date)}</span><span>${money(net, { sign: true })}</span></div>
      ${g.items.map(rowHTML).join('')}`;
  }).join('');
}

// --------------------------------------------------------------- actions ----

function addTransaction(data) {
  const tx = { id: store.uid(), createdAt: Date.now(), ...data };
  state.transactions.push(tx);
  view.justAdded = tx.id;
  commit();
  view.justAdded = null;
}

function loadSample() {
  if (state.transactions.length && !confirm('Replace your current entries with sample data?')) return;
  state.transactions = sampleTransactions(store.uid);
  commit();
}

function clearAll() {
  if (!state.transactions.length) return;
  if (!confirm(`Delete all ${state.transactions.length} entries? This can't be undone.`)) return;
  state.transactions = [];
  commit();
}

function updateTransaction(id, data) {
  const i = state.transactions.findIndex(t => t.id === id);
  if (i === -1) return;
  state.transactions[i] = { ...state.transactions[i], ...data };
  view.justAdded = id;
  commit();
  view.justAdded = null;
}

function deleteTransaction(id) {
  const i = state.transactions.findIndex(t => t.id === id);
  if (i === -1) return;
  const [removed] = state.transactions.splice(i, 1);
  commit();
  toast(`Deleted “${removed.name}”`, () => {
    state.transactions.splice(i, 0, removed);
    commit();
  });
}

// ----------------------------------------------------------------- toast ----

let toastTimer;
function toast(text, undo) {
  const el = $('#toast');
  $('#toast-text').textContent = text;
  const btn = $('#toast-action');
  btn.hidden = !undo;
  btn.onclick = () => { undo?.(); el.hidden = true; };
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

// ---------------------------------------------------------------- dialog ----

const dialog = $('#tx-dialog');
const form = $('#tx-form');

function fillCategories(type, selected) {
  $('#f-category').innerHTML = categoriesFor(type)
    .map(c => `<option value="${c.id}"${c.id === selected ? ' selected' : ''}>${c.label}</option>`)
    .join('');
}

function openDialog(tx = null) {
  form.reset();
  clearErrors();
  view.editingId = tx?.id ?? null;
  $('#dialog-title').textContent = tx ? 'Edit entry' : 'New entry';
  $('#submit-btn').textContent = tx ? 'Save changes' : 'Add entry';
  $('#amount-prefix').textContent = currencySymbol();
  const type = tx?.type ?? 'expense';
  form.elements.type.value = type;
  fillCategories(type, tx?.category);
  $('#f-date').value = tx?.date ?? todayISO();
  if (tx) {
    $('#f-amount').value = (tx.amount / 100).toFixed(2);
    $('#f-name').value = tx.name;
    $('#f-note').value = tx.note ?? '';
  }
  dialog.showModal();
  $('#f-amount').focus();
}

function clearErrors() {
  form.querySelectorAll('.error').forEach(e => (e.textContent = ''));
  form.querySelectorAll('.has-error').forEach(e => e.classList.remove('has-error'));
}

function showError(name, msg) {
  const slot = form.querySelector(`[data-error="${name}"]`);
  slot.textContent = msg;
  slot.closest('.field').classList.add('has-error');
}

form.addEventListener('change', e => {
  if (e.target.name === 'type') fillCategories(e.target.value);
});

form.addEventListener('submit', e => {
  e.preventDefault();
  clearErrors();
  const fd = new FormData(form);
  const amount = parseAmount(fd.get('amount'));
  const name = String(fd.get('name')).trim();
  let ok = true;
  if (!Number.isFinite(amount) || amount <= 0) { showError('amount', 'Enter an amount above zero.'); ok = false; }
  else if (amount > 1e11) { showError('amount', 'That number is too large.'); ok = false; }
  if (!name) { showError('name', 'Give this entry a name.'); ok = false; }
  if (!ok) { form.querySelector('.has-error input').focus(); return; }

  const type = fd.get('type');
  const data = {
    name,
    amount,
    type,
    category: fd.get('category') || (type === 'income' ? 'other-in' : 'other-out'),
    date: fd.get('date') || todayISO(),
    note: String(fd.get('note') || '').trim(),
  };
  if (view.editingId) updateTransaction(view.editingId, data);
  else addTransaction(data);
  dialog.close();
});

dialog.addEventListener('click', e => {
  if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
});

// ---------------------------------------------------------------- wiring ----

$('#new-tx').addEventListener('click', () => openDialog());

$('#period').addEventListener('click', e => {
  const btn = e.target.closest('button[data-period]');
  if (!btn) return;
  view.period = btn.dataset.period;
  $('#period').querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b === btn));
  render();
});

$('#type-tabs').addEventListener('click', e => {
  const btn = e.target.closest('button[data-type]');
  if (!btn) return;
  view.type = btn.dataset.type;
  $('#type-tabs').querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b === btn));
  render();
});

$('#tx-list').addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('.tx-row')?.dataset.id;
  if (btn.dataset.action === 'delete') deleteTransaction(id);
  if (btn.dataset.action === 'edit') openDialog(state.transactions.find(t => t.id === id));
  if (btn.dataset.action === 'new') openDialog();
  if (btn.dataset.action === 'reset') resetFilters();
  if (btn.dataset.action === 'seed') loadSample();
});

$('#seed-data').addEventListener('click', loadSample);

$('#export-csv').addEventListener('click', () => {
  if (!state.transactions.length) return toast('Nothing to export yet');
  download(`tally-${todayISO()}.csv`, toCSV(state.transactions));
  toast(`Exported ${state.transactions.length} entries`);
});

$('#import-csv').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const { transactions, skipped } = fromCSV(await file.text(), store.uid);
  if (!transactions.length) return toast('No valid rows found in that file');
  const before = state.transactions;
  state.transactions = [...state.transactions, ...transactions];
  commit();
  toast(`Imported ${transactions.length} entries${skipped ? `, skipped ${skipped}` : ''}`, () => {
    state.transactions = before;
    commit();
  });
});
$('#clear-data').addEventListener('click', clearAll);

function resetFilters() {
  view.type = 'all';
  view.category = 'all';
  view.query = '';
  view.period = 'all';
  $('#search').value = '';
  $('#category-filter').value = 'all';
  $('#type-tabs').querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b.dataset.type === 'all'));
  $('#period').querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b.dataset.period === 'all'));
  render();
}

function fillCategoryFilter() {
  const group = (label, type) => `<optgroup label="${label}">${categoriesFor(type)
    .map(c => `<option value="${c.id}">${c.label}</option>`).join('')}</optgroup>`;
  $('#category-filter').innerHTML = '<option value="all">All categories</option>'
    + group('Money out', 'expense') + group('Money in', 'income');
}
fillCategoryFilter();

$('#category-filter').addEventListener('change', e => {
  view.category = e.target.value;
  render();
});

$('#search').addEventListener('input', e => {
  view.query = e.target.value.trim();
  render();
});

// First visit: show the demo populated so a recruiter sees it working instantly.
if (saved.fresh) {
  state.transactions = sampleTransactions(store.uid);
  store.save(state);
}

$('#currency').value = state.currency;
$('#currency').addEventListener('change', e => {
  state.currency = e.target.value;
  setCurrency(state.currency);
  commit();
});

render();

// Redraw the chart at its new size (it is measured, not stretched).
let resizeFrame;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(drawChart);
}).observe($('#chart'));

// ------------------------------------------------------------- shortcuts ----
//   N  new entry      /  search      Esc  close / clear search

document.addEventListener('keydown', e => {
  const typing = e.target.closest('input, select, textarea');
  if (e.key === 'Escape' && e.target === $('#search')) {
    $('#search').value = '';
    view.query = '';
    $('#search').blur();
    render();
    return;
  }
  if (typing || dialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openDialog(); }
  if (e.key === '/') { e.preventDefault(); closeMenu(); $('#search').focus(); }
});

// ------------------------------------------------------- mobile sidebar ----

const sidebar = $('#sidebar');
function closeMenu() { sidebar.classList.remove('is-open'); }
$('#menu-btn').addEventListener('click', e => {
  e.stopPropagation();
  sidebar.classList.toggle('is-open');
});
document.addEventListener('click', e => {
  if (sidebar.classList.contains('is-open') && !sidebar.contains(e.target)) closeMenu();
});
sidebar.querySelectorAll('a.nav-item').forEach(a => a.addEventListener('click', () => {
  sidebar.querySelectorAll('a.nav-item').forEach(x => x.classList.toggle('is-active', x === a));
  closeMenu();
}));
