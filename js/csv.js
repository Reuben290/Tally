// CSV import/export. Amounts are written as plain decimals (no currency
// symbol) so the file opens cleanly in Excel, Numbers or Google Sheets.

const HEADER = ['date', 'name', 'type', 'category', 'amount', 'note'];

function cell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(transactions) {
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(t => [t.date, t.name, t.type, t.category, (t.amount / 100).toFixed(2), t.note ?? ''].map(cell).join(','));
  return [HEADER.join(','), ...rows].join('\n');
}

/** Minimal RFC 4180 parser: handles quotes, escaped quotes and newlines in cells. */
function parseRows(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(f => f.trim()));
}

/** Returns { transactions, skipped }. Unknown rows are skipped, not fatal. */
export function fromCSV(text, uid) {
  const [head, ...body] = parseRows(text.replace(/^﻿/, ''));
  if (!head) return { transactions: [], skipped: 0 };
  const col = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]));
  const out = [];
  let skipped = 0;
  for (const r of body) {
    const get = k => (col[k] !== undefined ? (r[col[k]] ?? '').trim() : '');
    let amount = Math.round(parseFloat(get('amount').replace(/[^\d.-]/g, '')) * 100);
    let type = get('type').toLowerCase();
    if (type !== 'income' && type !== 'expense') type = amount < 0 ? 'expense' : 'income';
    amount = Math.abs(amount);
    const date = get('date');
    const name = get('name');
    if (!name || !amount || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { skipped++; continue; }
    out.push({
      id: uid(), createdAt: Date.now() + out.length,
      date, name: name.slice(0, 60), type, amount,
      category: get('category') || (type === 'income' ? 'other-in' : 'other-out'),
      note: get('note').slice(0, 80),
    });
  }
  return { transactions: out, skipped };
}

export function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
