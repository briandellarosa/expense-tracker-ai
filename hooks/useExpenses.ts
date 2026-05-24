'use client';

import { useState, useEffect, useCallback } from 'react';
import { Expense } from '@/lib/types';
import { loadExpenses, saveExpenses } from '@/lib/storage';
import { generateId, getTodayString } from '@/lib/utils';

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setExpenses(loadExpenses());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveExpenses(expenses);
  }, [expenses, loaded]);

  const addExpense = useCallback(
    (data: Omit<Expense, 'id' | 'createdAt'>) => {
      const expense: Expense = {
        ...data,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      setExpenses((prev) => [expense, ...prev]);
      return expense;
    },
    []
  );

  const updateExpense = useCallback((id: string, data: Omit<Expense, 'id' | 'createdAt'>) => {
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...data } : e))
    );
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const seedSampleData = useCallback(() => {
    const today = new Date();
    const sample: Omit<Expense, 'id' | 'createdAt'>[] = [
      { date: getTodayString(), amount: 12.5, category: 'Food', description: 'Lunch at café' },
      { date: getTodayString(), amount: 3.75, category: 'Transportation', description: 'Bus fare' },
      {
        date: new Date(today.getTime() - 86400000).toISOString().split('T')[0],
        amount: 45.99,
        category: 'Shopping',
        description: 'New shirt',
      },
      {
        date: new Date(today.getTime() - 2 * 86400000).toISOString().split('T')[0],
        amount: 120.0,
        category: 'Bills',
        description: 'Electric bill',
      },
      {
        date: new Date(today.getTime() - 3 * 86400000).toISOString().split('T')[0],
        amount: 22.0,
        category: 'Entertainment',
        description: 'Movie tickets',
      },
      {
        date: new Date(today.getTime() - 5 * 86400000).toISOString().split('T')[0],
        amount: 67.3,
        category: 'Food',
        description: 'Grocery run',
      },
      {
        date: new Date(today.getTime() - 7 * 86400000).toISOString().split('T')[0],
        amount: 8.99,
        category: 'Entertainment',
        description: 'Streaming subscription',
      },
      {
        date: new Date(today.getTime() - 10 * 86400000).toISOString().split('T')[0],
        amount: 55.0,
        category: 'Transportation',
        description: 'Gas fill-up',
      },
      {
        date: new Date(today.getTime() - 14 * 86400000).toISOString().split('T')[0],
        amount: 34.5,
        category: 'Food',
        description: 'Dinner with friends',
      },
      {
        date: new Date(today.getTime() - 20 * 86400000).toISOString().split('T')[0],
        amount: 15.0,
        category: 'Other',
        description: 'Haircut',
      },
    ];
    sample.forEach((s) => {
      setExpenses((prev) => [
        { ...s, id: generateId(), createdAt: new Date().toISOString() },
        ...prev,
      ]);
    });
  }, []);

  return { expenses, loaded, addExpense, updateExpense, deleteExpense, seedSampleData };
}
