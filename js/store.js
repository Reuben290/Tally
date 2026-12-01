// Persistence layer. Everything lives in one localStorage key so a save is a
// single atomic write. Data is validated on load so a corrupted or hand-edited
// value can never crash the app.

const KEY = 'tally:v1';

const empty = () => ({ transactions: [], currency: 'USD' });

function isValidTx(t) {
  return t
    && typeof t.id === 'string'
    && typeof t.name === 'string'
    && Number.isInteger(t.amount) && t.amount > 0
    && (t.type === 'income' || t.type === 'expense')
    && typeof t.category === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(t.date);
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...empty(), fresh: true };
    const data = JSON.parse(raw);
    return {
      transactions: Array.isArray(data.transactions) ? data.transactions.filter(isValidTx) : [],
      currency: typeof data.currency === 'string' ? data.currency : 'USD',
      fresh: false,
    };
  } catch {
    return { ...empty(), fresh: true };
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      transactions: state.transactions,
      currency: state.currency,
    }));
  } catch (err) {
    // Storage full or disabled (e.g. Safari private mode). The app keeps
    // working in memory; we just can't persist.
    console.warn('Tally: could not save to localStorage', err);
  }
}

export function uid() {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
}
