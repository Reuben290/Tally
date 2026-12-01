// Formatting + date helpers. Amounts are stored as integer cents everywhere
// so totals never pick up floating-point drift (0.1 + 0.2 !== 0.3).

let currency = 'USD';
const formatters = new Map();

export function setCurrency(code) { currency = code; }
export function getCurrency() { return currency; }

function formatter(compact = false) {
  const key = `${currency}:${compact}`;
  if (!formatters.has(key)) {
    formatters.set(key, new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...(compact
        ? { notation: 'compact', maximumFractionDigits: 1 }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    }));
  }
  return formatters.get(key);
}

/** 128440 -> "$1,284.40". `sign` adds +/− in front. */
export function money(cents, { sign = false, compact = false } = {}) {
  const abs = formatter(compact).format(Math.abs(cents) / 100);
  if (sign) return (cents < 0 ? '−' : '+') + abs;
  return cents < 0 ? '−' + abs : abs;
}

export function currencySymbol() {
  const part = formatter().formatToParts(0).find(p => p.type === 'currency');
  return part ? part.value : '$';
}

/** Parse "12.5", "1,204.99", "$40" into cents. Returns NaN when invalid. */
export function parseAmount(input) {
  const clean = String(input).replace(/[^\d.]/g, '');
  if (!clean || (clean.match(/\./g) || []).length > 1) return NaN;
  return Math.round(parseFloat(clean) * 100);
}

export function pct(n) {
  if (!Number.isFinite(n)) return '—';
  return `${Math.round(n * 100)}%`;
}

// ---- dates (always local, always "YYYY-MM-DD" strings in storage) ----

export function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO() { return toISO(new Date()); }

export function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function monthKey(iso) { return iso.slice(0, 7); }

export function addMonths(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1);
}

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dayFmtYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const monthFmt = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const monthLongFmt = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });

/** "Today", "Yesterday", "Mon 18 Jul", or "18 Jul 2025" for other years. */
export function dayLabel(iso) {
  const today = todayISO();
  if (iso === today) return 'Today';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === toISO(y)) return 'Yesterday';
  const d = fromISO(iso);
  return d.getFullYear() === new Date().getFullYear() ? dayFmt.format(d) : dayFmtYear.format(d);
}

export const shortDate = iso => shortFmt.format(fromISO(iso));
export const monthShort = date => monthFmt.format(date);
export const monthLong = date => monthLongFmt.format(date);

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
