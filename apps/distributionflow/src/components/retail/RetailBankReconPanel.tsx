import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import { AlertTriangle, CheckCircle2, Landmark, Lock, Sparkles, Upload } from 'lucide-react';
import type {
  AppLanguage,
  BankReconLearningConfig,
  BankStatementRow,
  JournalEntry,
  UserProfile
} from '../../types/domain';
import {
  approveAndLockBankRow,
  detectDefaultBankColumnMapping,
  importBankStatementRows,
  isBankReconInLearningMode,
  loadBankColumnMapping,
  loadBankNarrationRules,
  parseCsvTable,
  parseTextPdfBankStatement,
  parseXlsxTable,
  runBankReconciliationMatching,
  saveBankColumnMapping
} from '../../lib/retailBankReconEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateIso } from '../../lib/istDate';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

const BANK_ROWS_PREFIX = 'distflow_retail_bank_rows_v56_';

export const RetailBankReconPanel: React.FC<Props> = ({
  user,
  lang,
  onPostSharedJournal,
  onNotify
}) => {
  const bankAccountKey = 'PRIMARY_BANK';
  const [rows, setRows] = useState<BankStatementRow[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(`${BANK_ROWS_PREFIX}${user.tenantId}`) : null;
      return raw ? (JSON.parse(raw) as BankStatementRow[]) : [];
    } catch {
      return [];
    }
  });
  const [rules] = useState(() => loadBankNarrationRules(user.tenantId));
  const [learningConfig, setLearningConfig] = useState<BankReconLearningConfig>({
    learningStartDate: getIstDateIso(),
    learningDays: 30,
    autoApproveExactAfterLearning: false
  });
  const [csvPaste, setCsvPaste] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'UNMATCHED' | 'RECONCILED'>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const persistRows = (next: BankStatementRow[]) => {
    setRows(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${BANK_ROWS_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const learningStatus = useMemo(() => isBankReconInLearningMode(learningConfig), [learningConfig]);
  const unmatchedRows = useMemo(() => rows.filter((r) => r.matchStatus !== 'RECONCILED'), [rows]);
  const visibleRows = useMemo(() => {
    if (filterMode === 'UNMATCHED') return unmatchedRows;
    if (filterMode === 'RECONCILED') return rows.filter((r) => r.matchStatus === 'RECONCILED');
    return rows;
  }, [rows, unmatchedRows, filterMode]);

  const handleImportTable = (headers: string[], rawRows: Array<Record<string, string>>) => {
    setErrorMsg(null);
    if (rawRows.length === 0) {
      setErrorMsg(rText(lang, 'No readable bank rows found in statement.', 'बैंक स्टेटमेंट में कोई मान्य लाइन नहीं मिली।'));
      return;
    }
    const savedMap = loadBankColumnMapping(user.tenantId, bankAccountKey);
    const mapping =
      savedMap && headers.includes(savedMap.dateCol) && headers.includes(savedMap.narrationCol)
        ? savedMap
        : detectDefaultBankColumnMapping(headers, bankAccountKey);
    saveBankColumnMapping(user.tenantId, mapping);

    const existingHashes = new Set(rows.map((r) => r.rowHash));
    const { imported, skippedDuplicates } = importBankStatementRows({ rawRows, mapping, existingHashes });
    const combined = [...imported, ...rows];

    const matched = runBankReconciliationMatching({
      bankRows: combined,
      posPayments: [],
      dayCloses: [],
      openKhataBills: [],
      purchaseBills: [],
      narrationRules: rules,
      learningConfig,
      actorName: user.displayName
    });
    persistRows(matched.updatedRows);
    matched.autoPostedJournals.forEach((j) => onPostSharedJournal?.(j));
    onNotify(
      rText(
        lang,
        `Imported ${imported.length} row(s), blocked ${skippedDuplicates} duplicate(s) by hash.`,
        `${imported.length} लाइनें इम्पोर्ट हुईं (${skippedDuplicates} डुप्लिकेट रोकी गईं)।`
      )
    );
  };

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    const nameLow = file.name.toLowerCase();
    if (nameLow.endsWith('.xlsx')) {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseXlsxTable(new Uint8Array(reader.result as ArrayBuffer));
        handleImportTable(parsed.headers, parsed.rows);
      };
      reader.readAsArrayBuffer(file);
    } else if (nameLow.endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseTextPdfBankStatement(new Uint8Array(reader.result as ArrayBuffer));
        handleImportTable(parsed.headers, parsed.rows);
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseCsvTable(String(reader.result || ''));
        handleImportTable(parsed.headers, parsed.rows);
      };
      reader.readAsText(file);
    }
  };

  const handleAllocateOneTap = (row: BankStatementRow, targetType: BankStatementRow['matchedTargetType']) => {
    setErrorMsg(null);
    const res = approveAndLockBankRow({ row, targetType, auditNote: `1-tap ${targetType} allocation`, actorName: user.displayName });
    if (!res.ok) { setErrorMsg(res.error); return; }
    persistRows(rows.map((r) => (r.id === row.id ? res.lockedRow : r)));
    if (res.journalEntry) onPostSharedJournal?.(res.journalEntry);
    onNotify(rText(lang, `Reconciled & locked row (${targetType}).`, `बैंक लाइन मिलान होकर लॉक हो गई।`));
  };

  return (
    <div data-testid="retail-bank-recon-panel" className="space-y-4">
      {typeof window !== 'undefined' && Array.isArray((window as unknown as { FlowVerseBridge?: { enabledApps?: string[] } }).FlowVerseBridge?.enabledApps) && (window as unknown as { FlowVerseBridge?: { enabledApps?: string[] } }).FlowVerseBridge?.enabledApps?.includes('accounts') && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs text-slate-900 print:hidden">
          <span>📘 <strong>AccountsFlow-ERP</strong> is active — view unified Cashflow Runway, Petty Cash &amp; Statutory Compliance Radar.</span>
          <a href="/accounts/?tab=runway" className="rounded-lg bg-blue-600 px-3 py-1.5 font-extrabold text-white hover:bg-blue-700">Open AccountsFlow ↗</a>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm text-xs">
        <div className="flex items-center gap-2.5">
          <Landmark className="h-5 w-5 text-indigo-600 shrink-0" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Bank Statement Reconciliation (CSV, Excel .xlsx, Text-PDF)', 'बैंक स्टेटमेंट मिलान (CSV, Excel .xlsx, PDF)')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {learningStatus.inLearningMode
                ? rText(lang, `30-Day Learning Mode Active (${learningStatus.daysRemaining}d left) — No auto-posting until you approve.`, `30-दिन लर्निंग मोड चालू (${learningStatus.daysRemaining} दिन बाकी) — बिना मंज़ूरी कोई ऑटो-पोस्ट नहीं।`)
                : rText(lang, 'Learning complete — optional auto-approval of exact matches enabled.', 'लर्निंग मोड पूरा — सटीक मिलान स्वतः मंज़ूर विकल्प उपलब्ध।')}
            </p>
          </div>
        </div>
        <label className="flex items-center gap-2 font-bold text-slate-700">
          <input type="checkbox" disabled={learningStatus.inLearningMode} checked={learningConfig.autoApproveExactAfterLearning} onChange={(e) => setLearningConfig({ ...learningConfig, autoApproveExactAfterLearning: e.target.checked })} className="h-4 w-4 rounded" />
          <span>{tUi(lang, 'ui_auto_approve_exact_post_30d_0caa')}</span>
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-extrabold text-white">
            <Upload className="h-4 w-4" />
            <span>{rText(lang, 'Import CSV / Excel (.xlsx) / PDF', 'CSV / Excel / PDF अपलोड करें')}</span>
            <input type="file" accept=".csv,.xlsx,.pdf,text/csv" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)} />
          </label>
          <button
            type="button"
            data-testid="bank-import-csv-paste-btn"
            disabled={!csvPaste.trim()}
            onClick={() => {
              const parsed = parseCsvTable(csvPaste);
              handleImportTable(parsed.headers, parsed.rows);
              setCsvPaste('');
            }}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 font-extrabold text-white disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            <span>{rText(lang, 'Parse Pasted CSV', 'पेस्ट CSV इम्पोर्ट करें')}</span>
          </button>
        </div>

        <textarea rows={2} data-testid="bank-csv-paste-textarea" value={csvPaste} onChange={(e) => setCsvPaste(e.target.value)} placeholder="Date,Narration,Debit,Credit,Balance" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />

        {errorMsg && (
          <p role="alert" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {([
          ['ALL', `All Rows (${rows.length})`],
          ['UNMATCHED', `${rText(lang, 'Unmatched Money', 'अनमैच्ड रकम')} (${unmatchedRows.length})`],
          ['RECONCILED', `Reconciled & Locked (${rows.length - unmatchedRows.length})`]
        ] as const).map(([id, lbl]) => (
          <button key={id} type="button" data-testid={`bank-filter-${id}`} onClick={() => setFilterMode(id)} className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${filterMode === id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {visibleRows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono font-bold text-slate-600">{r.date}</span>
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">{r.category}</span>
                {r.locked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
                    <Lock className="h-3 w-3" /> {tUi(lang, 'ui_reconciled_279d')}
                  </span>
                )}
              </div>
              <p className="font-bold text-slate-900 truncate">{r.narration}</p>
              <p className="text-[11px] font-extrabold">
                {r.creditINR > 0 ? <span className="text-emerald-700">+{formatINR(r.creditINR)} CR</span> : <span className="text-rose-700">−{formatINR(r.debitINR)} DR</span>}
                {r.impliedChargeINR ? ` • Implied MDR ${formatINR(r.impliedChargeINR)}` : ''}
              </p>
            </div>

            {!r.locked && (
              <div className="flex flex-wrap gap-1.5">
                {r.debitINR > 0 ? (
                  <>
                    <button type="button" onClick={() => handleAllocateOneTap(r, 'BANK_CHARGE')} className="min-h-[40px] rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white">{tUi(lang, 'ui_bank_charge_3f68')}</button>
                    <button type="button" onClick={() => handleAllocateOneTap(r, 'SUPPLIER_PAYMENT')} className="min-h-[40px] rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white">{tUi(lang, 'ui_supplier_bill_1ffc')}</button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => handleAllocateOneTap(r, 'POS_UPI')} className="min-h-[40px] rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white">
                      <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" /> {tUi(lang, 'ui_match_pos_receipt_f5da')}
                    </button>
                    <button type="button" onClick={() => handleAllocateOneTap(r, 'BANK_INTEREST')} className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 font-bold text-slate-800">{tUi(lang, 'ui_bank_interest_1267')}</button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
