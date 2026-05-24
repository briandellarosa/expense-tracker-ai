'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Expense } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { runExport } from '@/lib/export';
import {
  EXPORT_TEMPLATES,
  CLOUD_INTEGRATIONS,
  ExportTemplate,
  ExportRecord,
  ScheduledExport,
  IntegrationState,
  IntegrationId,
  ScheduleFrequency,
  ExportDestination,
  loadHistory,
  loadConnections,
  loadSchedules,
  saveHistory,
  saveConnections,
  saveSchedules,
  pushHistory,
  computeNextRun,
  formatNextRun,
  timeAgo,
  generateShareHash,
} from '@/lib/exportHub';
import {
  X,
  Zap,
  Plug2,
  CalendarClock,
  History,
  Cloud,
  CloudUpload,
  RefreshCw,
  Send,
  MailCheck,
  Mail,
  Copy,
  Check,
  CheckCheck,
  Loader2,
  Globe,
  AlarmClock,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Download,
  Plus,
  ChevronRight,
  Wifi,
  WifiOff,
  DatabaseZap,
  Archive,
  Radio,
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────

type Tab = 'templates' | 'integrations' | 'schedule' | 'history';
type TemplateStatus = 'idle' | 'exporting' | 'done';

interface Props {
  expenses: Expense[];
  onClose: () => void;
}

// ─── QR code (deterministic, with real finder patterns) ────────────────────

function QRCode({ value, size = 144 }: { value: string; size?: number }) {
  const N = 21;
  const cell = size / N;
  let h = 5381;
  for (let i = 0; i < value.length; i++) h = (((h << 5) - h) + value.charCodeAt(i)) | 0;
  const seed = Math.abs(h) >>> 0;

  function finderAt(r: number, c: number, or_: number, oc: number): boolean | null {
    const dr = r - or_, dc = c - oc;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  }

  const matrix = Array.from({ length: N }, (_, r) =>
    Array.from({ length: N }, (_, c): boolean => {
      const tl = finderAt(r, c, 0, 0);
      if (tl !== null) return tl;
      const tr = finderAt(r, c, 0, N - 7);
      if (tr !== null) return tr;
      const bl = finderAt(r, c, N - 7, 0);
      if (bl !== null) return bl;

      // Separator bands
      if (r === 7 && (c <= 7 || c >= N - 8)) return false;
      if (c === 7 && (r <= 7 || r >= N - 8)) return false;
      if (r === N - 8 && c <= 7) return false;

      // Timing
      if (r === 6 || c === 6) return (r + c) % 2 === 0;

      // Format info (light strip around finder)
      if (r === 8 && c <= 8) return false;
      if (c === 8 && r <= 8) return false;
      if (r === 8 && c >= N - 8) return false;
      if (c === N - 8 && r <= 8) return false;

      // Data – deterministic but pseudo-random
      const idx = r * N + c;
      const word = (seed * (idx + 1) * 1664525 + 1013904223) >>> 0;
      return ((word >> (idx % 32)) & 1) === 0;
    })
  );

  return (
    <svg width={size + 20} height={size + 20} viewBox={`-10 -10 ${size + 20} ${size + 20}`}>
      <rect x={-10} y={-10} width={size + 20} height={size + 20} fill="white" rx={6} />
      {matrix.flatMap((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect
              key={`${r}-${c}`}
              x={c * cell + 0.2}
              y={r * cell + 0.2}
              width={cell - 0.4}
              height={cell - 0.4}
              fill="#111827"
              rx={cell * 0.12}
            />
          ) : null
        )
      )}
    </svg>
  );
}

// ─── Small reusable bits ───────────────────────────────────────────────────

