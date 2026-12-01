// Category catalogue. Icons are 24x24 stroke paths so they inherit colour.

export const CATEGORIES = [
  // money out
  { id: 'food',          label: 'Food & dining',  type: 'expense', color: '#d9694f', icon: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21v-8c-2 0-3-1.5-3-4.5S15 3 17 3z' },
  { id: 'groceries',     label: 'Groceries',      type: 'expense', color: '#e3a23b', icon: 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2' },
  { id: 'transport',     label: 'Transport',      type: 'expense', color: '#4c7fd0', icon: 'M5 16V9.5L7 5h10l2 4.5V16M4 11h16M5 16h14M6.5 16v3M17.5 16v3M8 13.5h.01M16 13.5h.01' },
  { id: 'housing',       label: 'Rent & housing', type: 'expense', color: '#7a6ad8', icon: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5' },
  { id: 'bills',         label: 'Bills & utilities', type: 'expense', color: '#c9a227', icon: 'M13 3 5 14h6l-1 7 8-11h-6z' },
  { id: 'subscriptions', label: 'Subscriptions',  type: 'expense', color: '#8a8f99', icon: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4' },
  { id: 'shopping',      label: 'Shopping',       type: 'expense', color: '#d4568c', icon: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 20h.01M17 20h.01' },
  { id: 'fun',           label: 'Going out',      type: 'expense', color: '#3aa6a0', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 9l5 3-5 3z' },
  { id: 'health',        label: 'Health',         type: 'expense', color: '#5f9e4f', icon: 'M3 12h4l2-4 3 8 2-4h7' },
  { id: 'other-out',     label: 'Other',          type: 'expense', color: '#a99f8f', icon: 'M6 12h.01M12 12h.01M18 12h.01' },
  // money in
  { id: 'salary',        label: 'Salary',         type: 'income',  color: '#1f7a4a', icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16' },
  { id: 'freelance',     label: 'Freelance',      type: 'income',  color: '#2f8f7a', icon: 'M4 6h16v10H4zM2 19h20' },
  { id: 'gift',          label: 'Gifts',          type: 'income',  color: '#b5832a', icon: 'M4 11h16v9H4zM3 8h18v3H3zM12 8v12M12 8C10 4 6.5 5 7.5 8M12 8c2-4 5.5-3 4.5 0' },
  { id: 'other-in',      label: 'Other income',   type: 'income',  color: '#5f7f55', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8' },
];

const byId = new Map(CATEGORIES.map(c => [c.id, c]));

export function category(id, type = 'expense') {
  return byId.get(id) ?? byId.get(type === 'income' ? 'other-in' : 'other-out');
}

export const categoriesFor = type => CATEGORIES.filter(c => c.type === type);

export const icon = c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${c.icon}"/></svg>`;
