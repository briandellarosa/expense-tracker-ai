import { Expense, Category } from './types';
import { formatCurrency, getTodayString } from './utils';

export type ExportFormat = 'csv' | 'json' | 'pdf';

export interface ExportConfig {
  format: ExportFormat;
  startDate: string;
  endDate: string;
  categories: Category[];
  filename: string;
}

export function getDefaultFilename(): string {
  return `expenses-${getTodayString()}`;
}

export function applyExportFilters(
  expenses: Expense[],
  config: Pick<ExportConfig, 'startDate' | 'endDate' | 'categories'>
): Expense[] {
  return expenses
    .filter((e) => {
      if (config.startDate && e.date < config.startDate) return false;
      if (config.endDate && e.date > config.endDate) return false;
      if (config.categories.length > 0 && !config.categories.includes(e.category)) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function buildCSV(expenses: Expense[]): string {
  const headers = ['Date', 'Category', 'Amount', 'Description'];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toFixed(2),
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function buildJSON(expenses: Expense[]): string {
  return JSON.stringify(
    expenses.map((e) => ({
      date: e.date,
      category: e.category,
      amount: e.amount,
      description: e.description,
    })),
    null,
    2
  );
}

function buildPDFHTML(expenses: Expense[], title: string): string {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const generatedOn = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const rows = expenses
    .map(
      (e) =>
        `<tr>
          <td>${e.date}</td>
          <td>${e.category}</td>
          <td class="amount">${formatCurrency(e.amount)}</td>
          <td>${e.description.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>
        </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
      color: #111827;
      padding: 2.5rem;
      font-size: 0.875rem;
    }
    header { margin-bottom: 1.5rem; border-bottom: 2px solid #111827; padding-bottom: 1rem; }
    header h1 { font-size: 1.25rem; font-weight: 700; }
    header p { color: #6b7280; font-size: 0.78rem; margin-top: 0.25rem; }
    table { width: 100%; border-collapse: collapse; margin-top: 0.5rem; }
    th {
      text-align: left;
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6b7280;
      padding: 0.5rem 0.75rem;
      border-bottom: 2px solid #e5e7eb;
    }
    td { padding: 0.5rem 0.75rem; border-bottom: 1px solid #f3f4f6; }
    tr:last-child td { border-bottom: none; }
    .amount { text-align: right; font-variant-numeric: tabular-nums; }
    th.amount { text-align: right; }
    .total-row td {
      font-weight: 700;
      border-top: 2px solid #111827;
      padding-top: 0.75rem;
      background: #f9fafb;
    }
    @media print {
      body { padding: 1rem; }
      .total-row td { background: #f3f4f6; }
    }
  </style>
</head>
<body>
  <header>
    <h1>Expense Report — ${title}</h1>
    <p>Generated ${generatedOn} &middot; ${expenses.length} record${expenses.length !== 1 ? 's' : ''}</p>
  </header>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Category</th>
        <th class="amount">Amount</th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="2">Total</td>
        <td class="amount">${formatCurrency(total)}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportViaPrintIframe(html: string): Promise<void> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    Object.assign(iframe.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
      visibility: 'hidden',
    });
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 2000);
      resolve();
    };

    iframe.onload = () => {
      iframe.contentWindow?.print();
      cleanup();
    };

    const doc = iframe.contentDocument;
    if (!doc) { cleanup(); return; }
    doc.open();
    doc.write(html);
    doc.close();
  });
}

export async function runExport(expenses: Expense[], config: ExportConfig): Promise<void> {
  const { format, filename } = config;
  if (format === 'csv') {
    triggerDownload(buildCSV(expenses), `${filename}.csv`, 'text/csv;charset=utf-8;');
  } else if (format === 'json') {
    triggerDownload(buildJSON(expenses), `${filename}.json`, 'application/json');
  } else if (format === 'pdf') {
    await exportViaPrintIframe(buildPDFHTML(expenses, filename));
  }
}
