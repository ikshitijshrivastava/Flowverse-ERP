import { unzipSync, strFromU8 } from 'fflate';
import type {
  AccountCode,
  BankColumnMapping,
  BankNarrationCategory,
  BankNarrationRule,
  BankReconLearningConfig,
  BankStatementRow,
  JournalEntry,
  RetailDayCloseRecord,
  RetailKhataBillItem,
  RetailPaymentRecord,
  RetailPurchaseBill
} from '../types/domain';
import { addMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { diffDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import { normalizeIndianQrDate } from './einvoiceQrEngine';
import { extractEmbeddedPdfText } from './retailPurchaseScanEngine';

const MAPPER_STORAGE_PREFIX = 'distflow_bank_mapper_v56_';
const RULES_STORAGE_PREFIX = 'distflow_bank_rules_v56_';

export function loadBankColumnMapping(tenantId: string, bankAccountKey: string): BankColumnMapping | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${MAPPER_STORAGE_PREFIX}${tenantId}_${bankAccountKey}`);
      if (raw) return JSON.parse(raw) as BankColumnMapping;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveBankColumnMapping(tenantId: string, mapping: BankColumnMapping): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${MAPPER_STORAGE_PREFIX}${tenantId}_${mapping.bankAccountKey}`, JSON.stringify(mapping));
    }
  } catch {
    // ignore
  }
}

export function loadBankNarrationRules(tenantId: string): BankNarrationRule[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${RULES_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as BankNarrationRule[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'brule-sms-chg',
      containsText: 'sms chg',
      direction: 'DEBIT',
      targetAccountCode: '5100',
      targetCategory: 'BANK_CHARGE',
      label: 'Bank SMS / Maintenance Charges',
      active: true,
      createdAt: getIstDateTimeIso()
    },
    {
      id: 'brule-int-cr',
      containsText: 'int.pd',
      direction: 'CREDIT',
      targetAccountCode: '4000',
      targetCategory: 'BANK_INTEREST',
      label: 'Bank Savings / Sweep Interest',
      active: true,
      createdAt: getIstDateTimeIso()
    }
  ];
}

export function saveBankNarrationRules(tenantId: string, rules: BankNarrationRule[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${RULES_STORAGE_PREFIX}${tenantId}`, JSON.stringify(rules));
    }
  } catch {
    // ignore
  }
}

export function computeBankRowHash(input: {
  bankAccountKey: string;
  date: string;
  narration: string;
  debitINR: number;
  creditINR: number;
  runningBalanceINR?: number;
}): string {
  const canonical = [
    input.bankAccountKey.trim().toLowerCase(),
    input.date.trim(),
    input.narration.trim().toLowerCase().replace(/\s+/g, ' '),
    toPaise(input.debitINR),
    toPaise(input.creditINR),
    typeof input.runningBalanceINR === 'number' ? toPaise(input.runningBalanceINR) : 'NB'
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ ((i * 17) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `BNKH-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function classifyIndianBankNarration(
  narration: string,
  debitINR: number,
  creditINR: number
): { category: BankNarrationCategory; extractedRef?: string } {
  const n = (narration || '').trim();
  const low = n.toLowerCase();

  const rrnMatch = n.match(/\b(\d{12})\b/) ?? n.match(/(?:utr|ref|rrn|upi)[/: -]+([A-Z0-9]{6,22})/i);
  const extractedRef = rrnMatch?.[1];

  if (/\b(pos\s*settl|edc\s*settl|card\s*settl|pine\s*labs|mswipe|bharatpe\s*swipe|worldline|merchant\s*settl)\b/i.test(low)) {
    return { category: 'CARD_SETTLEMENT', extractedRef };
  }
  if (/\b(cash\s*dep|cdm\s*dep|by\s*cash|cash\s*deposit)\b/i.test(low)) {
    return { category: 'CASH_DEPOSIT', extractedRef };
  }
  if (/\b(upi|vpa|phonepe|gpay|paytm|bhim)\b/i.test(low)) return { category: 'UPI', extractedRef };
  if (/\b(neft)\b/i.test(low)) return { category: 'NEFT', extractedRef };
  if (/\b(imps)\b/i.test(low)) return { category: 'IMPS', extractedRef };
  if (/\b(rtgs)\b/i.test(low)) return { category: 'RTGS', extractedRef };
  if (debitINR > 0 && /\b(chg|charge|charges|mdr|sms\s*alert|gst\s*on\s*chg|folio|penalty|min\s*bal)\b/i.test(low)) {
    return { category: 'BANK_CHARGE', extractedRef };
  }
  if (creditINR > 0 && /\b(int\.?pd|interest\s*cr|sb\s*int|credit\s*interest)\b/i.test(low)) {
    return { category: 'BANK_INTEREST', extractedRef };
  }
  return { category: 'OTHER', extractedRef };
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i += 1; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvTable(csvText: string): { headers: string[]; rows: Array<Record<string, string>> } {
  const lines = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]);
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    if (vals.every((v) => !v)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] ?? ''; });
    rows.push(obj);
  }
  return { headers, rows };
}

