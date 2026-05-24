import { Expense } from './types';
import { formatCurrency, getTodayString } from './utils';

export type ExportFormat = 'csv' | 'json' | 'pdf';

export function buildCSV(expenses: Expense[]): string {
  const headers = ['Date', 'Category', 'Amount', 'Description'];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toFixed(2),
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function buildFlatJSON(expenses: Expense[]): string {
  return JSON.stringify(
    expenses.map(({ id: _id, createdAt: _c, ...rest }) => rest),
    null,
    2
  );
}

export function buildCategoryAnalysisJSON(expenses: Expense[]): string {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory: Record<
    string,
    { count: number; total: number; percentage: number; items: { date: string; amount: number; description: string }[] }
  > = {};
  for (const e of expenses) {
    if (!byCategory[e.category])
      byCategory[e.category] = { count: 0, total: 0, percentage: 0, items: [] };
    byCategory[e.category].count++;
    byCategory[e.category].total += e.amount;
    byCategory[e.category].items.push({ date: e.date, amount: e.amount, description: e.description });
  }
  for (const cat of Object.keys(byCategory)) {
    byCategory[cat].total = parseFloat(byCategory[cat].total.toFixed(2));
    byCategory[cat].percentage = parseFloat(
      (total ? (byCategory[cat].total / total) * 100 : 0).toFixed(1)
    );
  }
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      totalRecords: expenses.length,
      totalAmount: parseFloat(total.toFixed(2)),
      categories: byCategory,
    },
    null,
    2
  );
}

export function buildFullBackupJSON(expenses: Expense[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      appName: 'Expense Tracker',
      totalRecords: expenses.length,
      expenses,
    },
    null,
    2
  );
}

export function buildPDFHTML(expenses: Expense[], title: string): string {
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
          <td class="amt">${formatCurrency(e.amount)}</td>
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
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111827;padding:2.5rem;font-size:.875rem}
    h1{font-size:1.25rem;font-weight:700;margin-bottom:.25rem}
    p.meta{color:#6b7280;font-size:.78rem;margin-bottom:1.5rem}
    table{width:100%;border-collapse:collapse}
    th{text-align:left;font-size:.7rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:#6b7280;padding:.5rem .75rem;border-bottom:2px solid #e5e7eb}
    td{padding:.45rem .75rem;border-bottom:1px solid #f3f4f6}
    .amt{text-align:right;font-variant-numeric:tabular-nums}
    th.amt{text-align:right}
    tfoot td{font-weight:700;border-top:2px solid #111827;padding-top:.75rem;background:#f9fafb}
    @media print{body{padding:1rem}}
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p class="meta">Generated ${generatedOn} &middot; ${expenses.length} record${expenses.length !== 1 ? 's' : ''}</p>
  <table>
    <thead><tr><th>Date</th><th>Category</th><th class="amt">Amount</th><th>Description</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td colspan="2">Total</td><td class="amt">${formatCurrency(total)}</td><td></td></tr></tfoot>
  </table>
</body>
</html>`;
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportViaPrintIframe(html: string): Promise<void> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    Object.assign(iframe.style, {
      position: 'fixed', right: '0', bottom: '0',
      width: '0', height: '0', border: '0', visibility: 'hidden',
    });
    document.body.appendChild(iframe);
    const cleanup = () => {
      setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 2000);
      resolve();
    };
    iframe.onload = () => { iframe.contentWindow?.print(); cleanup(); };
    const doc = iframe.contentDocument;
    if (!doc) { cleanup(); return; }
    doc.open(); doc.write(html); doc.close();
  });
}

export async function runExport(
  expenses: Expense[],
  format: ExportFormat,
  filename: string,
  jsonMode: 'flat' | 'category' | 'backup' = 'flat'
): Promise<void> {
  if (format === 'csv') {
    triggerDownload(buildCSV(expenses), `${filename}.csv`, 'text/csv;charset=utf-8;');
  } else if (format === 'json') {
    const content =
      jsonMode === 'category'
        ? buildCategoryAnalysisJSON(expenses)
        : jsonMode === 'backup'
        ? buildFullBackupJSON(expenses)
        : buildFlatJSON(expenses);
    triggerDownload(content, `${filename}.json`, 'application/json');
  } else if (format === 'pdf') {
    await exportViaPrintIframe(buildPDFHTML(expenses, filename));
  }
}
