'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Category, Expense } from '@/lib/types';
import { formatCurrency, getBudgetStreak, groupByCategory } from '@/lib/utils';

interface Props {
  expenses: Expense[];
  /** A day extends the streak when its total spending is at or below this amount. */
  dailyBudget?: number;
  /** The streak length that fills the progress pill. */
  streakGoalDays?: number;
}

interface Slice {
  category: Category;
  label: string;
  emoji: string;
  color: string;
  value: number;
  share: number;
}

// Deeper versions of the napkin's hues, so that neighbouring segments stay distinct
// under color-vision deficiency and against the white card.
const CATEGORY_DISPLAY: Record<Category, { label: string; emoji: string; color: string }> = {
  Food: { label: 'Food', emoji: '🍔', color: '#e34948' },
  Transportation: { label: 'Transport', emoji: '🚗', color: '#17a398' },
  Entertainment: { label: 'Entertainment', emoji: '🎬', color: '#2f6fd0' },
  Shopping: { label: 'Shopping', emoji: '🛍️', color: '#4f8a1f' },
  Bills: { label: 'Bills', emoji: '🧾', color: '#eda100' },
  Other: { label: 'Other', emoji: '📦', color: '#7b5fb0' },
};

const wholeDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

function SpendingDonut({ slices }: { slices: Slice[] }) {
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const active = slices.find((s) => s.category === activeCategory);

  const size = 208;
  const strokeWidth = 34;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 2 : 0;
  const arcs = slices.map((slice, i) => ({
    slice,
    length: slice.share * circumference,
    start: slices.slice(0, i).reduce((sum, s) => sum + s.share, 0) * circumference,
  }));

  return (
    <div className="relative mx-auto w-52 max-w-full aspect-square">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full -rotate-90"
        role="group"
        aria-label="Spending by category this month"
      >
        {slices.length === 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f3f4f6"
            strokeWidth={strokeWidth}
          />
        )}
        {arcs.map(({ slice: s, length, start }) => (
          <circle
            key={s.category}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${Math.max(length - gap, 1)} ${circumference}`}
            strokeDashoffset={-start}
            opacity={active && active.category !== s.category ? 0.35 : 1}
            tabIndex={0}
            role="img"
            aria-label={`${s.label}: ${formatCurrency(s.value)}, ${Math.round(s.share * 100)}%`}
            className="cursor-pointer outline-none transition-opacity"
            onPointerEnter={() => setActiveCategory(s.category)}
            onPointerLeave={() => setActiveCategory(null)}
            onFocus={() => setActiveCategory(s.category)}
            onBlur={() => setActiveCategory(null)}
          />
        ))}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-12">
        {active ? (
          <>
            <span className="text-xs font-medium text-gray-500 truncate max-w-full">
              {active.label}
            </span>
            <span className="text-sm font-bold text-gray-900">{formatCurrency(active.value)}</span>
            <span className="text-xs text-gray-500">{Math.round(active.share * 100)}%</span>
          </>
        ) : (
          <span className="text-sm font-bold text-gray-900">Spending</span>
        )}
      </div>
    </div>
  );
}

export default function MonthlyInsights({
  expenses,
  dailyBudget = 50,
  streakGoalDays = 30,
}: Props) {
  const now = new Date();
  const currentMonth = format(now, 'yyyy-MM');
  const monthLabel = format(now, 'MMMM yyyy');

  const slices = useMemo<Slice[]>(() => {
    const totals = groupByCategory(expenses.filter((e) => e.date.startsWith(currentMonth)));
    const entries = Object.entries(totals).filter(([, value]) => value > 0);
    const monthTotal = entries.reduce((sum, [, value]) => sum + value, 0);
    return entries
      .sort(([, a], [, b]) => b - a)
      .map(([category, value]) => ({
        category: category as Category,
        ...CATEGORY_DISPLAY[category as Category],
        value,
        share: value / monthTotal,
      }));
  }, [expenses, currentMonth]);

  const streak = useMemo(() => getBudgetStreak(expenses, dailyBudget), [expenses, dailyBudget]);
  const streakProgress = Math.min(streak / streakGoalDays, 1) * 100;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm max-w-lg mx-auto">
      <header className="text-center pb-3 border-b-2 border-dashed border-gray-300">
        <h2 className="text-2xl font-bold text-gray-900">Monthly Insights</h2>
        <p className="text-xs text-gray-500 mt-0.5">{monthLabel}</p>
      </header>

      <div className="mt-6">
        <SpendingDonut slices={slices} />
      </div>

      {slices.length > 0 ? (
        <ul className="mt-6 space-y-3" aria-label="Top 3 spending categories">
          {slices.slice(0, 3).map((s) => (
            <li key={s.category} className="flex items-center gap-3 min-h-10">
              <span
                className="w-1.5 self-stretch rounded-full shrink-0"
                style={{ background: s.color }}
                aria-hidden="true"
              />
              <span className="text-lg text-gray-900">
                <span aria-hidden="true">{s.emoji}</span> {s.label}:{' '}
                {wholeDollars.format(s.value)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-center text-sm text-gray-500">
          No expenses recorded in {monthLabel} yet.
        </p>
      )}

      <section
        aria-labelledby="budget-streak-title"
        className="mt-6 border-2 border-dashed border-gray-300 rounded-2xl p-5 text-center"
      >
        <h3 id="budget-streak-title" className="text-lg text-gray-900">
          Budget Streak
        </h3>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 mt-1">
          <div />
          <div>
            <p className="text-5xl font-bold text-emerald-600 tabular-nums">{streak}</p>
            <p className="text-lg text-gray-900 mt-1">{streak === 1 ? 'day!' : 'days!'}</p>
          </div>
          <div className="justify-self-end w-full max-w-28">
            <div
              role="progressbar"
              aria-label={`Progress toward a ${streakGoalDays}-day budget streak`}
              aria-valuemin={0}
              aria-valuemax={streakGoalDays}
              aria-valuenow={Math.min(streak, streakGoalDays)}
              className="h-7 rounded-full border-2 border-gray-300 bg-gray-50 overflow-hidden"
            >
              <div
                className="h-full transition-[width] duration-500"
                style={{
                  width: `${streakProgress}%`,
                  backgroundImage:
                    'repeating-linear-gradient(135deg, #9ca3af 0 2px, #f3f4f6 2px 5px)',
                }}
              />
            </div>
            <p className="text-[11px] text-gray-500 mt-1 text-center">
              Goal: {streakGoalDays} days
            </p>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-3">
          Consecutive days at or under {wholeDollars.format(dailyBudget)}
        </p>
      </section>
    </div>
  );
}
