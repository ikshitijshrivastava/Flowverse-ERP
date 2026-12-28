import React, { useState } from 'react';
import { BookOpen, Gauge, Search, ArrowUpRight, Tag, Headphones, Send, CheckCircle2, Copy, Shield, Bug, Download, Trash2, HelpCircle, ChevronDown, ChevronRight, PlayCircle } from 'lucide-react';
import {
  AppLanguage,
  SupportTicketCategory,
  SupportTicketPriority,
  VendorSupportTicket
} from '../types/domain';
import { AppTabId, filterHelpArticles } from '../lib/helpIndex';
import { APP_VERSION_INFO, buildPrivacySafeDiagnostics, DiagnosticsSnapshotInput } from '../lib/appVersion';
import {
  buildErrorLogJson,
  buildShareableErrorLogText,
  clearAppErrorLogs,
  getAppErrorLogs,
  MAX_ERROR_LOG_ENTRIES
} from '../lib/errorLogEngine';
import { getIstDateIso } from '../lib/istDate';
import { runOnDeviceSpeedTest, type SpeedTestReport } from '../lib/speedTestEngine';
import { PilotFeedbackWidget } from './PilotFeedbackWidget';
import { SendDiagnosticsWhatsAppButton } from './SendDiagnosticsWhatsAppButton';
import { PilotChecklistAndBackupPanel } from './PilotChecklistAndBackupPanel';
import { ALL_60_HOW_DO_I_GUIDES, filterAllHowDoIGuides, getHowDoIGuideClip, getHowDoIGuideText, HOW_DO_I_CATEGORIES, HowDoICategory } from '../lib/howDoIGuides';

interface Props {
  initialArticleId?: string | null;
  lang?: AppLanguage;
  isSuperAdmin?: boolean;
  allowedTabs?: Set<AppTabId>;
  mySupportTickets?: VendorSupportTicket[];
  onSubmitSupportTicket?: (input: {
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    subject: string;
    reporterPhone?: string;
  }) => Promise<void>;
  diagnosticsInput?: DiagnosticsSnapshotInput;
  onOpenWhatsNew?: () => void;
  onGoToTab: (tab: AppTabId) => void;
}

const ALL_CATEGORIES = [
  'ALL',
  'Getting Started',
  'Inventory & FEFO',
  'GST Billing & Schemes',
  'Field Sales & Delivery',
  'Principal & BI',
  'Tally & SAP',
  'SaaS & Security'
] as const;

