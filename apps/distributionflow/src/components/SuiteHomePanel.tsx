import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, ExternalLink, Lock, Send, Sparkles } from 'lucide-react';
import { AppLanguage, HostedSiteId, SaasFeatureFlag, SuiteProductId, TenantOrganisation } from '../types/domain';
import { PRODUCT_CATALOGUE } from '../lib/productCatalogue';
import { resolveProductCardStatuses } from '../lib/entitlementsEngine';
import { getCurrentSiteId, getSiteUrlForProduct } from '../lib/siteConfig';
import { FvAppBrandLockup, FvAppIcon, FvAppWordmark, FvLogoPrefix } from './FvLogoPrefix';

interface Props {
  lang: AppLanguage;
  companyName: string;
  currentTenantOrg: TenantOrganisation | null;
  activeProduct: SuiteProductId;
  currentSiteId?: HostedSiteId;
  onSelectProduct: (productId: SuiteProductId) => void;
  onAskVendorToEnable: (feature: SaasFeatureFlag, moduleTitle: string) => Promise<void> | void;
}

export const SuiteHomePanel: React.FC<Props> = ({
  lang,
  companyName,
  currentTenantOrg,
  activeProduct,
  currentSiteId,
  onSelectProduct,
  onAskVendorToEnable
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [requestedProducts, setRequestedProducts] = useState<Record<string, boolean>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const resolvedSiteId = currentSiteId ?? getCurrentSiteId();

  const statuses = resolveProductCardStatuses(currentTenantOrg);
  const statusMap = new Map(statuses.map((s) => [s.productId, s]));

  const handleRequestEnable = async (productId: SuiteProductId, masterSwitch: SaasFeatureFlag, title: string) => {
    setSendingId(productId);
    try {
      await onAskVendorToEnable(masterSwitch, title);
      setRequestedProducts((prev) => ({ ...prev, [productId]: true }));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div data-testid="suite-home-panel" className="mx-auto max-w-4xl space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-extrabold text-blue-700">
          <Sparkles className="h-3.5 w-3.5" />
          {isHi ? 'एक ही कोर • मल्टी-प्रोडक्ट Suite' : 'Shared Core • Multi-Product Suite'}
        </span>
        <h1 className="mt-2 text-lg font-extrabold text-slate-900 sm:text-xl">
          {isHi ? `${companyName} — अपना प्रोडक्ट चुनें` : `${companyName} — Choose Your Product`}
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          {isHi
            ? 'दोनों वेबसाइटें एक ही Firebase डेटा साझा करती हैं, पर हर साइट पर लॉगिन और ऑफ़लाइन कैश अलग रहता है।'
            : 'Both websites share one Firebase database (Items, Customers, Stock, GST & Accounting). Sign-in sessions and offline data stay separate per site.'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PRODUCT_CATALOGUE.map((prod) => {
          const st = statusMap.get(prod.id)!;
          const isLocked = st.state === 'LOCKED';
          const isCurrent = activeProduct === prod.id && !isLocked;
          const siteUrl = getSiteUrlForProduct(prod.id);
          const externalLabel =
            prod.id === 'RETAILFLOW'
              ? isHi ? 'RetailFlow वेबसाइट में खोलें (Open in RetailFlow)' : 'Open in RetailFlow'
              : isHi ? 'DistributionFlow वेबसाइट में खोलें (Open in DistributionFlow)' : 'Open in DistributionFlow';
          const isSameSite =
            (resolvedSiteId === 'retailflow' && prod.id === 'RETAILFLOW') ||
            (resolvedSiteId === 'distributionflow' && prod.id === 'DISTRIBUTIONFLOW');

          const badgeLabel =
            st.state === 'ACTIVE'
              ? isHi ? 'सक्रिय (Active)' : 'Active'
              : st.state === 'TRIAL'
                ? isHi ? `Trial (${st.daysLeft ?? 0} दिन बाकी)` : `Trial (${st.daysLeft ?? 0}d left)`
                : st.state === 'BETA'
                  ? 'Beta'
                  : isHi ? 'बंद है (Locked)' : 'Locked';

          const badgeCls =
            st.state === 'ACTIVE'
              ? 'bg-blue-100 text-blue-900'
              : st.state === 'TRIAL'
                ? 'bg-violet-100 text-violet-900'
                : st.state === 'BETA'
                  ? 'bg-purple-100 text-purple-900'
                  : 'bg-amber-100 text-amber-900';

          return (
            <div
              key={prod.id}
              data-testid={`suite-product-card-${prod.id}`}
              className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-4 sm:p-5 shadow-sm transition ${
                isCurrent ? 'border-blue-600 ring-2 ring-blue-100' : isLocked ? 'border-slate-200 opacity-95' : prod.borderColor
              }`}
            >
              <div
                onClick={!isLocked ? () => onSelectProduct(prod.id) : undefined}
                className={`space-y-3 ${!isLocked ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`inline-flex items-center gap-1.5 rounded-2xl border px-2.5 py-2 ${prod.badgeBg} ${prod.borderColor}`}>
                    <FvLogoPrefix size={28} />
                    <span className="font-black text-slate-400">›</span>
                    <FvAppIcon appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} size={28} />
                  </div>
                  <span
                    data-testid={`suite-product-status-${prod.id}`}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${badgeCls}`}
                  >
                    {st.state === 'TRIAL' && <Clock className="h-3 w-3" />}
                    {isLocked && <Lock className="h-3 w-3" />}
                    <span>{badgeLabel}</span>
                  </span>
                </div>

                <div>
                  <h2 className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                    <FvAppBrandLockup appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} iconSize={20} fontSize={17} />
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {isHi ? prod.taglineHinglish : prod.taglineEn}
                  </p>
                </div>

                <p className="text-[11px] font-bold text-slate-500">
                  {isHi
                    ? `${st.enabledModuleCount} / ${st.totalModuleCount} मॉड्यूल चालू`
                    : `${st.enabledModuleCount} of ${st.totalModuleCount} modules enabled`}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                {isLocked ? (
                  requestedProducts[prod.id] ? (
                    <div
                      data-testid={`suite-product-requested-${prod.id}`}
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{isHi ? 'अनुरोध Vendor Console में भेज दिया गया' : 'Request sent to Vendor Console'}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid={`suite-product-ask-vendor-${prod.id}`}
                      disabled={sendingId === prod.id}
                      onClick={() => void handleRequestEnable(prod.id, prod.masterSwitch, prod.nameEn)}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {sendingId === prod.id
                          ? isHi ? 'भेज रहे हैं...' : 'Sending...'
                          : isHi ? 'Vendor से चालू करवाएँ (Ask vendor to enable)' : 'Ask vendor to enable'}
                      </span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid={`suite-product-open-${prod.id}`}
                      onClick={() => onSelectProduct(prod.id)}
                      className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-white shadow-sm ${
                        prod.id === 'RETAILFLOW' ? 'bg-slate-900 hover:bg-slate-800' : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      <FvLogoPrefix size={17} />
                      <span className="opacity-75 font-black">›</span>
                      <FvAppIcon appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} size={17} />
                      <span>{isHi ? 'खोलें' : 'Open'}</span>
                      <FvAppWordmark appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} onButton={true} fontSize={14} />
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <a
                      href={siteUrl}
                      target={isSameSite ? undefined : '_blank'}
                      rel={isSameSite ? undefined : 'noopener noreferrer'}
                      data-testid={`suite-product-site-link-${prod.id}`}
                      className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <FvLogoPrefix size={15} />
                      <span className="text-slate-400 font-black">›</span>
                      <FvAppIcon appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} size={15} />
                      <ExternalLink className="h-3.5 w-3.5 text-slate-600" />
                      <FvAppWordmark appId={prod.id === 'RETAILFLOW' ? 'retail' : 'distribution'} fontSize={12} />
                    </a>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
