import React from 'react';
import { ArrowRight, Search, UserCheck, UserPlus } from 'lucide-react';
import type { AppLanguage, Retailer } from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { VoiceSearchButton } from './VoiceSearchButton';

interface Props {
  lang: AppLanguage;
  onQuickCreateRetailer?: (retailer: Retailer) => void;
  showNewCustomer: boolean;
  setShowNewCustomer: React.Dispatch<React.SetStateAction<boolean>>;
  newCustName: string;
  setNewCustName: (v: string) => void;
  newCustPhone: string;
  setNewCustPhone: (v: string) => void;
  newCustError: string | null;
  setNewCustError: (v: string | null) => void;
  handleQuickCreateCustomer: () => void;
  useWalkIn: boolean;
  setUseWalkIn: (v: boolean) => void;
  walkInName: string;
  setWalkInName: (v: string) => void;
  walkInPhone: string;
  setWalkInPhone: (v: string) => void;
  recentCustomers: Retailer[];
  selectedRetailerId: string;
  setSelectedRetailerId: (v: string) => void;
  customerSearch: string;
  setCustomerSearch: (v: string) => void;
  filteredCustomers: Retailer[];
  setStep: (s: 1 | 2 | 3 | 4) => void;
  onNotify: (msg: string) => void;
}

export const StepBillingCustomerStep: React.FC<Props> = ({
  lang,
  onQuickCreateRetailer,
  showNewCustomer,
  setShowNewCustomer,
  newCustName,
  setNewCustName,
  newCustPhone,
  setNewCustPhone,
  newCustError,
  setNewCustError,
  handleQuickCreateCustomer,
  useWalkIn,
  setUseWalkIn,
  walkInName,
  setWalkInName,
  walkInPhone,
  setWalkInPhone,
  recentCustomers,
  selectedRetailerId,
  setSelectedRetailerId,
  customerSearch,
  setCustomerSearch,
  filteredCustomers,
  setStep,
  onNotify
}) => (
        <div data-testid="step-billing-step-1" className="rounded-2xl bg-white p-4 shadow-sm space-y-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'hi' ? '1. ग्राहक चुनें' : lang === 'hinglish' ? '1. Party चुनें' : '1. Pick Customer'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Choose a recent party, walk-in cash customer, or tap + New (name &amp; phone only).
              </p>
            </div>
            {onQuickCreateRetailer && (
              <button
                type="button"
                data-testid="step-new-customer-btn"
                onClick={() => { setShowNewCustomer((v) => !v); setNewCustError(null); }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <UserPlus className="h-4 w-4" /> {showNewCustomer ? 'Cancel' : '+ New'}
              </button>
            )}
          </div>

          {/* Inline "+ New" Customer Form (Name & Phone only) */}
          {showNewCustomer && onQuickCreateRetailer && (
            <div data-testid="step-inline-new-customer-form" className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-2.5">
              <p className="font-bold text-indigo-950">New Customer (Name &amp; Phone Only)</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  data-testid="step-new-customer-name"
                  type="text"
                  aria-label="Step New Customer Name"
                  value={newCustName}
                  onChange={(e) => { setNewCustName(e.target.value); setNewCustError(null); }}
                  placeholder="Customer / Shop Name *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                />
                <input
                  data-testid="step-new-customer-phone"
                  type="tel"
                  aria-label="Step New Customer Phone"
                  value={newCustPhone}
                  onChange={(e) => { setNewCustPhone(e.target.value); setNewCustError(null); }}
                  placeholder="10-Digit Mobile *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                />
              </div>
              {newCustError && <p className="font-semibold text-rose-600">{newCustError}</p>}
              <button
                type="button"
                data-testid="step-save-new-customer-btn"
                onClick={handleQuickCreateCustomer}
                className="min-h-[44px] w-full rounded-xl bg-indigo-600 py-2.5 font-bold text-white hover:bg-indigo-700"
              >
                Save Customer &amp; Pick Items →
              </button>
            </div>
          )}

          {/* Walk-In Cash Party Quick Card */}
          <button
            type="button"
            data-testid="step-walkin-card"
            onClick={() => {
              setUseWalkIn(true);
              setStep(2);
            }}
            className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
              useWalkIn ? 'border-emerald-500 bg-emerald-50/70' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <UserCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">Walk-in / Cash Party</p>
                <p className="text-[11px] text-slate-500">Fast counter sale without saving a full party account</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-emerald-700" />
          </button>

          {useWalkIn && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                aria-label="Walk-in Name Optional"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                placeholder="Walk-in Name (optional)"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="tel"
                aria-label="Walk-in Phone Optional"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                placeholder="WhatsApp Mobile (optional)"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          )}

          {/* Recent Customers Chips */}
          {recentCustomers.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent Customers</p>
              <div className="flex flex-wrap gap-1.5">
                {recentCustomers.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`step-recent-cust-${r.id}`}
                    onClick={() => {
                      setUseWalkIn(false);
                      setSelectedRetailerId(r.id);
                      setStep(2);
                    }}
                    className={`inline-flex flex-wrap items-center gap-1 rounded-xl border px-3 py-2 text-left text-xs font-bold leading-snug transition ${
                      !useWalkIn && selectedRetailerId === r.id
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {r.name}
                    {(r.defaultDiscountPercent ?? 0) > 0 && (
                      <span className="ml-1 text-[10px] opacity-80">({r.defaultDiscountPercent}% off)</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer Search Box */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="step-customer-search"
                  data-testid="step-customer-search-input"
                  type="text"
                  aria-label="Search customer"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer by name, phone, or city..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3"
                />
              </div>
              <VoiceSearchButton
                lang={lang}
                testId="step-customer-voice-btn"
                ariaLabel="Voice search customer"
                onResult={setCustomerSearch}
                onError={onNotify}
              />
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {filteredCustomers.map((r) => {
                const customRateCount = Object.keys(r.customPrices ?? {}).length;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setUseWalkIn(false);
                      setSelectedRetailerId(r.id);
                      setStep(2);
                    }}
                    className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      !useWalkIn && selectedRetailerId === r.id
                        ? 'border-indigo-600 bg-indigo-50'
                        : 'border-slate-100 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">{r.name}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        Ph: {r.phone} • Due: {formatINR(r.outstandingBalance)}
                        {customRateCount > 0 ? ` • ${customRateCount} saved rate(s)` : ''}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
);