export const HelpCenterPanel: React.FC<Props> = ({
  initialArticleId,
  lang = 'en',
  isSuperAdmin = false,
  allowedTabs,
  mySupportTickets = [],
  onSubmitSupportTicket,
  diagnosticsInput,
  onOpenWhatsNew,
  onGoToTab
}) => {
  const [diagCopied, setDiagCopied] = useState(false);
  const [errorLogs, setErrorLogs] = useState(() => getAppErrorLogs());
  const [errLogCopied, setErrLogCopied] = useState(false);
  const [query, setQuery] = useState('');
  const [howDoIQuery, setHowDoIQuery] = useState('');
  const [howDoICategory, setHowDoICategory] = useState<'ALL' | HowDoICategory>('ALL');
  const [openGuideId, setOpenGuideId] = useState<string | null>('hdi-01-quick-bill');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [speedReport, setSpeedReport] = useState<SpeedTestReport | null>(null);

  const visibleBase = filterHelpArticles('', 'ALL', { isSuperAdmin, allowedTabs });
  const articles = filterHelpArticles(query, selectedCategory, { isSuperAdmin, allowedTabs });
  const [expandedId, setExpandedId] = useState<string | null>(
    initialArticleId ?? visibleBase[0]?.id ?? null
  );

  // Customer Support Ticket Form State
  const [tCategory, setTCategory] = useState<SupportTicketCategory>('ONBOARDING');
  const [tPriority, setTPriority] = useState<SupportTicketPriority>('MEDIUM');
  const [tSubject, setTSubject] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketSent, setTicketSent] = useState(false);

  const visibleCategories = ALL_CATEGORIES.filter(
    (cat) => cat === 'ALL' || visibleBase.some((a) => a.category === cat)
  );

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitSupportTicket || tSubject.trim().length < 5) return;
    setSubmittingTicket(true);
    setTicketSent(false);
    try {
      await onSubmitSupportTicket({
        category: tCategory,
        priority: tPriority,
        subject: tSubject.trim(),
        reporterPhone: tPhone.trim() || undefined
      });
      setTSubject('');
      setTicketSent(true);
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Searchable "How do I...?" 20-Task Guided Help List (English & Devanagari Hinglish) */}
      <div data-testid="how-do-i-section" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3.5 text-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-indigo-600 shrink-0" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {lang === 'hinglish' || lang === 'hi'
                  ? 'मैं यह काम कैसे करूँ? (How do I…? — 60 आसान गाइड)'
                  : 'How do I…? (60 Guided Tasks)'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {lang === 'hinglish' || lang === 'hi'
                  ? 'कोई भी काम खोजें और आसान स्टेप-बाय-स्टेप गाइड देखें।'
                  : 'Search any everyday task to open a short step-by-step guide and jump straight to the screen.'}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-extrabold text-indigo-700">
            {filterAllHowDoIGuides(howDoIQuery, howDoICategory, allowedTabs).length} {lang === 'hinglish' || lang === 'hi' ? 'गाइड' : 'guides'}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            data-testid="how-do-i-search-input"
            aria-label="Search How do I help tasks"
            value={howDoIQuery}
            onChange={(e) => setHowDoIQuery(e.target.value)}
            placeholder={
              lang === 'hinglish' || lang === 'hi'
                ? 'खोजें: GST bill, WhatsApp, QR, Day Close, Stock, Backup...'
                : 'Search: GST bill, WhatsApp, QR, Day Close, Stock, Backup...'
            }
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-3 text-base focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', ...HOW_DO_I_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              data-testid={`how-do-i-cat-${cat}`}
              onClick={() => setHowDoICategory(cat)}
              className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                howDoICategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? (lang === 'hinglish' || lang === 'hi' ? `सभी (${ALL_60_HOW_DO_I_GUIDES.length})` : `All (${ALL_60_HOW_DO_I_GUIDES.length})`) : cat}
            </button>
          ))}
        </div>

        <div data-testid="how-do-i-list" className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
          {(() => {
            const matchedGuides = filterAllHowDoIGuides(howDoIQuery, howDoICategory, allowedTabs);
            if (matchedGuides.length === 0) {
              return (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  {lang === 'hinglish' || lang === 'hi'
                    ? `"${howDoIQuery}" से मिलता कोई गाइड नहीं मिला।`
                    : `No guided tasks match "${howDoIQuery}".`}
                </p>
              );
            }
            return matchedGuides.map((g) => {
              const isOpen = openGuideId === g.id;
              const txt = getHowDoIGuideText(g, lang);
              return (
                <div
                  key={g.id}
                  data-testid={`how-do-i-item-${g.id}`}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60"
                >
                  <button
                    type="button"
                    data-testid={`how-do-i-toggle-${g.id}`}
                    onClick={() => setOpenGuideId((cur) => (cur === g.id ? null : g.id))}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-indigo-50/50"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-extrabold text-indigo-800">
                        {g.number}
                      </span>
                      <span className="font-bold text-slate-900 leading-snug">{txt.question}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 sm:inline">
                        {g.category}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-indigo-600" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>
                  {isOpen && (
                    <div data-testid={`how-do-i-steps-${g.id}`} className="border-t border-slate-200 bg-white px-4 py-3 space-y-2.5">
                      <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                        {txt.steps.map((st, idx) => (
                          <li key={idx} className="font-medium">{st}</li>
                        ))}
                      </ol>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`how-do-i-open-${g.id}`}
                          onClick={() => onGoToTab(g.targetTab)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                        >
                          <span>{txt.cta}</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </button>
                        <a
                          href={getHowDoIGuideClip(g, lang).activeClipUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`how-do-i-clip-${g.id}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
                        >
                          <PlayCircle className="h-4 w-4 text-emerald-700" />
                          <span>
                            {lang === 'hinglish' || lang === 'hi'
                              ? `30-सेकंड Video (${getHowDoIGuideClip(g, lang).durationSec}s)`
                              : `Watch ${getHowDoIGuideClip(g, lang).durationSec}s Clip`}
                          </span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* App Version & Privacy-Safe Diagnostics Card */}
      <div data-testid="help-version-diagnostics-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">App Version &amp; Support Diagnostics</h2>
              <p data-testid="help-version-badge" className="font-mono text-[11px] font-semibold text-indigo-700">
                {APP_VERSION_INFO.fullLabel}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {onOpenWhatsNew && (
              <button
                type="button"
                data-testid="help-whats-new-btn"
                onClick={onOpenWhatsNew}
                className="min-h-[44px] rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                What&apos;s New
              </button>
            )}
            <button
              type="button"
              data-testid="help-copy-diagnostics-btn"
              onClick={() => {
                const payload = buildPrivacySafeDiagnostics(
                  diagnosticsInput ?? {
                    planId: 'DEMO',
                    planStatus: 'ACTIVE',
                    enabledModules: [],
                    lockedModules: [],
                    offlineQueueSize: 0,
                    isOnline: true,
                    lang: 'en'
                  }
                );
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(payload).catch(() => {});
                }
                setDiagCopied(true);
                window.setTimeout(() => setDiagCopied(false), 3000);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              {diagCopied ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{diagCopied ? 'Diagnostics Copied (No Personal Data)' : 'Copy diagnostics'}</span>
            </button>
            <SendDiagnosticsWhatsAppButton lang={lang} diagnosticsInput={diagnosticsInput} />
            <PilotFeedbackWidget lang={lang} screen="help-center" product="DISTRIBUTIONFLOW" />
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Copies app version, plan, enabled modules, last sync time, browser and offline queue size — never copies any personal, customer, or financial data.
        </p>
      </div>

      {/* Phase 66: 3-Shop Pilot Day-by-Day Checklist, Rollback Plan & Backup Reminder */}
      <PilotChecklistAndBackupPanel
        lang={lang}
        defaultAudience="SHOPKEEPER"
        onOpenBackup={() => onGoToTab('saas')}
      />

      {/* Free In-App Error Log Card (Last 50 Local Errors — Privacy-Safe & Shareable) */}
      <div data-testid="help-error-log-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bug className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                In-App Error Log ({errorLogs.length}/{MAX_ERROR_LOG_ENTRIES})
              </h2>
              <p className="text-[11px] text-slate-500">
                Stored free on this device (IST time, version &amp; screen, no personal data).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="help-copy-error-log-btn"
              onClick={() => {
                const text = buildShareableErrorLogText(MAX_ERROR_LOG_ENTRIES);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(text).catch(() => {});
                }
                setErrLogCopied(true);
                window.setTimeout(() => setErrLogCopied(false), 2500);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              {errLogCopied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              <span>{errLogCopied ? 'Log Copied' : 'Copy Log'}</span>
            </button>
            <button
              type="button"
              data-testid="help-download-error-log-btn"
              onClick={() => {
                const json = buildErrorLogJson();
                const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `distributionflow-error-log-${getIstDateIso()}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              <Download className="h-4 w-4" />
              <span>Export JSON</span>
            </button>
            {errorLogs.length > 0 && (
              <button
                type="button"
                data-testid="help-clear-error-log-btn"
                onClick={() => {
                  clearAppErrorLogs();
                  setErrorLogs([]);
                }}
                className="flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {errorLogs.length === 0 ? (
          <p data-testid="help-error-log-empty" className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[11px] font-semibold text-emerald-800">
            No errors recorded on this device. Everything is running cleanly.
          </p>
        ) : (
          <div data-testid="help-error-log-list" className="max-h-56 space-y-1.5 overflow-y-auto">
            {errorLogs.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] text-slate-500">
                  <span className="font-bold text-amber-800">{entry.source} • {entry.screen}</span>
                  <span>{entry.timestampIst} • v{entry.version}</span>
                </div>
                <p className="break-words font-semibold text-slate-800">{entry.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Customer Support Ticket Card (Closes the Loop with Parent Company Support Desk) */}
      {!isSuperAdmin && onSubmitSupportTicket && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Headphones className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Need Help? Raise a Direct Support Ticket</h2>
                <p className="text-slate-500">
                  Submit GST, onboarding, CSV import, or billing questions directly to the DistributionFlow Support Desk.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">
              {mySupportTickets.filter((t) => t.status !== 'RESOLVED').length} Open Ticket(s)
            </span>
          </div>

          <form onSubmit={(e) => void handleRaiseTicket(e)} className="grid gap-2.5 md:grid-cols-4">
            <select
              value={tCategory}
              onChange={(e) => setTCategory(e.target.value as SupportTicketCategory)}
              className="rounded-xl border border-slate-200 px-3 py-2 font-medium"
            >
              <option value="ONBOARDING">Onboarding / Setup</option>
              <option value="GST_FILING">GST / GSTR-1 / E-Way</option>
              <option value="BILLING_SYNC">Billing / Cloud Sync</option>
              <option value="LICENSE_QUOTA">License / Seat Quota</option>
              <option value="BUG_REPORT">Technical Issue</option>
            </select>
            <select
              value={tPriority}
              onChange={(e) => setTPriority(e.target.value as SupportTicketPriority)}
              className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
            >
              <option value="LOW">Priority: Low</option>
              <option value="MEDIUM">Priority: Medium</option>
              <option value="HIGH">Priority: High</option>
              <option value="CRITICAL">Priority: Critical</option>
            </select>
            <input
              value={tPhone}
              onChange={(e) => setTPhone(e.target.value)}
              placeholder="Callback Mobile (Optional)"
              className="rounded-xl border border-slate-200 px-3 py-2 md:col-span-2"
            />
            <input
              required
              minLength={5}
              value={tSubject}
              onChange={(e) => setTSubject(e.target.value)}
              placeholder="Describe your issue or request (minimum 5 characters) *"
              className="rounded-xl border border-slate-200 px-3 py-2 md:col-span-3"
            />
            <button
              type="submit"
              disabled={submittingTicket || tSubject.trim().length < 5}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {submittingTicket ? 'Sending...' : 'Submit Ticket'}
            </button>
          </form>

          {ticketSent && (
            <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Support ticket submitted! Track live progress below.
            </p>
          )}

          {mySupportTickets.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="font-bold text-slate-700">My Workspace Support Tickets ({mySupportTickets.length})</p>
              {mySupportTickets.slice(0, 5).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      <span className="font-mono">{t.ticketNumber}</span> — {t.subject}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {t.category} • {t.priority} • Updated {t.updatedAt}
                    </p>
                    {t.resolutionNote && (
                      <p className="mt-0.5 text-[11px] font-medium text-emerald-700">Support Reply: {t.resolutionNote}</p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      t.status === 'RESOLVED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : t.status === 'IN_PROGRESS'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Indexed Help Center</h2>
              <p className="text-xs text-slate-500">
                Search step-by-step guides for your authorized DistributionFlow-ERP modules
              </p>
            </div>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {articles.length} / {visibleBase.length} Guides
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help index (e.g., FEFO, CGST, TallyPrime, Offline, Backup)..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {visibleCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {articles.map((article) => {
          const isOpen = expandedId === article.id;
          const canJump = !allowedTabs || allowedTabs.has(article.relatedTab);
          return (
            <div key={article.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <button
                onClick={() => setExpandedId(isOpen ? null : article.id)}
                className="flex w-full items-start justify-between gap-3 text-left"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                      {article.code}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">{article.category}</span>
                  </div>
                  <h3 className="mt-1 font-semibold text-slate-900">{article.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{article.summary}</p>
                </div>
                <span className="text-xs font-semibold text-indigo-600">
                  {isOpen ? 'Hide' : 'Read'}
                </span>
              </button>

              {isOpen && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                  <ol className="list-decimal space-y-1.5 pl-5 text-xs text-slate-700">
                    {article.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-slate-400" />
                      {article.keywords.map((kw) => (
                        <span key={kw} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          {kw}
                        </span>
                      ))}
                    </div>
                    {canJump && (
                      <button
                        onClick={() => onGoToTab(article.relatedTab)}
                        className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Open Module <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Phase 58: On-Device Speed Test */}
      <div data-testid="help-speed-test-card" className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {lang === 'hinglish' || lang === 'hi' ? 'डिवाइस Speed Test (प्रदर्शन जाँच)' : 'Device Speed Test'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === 'hinglish' || lang === 'hi'
                  ? 'अपने फ़ोन या टैबलेट पर सर्च, कार्ट, बिल सेव और स्क्रीन स्पीड जाँचें।'
                  : 'Measure search, add-to-cart, bill save & screen switch speed right on this device.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="help-run-speed-test-btn"
            onClick={() => setSpeedReport(runOnDeviceSpeedTest(1000))}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
          >
            <Gauge className="h-4 w-4" />
            <span>{lang === 'hinglish' || lang === 'hi' ? 'Speed Test चलाएँ' : 'Run Speed Test'}</span>
          </button>
        </div>

        {speedReport && (
          <div data-testid="help-speed-test-results" className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 border border-slate-200">
              <span className="font-bold text-slate-700">
                Build: <span className="font-mono">{speedReport.buildMode}</span> • Budget: ≤{speedReport.initialJsBudgetKb} KB gz • v{speedReport.appVersion}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${speedReport.allPassed ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                {speedReport.allPassed ? 'ALL TARGETS PASSED' : 'WATCH TIMINGS'}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {speedReport.metrics.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <span className="font-bold text-slate-800">{lang === 'hinglish' || lang === 'hi' ? m.labelHinglish : m.labelEn}</span>
                  <span className={`font-mono font-extrabold ${m.pass ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {m.measuredMs.toFixed(1)} ms <span className="text-[10px] text-slate-500">(&lt;{m.targetMs}ms)</span>
                  </span>
                </div>
              ))}
            </div>
            {speedReport.navigationStartToInteractiveMs !== null && (
              <p className="text-[11px] font-semibold text-slate-600">
                Boot to interactive: <strong>{speedReport.navigationStartToInteractiveMs} ms</strong>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
