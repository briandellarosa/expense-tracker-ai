'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { Expense, Category, CATEGORIES } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  ExportFormat,
  applyExportFilters,
  runExport,
  getDefaultFilename,
} from '@/lib/export';
import {
  X,
  Download,
  Loader2,
  CheckCircle2,
  Printer,
  FileText,
  Braces,
  Calendar,
  Tag,
  FileOutput,
} from 'lucide-react';

interface Props {
  expenses: Expense[];
  onClose: () => void;
}

const FORMATS: {
  id: ExportFormat;
  label: string;
  ext: string;
  Icon: React.ElementType;
  description: string;
}[] = [
  {
    id: 'csv',
    label: 'CSV',
    ext: '.csv',
    Icon: FileText,
    description: 'Spreadsheet-compatible',
  },
  {
    id: 'json',
    label: 'JSON',
    ext: '.json',
    Icon: Braces,
    description: 'Machine-readable data',
  },
  {
    id: 'pdf',
    label: 'PDF',
    ext: '.pdf',
    Icon: Printer,
    description: 'Print-ready report',
  },
];

type ExportStatus = 'idle' | 'exporting' | 'done';

export default function ExportModal({ expenses, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([...CATEGORIES]);
  const [filename, setFilename] = useState(getDefaultFilename());
  const [status, setStatus] = useState<ExportStatus>('idle');

  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const preview = useMemo(
    () => applyExportFilters(expenses, { startDate, endDate, categories: selectedCategories }),
    [expenses, startDate, endDate, selectedCategories]
  );

  const totalAmount = useMemo(() => preview.reduce((s, e) => s + e.amount, 0), [preview]);

  function toggleCategory(cat: Category) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  function toggleAllCategories() {
    setSelectedCategories((prev) =>
      prev.length === CATEGORIES.length ? [] : [...CATEGORIES]
    );
  }

  async function handleExport() {
    if (status !== 'idle' || preview.length === 0) return;
    setStatus('exporting');
    await new Promise((r) => setTimeout(r, 700));
    await runExport(preview, {
      format,
      startDate,
      endDate,
      categories: selectedCategories,
      filename: filename.trim() || getDefaultFilename(),
    });
    setStatus('done');
    setTimeout(onClose, 1800);
  }

  const allSelected = selectedCategories.length === CATEGORIES.length;
  const noneSelected = selectedCategories.length === 0;
  const activeFormat = FORMATS.find((f) => f.id === format)!;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm"
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-4xl flex flex-col overflow-hidden"
           style={{ maxHeight: '92vh' }}>

        {/* ── Header ───────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm">
              <FileOutput size={17} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900 leading-tight">Export Expenses</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {expenses.length} record{expenses.length !== 1 ? 's' : ''} available
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {/* ── Body ─────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">

          {/* Left panel – options */}
          <div className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-gray-100 overflow-y-auto">
            <div className="p-5 space-y-6">

              {/* Format */}
              <section>
                <SectionLabel icon={FileText} label="Format" />
                <div className="space-y-1.5 mt-2.5">
                  {FORMATS.map(({ id, label, ext, Icon, description }) => {
                    const active = format === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setFormat(id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-indigo-400 bg-indigo-50 shadow-sm'
                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        <Icon
                          size={16}
                          className={active ? 'text-indigo-600' : 'text-gray-400'}
                        />
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold leading-tight ${active ? 'text-indigo-700' : 'text-gray-700'}`}>
                            {label}
                            <span className={`font-normal ml-1 text-[11px] ${active ? 'text-indigo-400' : 'text-gray-400'}`}>
                              {ext}
                            </span>
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{description}</p>
                        </div>
                        <div className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-all ${
                          active ? 'border-indigo-500 bg-indigo-500' : 'border-gray-300'
                        }`}>
                          {active && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Date range */}
              <section>
                <SectionLabel icon={Calendar} label="Date Range" />
                <div className="mt-2.5 space-y-2">
                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">From</label>
                    <input
                      type="date"
                      value={startDate}
                      max={endDate || undefined}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">To</label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 transition"
                    />
                  </div>
                  {(startDate || endDate) && (
                    <button
                      onClick={() => { setStartDate(''); setEndDate(''); }}
                      className="text-[11px] text-indigo-600 hover:text-indigo-800 transition"
                    >
                      Clear date filter
                    </button>
                  )}
                </div>
              </section>

              {/* Categories */}
              <section>
                <div className="flex items-center justify-between">
                  <SectionLabel icon={Tag} label="Categories" />
                  <button
                    onClick={toggleAllCategories}
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 transition"
                  >
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const on = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        onClick={() => toggleCategory(cat)}
                        className={`px-2.5 py-1 text-xs rounded-full border transition-all ${
                          on
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                            : 'bg-white border-gray-200 text-gray-500 hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                {noneSelected && (
                  <p className="text-[11px] text-amber-600 mt-2">Select at least one category</p>
                )}
              </section>

              {/* Filename */}
              <section>
                <SectionLabel icon={FileOutput} label="Filename" />
                <div className="mt-2.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    placeholder={getDefaultFilename()}
                    className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 transition min-w-0"
                  />
                  <span className="text-xs text-gray-400 shrink-0">{activeFormat.ext}</span>
                </div>
              </section>

            </div>
          </div>

          {/* Right panel – preview */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">

            {/* Summary banner */}
            <div className={`px-5 py-3 flex items-center gap-3 border-b border-gray-100 shrink-0 ${
              preview.length === 0 ? 'bg-amber-50' : 'bg-indigo-50'
            }`}>
              <div className="flex-1 text-sm">
                <span className={`font-semibold ${preview.length === 0 ? 'text-amber-700' : 'text-indigo-700'}`}>
                  {preview.length} record{preview.length !== 1 ? 's' : ''}
                </span>
                <span className="text-gray-500"> will be exported</span>
                {preview.length > 0 && (
                  <>
                    <span className="text-gray-300 mx-2">·</span>
                    <span className="font-semibold text-gray-800">{formatCurrency(totalAmount)}</span>
                    <span className="text-gray-500"> total</span>
                  </>
                )}
              </div>
              {preview.length === 0 && (
                <p className="text-xs text-amber-600 shrink-0">Adjust filters</p>
              )}
            </div>

            {/* Preview table */}
            <div className="flex-1 overflow-auto">
              {preview.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-center px-6">
                  <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
                    <FileOutput size={22} className="text-gray-300" />
                  </div>
                  <p className="text-sm font-medium text-gray-500">No records match your filters</p>
                  <p className="text-xs text-gray-400 mt-1 max-w-xs">
                    Try widening the date range or selecting more categories
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white border-b border-gray-200 z-10">
                    <tr>
                      <th className="text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-5 py-2.5 w-28">Date</th>
                      <th className="text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-3 py-2.5">Category</th>
                      <th className="text-right text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-3 py-2.5 w-28">Amount</th>
                      <th className="text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-5 py-2.5">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 50).map((e, i) => (
                      <tr
                        key={e.id}
                        className={`border-b border-gray-50 hover:bg-indigo-50/40 transition-colors ${
                          i % 2 === 0 ? '' : 'bg-gray-50/50'
                        }`}
                      >
                        <td className="px-5 py-2.5 text-xs text-gray-500 whitespace-nowrap font-mono">
                          {e.date}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700">
                            {e.category}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(e.amount)}
                        </td>
                        <td className="px-5 py-2.5 text-gray-600 max-w-xs">
                          <span className="truncate block">{e.description}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {preview.length > 50 && (
                <p className="text-center text-xs text-gray-400 py-3 border-t border-gray-100">
                  Showing first 50 of {preview.length} records — all {preview.length} will be exported
                </p>
              )}
            </div>

          </div>
        </div>

        {/* ── Footer ───────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/80 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-800 transition"
          >
            Cancel
          </button>

          <button
            onClick={handleExport}
            disabled={status !== 'idle' || preview.length === 0 || noneSelected}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${
              status === 'done'
                ? 'bg-emerald-500 text-white'
                : preview.length === 0 || noneSelected
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                : status === 'exporting'
                ? 'bg-indigo-500 text-white cursor-wait'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {status === 'exporting' ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Exporting…
              </>
            ) : status === 'done' ? (
              <>
                <CheckCircle2 size={15} />
                Exported!
              </>
            ) : (
              <>
                <Download size={15} />
                Export {preview.length > 0 ? `${preview.length} record${preview.length !== 1 ? 's' : ''}` : ''}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({
  icon: Icon,
  label,
}: {
  icon: React.ElementType;
  label: string;
}) {
  return (
    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
      <Icon size={11} />
      {label}
    </p>
  );
}
