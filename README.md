# OrganizeMe — Afghanistan Support Tracker

A clean, responsive web app for tracking money sent to family in Afghanistan, built with **React 18** and **Tailwind CSS**, persisting all data locally in `localStorage`.

## Features
- **Support Payments:** Log money sent to Afghanistan in USD with Title, Type (Rent / Other support), Date, Sent-via method, Monthly toggle, and Notes. Each entry shows a live afghani (AFN) estimate.
- **USD ⇄ AFN Converter:** Built-in two-way converter using a live exchange rate (cached, with an offline fallback rate).
- **Monthly View:** Month/year navigation with summary cards for the month's total, rent, other support, and all-time totals — each with AFN estimates.
- **Quick Actions:** One-tap "Log Rent Payment" and "Log Other Support", plus "Repeat Last Month" to copy monthly payments forward.
- **Charts:** Rent vs Other Support donut and daily sending trend.
- **Support Ledger:** Searchable, filterable table with instant edit/delete.
- **Data Portability:** Export/import CSV, plus dark/light mode.

## Running Locally
Start a local static server from the project root:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080) in your browser.
