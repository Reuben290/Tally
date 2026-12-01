// Generates ~6 months of believable demo data relative to today, so the
// portfolio demo always looks current. Seeded PRNG keeps it stable per load.

import { toISO } from './format.js';

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function sampleTransactions(uid) {
  const r = rng(20261201);
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const between = (lo, hi) => Math.round((lo + r() * (hi - lo)) * 100);
  const out = [];
  const today = new Date();
  const add = (date, type, category, name, amount, note = '') => {
    if (date > today) return;
    out.push({ id: uid(), createdAt: date.getTime(), type, category, name, amount, note, date: toISO(date) });
  };

  for (let m = 5; m >= 0; m--) {
    const y = today.getFullYear();
    const mo = today.getMonth() - m;
    const day = d => new Date(y, mo, d);
    const len = new Date(y, mo + 1, 0).getDate();

    add(day(1), 'expense', 'housing', 'Rent', 95000, 'Apartment, monthly');
    add(day(25), 'income', 'salary', 'Salary', 420000, 'Monthly pay');
    add(day(4), 'expense', 'subscriptions', 'Spotify', 1199);
    add(day(9), 'expense', 'subscriptions', 'Netflix', 1549);
    add(day(14), 'expense', 'subscriptions', 'iCloud+', 299, '200 GB plan');
    add(day(6), 'expense', 'bills', 'Electricity', between(48, 92), 'Prepaid top-up');
    add(day(18), 'expense', 'bills', 'Internet', 5500, 'Fibre, 100 Mbps');
    add(day(11), 'expense', 'health', 'Gym membership', 3500);

    if (r() > 0.4) add(day(8 + Math.floor(r() * 12)), 'income', 'freelance', pick(['Landing page build', 'Logo refresh', 'Portfolio site', 'Bug-fix retainer']), between(250, 900), 'Client invoice');
    if (r() > 0.75) add(day(3 + Math.floor(r() * 20)), 'income', 'gift', 'Birthday money', between(40, 120));

    for (let w = 0; w < 4; w++) {
      add(day(2 + w * 7), 'expense', 'groceries', pick(['Shoprite', 'Farmers market', 'MaxMart', 'Corner shop']), between(28, 110));
    }
    for (let i = 0; i < 6 + Math.floor(r() * 5); i++) {
      add(day(1 + Math.floor(r() * len)), 'expense', 'transport', pick(['Uber', 'Bolt', 'Fuel', 'Bus pass']), between(4, 38));
    }
    for (let i = 0; i < 4 + Math.floor(r() * 5); i++) {
      add(day(1 + Math.floor(r() * len)), 'expense', 'food', pick(['Lunch with team', 'Coffee', 'Pizza night', 'Waakye spot', 'Brunch']), between(6, 48));
    }
    for (let i = 0; i < 1 + Math.floor(r() * 3); i++) {
      add(day(1 + Math.floor(r() * len)), 'expense', pick(['shopping', 'fun', 'shopping']), pick(['Sneakers', 'Cinema', 'Books', 'Concert tickets', 'Headphones', 'Jacket']), between(18, 160));
    }
  }
  return out;
}
