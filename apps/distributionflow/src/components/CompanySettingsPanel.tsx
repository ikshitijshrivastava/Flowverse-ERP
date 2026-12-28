import React, { useEffect, useState } from 'react';
import { Building2, Calendar, Plus, Save, CheckCircle2, X } from 'lucide-react';
import { AppLanguage, CompanySettings, TaxSchemeMode, UserProfile } from '../types/domain';
import { INDIAN_STATE_CODES } from '../lib/indianFormat';
import { validateCompanySettings } from '../lib/teamCompanyEngine';
import { hasPermission } from '../lib/rbac';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  settings: CompanySettings;
  onSaveSettings: (next: CompanySettings) => void;
  onNotify: (msg: string) => void;
}

export const CompanySettingsPanel: React.FC<Props> = ({
  user, lang = 'en', settings, onSaveSettings, onNotify
}) => {
  const [form, setForm] = useState<CompanySettings>(settings);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedFlag, setSavedFlag] = useState(false);
  const [newHolidayDate, setNewHolidayDate] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  if (!hasPermission(user, 'manage_company_settings')) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-rose-600 shadow-sm">
        Access Denied: Company Profile &amp; GST Settings require <strong>Owner / Admin</strong> or <strong>Accountant</strong> role.
      </div>
    );
  }

  const update = (key: keyof CompanySettings, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSavedFlag(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: CompanySettings = {
      ...form,
      gstin: form.gstin.trim().toUpperCase(),
      ifscCode: form.ifscCode.trim().toUpperCase(),
      invoicePrefix: form.invoicePrefix.trim()
    };
    const check = validateCompanySettings(cleaned);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors([]);
    onSaveSettings(cleaned);
    setSavedFlag(true);
    onNotify('Company Profile & GST Settings saved. All printed Tax Invoices will reflect these details.');
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="font-semibold text-slate-900">Company Profile &amp; Indian GST Settings</h2>
            <p className="text-xs text-slate-500">
              Printed automatically on all GST Tax Invoices, Credit Notes, and TallyPrime XML headers.
            </p>
          </div>
        </div>
        {savedFlag && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>

      {errors.length > 0 && (
        <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 space-y-1">
          {errors.map((e, i) => <p key={i}>• {e}</p>)}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 text-xs">
        <div>
          <label className="mb-1 block font-medium text-slate-700">Legal Company Name *</label>
          <input
            required
            value={form.legalName}
            onChange={(e) => update('legalName', e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">15-Digit GSTIN</label>
          <input
            value={form.gstin}
            onChange={(e) => update('gstin', e.target.value)}
            placeholder="e.g., 29AABCU9603R1ZM"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono uppercase"
          />
        </div>
        <div className="md:col-span-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
          <p className="font-bold text-amber-950">GST Tax Scheme &amp; Bill of Supply Mode</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([
              ['REGULAR_GST', 'Regular GST', 'Full Tax Invoice (CGST/SGST/IGST)'],
              ['COMPOSITION', 'Composition Scheme', 'Bill of Supply (0% GST charged)'],
              ['UNREGISTERED', 'Unregistered Seller', 'Bill of Supply (No GSTIN needed)']
            ] as Array<[TaxSchemeMode, string, string]>).map(([mode, title, desc]) => {
              const active = (form.taxScheme ?? 'REGULAR_GST') === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  data-testid={`company-tax-scheme-${mode}`}
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      taxScheme: mode,
                      defaultBillOfSupply: mode !== 'REGULAR_GST' ? true : prev.defaultBillOfSupply
                    }));
                    setSavedFlag(false);
                  }}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-bold">{title}</p>
                  <p className={`mt-0.5 text-[10px] ${active ? 'text-indigo-100' : 'text-slate-500'}`}>{desc}</p>
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 font-semibold text-amber-950">
            <input
              type="checkbox"
              checked={Boolean(form.defaultBillOfSupply || (form.taxScheme && form.taxScheme !== 'REGULAR_GST'))}
              disabled={Boolean(form.taxScheme && form.taxScheme !== 'REGULAR_GST')}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, defaultBillOfSupply: e.target.checked }));
                setSavedFlag(false);
              }}
            />
            Default new sales to Bill of Supply (0% GST)
          </label>
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Home State (for CGST+SGST vs IGST) *</label>
          <select
            value={form.stateCode}
            onChange={(e) => update('stateCode', e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          >
            {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
              <option key={code} value={code}>{code} - {name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">GST Invoice Number Prefix *</label>
          <input
            required
            value={form.invoicePrefix}
            onChange={(e) => update('invoicePrefix', e.target.value)}
            placeholder="e.g., SD/26-27/"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block font-medium text-slate-700">Registered Business Address</label>
          <input
            value={form.address}
            onChange={(e) => update('address', e.target.value)}
            placeholder="Plot / Street / Industrial Area"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">City &amp; Pincode</label>
          <div className="grid grid-cols-2 gap-2">
            <input value={form.city} onChange={(e) => update('city', e.target.value)} placeholder="City" className="rounded-xl border border-slate-200 px-3 py-2.5" />
            <input value={form.pincode} onChange={(e) => update('pincode', e.target.value)} placeholder="Pincode" className="rounded-xl border border-slate-200 px-3 py-2.5" />
          </div>
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Billing Phone &amp; Email</label>
          <div className="grid grid-cols-2 gap-2">
            <input value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="Phone" className="rounded-xl border border-slate-200 px-3 py-2.5" />
            <input value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="Email" className="rounded-xl border border-slate-200 px-3 py-2.5" />
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Bank &amp; UPI Payment Details (Printed on Tax Invoices)</h3>
        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <input value={form.bankName} onChange={(e) => update('bankName', e.target.value)} placeholder="Bank Name (e.g., HDFC Bank)" className="rounded-xl border border-slate-200 px-3 py-2.5" />
          <input value={form.accountNumber} onChange={(e) => update('accountNumber', e.target.value)} placeholder="Bank Account Number" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
          <input value={form.ifscCode} onChange={(e) => update('ifscCode', e.target.value)} placeholder="IFSC Code" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono uppercase" />
          <input value={form.upiId} onChange={(e) => update('upiId', e.target.value)} placeholder="Business UPI ID (e.g., business@hdfcbank)" className="rounded-xl border border-slate-200 px-3 py-2.5 font-mono" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Invoice Terms &amp; Conditions</label>
          <textarea
            rows={2}
            value={form.termsAndConditions}
            onChange={(e) => update('termsAndConditions', e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {lang === 'hinglish' || lang === 'hi'
            ? 'Field Force (FOS) ग्राहक डेटा सुरक्षा'
            : 'Field Force (FOS) Customer Data Privacy'}
        </h3>
        <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs">
          <input
            type="checkbox"
            data-testid="settings-fos-see-all-toggle"
            checked={Boolean(form.fosCanSeeAllCustomers)}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, fosCanSeeAllCustomers: e.target.checked }));
              setSavedFlag(false);
            }}
            className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600"
          />
          <span className="space-y-0.5">
            <span className="block font-bold text-slate-900">
              {lang === 'hinglish' || lang === 'hi'
                ? 'FOS सभी customers देख सकते हैं (FOS can see all customers)'
                : 'FOS can see all customers'}
            </span>
            <span className="block text-[11px] text-slate-600">
              {lang === 'hinglish' || lang === 'hi'
                ? 'बंद (डिफ़ॉल्ट) रहने पर हर FOS सिर्फ़ अपने assigned customers या beats के bills, payments और visits ही देख सकता है।'
                : 'When OFF (default), each Sales Rep can read only invoices, payments, visits and shops for their own assigned retailers or beats.'}
            </span>
          </span>
        </label>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2.5" data-testid="settings-holidays-section">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-indigo-600" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {lang === 'hinglish' || lang === 'hi'
              ? 'कंपनी की छुट्टियाँ (Target Pace से बाहर)'
              : 'Company Holidays (Excluded from Target Pace)'}
          </h3>
        </div>
        <p className="text-[11px] text-slate-500">
          {lang === 'hinglish' || lang === 'hi'
            ? 'रविवार अपने आप बाहर रहते हैं। नीचे त्योहार या बंद दुकान की तारीख़ जोड़ें ताकि Target Pace सही Working Days पर गिना जाए।'
            : 'Sundays are excluded automatically. Add festival or closed-shop dates below so Target vs Achievement pace uses real working days.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            data-testid="settings-holiday-date-input"
            aria-label="Add company holiday date"
            value={newHolidayDate}
            onChange={(e) => setNewHolidayDate(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base"
          />
          <button
            type="button"
            data-testid="settings-add-holiday-btn"
            onClick={() => {
              const clean = newHolidayDate.trim().slice(0, 10);
              if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return;
              setForm((prev) => {
                const nextHolidays = Array.from(new Set([...(prev.holidays ?? []), clean])).sort();
                return { ...prev, holidays: nextHolidays };
              });
              setNewHolidayDate('');
              setSavedFlag(false);
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'hinglish' || lang === 'hi' ? 'छुट्टी जोड़ें' : 'Add Holiday'}</span>
          </button>
        </div>
        {(form.holidays ?? []).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(form.holidays ?? []).map((dt) => (
              <span
                key={dt}
                data-testid={`settings-holiday-chip-${dt}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-900"
              >
                <span>{dt}</span>
                <button
                  type="button"
                  data-testid={`settings-remove-holiday-${dt}`}
                  aria-label={`Remove holiday ${dt}`}
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      holidays: (prev.holidays ?? []).filter((h) => h !== dt)
                    }));
                    setSavedFlag(false);
                  }}
                  className="rounded-full p-0.5 hover:bg-indigo-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        <Save className="h-4 w-4" /> Save Company &amp; GST Settings
      </button>
    </form>
  );
};
