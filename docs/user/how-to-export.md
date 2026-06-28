# How to Export Your Expenses

Export your expense data as a CSV file for use in spreadsheets, accounting tools, or personal backups.

## Where to find it

1. Open the app and go to the **Expenses** tab.
2. In the toolbar above the expense list, click the **CSV** button (download icon).

The button is disabled when no expenses match your current view. Add expenses or adjust filters first if it appears greyed out.

## What gets exported

The export includes **only the expenses currently visible** in the list — the same rows you see after applying search and filters. It does not always export your entire history.

| Included | Not included |
|---|---|
| Date | Expense ID |
| Amount (two decimal places) | Created timestamp |
| Category | |
| Description | |

### Filters affect the export

Before clicking **CSV**, you can narrow what is exported:

- **Search** — type in the search box to match descriptions
- **Filters** — set a date range (From / To) and/or a category
- **Sort** — date sort order (newest or oldest first) is preserved in the file

The summary line above the list shows how many expenses will be exported and their total amount.

## The downloaded file

| Detail | Value |
|---|---|
| Format | CSV (Comma-Separated Values) |
| Filename | `expenses-YYYY-MM-DD.csv` (today's date) |
| Location | Your browser's default Downloads folder |

Open the file in Excel, Google Sheets, Numbers, or any spreadsheet app.

### Column layout

```
Date,Amount,Category,Description
2026-06-28,12.50,Food,"Lunch at café"
```

Descriptions containing commas or quotes are wrapped in quotes automatically.

## Tips

- **Export everything** — clear all filters (Filters → Clear all filters) and leave search empty before exporting.
- **Export a month** — open Filters, set From and To to the first and last day of the month, then click CSV.
- **Export one category** — choose a category in the Filters panel, then click CSV.
- **Re-import elsewhere** — most spreadsheet apps can open CSV directly; column headers match common import templates.

## Limitations

- **CSV only** — JSON and PDF export are not available in the current version.
- **No custom filename** — the file is always named with today's date.
- **Browser download** — export requires a modern browser with download support; nothing is uploaded to a server.
- **Formula caution** — if a description starts with `=`, `+`, `-`, or `@`, some spreadsheet apps may treat it as a formula when opened. Edit those cells as plain text if prompted.

## Troubleshooting

| Problem | What to try |
|---|---|
| CSV button is disabled | Add at least one expense, or clear filters so some expenses appear in the list |
| File didn't download | Check browser download permissions and pop-up blockers |
| Empty file (header only) | Your filters excluded all expenses — reset filters and try again |
| Wrong expenses in file | The export reflects current filters; check the count shown above the list |