function TabBtn({
  id,
  label,
  Icon,
  active,
  badge,
  onClick,
}: {
  id: Tab;
  label: string;
  Icon: React.ElementType;
  active: boolean;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold border-b-2 transition-all ${
        active
          ? 'border-violet-600 text-violet-600'
          : 'border-transparent text-gray-400 hover:text-gray-600'
      }`}
    >
      <div className="relative">
        <Icon size={17} />
        {badge !== undefined && badge > 0 && (
          <span className="absolute -top-1 -right-2 bg-violet-600 text-white text-[8px] font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </div>
      {label}
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">{children}</p>
  );
}

function Pill({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide"
      style={{ background: color + '22', color }}
    >
      {children}
    </span>
  );
}

// ─── Tab: Templates ────────────────────────────────────────────────────────

function TemplatesTab({
  expenses,
  onExported,
}: {
  expenses: Expense[];
  onExported: (record: Omit<ExportRecord, 'id' | 'timestamp'>) => void;
}) {
  const [statuses, setStatuses] = useState<Record<string, TemplateStatus>>({});
  const [emailAddr, setEmailAddr] = useState('');
  const [emailFormat, setEmailFormat] = useState<'csv' | 'pdf'>('csv');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [copied, setCopied] = useState(false);

  const shareHash = useMemo(() => generateShareHash(expenses), [expenses]);
  const shareUrl = `https://expnsr.app/s/${shareHash}`;

  async function handleTemplate(tpl: ExportTemplate) {
    if (statuses[tpl.id] && statuses[tpl.id] !== 'idle') return;
    const filtered = tpl.filterFn(expenses);
    if (!filtered.length) return;
    setStatuses((s) => ({ ...s, [tpl.id]: 'exporting' }));
    await new Promise((r) => setTimeout(r, 900));
    await runExport(filtered, tpl.format, tpl.filenamePrefix(), tpl.jsonMode ?? 'flat');
    setStatuses((s) => ({ ...s, [tpl.id]: 'done' }));
    onExported({ templateId: tpl.id, templateName: tpl.name, format: tpl.format, recordCount: filtered.length, destination: 'local' });
    setTimeout(() => setStatuses((s) => ({ ...s, [tpl.id]: 'idle' })), 2200);
  }

  async function handleEmailSend() {
    if (emailStatus !== 'idle' || !emailAddr.trim()) return;
    setEmailStatus('sending');
    await new Promise((r) => setTimeout(r, 1800));
    setEmailStatus('sent');
    onExported({
      templateId: 'email',
      templateName: `Email to ${emailAddr}`,
      format: emailFormat,
      recordCount: expenses.length,
      destination: 'email',
      recipientEmail: emailAddr,
    });
    setTimeout(() => { setEmailStatus('idle'); setEmailAddr(''); }, 3000);
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-5 space-y-7">
      {/* Quick export templates */}
      <section>
        <SectionTitle>Quick Export Templates</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {EXPORT_TEMPLATES.map((tpl) => {
            const filtered = tpl.filterFn(expenses);
            const st = statuses[tpl.id] ?? 'idle';
            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="p-3.5" style={{ background: tpl.bgColor }}>
                  <div className="text-2xl mb-1.5">{tpl.emoji}</div>
                  <p className="text-sm font-bold text-gray-900 leading-tight">{tpl.name}</p>
                  <p className="text-[10px] mt-0.5 font-medium" style={{ color: tpl.accentColor }}>
                    {tpl.tagline}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1.5 leading-snug line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2">
                  <span className="text-[11px] text-gray-400">
                    {filtered.length} record{filtered.length !== 1 ? 's' : ''}
                  </span>
                  <button
                    onClick={() => handleTemplate(tpl)}
                    disabled={st !== 'idle' || filtered.length === 0}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      st === 'done'
                        ? 'bg-emerald-100 text-emerald-700'
                        : filtered.length === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : st === 'exporting'
                        ? 'text-white cursor-wait'
                        : 'text-white'
                    }`}
                    style={
                      st === 'idle' && filtered.length > 0
                        ? { background: tpl.accentColor }
                        : st === 'exporting'
                        ? { background: tpl.accentColor, opacity: 0.8 }
                        : {}
                    }
                  >
                    {st === 'exporting' ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : st === 'done' ? (
                      <Check size={11} />
                    ) : (
                      <Download size={11} />
                    )}
                    {st === 'exporting' ? 'Exporting' : st === 'done' ? 'Done!' : 'Export'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Email delivery */}
      <section>
        <SectionTitle>Send by Email</SectionTitle>
        <div className="bg-gray-50 rounded-xl p-4 space-y-3">
          {emailStatus === 'sent' ? (
            <div className="flex items-center gap-3 py-2">
              <div className="w-9 h-9 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                <MailCheck size={18} className="text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Email on its way!</p>
                <p className="text-xs text-gray-500 mt-0.5">Sent to {emailAddr}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block mb-1">
                    Recipient
                  </label>
                  <input
                    type="email"
                    value={emailAddr}
                    onChange={(e) => setEmailAddr(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full text-sm border border-gray-200 bg-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400 transition"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block mb-1">
                    Format
                  </label>
                  <select
                    value={emailFormat}
                    onChange={(e) => setEmailFormat(e.target.value as 'csv' | 'pdf')}
                    className="text-sm border border-gray-200 bg-white rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300 transition h-[38px]"
                  >
                    <option value="csv">CSV</option>
                    <option value="pdf">PDF</option>
                  </select>
                </div>
              </div>
              <button
                onClick={handleEmailSend}
                disabled={emailStatus !== 'idle' || !emailAddr.trim()}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  !emailAddr.trim()
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm'
                }`}
              >
                {emailStatus === 'sending' ? (
                  <><Loader2 size={14} className="animate-spin" /> Sending…</>
                ) : (
                  <><Send size={14} /> Send {expenses.length} Expenses</>
                )}
              </button>
            </>
          )}
        </div>
      </section>

      {/* Share link + QR */}
      <section>
        <SectionTitle>Share Link</SectionTitle>
        <div className="bg-gray-50 rounded-xl p-4 space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Globe size={12} className="text-gray-400" />
              <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">
                Shareable snapshot
              </span>
              <span className="text-[10px] text-amber-600 font-medium bg-amber-50 px-1.5 py-0.5 rounded">
                Expires in 7 days
              </span>
            </div>
            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 mt-2">
              <code className="flex-1 text-[11px] text-gray-600 truncate font-mono">{shareUrl}</code>
              <button
                onClick={handleCopy}
                className={`shrink-0 p-1 rounded transition ${
                  copied ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-700'
                }`}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-1.5">
              Anyone with this link can view a read-only snapshot of these {expenses.length} expenses.
            </p>
          </div>

          <div className="flex items-start gap-5">
            <div>
              <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide mb-2">
                QR Code
              </p>
              <div className="rounded-xl overflow-hidden border border-gray-100 shadow-sm inline-block">
                <QRCode value={shareUrl} size={120} />
              </div>
            </div>
            <div className="flex-1 pt-1 space-y-2">
              <p className="text-[11px] text-gray-500 leading-snug">
                Scan to open the expense snapshot on any device.
              </p>
              <div className="space-y-1">
                {[
                  { icon: '🔒', text: 'Read-only access' },
                  { icon: '📊', text: 'All charts included' },
                  { icon: '⏱', text: 'No login required' },
                ].map((f) => (
                  <div key={f.text} className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <span>{f.icon}</span> {f.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ─── Tab: Integrations ─────────────────────────────────────────────────────

function IntegrationsTab({
  expenses,
  connections,
  onConnectionsChange,
  onExported,
}: {
  expenses: Expense[];
  connections: Record<IntegrationId, IntegrationState>;
  onConnectionsChange: (c: Record<IntegrationId, IntegrationState>) => void;
  onExported: (r: Omit<ExportRecord, 'id' | 'timestamp'>) => void;
}) {
  const [connecting, setConnecting] = useState<IntegrationId | null>(null);
  const [syncing, setSyncing] = useState<IntegrationId | null>(null);

  async function handleConnect(id: IntegrationId) {
    setConnecting(id);
    await new Promise((r) => setTimeout(r, 2000));
    const next = {
      ...connections,
      [id]: {
        connected: true,
        connectedAt: new Date().toISOString(),
        syncStatus: 'synced' as const,
        lastSynced: new Date().toISOString(),
      },
    };
    onConnectionsChange(next);
    setConnecting(null);
  }

  function handleDisconnect(id: IntegrationId) {
    const next = {
      ...connections,
      [id]: { connected: false, syncStatus: 'idle' as const },
    };
    onConnectionsChange(next);
  }

  async function handleSync(id: IntegrationId) {
    setSyncing(id);
    const next = { ...connections, [id]: { ...connections[id], syncStatus: 'syncing' as const } };
    onConnectionsChange(next);
    await new Promise((r) => setTimeout(r, 1500));
    const done = {
      ...connections,
      [id]: { ...connections[id], syncStatus: 'synced' as const, lastSynced: new Date().toISOString() },
    };
    onConnectionsChange(done);
    setSyncing(null);
    onExported({
      templateId: 'sync',
      templateName: `Synced to ${CLOUD_INTEGRATIONS.find((i) => i.id === id)?.name}`,
      format: 'csv',
      recordCount: expenses.length,
      destination: id as ExportDestination,
    });
  }

  return (
    <div className="p-5 space-y-4">
      <div className="bg-violet-50 border border-violet-100 rounded-xl p-3.5 flex items-start gap-3">
        <DatabaseZap size={16} className="text-violet-500 shrink-0 mt-0.5" />
        <p className="text-[11px] text-violet-700 leading-relaxed">
          Connect cloud services to automatically back up your expenses, sync in real time, and share
          with teammates.
        </p>
      </div>

      {CLOUD_INTEGRATIONS.map((intg) => {
        const state = connections[intg.id];
        const isConnecting = connecting === intg.id;
        const isSyncing = syncing === intg.id;

        return (
          <div
            key={intg.id}
            className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden"
          >
            {/* Card header */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-50">
              <span className="text-xl">{intg.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-gray-900">{intg.name}</p>
                  {state.connected && (
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{ background: intg.badgeBg, color: intg.badgeColor }}
                    >
                      Connected
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-400 mt-0.5 truncate">{intg.description}</p>
              </div>

              {/* Status dot */}
              <div className={`w-2 h-2 rounded-full shrink-0 ${
                state.connected
                  ? state.syncStatus === 'syncing'
                    ? 'bg-yellow-400 animate-pulse'
                    : 'bg-emerald-400'
                  : 'bg-gray-200'
              }`} />
            </div>

            {/* Card body */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              {state.connected ? (
                <>
                  <div className="text-[11px] text-gray-400 space-y-0.5">
                    {state.lastSynced && (
                      <p className="flex items-center gap-1">
                        <RefreshCw size={10} />
                        Last synced {timeAgo(state.lastSynced)}
                      </p>
                    )}
                    <p className="flex items-center gap-1">
                      <Radio size={10} className="text-emerald-500" />
                      <span className="text-emerald-600">Live sync active</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSync(intg.id)}
                      disabled={isSyncing}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 transition disabled:opacity-60"
                    >
                      {isSyncing ? (
                        <><Loader2 size={11} className="animate-spin" /> Syncing…</>
                      ) : (
                        <><CloudUpload size={11} /> Sync Now</>
                      )}
                    </button>
                    <button
                      onClick={() => handleDisconnect(intg.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                    >
                      <WifiOff size={11} /> Disconnect
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-[11px] text-gray-400">Not connected</p>
                  <button
                    onClick={() => handleConnect(intg.id)}
                    disabled={isConnecting}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-lg transition shadow-sm disabled:opacity-70"
                    style={{ background: isConnecting ? '#7c3aed' : '#7c3aed' }}
                  >
                    {isConnecting ? (
                      <><Loader2 size={11} className="animate-spin" /> Connecting…</>
                    ) : (
                      <><Wifi size={11} /> Connect</>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Tab: Schedule ────────────────────────────────────────────────────────

function ScheduleTab({
  schedules,
  onSchedulesChange,
}: {
  schedules: ScheduledExport[];
  onSchedulesChange: (s: ScheduledExport[]) => void;
}) {
  const [templateId, setTemplateId] = useState(EXPORT_TEMPLATES[0].id);
  const [frequency, setFrequency] = useState<ScheduleFrequency>('weekly');
  const [destination, setDestination] = useState<'email' | 'local'>('email');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const tpl = EXPORT_TEMPLATES.find((t) => t.id === templateId)!;

  async function handleAdd() {
    if (destination === 'email' && !email.trim()) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 700));
    const schedule: ScheduledExport = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      templateId,
      templateName: tpl.name,
      format: tpl.format,
      frequency,
      destination,
      recipientEmail: destination === 'email' ? email : undefined,
      enabled: true,
      nextRun: computeNextRun(frequency),
      createdAt: new Date().toISOString(),
    };
    onSchedulesChange([schedule, ...schedules]);
    setSaving(false);
    setSaved(true);
    setEmail('');
    setTimeout(() => setSaved(false), 2000);
  }

  function toggleSchedule(id: string) {
    onSchedulesChange(schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  }

  function deleteSchedule(id: string) {
    onSchedulesChange(schedules.filter((s) => s.id !== id));
  }

  const FREQ_LABELS: Record<ScheduleFrequency, string> = {
    daily: 'Every day',
    weekly: 'Every week',
    monthly: 'Every month',
  };

  return (
    <div className="p-5 space-y-6">
      {/* New schedule form */}
      <section>
        <SectionTitle>New Scheduled Export</SectionTitle>
        <div className="bg-gray-50 rounded-xl p-4 space-y-3.5">
          {/* Template */}
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">
              Template
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {EXPORT_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTemplateId(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition text-xs font-medium ${
                    templateId === t.id
                      ? 'border-violet-400 bg-violet-50 text-violet-700'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <span>{t.emoji}</span>
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Frequency */}
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">
              Frequency
            </label>
            <div className="flex gap-1.5">
              {(['daily', 'weekly', 'monthly'] as ScheduleFrequency[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setFrequency(f)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    frequency === f
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Destination */}
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">
              Delivery
            </label>
            <div className="flex gap-1.5 mb-2">
              {(['email', 'local'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDestination(d)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    destination === d
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {d === 'email' ? <Mail size={11} /> : <Download size={11} />}
                  {d === 'email' ? 'Email' : 'Local download'}
                </button>
              ))}
            </div>
            {destination === 'email' && (
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Recipient email address"
                className="w-full text-sm border border-gray-200 bg-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300 transition"
              />
            )}
          </div>

          {/* Preview */}
          <div className="bg-white rounded-lg border border-gray-200 px-3 py-2.5 text-[11px] text-gray-500 flex items-center gap-2">
            <AlarmClock size={13} className="text-violet-400 shrink-0" />
            <span>
              <span className="font-semibold text-gray-700">{tpl.name}</span> will export as{' '}
              <span className="font-semibold text-gray-700">{tpl.format.toUpperCase()}</span>{' '}
              {FREQ_LABELS[frequency].toLowerCase()}. Next run:{' '}
              <span className="font-semibold text-gray-700">{formatNextRun(computeNextRun(frequency))}</span>
            </span>
          </div>

          <button
            onClick={handleAdd}
            disabled={saving || (destination === 'email' && !email.trim())}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm ${
              destination === 'email' && !email.trim()
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                : saved
                ? 'bg-emerald-500 text-white'
                : 'bg-violet-600 hover:bg-violet-700 text-white'
            }`}
          >
            {saving ? (
              <><Loader2 size={14} className="animate-spin" /> Scheduling…</>
            ) : saved ? (
              <><CheckCheck size={14} /> Scheduled!</>
            ) : (
              <><Plus size={14} /> Schedule Export</>
            )}
          </button>
        </div>
      </section>

      {/* Active schedules */}
      {schedules.length > 0 && (
        <section>
          <SectionTitle>Active Schedules ({schedules.length})</SectionTitle>
          <div className="space-y-2.5">
            {schedules.map((s) => (
              <div
                key={s.id}
                className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-opacity ${
                  s.enabled ? 'border-gray-100 opacity-100' : 'border-gray-100 opacity-50'
                }`}
              >
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{s.templateName}</p>
                      <Pill color="#7c3aed">{s.format.toUpperCase()}</Pill>
                      <Pill color="#0891b2">{s.frequency}</Pill>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
                      <AlarmClock size={10} />
                      {s.enabled ? `Next: ${formatNextRun(s.nextRun)}` : 'Paused'}
                      {s.recipientEmail && (
                        <><span className="mx-1">·</span><Mail size={10} />{s.recipientEmail}</>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => toggleSchedule(s.id)}
                      className="transition text-gray-400 hover:text-violet-600"
                      title={s.enabled ? 'Pause' : 'Resume'}
                    >
                      {s.enabled ? <ToggleRight size={22} className="text-violet-600" /> : <ToggleLeft size={22} />}
                    </button>
                    <button
                      onClick={() => deleteSchedule(s.id)}
                      className="p-1 text-gray-300 hover:text-red-500 rounded transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {schedules.length === 0 && (
        <div className="text-center py-6 text-gray-400">
          <AlarmClock size={28} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No schedules yet</p>
          <p className="text-xs mt-0.5">Set one up above to automate your exports</p>
        </div>
      )}
    </div>
  );
}

// ─── Tab: History ─────────────────────────────────────────────────────────

const FORMAT_COLORS: Record<string, string> = {
  csv: '#16a34a',
  json: '#d97706',
  pdf: '#dc2626',
};

const DEST_ICONS: Record<string, React.ElementType> = {
  local: Download,
  email: Mail,
  'google-sheets': Cloud,
  dropbox: Archive,
  onedrive: Cloud,
  notion: DatabaseZap,
};

function HistoryTab({
  history,
  onHistoryChange,
}: {
  history: ExportRecord[];
  onHistoryChange: (h: ExportRecord[]) => void;
}) {
  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 text-gray-400">
        <History size={32} className="mb-3 opacity-30" />
        <p className="text-sm font-medium">No exports yet</p>
        <p className="text-xs mt-1">Your export history will appear here</p>
      </div>
    );
  }

  return (
    <div className="p-5">
      <div className="flex items-center justify-between mb-4">
        <SectionTitle>Export History ({history.length})</SectionTitle>
        <button
          onClick={() => { onHistoryChange([]); saveHistory([]); }}
          className="text-[11px] text-gray-400 hover:text-red-500 transition flex items-center gap-1"
        >
          <Trash2 size={11} /> Clear all
        </button>
      </div>

      <div className="space-y-2.5">
        {history.map((rec) => {
          const DestIcon = DEST_ICONS[rec.destination] ?? Download;
          return (
            <div key={rec.id} className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white text-[10px] font-bold uppercase"
                style={{ background: FORMAT_COLORS[rec.format] ?? '#6b7280' }}
              >
                {rec.format}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{rec.templateName}</p>
                <div className="flex items-center gap-2 mt-0.5 text-[11px] text-gray-400 flex-wrap">
                  <span>{rec.recordCount} record{rec.recordCount !== 1 ? 's' : ''}</span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <DestIcon size={10} />
                    {rec.destination === 'local'
                      ? 'Local'
                      : rec.destination === 'email'
                      ? rec.recipientEmail ?? 'Email'
                      : CLOUD_INTEGRATIONS.find((i) => i.id === rec.destination)?.name ?? rec.destination}
                  </span>
                  <span>·</span>
                  <span>{timeAgo(rec.timestamp)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main ExportHub drawer ────────────────────────────────────────────────

export default function ExportHub({ expenses, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('templates');
  const [connections, setConnections] = useState<Record<IntegrationId, IntegrationState>>(loadConnections);
  const [schedules, setSchedules] = useState<ScheduledExport[]>(loadSchedules);
  const [history, setHistory] = useState<ExportRecord[]>(loadHistory);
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

  const handleConnectionsChange = useCallback((c: Record<IntegrationId, IntegrationState>) => {
    setConnections(c);
    saveConnections(c);
  }, []);

  const handleSchedulesChange = useCallback((s: ScheduledExport[]) => {
    setSchedules(s);
    saveSchedules(s);
  }, []);

  const handleExported = useCallback((r: Omit<ExportRecord, 'id' | 'timestamp'>) => {
    const entry = pushHistory(r);
    setHistory((h) => [entry, ...h].slice(0, 40));
  }, []);

  const connectedCount = Object.values(connections).filter((c) => c.connected).length;
  const activeSchedules = schedules.filter((s) => s.enabled).length;

  const TABS: { id: Tab; label: string; Icon: React.ElementType; badge?: number }[] = [
    { id: 'templates', label: 'Templates', Icon: Zap },
    { id: 'integrations', label: 'Sync', Icon: Plug2, badge: connectedCount },
    { id: 'schedule', label: 'Schedule', Icon: CalendarClock, badge: activeSchedules },
    { id: 'history', label: 'History', Icon: History, badge: history.length },
  ];

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex"
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
    >
      {/* Backdrop */}
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="w-full max-w-[460px] bg-white h-full flex flex-col shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="shrink-0 px-5 pt-5 pb-0">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-md">
                  <Cloud size={18} className="text-white" />
                </div>
                {connectedCount > 0 && (
                  <div className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 leading-tight">Export Center</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {expenses.length} expense{expenses.length !== 1 ? 's' : ''} ·{' '}
                  {connectedCount > 0 ? (
                    <span className="text-emerald-600 font-medium">
                      {connectedCount} integration{connectedCount > 1 ? 's' : ''} connected
                    </span>
                  ) : (
                    'No integrations connected'
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition"
            >
              <X size={17} />
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex border-b border-gray-100 -mx-5 px-5">
            {TABS.map((t) => (
              <TabBtn
                key={t.id}
                {...t}
                active={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
              />
            ))}
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'templates' && (
            <TemplatesTab expenses={expenses} onExported={handleExported} />
          )}
          {activeTab === 'integrations' && (
            <IntegrationsTab
              expenses={expenses}
              connections={connections}
              onConnectionsChange={handleConnectionsChange}
              onExported={handleExported}
            />
          )}
          {activeTab === 'schedule' && (
            <ScheduleTab schedules={schedules} onSchedulesChange={handleSchedulesChange} />
          )}
          {activeTab === 'history' && (
            <HistoryTab history={history} onHistoryChange={setHistory} />
          )}
        </div>
      </div>
    </div>
  );
}
