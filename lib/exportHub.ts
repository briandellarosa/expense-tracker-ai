import { Expense } from './types';
import { getTodayString } from './utils';
import { ExportFormat } from './export';

export type ExportDestination = 'local' | 'email' | 'google-sheets' | 'dropbox' | 'onedrive' | 'notion';
export type ScheduleFrequency = 'daily' | 'weekly' | 'monthly';
export type IntegrationId = 'google-sheets' | 'dropbox' | 'onedrive' | 'notion';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
export type JsonMode = 'flat' | 'category' | 'backup';

export interface ExportTemplate {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  format: ExportFormat;
  jsonMode?: JsonMode;
  accentColor: string;
  bgColor: string;
  textColor: string;
  filterFn: (expenses: Expense[]) => Expense[];
  filenamePrefix: () => string;
}

export interface CloudIntegration {
  id: IntegrationId;
  name: string;
  description: string;
  badgeColor: string;
  badgeBg: string;
  icon: string;
}

export interface IntegrationState {
  connected: boolean;
  connectedAt?: string;
  syncStatus: SyncStatus;
  lastSynced?: string;
}

export interface ExportRecord {
  id: string;
  templateId: string;
  templateName: string;
  format: ExportFormat;
  recordCount: number;
  timestamp: string;
  destination: ExportDestination;
  recipientEmail?: string;
}

export interface ScheduledExport {
  id: string;
  templateId: string;
  templateName: string;
  format: ExportFormat;
  frequency: ScheduleFrequency;
  destination: ExportDestination;
  recipientEmail?: string;
  enabled: boolean;
  nextRun: string;
  createdAt: string;
}

// ─── Template catalogue ────────────────────────────────────────────────────

const yearStart = `${new Date().getFullYear()}-01-01`;
const now = new Date();
const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

export const EXPORT_TEMPLATES: ExportTemplate[] = [
  {
    id: 'tax-report',
    name: 'Tax Report',
    emoji: '📊',
    tagline: 'CSV · Year to date',
    description: `All ${now.getFullYear()} expenses by category, formatted for filing`,
    format: 'csv',
    accentColor: '#2563eb',
    bgColor: '#eff6ff',
    textColor: '#1e40af',
    filterFn: (e) => e.filter((x) => x.date >= yearStart).sort((a, b) => a.date.localeCompare(b.date)),
    filenamePrefix: () => `tax-report-${now.getFullYear()}`,
  },
  {
    id: 'monthly-summary',
    name: 'Monthly Summary',
    emoji: '📅',
    tagline: 'PDF · This month',
    description: "This month's spending as a print-ready report",
    format: 'pdf',
    accentColor: '#7c3aed',
    bgColor: '#f5f3ff',
    textColor: '#5b21b6',
    filterFn: (e) => e.filter((x) => x.date >= monthStart).sort((a, b) => a.date.localeCompare(b.date)),
    filenamePrefix: () => `monthly-summary-${getTodayString().slice(0, 7)}`,
  },
  {
    id: 'category-analysis',
    name: 'Category Analysis',
    emoji: '🏷️',
    tagline: 'JSON · All time',
    description: 'Nested breakdown by category with totals and percentages',
    format: 'json',
    jsonMode: 'category',
    accentColor: '#059669',
    bgColor: '#ecfdf5',
    textColor: '#065f46',
    filterFn: (e) => e,
    filenamePrefix: () => `category-analysis-${getTodayString()}`,
  },
  {
    id: 'full-backup',
    name: 'Full Backup',
    emoji: '💾',
    tagline: 'JSON · Complete snapshot',
    description: 'All records with metadata — safe to re-import',
    format: 'json',
    jsonMode: 'backup',
    accentColor: '#d97706',
    bgColor: '#fffbeb',
    textColor: '#92400e',
    filterFn: (e) => e,
    filenamePrefix: () => `full-backup-${getTodayString()}`,
  },
];

// ─── Cloud integrations catalogue ────────────────────────────────────────

export const CLOUD_INTEGRATIONS: CloudIntegration[] = [
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    description: 'Auto-sync expenses to a live spreadsheet. New expenses appear instantly.',
    badgeColor: '#166534',
    badgeBg: '#dcfce7',
    icon: '📗',
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    description: 'Auto-backup every export to /Apps/ExpenseTracker in your Dropbox.',
    badgeColor: '#1e40af',
    badgeBg: '#dbeafe',
    icon: '📦',
  },
  {
    id: 'onedrive',
    name: 'OneDrive',
    description: 'Save exports to OneDrive and share with teammates via Microsoft 365.',
    badgeColor: '#1e3a5f',
    badgeBg: '#e0f2fe',
    icon: '☁️',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Push expenses into a Notion database for custom dashboards and views.',
    badgeColor: '#111827',
    badgeBg: '#f3f4f6',
    icon: '◼',
  },
];

// ─── localStorage helpers ──────────────────────────────────────────────────

const KEY_HISTORY = 'exp-hub-history';
const KEY_CONNECTIONS = 'exp-hub-connections';
const KEY_SCHEDULES = 'exp-hub-schedules';

function safeGet<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

export function loadHistory(): ExportRecord[] { return safeGet(KEY_HISTORY, []); }
export function saveHistory(h: ExportRecord[]): void {
  localStorage.setItem(KEY_HISTORY, JSON.stringify(h.slice(0, 40)));
}
export function pushHistory(r: Omit<ExportRecord, 'id' | 'timestamp'>): ExportRecord {
  const entry: ExportRecord = {
    ...r,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  saveHistory([entry, ...loadHistory()]);
  return entry;
}

const DEFAULT_CONNECTIONS: Record<IntegrationId, IntegrationState> = {
  'google-sheets': { connected: false, syncStatus: 'idle' },
  dropbox: { connected: false, syncStatus: 'idle' },
  onedrive: { connected: false, syncStatus: 'idle' },
  notion: { connected: false, syncStatus: 'idle' },
};
export function loadConnections(): Record<IntegrationId, IntegrationState> {
  return { ...DEFAULT_CONNECTIONS, ...safeGet<Partial<Record<IntegrationId, IntegrationState>>>(KEY_CONNECTIONS, {}) };
}
export function saveConnections(c: Record<IntegrationId, IntegrationState>): void {
  localStorage.setItem(KEY_CONNECTIONS, JSON.stringify(c));
}

export function loadSchedules(): ScheduledExport[] { return safeGet(KEY_SCHEDULES, []); }
export function saveSchedules(s: ScheduledExport[]): void {
  localStorage.setItem(KEY_SCHEDULES, JSON.stringify(s));
}

// ─── Date / display utils ─────────────────────────────────────────────────

export function computeNextRun(freq: ScheduleFrequency): string {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  if (freq === 'daily') {
    d.setDate(d.getDate() + 1);
  } else if (freq === 'weekly') {
    const daysUntilMon = ((8 - d.getDay()) % 7) || 7;
    d.setDate(d.getDate() + daysUntilMon);
  } else {
    d.setMonth(d.getMonth() + 1, 1);
  }
  return d.toISOString();
}

export function formatNextRun(iso: string): string {
  return (
    new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
    ' at 9:00 AM'
  );
}

export function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function generateShareHash(expenses: Expense[]): string {
  let h = 5381;
  const str = expenses.length + expenses.map((e) => e.id).join('');
  for (let i = 0; i < str.length; i++) h = (((h << 5) - h) + str.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36).padStart(8, 'x').slice(-8);
}
