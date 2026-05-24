'use client';

import { useState } from 'react';
import { useExpenses } from '@/hooks/useExpenses';
import Dashboard from '@/components/Dashboard';
import ExpenseList from '@/components/ExpenseList';
import ExpenseForm from '@/components/ExpenseForm';
import ExportHub from '@/components/ExportHub';
import { LayoutDashboard, List, PlusCircle, Sparkles, Share2 } from 'lucide-react';
import { Expense } from '@/lib/types';

type Tab = 'dashboard' | 'expenses' | 'add';

export default function Home() {
  const { expenses, loaded, addExpense, updateExpense, deleteExpense, seedSampleData } =
    useExpenses();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [seeded, setSeeded] = useState(false);
  const [showHub, setShowHub] = useState(false);

  function handleSeed() {
    seedSampleData();
    setSeeded(true);
    setTab('dashboard');
  }

  function handleAddExpense(data: Omit<Expense, 'id' | 'createdAt'>) {
    addExpense(data);
    setTab('expenses');
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'expenses', label: 'Expenses', icon: List },
    { id: 'add', label: 'Add', icon: PlusCircle },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow">
                <span className="text-white text-base font-bold">$</span>
              </div>
              <div>
                <h1 className="text-base font-bold text-gray-900 leading-tight">Expense Tracker</h1>
                <p className="text-[10px] text-gray-400 leading-tight">Personal Finance</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!seeded && expenses.length === 0 && loaded && (
                <button
                  onClick={handleSeed}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition"
                >
                  <Sparkles size={13} /> Load sample data
                </button>
              )}
              {expenses.length > 0 && (
                <button
                  onClick={() => setShowHub(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-lg hover:from-violet-700 hover:to-indigo-700 shadow-sm transition"
                >
                  <Share2 size={13} /> Share & Export
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Tab nav */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-5 py-3.5 text-sm font-medium border-b-2 transition ${
                  tab === t.id
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <t.icon size={15} />
                {t.label}
                {t.id === 'expenses' && expenses.length > 0 && (
                  <span className="ml-1 text-[10px] font-semibold bg-gray-100 text-gray-600 rounded-full px-1.5 py-0.5">
                    {expenses.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        {!loaded ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard expenses={expenses} />}

            {tab === 'expenses' && (
              <ExpenseList
                expenses={expenses}
                onUpdate={updateExpense}
                onDelete={deleteExpense}
              />
            )}

            {tab === 'add' && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm max-w-lg mx-auto">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">New Expense</h2>
                <p className="text-sm text-gray-400 mb-5">
                  Fill in the details below to record an expense.
                </p>
                <ExpenseForm onSave={handleAddExpense} />
              </div>
            )}
          </>
        )}
      </main>
      {showHub && <ExportHub expenses={expenses} onClose={() => setShowHub(false)} />}
    </div>
  );
}
