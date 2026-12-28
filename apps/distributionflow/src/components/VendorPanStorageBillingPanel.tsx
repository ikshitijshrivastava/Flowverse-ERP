import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Calculator, Cloud, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AppLanguage,
  TenantOrganisation,
  VendorFacilityAllocationKey
} from '../types/domain';
import {
  buildVendorFacilityAllocation,
  calculateVendorTenantBillingBreakdown,
  estimateB2bSparkFreeTierUsage,
  evaluateCompanyCreationForPanOrGstin,
  evaluateTenantCloudSpaceAndOps,
  summarizeCompaniesByPanOrGstin,
  VENDOR_FACILITY_ADDON_CATALOG
} from '../lib/b2bSparkAndVendorQuotaEngine';
import { vText } from '../lib/vendorUpgradeEngine';
import { formatINR } from '../lib/indianFormat';

interface Props {
  tenants: TenantOrganisation[];
  lang: AppLanguage;
  onUpdateTenant: (tenantId: string, patch: Partial<TenantOrganisation>, reason: string) => void;
  onNotify: (msg: string) => void;
}

const PLAN_DEFAULT_MONTHLY_INR: Record<string, number> = {
  TRIAL: 0,
  STARTER: 999,
  GROWTH: 2499,
  ENTERPRISE: 4999
};

