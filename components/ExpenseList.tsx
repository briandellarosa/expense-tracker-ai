'use client';

import { useState } from 'react';
import { Expense, ExpenseFilters, CATEGORIES, Category } from '@/lib/types';
import { filterExpenses, formatCurrency, formatDate, exportToCSV } from '@/lib/utils';
import CategoryBadge from './CategoryBadge';
import ExpenseForm from './ExpenseForm';
import {
  Search,
  Download,
  Trash2,
  Pencil,
  ChevronDown,
  ChevronUp,
  X,
  Filter,
} from 'lucide-react';

interface Props {
  expenses: Expense[];
  onUpdate: (id: string, data: Omit<Expense, 'id' | 'createdAt'>) => void;
  onDelete: (id: string) => void;
}

const DEFAULT_FILTERS: ExpenseFilters = {
  startDate: '',
  endDate: '',
  category: 'All',
  search: '',
};

export default function ExpenseList({ expenses, onUpdate, onDelete }: Props) {
  const [filters, setFilters] = useState<ExpenseFilters>(DEFAULT_FILTERS);
  const [editId, setEditId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = filterExpenses(expenses, filters).sort((a, b) =>
    sortDir === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  );

  const activeFilterCount = [
    filters.startDate,
    filters.endDate,
    filters.category !== 'All' ? filters.category : '',
  ].filter(Boolean).length;

  function setFilter<K extends keyof ExpenseFilters>(k: K, v: ExpenseFilters[K]) {
    setFilters((f) => ({ ...f, [k]: v }));
  }

  function clearFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleSaveEdit(id: string, data: Omit<Expense, 'id' | 'createdAt'>) {
    onUpdate(id, data);
    setEditId(null);
  }

  return (
    <div className="space-y-4">
      {/* Search & toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search expenses..."
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {filters.search && (
            <button
              onClick={() => setFilter('search', '')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition ${
              showFilters || activeFilterCount > 0
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
            }`}
          >
            <Filter size={15} />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            onClick={() => exportToCSV(filtered)}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Download size={15} /> CSV
          </button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilter('startDate', e.target.value)}
                className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilter('endDate', e.target.value)}
                className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
              <select
                value={filters.category}
                onChange={(e) => setFilter('category', e.target.value as Category | 'All')}
                className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="text-xs text-indigo-600 hover:underline font-medium"
            >
              Clear all filters
            </button>
          )}
        </div>
      )}

      {/* Results summary */}
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>
          {filtered.length} expense{filtered.length !== 1 ? 's' : ''}
          {filtered.length > 0 && (
            <span className="ml-2 font-semibold text-gray-800">
              · Total: {formatCurrency(filtered.reduce((s, e) => s + e.amount, 0))}
            </span>
          )}
        </span>
        <button
          onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          className="flex items-center gap-1 hover:text-gray-700 transition"
        >
          Date {sortDir === 'desc' ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-4xl mb-3">🧾</div>
          <p className="font-medium text-gray-500">No expenses found</p>
          <p className="text-sm mt-1">Try adjusting your filters or add a new expense.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((expense) =>
            editId === expense.id ? (
              <div
                key={expense.id}
                className="bg-indigo-50 border border-indigo-200 rounded-xl p-4"
              >
                <p className="text-sm font-semibold text-indigo-700 mb-3">Edit Expense</p>
                <ExpenseForm
                  initial={expense}
                  onSave={(data) => handleSaveEdit(expense.id, data)}
                  onCancel={() => setEditId(null)}
                  compact
                />
              </div>
            ) : (
              <div
                key={expense.id}
                className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-4 hover:shadow-sm hover:border-gray-300 transition group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-gray-900 truncate">{expense.description}</span>
                    <CategoryBadge category={expense.category} />
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{formatDate(expense.date)}</p>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-semibold text-gray-900">{formatCurrency(expense.amount)}</p>
                </div>

                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
                  <button
                    onClick={() => setEditId(expense.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(expense.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl p-6 max-w-sm w-full">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete expense?</h3>
            <p className="text-sm text-gray-500 mb-6">
              This will permanently remove the expense. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDelete(confirmDelete);
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
