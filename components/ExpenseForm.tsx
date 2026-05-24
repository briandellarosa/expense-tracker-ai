'use client';

import { useState, useEffect } from 'react';
import { Expense, Category, CATEGORIES } from '@/lib/types';
import { getTodayString } from '@/lib/utils';
import { X, Save, PlusCircle } from 'lucide-react';

interface Props {
  initial?: Expense | null;
  onSave: (data: Omit<Expense, 'id' | 'createdAt'>) => void;
  onCancel?: () => void;
  compact?: boolean;
}

const empty = {
  date: getTodayString(),
  amount: '',
  category: 'Food' as Category,
  description: '',
};

export default function ExpenseForm({ initial, onSave, onCancel, compact }: Props) {
  const [form, setForm] = useState({ ...empty, date: getTodayString() });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (initial) {
      setForm({
        date: initial.date,
        amount: String(initial.amount),
        category: initial.category,
        description: initial.description,
      });
    }
  }, [initial]);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.date) e.date = 'Date is required.';
    const amt = parseFloat(form.amount);
    if (!form.amount || isNaN(amt) || amt <= 0) e.amount = 'Enter a valid positive amount.';
    if (amt > 1_000_000) e.amount = 'Amount too large.';
    if (!form.description.trim()) e.description = 'Description is required.';
    if (form.description.trim().length > 120) e.description = 'Max 120 characters.';
    return e;
  }

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    onSave({
      date: form.date,
      amount: parseFloat(parseFloat(form.amount).toFixed(2)),
      category: form.category,
      description: form.description.trim(),
    });
    if (!initial) {
      setForm({ ...empty, date: getTodayString() });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
    setErrors({});
  }

  function field(key: string) {
    return {
      onChange: (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setForm((f) => ({ ...f, [key]: ev.target.value }));
        setErrors((e) => ({ ...e, [key]: '' }));
      },
    };
  }

  const inputCls = (k: string) =>
    `w-full rounded-lg border px-3 py-2 text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${
      errors[k] ? 'border-red-400' : 'border-gray-300'
    }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {saved && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-2 text-green-700 text-sm font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
          Expense added successfully!
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
          <input
            type="date"
            value={form.date}
            max={getTodayString()}
            {...field('date')}
            className={inputCls('date')}
          />
          {errors.date && <p className="text-red-500 text-xs mt-1">{errors.date}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Amount ($)</label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            {...field('amount')}
            className={inputCls('amount')}
          />
          {errors.amount && <p className="text-red-500 text-xs mt-1">{errors.amount}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
        <select
          value={form.category}
          {...field('category')}
          className={inputCls('category')}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <input
          type="text"
          placeholder="What did you spend on?"
          value={form.description}
          {...field('description')}
          className={inputCls('description')}
          maxLength={120}
        />
        <div className="flex justify-between mt-1">
          {errors.description ? (
            <p className="text-red-500 text-xs">{errors.description}</p>
          ) : (
            <span />
          )}
          <span className="text-xs text-gray-400">{form.description.length}/120</span>
        </div>
      </div>

      <div className={`flex gap-3 ${compact ? 'justify-end' : ''}`}>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          >
            <X size={15} /> Cancel
          </button>
        )}
        <button
          type="submit"
          className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 active:scale-95 transition shadow-sm"
        >
          {initial ? (
            <>
              <Save size={15} /> Save Changes
            </>
          ) : (
            <>
              <PlusCircle size={15} /> Add Expense
            </>
          )}
        </button>
      </div>
    </form>
  );
}
