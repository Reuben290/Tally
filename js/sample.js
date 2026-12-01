// Generates ~6 months of believable demo data ending today, so the portfolio
// demo always looks current. A seeded PRNG keeps it stable between loads.

import { toISO } from './format.js';

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function sampleTransactions(uid, days = 180) {
  const r = rng(20261201);
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const between = (lo, hi) => Math.round((lo + r() * (hi - lo)) * 100);
  const out = [];

  const today = new Date();
  for (let back = days; back >= 0; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const dom = d.getDate();
    const add = (type, category, name, amount, note = '') =>
      out.push({ id: uid(), createdAt: d.getTime() + out.length, type, category, name, amount, note, date: toISO(d) });

    // fixed monthly items
    if (dom === 1) add('expense', 'housing', 'Rent', 95000, 'Apartment, monthly');
    if (dom === 25) add('income', 'salary', 'Salary', 420000, 'Monthly pay');
    if (dom === 4) add('expense', 'subscriptions', 'Spotify', 1199);
    if (dom === 9) add('expense', 'subscriptions', 'Netflix', 1549);
    if (dom === 14) add('expense', 'subscriptions', 'iCloud+', 299, '200 GB plan');
    if (dom === 6) add('expense', 'bills', 'Electricity', between(48, 92), 'Prepaid top-up');
    if (dom === 18) add('expense', 'bills', 'Internet', 5500, 'Fibre, 100 Mbps');
    if (dom === 11) add('expense', 'health', 'Gym membership', 3500);

    // weekly groceries
    if (d.getDay() === 6) add('expense', 'groceries', pick(['Shoprite', 'Farmers market', 'MaxMart', 'Corner shop']), between(28, 110));

    // day-to-day spending
    if (r() < 0.3) add('expense', 'transport', pick(['Uber', 'Bolt', 'Fuel', 'Bus pass']), between(4, 38));
    if (r() < 0.22) add('expense', 'food', pick(['Lunch with team', 'Coffee', 'Pizza night', 'Waakye spot', 'Brunch']), between(6, 48));
    if (r() < 0.06) add('expense', pick(['shopping', 'fun', 'shopping']), pick(['Sneakers', 'Cinema', 'Books', 'Concert tickets', 'Headphones', 'Jacket']), between(18, 160));

    // irregular income
    if (r() < 0.025) add('income', 'freelance', pick(['Landing page build', 'Logo refresh', 'Portfolio site', 'Bug-fix retainer']), between(250, 900), 'Client invoice');
    if (r() < 0.006) add('income', 'gift', 'Birthday money', between(40, 120));
  }
  return out;
}