export function parseXlsxTable(xlsxBytes: Uint8Array): { headers: string[]; rows: Array<Record<string, string>> } {
  try {
    const files = unzipSync(xlsxBytes);
    const sharedStringsXml = files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : '';
    const sharedStrings: string[] = [];
    if (sharedStringsXml) {
      const siMatches = sharedStringsXml.match(/<si>[\s\S]*?<\/si>/g) ?? [];
      for (const si of siMatches) {
        const texts = (si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) =>
          t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        );
        sharedStrings.push(texts.join(''));
      }
    }

    const sheetKey = Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));
    if (!sheetKey) return { headers: [], rows: [] };
    const sheetXml = strFromU8(files[sheetKey]);
    const rowMatches = sheetXml.match(/<row\b[\s\S]*?<\/row>/g) ?? [];

    const grid: string[][] = [];
    for (const rXml of rowMatches) {
      const cellMatches = rXml.match(/<c\b[^>]*>[\s\S]*?<\/c>/g) ?? [];
      const rowVals: string[] = [];
      for (const cXml of cellMatches) {
        const isShared = /t="s"/.test(cXml);
        const isInline = /t="inlineStr"/.test(cXml);
        if (isInline) {
          const tM = cXml.match(/<t[^>]*>([\s\S]*?)<\/t>/);
          rowVals.push((tM?.[1] ?? '').trim());
        } else {
          const vM = cXml.match(/<v>([\s\S]*?)<\/v>/);
          const rawVal = (vM?.[1] ?? '').trim();
          if (isShared) {
            const idx = Number.parseInt(rawVal, 10);
            rowVals.push((sharedStrings[idx] ?? '').trim());
          } else {
            rowVals.push(rawVal);
          }
        }
      }
      if (rowVals.some((v) => v.length > 0)) grid.push(rowVals);
    }

    if (grid.length < 2) return { headers: [], rows: [] };
    const headers = grid[0];
    const rows = grid.slice(1).map((vals) => {
      const rec: Record<string, string> = {};
      headers.forEach((h, idx) => { rec[h] = vals[idx] ?? ''; });
      return rec;
    });
    return { headers, rows };
  } catch {
    return { headers: [], rows: [] };
  }
}

export function parseTextPdfBankStatement(pdfBytes: Uint8Array): { headers: string[]; rows: Array<Record<string, string>> } {
  const txt = extractEmbeddedPdfText(pdfBytes);
  const headers = ['Date', 'Narration', 'Debit', 'Credit', 'Balance'];
  const rows: Array<Record<string, string>> = [];
  for (const rawLine of txt.split('\n')) {
    const line = rawLine.trim();
    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 4 && /^\d{2}[/-]\d{2}[/-]\d{4}|\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
        rows.push({
          Date: parts[0],
          Narration: parts[1],
          Debit: parts[2] || '0',
          Credit: parts[3] || '0',
          Balance: parts[4] || ''
        });
      }
    }
  }
  return { headers, rows };
}

