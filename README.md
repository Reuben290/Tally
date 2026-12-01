<p align="center"><img src="assets/logo.jpg" alt="Tally" width="220" /></p>

# Tally

A small, fast personal ledger. Log money in and money out, and your balance, totals and charts update as you type. Everything is saved in your browser, so nothing leaves your device.

**[Live demo →](https://reuben290.github.io/Tally/)**

![Tally overview screen](docs/screenshot.png)

The first time you open it, Tally loads six months of sample data so you can look around right away. Use **Clear everything** in the sidebar to start with an empty ledger.

---

## Features

**Core**
- Add income or expenses with a name, amount, category, date and optional note
- Balance, total income and total expenses update live
- Income is shown in green and expenses in red, with entries grouped by day
- Delete an entry, and undo it from the toast if you change your mind
- Data is saved to `localStorage` and checked when it loads, so corrupted data won't crash the app

**Beyond the brief**
- **Categories**: 14 built-in categories, each with its own colour and icon
- **Filters**: switch the period (30 days, 90 days, 12 months, all time), filter by type or category, and search as you type
- **Cash-flow chart**: income next to spending stacked by category for the last six months, with an average-spend line and a tooltip on hover. It's plain SVG with no chart library.
- **Where it went**: spending per category as ranked bars with percentages
- **Plain-English summary**: a sentence like *"You spent 17% less than the 30 days before. You kept 61% of what came in."*
- **Edit**: change any existing entry
- **CSV import and export**: works with Excel, Google Sheets and Numbers. Imports can be undone.
- **Currency**: USD, GHS, EUR, GBP or NGN
- **Keyboard shortcuts**: <kbd>N</kbd> for a new entry, <kbd>/</kbd> to search, <kbd>Esc</kbd> to close
- **Responsive layout**, with a slide-out sidebar on phones

## Tech

Plain **HTML, CSS and JavaScript** (ES modules), with no frameworks, build step or dependencies. It's deployed as static files on GitHub Pages.

```
index.html          markup: sidebar, stats, panels, dialog
css/styles.css      design tokens, layout, components, responsive rules
js/app.js           state, rendering, events (the main loop)
js/store.js         localStorage load/save with validation
js/format.js        money + date helpers
js/categories.js    category catalogue (colour + icon)
js/chart.js         SVG cash-flow chart
js/csv.js           CSV parser / exporter
js/sample.js        demo data generator
```

## How it works

The whole app runs on one loop:

```
state  →  render(state)  →  user acts  →  update state  →  save + render
```

- **State is the only source of truth.** The DOM is never read back for data. Every change goes through `commit()`, which saves to `localStorage` and then redraws.
- **Money is stored as whole cents** (`1250` means `12.50`), so totals never drift the way floats do (`0.1 + 0.2 !== 0.3`).
- **Dates are stored as local `YYYY-MM-DD` strings**, so sorting and range checks are plain string comparisons, with no time-zone bugs.
- **Periods are rolling windows** (for example, the last 30 days compared with the 30 days before), so the numbers still mean something on the 1st of the month.
- **User text is escaped** before it goes into the HTML.

## Run locally

ES modules need to be served over HTTP, not opened as a `file://` page:

```bash
git clone https://github.com/Reuben290/Tally.git
cd Tally
python -m http.server 8000     # or: npx serve
```

Then open http://localhost:8000.

## CSV format

```csv
date,name,type,category,amount,note
2026-11-02,Lunch with team,expense,food,12.50,
2026-11-25,Salary,income,salary,4200.00,Monthly pay
```

`type` is `income` or `expense`. If it's missing, a negative amount is read as an expense. If a category isn't recognised, the entry goes under **Other**.

## What I'd build next

- Monthly budgets per category, with progress against each limit
- Recurring entries
- Sync between devices through a small backend

---

Built by [Reuben](https://github.com/Reuben290) as part of a portfolio series.
