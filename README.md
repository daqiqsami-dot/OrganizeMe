# OrganizeMe — Personal Expense Tracker

A clean, responsive personal expense-tracking web application built with **React 18** and **Tailwind CSS**, persisting all data locally in `localStorage`.

## Features
- **Quick Expense Entry:** Log expenses with Amount, Title/Merchant, Category, Date, Payment Method, Recurring toggle, and optional Notes.
- **Dashboard & Charts:** Summary cards for Monthly Total, Today's Total, Largest Category, and Recurring Expenses, plus interactive Category Donut and Daily Trend Bar charts.
- **Budget Guardrail:** Set an optional monthly spending limit with a color-coded progress bar (green → yellow → red).
- **Expense Ledger:** Searchable, filterable table (by Category, Payment Method, Recurring status) with instant edit/delete.
- **Data Portability:** Export expenses to CSV or import from CSV, plus a "Clear Sample Data" button and Dark/Light mode toggle.

## Running Locally
Start a local static server from the project root:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080) in your browser.
