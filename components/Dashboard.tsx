'use client';

import { useMemo } from 'react';
import { Expense, CATEGORY_COLORS, Category } from '@/lib/types';
import {
  formatCurrency,
  formatDate,
  getMonthStartString,
  groupByCategory,
  getMonthlyTotals,
  getTopCategory,
  exportToCSV,
} from '@/lib/utils';
import CategoryBadge from './CategoryBadge';
import { TrendingUp, Wallet, Calendar, Tag, Download } from 'lucide-react';

interface Props {
  expenses: Expense[];
}

function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return null;

  const radius = 60;
  const cx = 80;
  const cy = 80;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const slices = data.map((d) => {
    const pct = d.value / total;
    const dash = pct * circumference;
    const slice = { ...d, dash, offset, pct };
    offset += dash;
    return slice;
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg width={160} height={160} viewBox="0 0 160 160">
        {slices.map((s, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth={24}
            strokeDasharray={`${s.dash} ${circumference - s.dash}`}
            strokeDashoffset={-s.offset + circumference * 0.25}
            style={{ transition: 'stroke-dasharray 0.5s ease' }}
          />
        ))}
        <text x={cx} y={cy - 6} textAnchor="middle" className="text-xs" fill="#374151" fontSize={11} fontWeight="600">
          Total
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="#111827" fontSize={13} fontWeight="700">
          {formatCurrency(total)}
        </text>
      </svg>

      <ul className="space-y-2 flex-1 w-full">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="flex-1 text-gray-700">{s.label}</span>
            <span className="font-semibold text-gray-900">{formatCurrency(s.value)}</span>
            <span className="text-gray-400 text-xs w-10 text-right">
              {(s.pct * 100).toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BarChart({ data }: { data: { month: string; total: number }[] }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  return (
    <div className="flex items-end gap-3 h-32 w-full">
      {data.map((d) => (
        <div key={d.month} className="flex flex-col items-center flex-1 gap-1 min-w-0">
          <span className="text-[10px] text-gray-500 font-medium truncate w-full text-center">
            {formatCurrency(d.total)}
          </span>
          <div className="w-full bg-gray-100 rounded-t-md relative overflow-hidden" style={{ height: 80 }}>
            <div
              className="absolute bottom-0 left-0 right-0 bg-indigo-500 rounded-t-md transition-all duration-500"
              style={{ height: `${(d.total / max) * 100}%` }}
            />
          </div>
          <span className="text-[10px] text-gray-400 truncate w-full text-center">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard({ expenses }: Props) {
  const today = new Date().toISOString().split('T')[0];
  const monthStart = getMonthStartString();

  const stats = useMemo(() => {
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const monthly = expenses
      .filter((e) => e.date >= monthStart)
      .reduce((s, e) => s + e.amount, 0);
    const topCat = getTopCategory(expenses);
    const avg =
      expenses.length > 0 ? total / new Set(expenses.map((e) => e.date.slice(0, 7))).size : 0;
    return { total, monthly, topCat, avg };
  }, [expenses, monthStart]);

  const categoryData = useMemo(() => {
    const grouped = groupByCategory(expenses);
    return Object.entries(grouped)
      .sort(([, a], [, b]) => b - a)
      .map(([cat, value]) => ({
        label: cat,
        value,
        color: CATEGORY_COLORS[cat as Category],
      }));
  }, [expenses]);

  const monthlyData = useMemo(() => getMonthlyTotals(expenses), [expenses]);

  const recent = expenses
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const cards = [
    {
      label: 'Total Spent',
      value: formatCurrency(stats.total),
      icon: Wallet,
      color: 'text-indigo-600 bg-indigo-50',
      sub: `${expenses.length} expense${expenses.length !== 1 ? 's' : ''}`,
    },
    {
      label: 'This Month',
      value: formatCurrency(stats.monthly),
      icon: Calendar,
      color: 'text-emerald-600 bg-emerald-50',
      sub: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    },
    {
      label: 'Top Category',
      value: stats.topCat ?? '—',
      icon: Tag,
      color: 'text-violet-600 bg-violet-50',
      sub: stats.topCat
        ? formatCurrency(groupByCategory(expenses)[stats.topCat] ?? 0)
        : 'No data yet',
    },
    {
      label: 'Avg / Month',
      value: formatCurrency(stats.avg),
      icon: TrendingUp,
      color: 'text-orange-600 bg-orange-50',
      sub: 'Based on all months',
    },
  ];

  if (expenses.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-6xl mb-4">💸</div>
        <h2 className="text-xl font-semibold text-gray-700 mb-2">No expenses yet</h2>
        <p className="text-gray-400">Add your first expense to see your dashboard.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Export */}
      <div className="flex justify-end">
        <button
          onClick={() => exportToCSV(expenses)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 shadow-sm transition"
        >
          <Download size={13} />
          Export Data
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{c.label}</p>
              <span className={`p-1.5 rounded-lg ${c.color}`}>
                <c.icon size={15} />
              </span>
            </div>
            <p className="text-xl font-bold text-gray-900 leading-tight">{c.value}</p>
            <p className="text-xs text-gray-400 mt-1">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by category */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Spending by Category</h3>
          {categoryData.length > 0 ? (
            <DonutChart data={categoryData} />
          ) : (
            <p className="text-gray-400 text-sm">No data</p>
          )}
        </div>

        {/* Monthly trend */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Monthly Spending (last 6 mo)</h3>
          {monthlyData.length > 0 ? (
            <BarChart data={monthlyData} />
          ) : (
            <p className="text-gray-400 text-sm">No data</p>
          )}
        </div>
      </div>

      {/* Recent expenses */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Recent Expenses</h3>
        <div className="space-y-2">
          {recent.map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-3 py-2 border-b border-gray-100 last:border-0"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{e.description}</p>
                <p className="text-xs text-gray-400">{formatDate(e.date)}</p>
              </div>
              <CategoryBadge category={e.category} />
              <p className="text-sm font-semibold text-gray-900 shrink-0">
                {formatCurrency(e.amount)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
