import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Banknote,
  IndianRupee,
  PackagePlus,
  Smartphone,
  Wallet
} from 'lucide-react';
import type {
  AppLanguage,
  InventoryBatch,
  ProductSKU,
  RetailBill,
  UserProfile
} from '../../types/domain';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateIso } from '../../lib/istDate';
import { countUnsyncedRetailRecords, loadRetailLocalState } from '../../lib/retailOfflineStore';
import { buildKiranaDemoKhataCustomers } from '../../lib/retailKiranaDemoData';

export type OwnerTodayDestination =
  | 'REPORTS'
  | 'DAY_CLOSE'
  | 'PAYMENTS'
  | 'STOCK_CONTROL'
  | 'SAFETY_BACKUP'
  | 'COUNTER';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  outletId: string;
  products: ProductSKU[];
  batches: InventoryBatch[];
  billsOverride?: RetailBill[];
  pendingDuesOverrideINR?: number;
  onJumpToView: (view: OwnerTodayDestination) => void;
}

export const RetailOwnerTodayHome: React.FC<Props> = ({
  user,
  lang,
  outletId,
  products,
  batches,
  billsOverride,
  pendingDuesOverrideINR,
  onJumpToView
}) => {
  const todayIso = getIstDateIso();
  const localState = useMemo(
    () => loadRetailLocalState(user.tenantId, outletId, user.displayName),
    [user.tenantId, outletId, user.displayName]
  );
  const bills = billsOverride ?? localState.bills;
  const unsynced = useMemo(() => countUnsyncedRetailRecords(localState), [localState]);

  const metrics = useMemo(() => {
    const todayActive = bills.filter((b) => b.billDate === todayIso && b.status !== 'VOIDED');
    const salesINR = todayActive.reduce((s, b) => s + b.grandTotal, 0);
    const cashINR = todayActive
      .filter((b) => b.paymentMode === 'CASH')
      .reduce((s, b) => s + b.grandTotal, 0);
    const upiINR = todayActive
      .filter((b) => b.paymentMode === 'UPI')
      .reduce((s, b) => s + b.grandTotal, 0);

    const stockBySku = new Map<string, number>();
    for (const bt of batches) {
      stockBySku.set(bt.skuId, (stockBySku.get(bt.skuId) ?? 0) + Math.max(0, bt.qtyAvailable));
    }
    const lowStockCount = products.filter((p) => {
      const qty = stockBySku.get(p.id) ?? 0;
      return qty <= (p.reorderLevel || 5);
    }).length;

    let computedKhataDues = 0;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawPay = window.localStorage.getItem(`distflow_retail_payments_v53_${user.tenantId}`);
        if (rawPay) {
          const parsed = JSON.parse(rawPay) as { khataAccounts?: Array<{ currentBalanceINR?: number }> };
          if (Array.isArray(parsed.khataAccounts)) {
            computedKhataDues = parsed.khataAccounts.reduce((s, k) => s + Math.max(0, Number(k.currentBalanceINR) || 0), 0);
          }
        }
      }
    } catch { /* ignore */ }
    if (computedKhataDues === 0 && user.tenantId === 'demo-kirana-annapurna') {
      computedKhataDues = buildKiranaDemoKhataCustomers().reduce((s, k) => s + k.currentBalanceINR, 0);
    }

    const duesINR =
      typeof pendingDuesOverrideINR === 'number'
        ? pendingDuesOverrideINR
        : computedKhataDues;

    const exceptionsCount = bills.filter((b) => Boolean(b.exceptionOverride)).length;
    const toFixCount = unsynced.totalUnsynced + exceptionsCount + localState.missedSales.length;

    return {
      billsCount: todayActive.length,
      salesINR,
      cashINR,
      upiINR,
      lowStockCount,
      duesINR,
      toFixCount
    };
  }, [bills, todayIso, batches, products, pendingDuesOverrideINR, unsynced.totalUnsynced, localState.missedSales.length, user.tenantId]);

  const cards: Array<{
    id: string;
    titleEn: string;
    titleHinglish: string;
    value: string;
    hintEn: string;
    hintHinglish: string;
    target: OwnerTodayDestination;
    icon: React.ReactNode;
    tone: string;
  }> = [
    {
      id: 'sales',
      titleEn: 'Sales',
      titleHinglish: 'आज की बिक्री',
      value: formatINR(metrics.salesINR),
      hintEn: `${metrics.billsCount} bill(s) today • Tap for report`,
      hintHinglish: `आज ${metrics.billsCount} bill • रिपोर्ट देखें`,
      target: 'REPORTS',
      icon: <IndianRupee className="h-5 w-5 text-emerald-700" />,
      tone: 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100'
    },
    {
      id: 'cash',
      titleEn: 'Cash',
      titleHinglish: 'दराज कैश (Cash)',
      value: formatINR(metrics.cashINR),
      hintEn: 'Tap to count drawer & close day',
      hintHinglish: 'कैश गिनने व Day Close के लिए दबाएँ',
      target: 'DAY_CLOSE',
      icon: <Banknote className="h-5 w-5 text-teal-700" />,
      tone: 'border-teal-300 bg-teal-50/70 hover:bg-teal-100'
    },
    {
      id: 'upi',
      titleEn: 'UPI',
      titleHinglish: 'UPI कलेक्शन',
      value: formatINR(metrics.upiINR),
      hintEn: 'Tap for UPI QR & payment split',
      hintHinglish: 'UPI QR और पेमेंट देखने के लिए दबाएँ',
      target: 'PAYMENTS',
      icon: <Smartphone className="h-5 w-5 text-indigo-700" />,
      tone: 'border-indigo-300 bg-indigo-50/70 hover:bg-indigo-100'
    },
    {
      id: 'reorder',
      titleEn: 'What to order',
      titleHinglish: 'क्या मँगवाना है',
      value: `${metrics.lowStockCount} ${rText(lang, 'item(s)', 'आइटम')}`,
      hintEn: 'Low stock • Tap for supplier PO',
      hintHinglish: 'कम स्टॉक • सप्लायर ऑर्डर भेजें',
      target: 'STOCK_CONTROL',
      icon: <PackagePlus className="h-5 w-5 text-sky-700" />,
      tone: 'border-sky-300 bg-sky-50/70 hover:bg-sky-100'
    },
    {
      id: 'dues',
      titleEn: 'What is due',
      titleHinglish: 'क्या बकाया है',
      value: formatINR(metrics.duesINR),
      hintEn: 'Customer credit • Tap to remind',
      hintHinglish: 'ग्राहक उधार • रिमाइंडर भेजें',
      target: 'PAYMENTS',
      icon: <Wallet className="h-5 w-5 text-amber-700" />,
      tone: 'border-amber-300 bg-amber-50/70 hover:bg-amber-100'
    },
    {
      id: 'tofix',
      titleEn: 'What needs fixing',
      titleHinglish: 'क्या ठीक करना है',
      value: `${metrics.toFixCount} ${rText(lang, 'item(s)', 'बाकी')}`,
      hintEn: 'Unsynced bills, alerts & audit',
      hintHinglish: 'अनसिंक्ड बिल, अलर्ट व ऑडिट जाँचें',
      target: 'SAFETY_BACKUP',
      icon: <AlertTriangle className="h-5 w-5 text-rose-700" />,
      tone: 'border-rose-300 bg-rose-50/70 hover:bg-rose-100'
    }
  ];

  return (
    <section
      data-testid="retail-owner-today-home"
      className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-800">
            {rText(lang, `Owner Today Home • ${todayIso}`, `मालिक का Today होम • ${todayIso}`)}
          </p>
          <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
            {rText(lang, 'Tap any card to check or act right away', 'किसी भी कार्ड पर टैप करके तुरंत काम करें')}
          </h2>
        </div>
        <button
          type="button"
          data-testid="owner-today-open-counter-btn"
          onClick={() => onJumpToView('COUNTER')}
          className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
        >
          {rText(lang, '+ New Bill', '+ नया Bill')}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            data-testid={`owner-today-card-${c.id}`}
            onClick={() => onJumpToView(c.target)}
            className={`flex min-h-[96px] flex-col items-start justify-between rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${c.tone}`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-slate-900">
                {rText(lang, c.titleEn, c.titleHinglish)}
              </span>
              {c.icon}
            </div>
            <p className="mt-1 text-lg font-black text-slate-950">{c.value}</p>
            <p className="text-[11px] font-semibold text-slate-700 leading-snug">
              {rText(lang, c.hintEn, c.hintHinglish)}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
};
