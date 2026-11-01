import { format, subDays } from 'date-fns';
import { Expense, ExpenseFilters, Category } from './types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

export function getMonthStartString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export function filterExpenses(expenses: Expense[], filters: ExpenseFilters): Expense[] {
  return expenses.filter((e) => {
    if (filters.category !== 'All' && e.category !== filters.category) return false;
    if (filters.startDate && e.date < filters.startDate) return false;
    if (filters.endDate && e.date > filters.endDate) return false;
    if (
      filters.search &&
      !e.description.toLowerCase().includes(filters.search.toLowerCase())
    )
      return false;
    return true;
  });
}

export function exportToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Amount', 'Category', 'Description'];
  const rows = expenses.map((e) => [
    e.date,
    e.amount.toFixed(2),
    e.category,
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `expenses-${getTodayString()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function groupByCategory(expenses: Expense[]): Record<string, number> {
  return expenses.reduce(
    (acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    },
    {} as Record<string, number>
  );
}

export function getMonthlyTotals(expenses: Expense[]): { month: string; total: number }[] {
  const map: Record<string, number> = {};
  expenses.forEach((e) => {
    const month = e.date.slice(0, 7);
    map[month] = (map[month] || 0) + e.amount;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, total]) => ({
      month: new Date(month + '-01').toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      }),
      total,
    }));
}

export function getTopCategory(expenses: Expense[]): Category | null {
  const grouped = groupByCategory(expenses);
  const entries = Object.entries(grouped);
  if (!entries.length) return null;
  return entries.sort(([, a], [, b]) => b - a)[0][0] as Category;
}

/**
 * Counts consecutive days, ending today, whose total spending stays within the budget.
 * Days before the first recorded expense don't count, so the streak has a real start.
 */
export function getBudgetStreak(
  expenses: Expense[],
  dailyBudget: number,
  today: Date = new Date()
): number {
  if (!expenses.length) return 0;

  const dailyTotals: Record<string, number> = {};
  let firstDate = expenses[0].date;
  expenses.forEach((e) => {
    dailyTotals[e.date] = (dailyTotals[e.date] || 0) + e.amount;
    if (e.date < firstDate) firstDate = e.date;
  });

  let streak = 0;
  let day = today;
  let key = format(day, 'yyyy-MM-dd');
  while (key >= firstDate && (dailyTotals[key] || 0) <= dailyBudget) {
    streak += 1;
    day = subDays(day, 1);
    key = format(day, 'yyyy-MM-dd');
  }
  return streak;
}