export function detectDefaultBankColumnMapping(headers: string[], bankAccountKey: string): BankColumnMapping {
  const findCol = (pats: RegExp[], fallback: string) =>
    headers.find((h) => pats.some((p) => p.test(h))) ?? fallback;
  return {
    bankAccountKey,
    dateCol: findCol([/txn\s*date|value\s*date|date/i], headers[0] ?? 'Date'),
    narrationCol: findCol([/narration|description|particulars|remarks/i], headers[1] ?? 'Narration'),
    referenceCol: headers.find((h) => /ref|utr|chq|cheque/i.test(h)),
    debitCol: findCol([/debit|withdrawal|dr/i], headers[2] ?? 'Debit'),
    creditCol: findCol([/credit|deposit|cr/i], headers[3] ?? 'Credit'),
    balanceCol: headers.find((h) => /balance|bal/i.test(h)),
    savedAt: getIstDateTimeIso()
  };
}

export function importBankStatementRows(input: {
  rawRows: Array<Record<string, string>>;
  mapping: BankColumnMapping;
  existingHashes: Set<string>;
}): { imported: BankStatementRow[]; skippedDuplicates: number } {
  const imported: BankStatementRow[] = [];
  let skippedDuplicates = 0;
  const seen = new Set(input.existingHashes);

  const toNum = (v?: string): number => {
    if (!v) return 0;
    const cleaned = v.replace(/[₹,\s]/g, '').replace(/(cr|dr)$/i, '');
    const n = Number.parseFloat(cleaned);
    return Number.isFinite(n) ? roundMoney(Math.max(0, n)) : 0;
  };

  for (const r of input.rawRows) {
    const rawDate = (r[input.mapping.dateCol] || '').trim();
    const narration = (r[input.mapping.narrationCol] || '').trim();
    if (!rawDate || !narration) continue;
    const dateIso = normalizeIndianQrDate(rawDate);
    const debitINR = toNum(r[input.mapping.debitCol]);
    const creditINR = toNum(r[input.mapping.creditCol]);
    if (debitINR === 0 && creditINR === 0) continue;

    const balanceVal = input.mapping.balanceCol ? r[input.mapping.balanceCol] : undefined;
    const runningBalanceINR = balanceVal && balanceVal.trim() ? toNum(balanceVal) : undefined;

    const rowHash = computeBankRowHash({
      bankAccountKey: input.mapping.bankAccountKey,
      date: dateIso,
      narration,
      debitINR,
      creditINR,
      runningBalanceINR
    });
    if (seen.has(rowHash)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(rowHash);

    const classified = classifyIndianBankNarration(narration, debitINR, creditINR);
    const explicitRef = input.mapping.referenceCol ? (r[input.mapping.referenceCol] || '').trim() : '';

    imported.push({
      id: generateDocumentId('bnk'),
      rowHash,
      bankAccountKey: input.mapping.bankAccountKey,
      date: dateIso,
      narration,
      extractedRef: explicitRef || classified.extractedRef,
      category: classified.category,
      debitINR,
      creditINR,
      runningBalanceINR,
      matchStatus: 'UNMATCHED',
      locked: false
    });
  }

  return { imported, skippedDuplicates };
}

export function isBankReconInLearningMode(
  config: BankReconLearningConfig,
  asOfDateIso: string = getIstDateIso()
): { inLearningMode: boolean; daysElapsed: number; daysRemaining: number } {
  const elapsed = Math.max(0, diffDaysIst(config.learningStartDate, asOfDateIso));
  const limit = Math.max(0, Math.floor(config.learningDays));
  const inLearningMode = elapsed < limit;
  return {
    inLearningMode,
    daysElapsed: elapsed,
    daysRemaining: inLearningMode ? limit - elapsed : 0
  };
}

export function runBankReconciliationMatching(input: {
  bankRows: BankStatementRow[];
  posPayments: RetailPaymentRecord[];
  dayCloses: RetailDayCloseRecord[];
  openKhataBills: RetailKhataBillItem[];
  purchaseBills: RetailPurchaseBill[];
  narrationRules: BankNarrationRule[];
  learningConfig: BankReconLearningConfig;
  actorName: string;
  asOfDateIso?: string;
}): {
  updatedRows: BankStatementRow[];
  matchedPosPaymentIds: string[];
  autoPostedJournals: JournalEntry[];
  inLearningMode: boolean;
} {
  const today = input.asOfDateIso ?? getIstDateIso();
  const learning = isBankReconInLearningMode(input.learningConfig, today);
  const canAutoApprove = !learning.inLearningMode && input.learningConfig.autoApproveExactAfterLearning;
  const nowIst = getIstDateTimeIso();

  const matchedPosPaymentIds: string[] = [];
  const autoPostedJournals: JournalEntry[] = [];
  const usedUpiPayIds = new Set<string>();

  const updatedRows: BankStatementRow[] = input.bankRows.map((row) => {
    if (row.locked || row.matchStatus === 'RECONCILED') return row;

    const ruleHit = input.narrationRules.find((rule) => {
      if (!rule.active) return false;
      const dirOk =
        rule.direction === 'BOTH' ||
        (rule.direction === 'DEBIT' && row.debitINR > 0) ||
        (rule.direction === 'CREDIT' && row.creditINR > 0);
      return dirOk && row.narration.toLowerCase().includes(rule.containsText.toLowerCase());
    });
    if (ruleHit) {
      const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
      if (canAutoApprove) {
        autoPostedJournals.push(buildBankChargeOrInterestJournal(row, ruleHit.targetAccountCode, ruleHit.label, input.actorName));
      }
      return {
        ...row,
        matchStatus: nextStatus,
        matchedTargetType: ruleHit.targetCategory,
        matchedTargetIds: [ruleHit.id],
        locked: canAutoApprove,
        ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Rule: ${ruleHit.label}` } : {})
      };
    }

    if (row.category === 'UPI' && row.creditINR > 0) {
      const hit = input.posPayments.find((p) => {
        if (usedUpiPayIds.has(p.id)) return false;
        const upiTender = p.tenders.find((t) => t.mode === 'UPI');
        if (!upiTender) return false;
        const amtOk = toPaise(upiTender.amountINR) === toPaise(row.creditINR);
        const dateOk = Math.abs(diffDaysIst(p.date, row.date)) <= 2;
        const refOk = !upiTender.upiRef || !row.extractedRef || row.extractedRef.includes(upiTender.upiRef);
        return amtOk && dateOk && refOk;
      });
      if (hit) {
        usedUpiPayIds.add(hit.id);
        matchedPosPaymentIds.push(hit.id);
        const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
        return {
          ...row,
          matchStatus: nextStatus,
          matchedTargetType: 'POS_UPI',
          matchedTargetIds: [hit.id],
          locked: canAutoApprove,
          ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Exact UPI match (${hit.billNumber || hit.id})` } : {})
        };
      }
    }

    if (row.category === 'CARD_SETTLEMENT' && row.creditINR > 0) {
      const cardPays = input.posPayments.filter(
        (p) => Math.abs(diffDaysIst(p.date, row.date)) <= 2 && p.tenders.some((t) => t.mode === 'CARD')
      );
      if (cardPays.length > 0) {
        const grossCardSum = sumMoney(
          cardPays.flatMap((p) => p.tenders.filter((t) => t.mode === 'CARD').map((t) => t.amountINR))
        );
        const impliedMdr = roundMoney(subMoney(grossCardSum, row.creditINR));
        if (impliedMdr >= 0 && impliedMdr <= roundMoney(grossCardSum * 0.035 + 1)) {
          const ids = cardPays.map((p) => p.id);
          matchedPosPaymentIds.push(...ids);
          const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
          if (canAutoApprove && impliedMdr > 0) {
            autoPostedJournals.push(
              buildBankChargeOrInterestJournal(
                { ...row, debitINR: impliedMdr, creditINR: 0, narration: `Card MDR Charges (${row.narration})` },
                '5100',
                'Card Settlement MDR Charges',
                input.actorName
              )
            );
          }
          return {
            ...row,
            matchStatus: nextStatus,
            matchedTargetType: 'POS_CARD_GROUP',
            matchedTargetIds: ids,
            impliedChargeINR: impliedMdr,
            locked: canAutoApprove,
            ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Matched ${ids.length} card txns (MDR ${impliedMdr})` } : {})
          };
        }
      }
    }

    if (row.category === 'CASH_DEPOSIT' && row.creditINR > 0) {
      const dc = input.dayCloses.find(
        (d) => toPaise(d.bankDepositsINR) === toPaise(row.creditINR) && Math.abs(diffDaysIst(d.date, row.date)) <= 2
      );
      if (dc) {
        const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
        return {
          ...row,
          matchStatus: nextStatus,
          matchedTargetType: 'DAY_CLOSE_DEPOSIT',
          matchedTargetIds: [dc.id],
          locked: canAutoApprove,
          ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Day Close ${dc.date}` } : {})
        };
      }
    }

    if (row.creditINR > 0 && (row.category === 'NEFT' || row.category === 'IMPS' || row.category === 'RTGS' || row.category === 'UPI')) {
      const unpaid = [...input.openKhataBills]
        .filter((b) => b.balanceDueINR > 0)
        .sort((a, b) => a.date.localeCompare(b.date));
      const exactOne = unpaid.find((b) => toPaise(b.balanceDueINR) === toPaise(row.creditINR));
      let matchedIds: string[] = exactOne ? [exactOne.billId] : [];
      if (matchedIds.length === 0) {
        let acc = 0;
        const picked: string[] = [];
        for (const b of unpaid) {
          acc = addMoney(acc, b.balanceDueINR);
          picked.push(b.billId);
          if (toPaise(acc) === toPaise(row.creditINR)) { matchedIds = picked; break; }
          if (toPaise(acc) > toPaise(row.creditINR)) break;
        }
      }
      if (matchedIds.length > 0) {
        const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
        return {
          ...row,
          matchStatus: nextStatus,
          matchedTargetType: 'CUSTOMER_RECEIPT',
          matchedTargetIds: matchedIds,
          locked: canAutoApprove,
          ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Matched ${matchedIds.length} open customer bill(s)` } : {})
        };
      }
    }

    if (row.debitINR > 0) {
      const openPurch = [...input.purchaseBills]
        .filter((b) => b.balanceDueINR > 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const exactPurch = openPurch.find((b) => toPaise(b.balanceDueINR) === toPaise(row.debitINR));
      let matchedIds: string[] = exactPurch ? [exactPurch.id] : [];
      if (matchedIds.length === 0) {
        let acc = 0;
        const picked: string[] = [];
        for (const b of openPurch) {
          acc = addMoney(acc, b.balanceDueINR);
          picked.push(b.id);
          if (toPaise(acc) === toPaise(row.debitINR)) { matchedIds = picked; break; }
          if (toPaise(acc) > toPaise(row.debitINR)) break;
        }
      }
      if (matchedIds.length > 0) {
        const nextStatus: BankStatementRow['matchStatus'] = canAutoApprove ? 'RECONCILED' : 'SUGGESTED';
        return {
          ...row,
          matchStatus: nextStatus,
          matchedTargetType: 'SUPPLIER_PAYMENT',
          matchedTargetIds: matchedIds,
          locked: canAutoApprove,
          ...(canAutoApprove ? { reconciledBy: `Auto (${input.actorName})`, reconciledAt: nowIst, auditNote: `Matched ${matchedIds.length} supplier bill(s)` } : {})
        };
      }
    }

    if (row.category === 'BANK_CHARGE' || row.category === 'BANK_INTEREST') {
      return { ...row, matchStatus: 'SUGGESTED', matchedTargetType: row.category };
    }

    return row;
  });

  return {
    updatedRows,
    matchedPosPaymentIds,
    autoPostedJournals,
    inLearningMode: learning.inLearningMode
  };
}

export function buildBankChargeOrInterestJournal(
  row: BankStatementRow,
  accountCode: AccountCode,
  label: string,
  actorName: string
): JournalEntry {
  const isCharge = row.debitINR > 0;
  const amount = isCharge ? row.debitINR : row.creditINR;
  const lines: JournalEntry['lines'] = isCharge
    ? [
        { accountCode, accountName: label, accountType: 'EXPENSE', debit: amount, credit: 0 },
        { accountCode: '1010', accountName: 'Bank & UPI Accounts', accountType: 'ASSET', debit: 0, credit: amount }
      ]
    : [
        { accountCode: '1010', accountName: 'Bank & UPI Accounts', accountType: 'ASSET', debit: amount, credit: 0 },
        { accountCode, accountName: label, accountType: 'REVENUE', debit: 0, credit: amount }
      ];

  return {
    id: `${row.id}_bjv`,
    voucherNumber: `RF-BNK-${row.id.slice(-6).toUpperCase()}`,
    date: row.date,
    sourceType: 'MANUAL_JOURNAL',
    sourceId: row.id,
    narration: `${label}: ${row.narration}`,
    lines,
    totalDebit: amount,
    totalCredit: amount,
    createdBy: actorName
  };
}

export function approveAndLockBankRow(input: {
  row: BankStatementRow;
  targetType?: BankStatementRow['matchedTargetType'];
  targetIds?: string[];
  auditNote: string;
  actorName: string;
}):
  | { ok: true; lockedRow: BankStatementRow; journalEntry?: JournalEntry }
  | { ok: false; error: string } {
  if (input.row.locked) {
    return { ok: false, error: 'This bank row is already reconciled and locked.' };
  }
  const finalTarget = input.targetType ?? input.row.matchedTargetType ?? 'MANUAL_ALLOCATION';
  const lockedRow: BankStatementRow = {
    ...input.row,
    matchStatus: 'RECONCILED',
    matchedTargetType: finalTarget,
    matchedTargetIds: input.targetIds ?? input.row.matchedTargetIds ?? [],
    locked: true,
    reconciledBy: input.actorName,
    reconciledAt: getIstDateTimeIso(),
    auditNote: input.auditNote.trim() || `Confirmed ${finalTarget}`
  };

  let journalEntry: JournalEntry | undefined;
  if (finalTarget === 'BANK_CHARGE') {
    journalEntry = buildBankChargeOrInterestJournal(lockedRow, '5100', 'Bank Charges', input.actorName);
  } else if (finalTarget === 'BANK_INTEREST') {
    journalEntry = buildBankChargeOrInterestJournal(lockedRow, '4000', 'Bank Interest Earned', input.actorName);
  } else if (finalTarget === 'POS_CARD_GROUP' && (lockedRow.impliedChargeINR ?? 0) > 0) {
    journalEntry = buildBankChargeOrInterestJournal(
      { ...lockedRow, debitINR: lockedRow.impliedChargeINR!, creditINR: 0 },
      '5100',
      'Card Settlement MDR Charges',
      input.actorName
    );
  }

  return { ok: true, lockedRow, journalEntry };
}