export const VendorPanStorageBillingPanel: React.FC<Props> = ({
  tenants,
  lang,
  onUpdateTenant,
  onNotify
}) => {
  const [selectedTenantId, setSelectedTenantId] = useState<string>(tenants[0]?.tenantId ?? '');
  const [panInput, setPanInput] = useState<string>(tenants[0]?.panNumber || '');
  const [maxCompaniesInput, setMaxCompaniesInput] = useState<number>(tenants[0]?.maxCompaniesPerPanOrGstin ?? 1);
  const [storageMbInput, setStorageMbInput] = useState<number>(tenants[0]?.allocatedCloudStorageMb ?? 100);
  const [dailyOpsInput, setDailyOpsInput] = useState<number>(tenants[0]?.allocatedDailyCloudOps ?? 5000);
  const [facilityKey, setFacilityKey] = useState<VendorFacilityAllocationKey>('CLOUD_STORAGE_100MB');
  const [facilityQty, setFacilityQty] = useState<number>(1);
  const [facilityCustomRate, setFacilityCustomRate] = useState<string>('');
  const [facilityReason, setFacilityReason] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [checkCandidateGstin, setCheckCandidateGstin] = useState('');

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.tenantId === selectedTenantId) ?? tenants[0] ?? null,
    [tenants, selectedTenantId]
  );

  useEffect(() => {
    if (!selectedTenant) return;
    setPanInput(selectedTenant.panNumber || '');
    setMaxCompaniesInput(selectedTenant.maxCompaniesPerPanOrGstin ?? 1);
    setStorageMbInput(selectedTenant.allocatedCloudStorageMb ?? 100);
    setDailyOpsInput(selectedTenant.allocatedDailyCloudOps ?? 5000);
  }, [selectedTenant?.tenantId]);

  const panSummaries = useMemo(() => summarizeCompaniesByPanOrGstin(tenants, 1), [tenants]);
  const cloudStatuses = useMemo(() => tenants.map((t) => evaluateTenantCloudSpaceAndOps(t)), [tenants]);
  const sparkScenarios = useMemo(
    () => [
      estimateB2bSparkFreeTierUsage({ scenarioName: '3 Distributors × 5 Retailers', distributorsCount: 3, retailersCount: 5 }),
      estimateB2bSparkFreeTierUsage({ scenarioName: '10 Distributors × 50 Retailers', distributorsCount: 10, retailersCount: 50 }),
      estimateB2bSparkFreeTierUsage({ scenarioName: '10 Distributors × 100 Retailers', distributorsCount: 10, retailersCount: 100 })
    ],
    []
  );

  const candidateCheck = useMemo(
    () =>
      checkCandidateGstin.trim()
        ? evaluateCompanyCreationForPanOrGstin({
            existingTenants: tenants,
            candidateGstin: checkCandidateGstin.trim().length === 15 ? checkCandidateGstin.trim() : undefined,
            candidatePan: checkCandidateGstin.trim().length === 10 ? checkCandidateGstin.trim() : undefined
          })
        : null,
    [tenants, checkCandidateGstin]
  );

  const billingPreview = useMemo(() => {
    if (!selectedTenant) return null;
    const baseMonthly =
      selectedTenant.lockedMonthlyPriceINR ?? PLAN_DEFAULT_MONTHLY_INR[selectedTenant.planId] ?? 999;
    return calculateVendorTenantBillingBreakdown({
      tenant: selectedTenant,
      billingCycle,
      baseMonthlyPlanPriceINR: baseMonthly
    });
  }, [selectedTenant, billingCycle]);

  const handleSaveQuotas = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    onUpdateTenant(
      selectedTenant.tenantId,
      {
        panNumber: panInput.trim().toUpperCase() || selectedTenant.panNumber,
        maxCompaniesPerPanOrGstin: Math.max(1, Number(maxCompaniesInput) || 1),
        allocatedCloudStorageMb: Math.max(25, Number(storageMbInput) || 100),
        allocatedDailyCloudOps: Math.max(1000, Number(dailyOpsInput) || 5000)
      },
      'Updated PAN company cap & cloud storage/operations allocation'
    );
    onNotify(
      vText(
        lang,
        `Updated PAN company limit & cloud space allocation for ${selectedTenant.companyName}.`,
        `${selectedTenant.companyName} के लिए PAN कंपनी सीमा और क्लाउड स्पेस अपडेट हो गया।`
      )
    );
  };

  const handleAddFacility = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    const alloc = buildVendorFacilityAllocation({
      facilityKey,
      quantity: facilityQty,
      customUnitRateINR: facilityCustomRate.trim() !== '' ? Number(facilityCustomRate) : undefined,
      reason: facilityReason || 'Vendor additional facility allocation'
    });
    const nextList = [...(selectedTenant.additionalFacilityAllocations ?? []), alloc];
    onUpdateTenant(
      selectedTenant.tenantId,
      { additionalFacilityAllocations: nextList },
      `Allocated ${alloc.label} (×${alloc.quantity})`
    );
    setFacilityReason('');
    setFacilityCustomRate('');
    onNotify(
      vText(
        lang,
        `Added ${alloc.label} (×${alloc.quantity}) to ${selectedTenant.companyName}.`,
        `${selectedTenant.companyName} में ${alloc.label} (×${alloc.quantity}) जोड़ा गया।`
      )
    );
  };

  const handleRemoveFacility = (allocId: string) => {
    if (!selectedTenant) return;
    const nextList = (selectedTenant.additionalFacilityAllocations ?? []).filter((a) => a.id !== allocId);
    onUpdateTenant(
      selectedTenant.tenantId,
      { additionalFacilityAllocations: nextList },
      `Removed additional facility allocation ${allocId}`
    );
    onNotify(
      vText(
        lang,
        `Removed facility add-on from ${selectedTenant.companyName}.`,
        `${selectedTenant.companyName} से अतिरिक्त सुविधा हटाई गई।`
      )
    );
  };

  return (
    <div data-testid="vendor-pan-storage-billing-panel" className="space-y-4 text-xs">
      <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Building2 className="h-4 w-4 text-indigo-700" />
            <span>
              {vText(
                lang,
                `Company Creation Count by PAN / GSTIN (${panSummaries.length} Entities)`,
                `PAN / GSTIN के अनुसार कंपनी गणना व सीमा (${panSummaries.length} संस्थाएँ)`
              )}
            </span>
          </h4>
          <input
            type="text"
            data-testid="vendor-pan-check-input"
            value={checkCandidateGstin}
            onChange={(e) => setCheckCandidateGstin(e.target.value.toUpperCase())}
            placeholder={vText(lang, 'Check PAN (10) or GSTIN (15)...', 'PAN (10) या GSTIN (15) जाँचें...')}
            className="min-h-[40px] rounded-xl border border-slate-300 px-3 font-mono uppercase"
          />
        </div>

        {candidateCheck && (
          <div
            data-testid="vendor-pan-check-result"
            className={`rounded-xl border px-3 py-2 font-bold ${
              candidateCheck.allowed
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            {candidateCheck.reason}
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {panSummaries.map((row) => (
            <div
              key={row.panKey}
              data-testid={`vendor-pan-row-${row.panKey}`}
              className={`rounded-xl border p-3 space-y-1 ${
                row.isOverLimit ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-black text-slate-900">{row.panKey}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${row.isOverLimit ? 'bg-rose-200 text-rose-950' : 'bg-emerald-100 text-emerald-900'}`}>
                  {vText(
                    lang,
                    `${row.companyCount} / ${row.maxAllowedCompanies} Companies`,
                    `${row.companyCount} / ${row.maxAllowedCompanies} कंपनियाँ`
                  )}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-700">{row.companyNames.join(', ')}</p>
              <p className="text-[10px] text-slate-500">
                {vText(
                  lang,
                  `GSTINs: ${row.gstins.length > 0 ? row.gstins.join(', ') : 'None'} • Cloud Space: ${row.totalUsedStorageMb} / ${row.totalAllocatedStorageMb} MB`,
                  `GSTIN: ${row.gstins.length > 0 ? row.gstins.join(', ') : 'नहीं'} • क्लाउड स्पेस: ${row.totalUsedStorageMb} / ${row.totalAllocatedStorageMb} MB`
                )}
              </p>
            </div>
          ))}
        </div>
      </div>

      {selectedTenant && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <Cloud className="h-4 w-4 text-cyan-700" />
                <span>{vText(lang, 'Cloud Space, Ops & PAN Limit Control', 'क्लाउड स्पेस, ऑपरेशन्स और PAN सीमा')}</span>
              </h4>
              <select
                data-testid="vendor-quota-tenant-select"
                value={selectedTenant.tenantId}
                onChange={(e) => {
                  const next = tenants.find((t) => t.tenantId === e.target.value);
                  setSelectedTenantId(e.target.value);
                  if (next) {
                    setPanInput(next.panNumber || '');
                    setMaxCompaniesInput(next.maxCompaniesPerPanOrGstin ?? 1);
                    setStorageMbInput(next.allocatedCloudStorageMb ?? 100);
                    setDailyOpsInput(next.allocatedDailyCloudOps ?? 5000);
                  }
                }}
                className="min-h-[40px] rounded-xl border border-slate-300 px-3 font-bold"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>{`${t.companyName} (${t.planId})`}</option>
                ))}
              </select>
            </div>

            {(() => {
              const st = cloudStatuses.find((s) => s.tenantId === selectedTenant.tenantId);
              if (!st) return null;
              return (
                <div className="rounded-xl border border-cyan-200 bg-cyan-50/50 p-3 space-y-1">
                  <div className="flex justify-between font-extrabold text-cyan-950">
                    <span>
                      {vText(
                        lang,
                        `Cloud Storage Used: ${st.usedStorageMb} / ${st.allocatedStorageMb} MB (${st.storagePercent}%)`,
                        `क्लाउड स्टोरेज उपयोग: ${st.usedStorageMb} / ${st.allocatedStorageMb} MB (${st.storagePercent}%)`
                      )}
                    </span>
                    <span>{st.status}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-cyan-900">
                    {vText(
                      lang,
                      `PAN Key: ${st.panKey} • Daily Cloud Ops Limit: ${st.allocatedDailyOps.toLocaleString('en-IN')}/day`,
                      `PAN कुंजी: ${st.panKey} • दैनिक क्लाउड ऑपरेशन्स सीमा: ${st.allocatedDailyOps.toLocaleString('en-IN')}/दिन`
                    )}
                  </p>
                </div>
              );
            })()}

            <form onSubmit={handleSaveQuotas} className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{vText(lang, 'Explicit PAN (Optional)', 'अलग PAN (वैकल्पिक)')}</span>
                <input type="text" value={panInput} onChange={(e) => setPanInput(e.target.value.toUpperCase())} placeholder="ABCDE1234F" className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono uppercase" />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{vText(lang, 'Max Companies / PAN', 'प्रति PAN अधिकतम कंपनियाँ')}</span>
                <input type="number" min={1} max={25} data-testid="vendor-max-companies-input" value={maxCompaniesInput} onChange={(e) => setMaxCompaniesInput(Number(e.target.value) || 1)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-bold" />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{vText(lang, 'Base Cloud Space (MB)', 'मूल क्लाउड स्पेस (MB)')}</span>
                <input type="number" min={25} step={25} data-testid="vendor-storage-mb-input" value={storageMbInput} onChange={(e) => setStorageMbInput(Number(e.target.value) || 100)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-bold" />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">{vText(lang, 'Daily Cloud Ops Limit', 'दैनिक क्लाउड ऑपरेशन्स सीमा')}</span>
                <input type="number" min={1000} step={1000} value={dailyOpsInput} onChange={(e) => setDailyOpsInput(Number(e.target.value) || 5000)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-bold" />
              </label>
              <button type="submit" data-testid="vendor-save-quota-btn" className="sm:col-span-2 min-h-[44px] rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white">
                <ShieldCheck className="mr-1 inline h-4 w-4" />
                <span>{vText(lang, 'Save PAN Cap & Cloud Allocation', 'PAN सीमा और क्लाउड कोटा सेव करें')}</span>
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <Calculator className="h-4 w-4 text-emerald-700" />
                <span>{vText(lang, 'Plan + Additional Facility Billing', 'प्लान + अतिरिक्त सुविधा बिलिंग')}</span>
              </h4>
              <div className="flex gap-1">
                {(['MONTHLY', 'YEARLY'] as const).map((cyc) => (
                  <button
                    key={cyc}
                    type="button"
                    onClick={() => setBillingCycle(cyc)}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-extrabold ${
                      billingCycle === cyc ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {cyc === 'MONTHLY' ? vText(lang, 'MONTHLY', 'मासिक') : vText(lang, 'YEARLY', 'वार्षिक')}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddFacility} className="grid gap-2 sm:grid-cols-3">
              <select
                data-testid="vendor-facility-select"
                value={facilityKey}
                onChange={(e) => setFacilityKey(e.target.value as VendorFacilityAllocationKey)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-2.5 font-bold sm:col-span-2"
              >
                {(Object.keys(VENDOR_FACILITY_ADDON_CATALOG) as VendorFacilityAllocationKey[]).map((k) => (
                  <option key={k} value={k}>
                    {`${vText(lang, VENDOR_FACILITY_ADDON_CATALOG[k].labelEn, VENDOR_FACILITY_ADDON_CATALOG[k].labelHi)} (${formatINR(VENDOR_FACILITY_ADDON_CATALOG[k].defaultMonthlyRateINR)})`}
                  </option>
                ))}
              </select>
              <input type="number" min={1} max={50} data-testid="vendor-facility-qty" value={facilityQty} onChange={(e) => setFacilityQty(Math.max(1, Number(e.target.value) || 1))} className="min-h-[40px] rounded-xl border border-slate-300 px-3 font-bold" />
              <input type="number" min={0} value={facilityCustomRate} onChange={(e) => setFacilityCustomRate(e.target.value)} placeholder={vText(lang, 'Custom ₹/month (optional)', 'कस्टम ₹/माह (वैकल्पिक)')} className="min-h-[40px] rounded-xl border border-slate-300 px-3" />
              <input type="text" value={facilityReason} onChange={(e) => setFacilityReason(e.target.value)} placeholder={vText(lang, 'Allocation note...', 'सुविधा नोट...')} className="min-h-[40px] rounded-xl border border-slate-300 px-3" />
              <button type="submit" data-testid="vendor-add-facility-btn" className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-emerald-700 px-3 font-extrabold text-white">
                <Plus className="h-4 w-4" />
                <span>{vText(lang, 'Allocate', 'आवंटित करें')}</span>
              </button>
            </form>

            {(selectedTenant.additionalFacilityAllocations ?? []).length > 0 && (
              <div className="space-y-1.5">
                {(selectedTenant.additionalFacilityAllocations ?? []).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                    <span>{`${a.label} × ${a.quantity} (${formatINR(a.unitMonthlyRateINR)})`}</span>
                    <button type="button" onClick={() => handleRemoveFacility(a.id)} className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {billingPreview && (
              <div data-testid="vendor-hybrid-billing-summary" className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 space-y-1">
                {billingPreview.lines.map((ln, idx) => (
                  <div key={idx} className="flex justify-between text-[11px] font-semibold text-slate-800">
                    <span>{ln.label}</span>
                    <span>{formatINR(ln.lineTotalINR)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-emerald-200 pt-1 text-[11px] font-bold text-slate-700">
                  <span>{vText(lang, 'GST (18%)', 'GST (18%)')}</span>
                  <span>{formatINR(billingPreview.gstAmountINR)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-emerald-950">
                  <span>{vText(lang, `Total Payable (${billingPreview.billingCycle})`, `कुल देय राशि (${billingPreview.billingCycle === 'YEARLY' ? 'वार्षिक' : 'मासिक'})`)}</span>
                  <span>{formatINR(billingPreview.grandTotalINR)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <h4 className="text-sm font-extrabold text-slate-900">
          {vText(
            lang,
            'Firebase Spark Free-Tier Capacity Estimates (50K Reads/d • 20K Writes/d • 1 GiB Storage)',
            'Firebase Spark मुफ़्त क्षमता अनुमान (50,000 रीड/दिन • 20,000 राइट/दिन • 1 GiB स्टोरेज)'
          )}
        </h4>
        <div className="grid gap-2 sm:grid-cols-3">
          {sparkScenarios.map((sc) => (
            <div key={sc.scenarioName} className={`rounded-xl border p-3 space-y-1 ${sc.fitsFirebaseSparkFree ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-300 bg-amber-50/60'}`}>
              <p className="font-extrabold text-slate-900">{sc.scenarioName}</p>
              <p className="text-[11px] font-semibold text-slate-700">
                {vText(
                  lang,
                  `Reads/d: ${sc.estimatedDailyReads.toLocaleString('en-IN')} (${sc.readsPercentOfSparkFree}%)`,
                  `रीड/दिन: ${sc.estimatedDailyReads.toLocaleString('en-IN')} (${sc.readsPercentOfSparkFree}%)`
                )}
              </p>
              <p className="text-[11px] font-semibold text-slate-700">
                {vText(
                  lang,
                  `Writes/d: ${sc.estimatedDailyWrites.toLocaleString('en-IN')} (${sc.writesPercentOfSparkFree}%)`,
                  `राइट/दिन: ${sc.estimatedDailyWrites.toLocaleString('en-IN')} (${sc.writesPercentOfSparkFree}%)`
                )}
              </p>
              <p className="text-[11px] font-semibold text-slate-700">
                {vText(
                  lang,
                  `Storage: ${sc.estimatedStorageMiB} MiB (${sc.storagePercentOfSparkFree}%)`,
                  `स्टोरेज: ${sc.estimatedStorageMiB} MiB (${sc.storagePercentOfSparkFree}%)`
                )}
              </p>
              <p className="text-[10px] font-bold text-slate-600">
                {sc.fitsFirebaseSparkFree
                  ? vText(lang, 'FITS SPARK FREE', 'मुफ़्त Spark में फ़िट')
                  : vText(lang, 'NEEDS QUOTA CARE', 'कोटा निगरानी ज़रूरी')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
