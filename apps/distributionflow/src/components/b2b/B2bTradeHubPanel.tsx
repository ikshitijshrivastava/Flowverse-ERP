import React, { Suspense, lazy, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  FileText,
  FlaskConical,
  Link2,
  Package,
  RefreshCw,
  ShoppingBag,
  Tag,
  Truck,
  Users
} from 'lucide-react';
import type {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  InventoryBatch,
  ProductSKU,
  Retailer,
  SalesOrder,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';

const B2bConnectionsHub = lazy(() => import('./B2bConnectionsHub').then((m) => ({ default: m.B2bConnectionsHub })));
const DistributorTradeCatalogPanel = lazy(() => import('./DistributorTradeCatalogPanel').then((m) => ({ default: m.DistributorTradeCatalogPanel })));
const DistributorB2bOrdersPanel = lazy(() => import('./DistributorB2bOrdersPanel').then((m) => ({ default: m.DistributorB2bOrdersPanel })));
const B2bInvoicingReconciliationPanel = lazy(() => import('./B2bInvoicingReconciliationPanel').then((m) => ({ default: m.B2bInvoicingReconciliationPanel })));
const B2bClaimsAndBiPanel = lazy(() => import('./B2bClaimsAndBiPanel').then((m) => ({ default: m.B2bClaimsAndBiPanel })));
const B2bDemoNetworkSandboxPanel = lazy(() => import('./B2bDemoNetworkSandboxPanel').then((m) => ({ default: m.B2bDemoNetworkSandboxPanel })));
const RetailerBuyFromDistributorPanel = lazy(() => import('./RetailerBuyFromDistributorPanel').then((m) => ({ default: m.RetailerBuyFromDistributorPanel })));

export type B2bHubSectionId = 'CONNECTIONS' | 'CATALOG' | 'ORDERS' | 'FINANCE' | 'CLAIMS_BI' | 'DEMO_NET';

interface Props {
  role: 'DISTRIBUTOR' | 'RETAILER';
  user: UserProfile;
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  retailers?: Retailer[];
  salesOrders?: readonly SalesOrder[];
  lang: AppLanguage;
  initialSection?: B2bHubSectionId;
  onQuickCreateRetailer?: (retailer: Retailer) => void;
  onNotify: (msg: string) => void;
}

export const B2bTradeHubPanel: React.FC<Props> = ({
  role,
  user,
  companySettings,
  branches,
  products,
  batches,
  retailers = [],
  salesOrders = [],
  lang,
  initialSection = 'CONNECTIONS',
  onQuickCreateRetailer,
  onNotify
}) => {
  const [activeSection, setActiveSection] = useState<B2bHubSectionId>(initialSection);
  const [retailerQuickSubView, setRetailerQuickSubView] = useState<'BROWSE' | 'MY_ORDERS' | 'FINANCE' | 'CLAIMS_BI' | 'DEMO_NET'>('BROWSE');
  const [retailerNavTick, setRetailerNavTick] = useState(0);
  const jumpRetailerCatalog = (sub: 'BROWSE' | 'MY_ORDERS') => {
    setRetailerQuickSubView(sub);
    setRetailerNavTick((n) => n + 1);
    setActiveSection('CATALOG');
  };
  const demoMode = user.tenantId.includes('demo');

  const navItems: Array<{
    id: B2bHubSectionId;
    labelEn: string;
    labelHi: string;
    descEn: string;
    descHi: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = role === 'DISTRIBUTOR'
    ? [
        { id: 'CONNECTIONS', labelEn: 'Retailers, KYC & History', labelHi: 'रिटेलर, KYC और इतिहास', descEn: 'Invites, Inbox, KYC docs & audit log', descHi: 'आमंत्रण, इनबॉक्स, KYC और लॉग', Icon: Link2 },
        { id: 'CATALOG', labelEn: 'Catalogue, Prices & Schemes (Pic/PDF/Excel)', labelHi: 'सामान, रेट और ऑफ़र (फ़ोटो/PDF/Excel)', descEn: 'Upload Pic/PDF/Excel, add/delete items', descHi: 'फ़ोटो/PDF/Excel अपलोड, रेट और ऑफ़र', Icon: Package },
        { id: 'ORDERS', labelEn: 'New Orders, Stock & Dispatch', labelHi: 'नए ऑर्डर, स्टॉक और डिस्पैच', descEn: 'Approve, allocate stock, challan & POD', descHi: 'मंज़ूरी, स्टॉक, चालान और माल मिलने की पुष्टि', Icon: Boxes },
        { id: 'FINANCE', labelEn: 'Payments, Bills & Outstanding', labelHi: 'भुगतान और बकाया (GST बिल)', descEn: 'GST PDF bills, receipts & dual ledger', descHi: 'GST PDF बिल, रसीद और बही-खाता', Icon: FileText },
        { id: 'CLAIMS_BI', labelEn: 'Damage/Shortage Claims & Route Batches', labelHi: 'खराब या कम आए माल की शिकायत', descEn: 'Damage claims, credit notes & BI', descHi: 'शिकायत, क्रेडिट नोट और रूट बैच', Icon: AlertTriangle },
        { id: 'DEMO_NET', labelEn: 'B2B Demo Sandbox (3D×5R)', labelHi: 'B2B डेमो सैंडबॉक्स', descEn: 'Safe practice network', descHi: 'अभ्यास नेटवर्क', Icon: FlaskConical }
      ]
    : [
        { id: 'CONNECTIONS', labelEn: 'Distributors, KYC & History', labelHi: 'डिस्ट्रीब्यूटर, KYC और इतिहास', descEn: 'Invites, Inbox, KYC docs & audit log', descHi: 'आमंत्रण, इनबॉक्स, KYC और लॉग', Icon: Link2 },
        { id: 'CATALOG', labelEn: 'Buy & Compare Prices (Multi-Cart)', labelHi: 'खरीदें और बेहतर रेट देखें', descEn: 'Compare rates, files & order together', descHi: 'रेट तुलना, कैटलॉग फ़ाइल और एक साथ ऑर्डर', Icon: ShoppingBag },
        { id: 'FINANCE', labelEn: 'Supplier Bills & Payments', labelHi: 'सप्लायर के बिल और भुगतान', descEn: 'Confirm received goods, pay & reconcile', descHi: 'मिले हुए माल की पुष्टि, भुगतान और मिलान', Icon: FileText },
        { id: 'CLAIMS_BI', labelEn: 'Damage or Shortage Complaints', labelHi: 'खराब या कम आए माल की शिकायत', descEn: 'Raise damage/shortage claims', descHi: 'खराब या कम माल की शिकायत दर्ज करें', Icon: AlertTriangle },
        { id: 'DEMO_NET', labelEn: 'B2B Demo Sandbox', labelHi: 'B2B डेमो सैंडबॉक्स', descEn: 'Safe practice network', descHi: 'अभ्यास नेटवर्क', Icon: FlaskConical }
      ];

  return (
    <div data-testid="b2b-trade-hub-panel" data-b2b-hub-role={role} className="flex w-full min-w-0 max-w-full flex-col gap-4 lg:flex-row">
      <aside data-testid="b2b-hub-left-card" className="w-full shrink-0 rounded-2xl border-2 border-cyan-300 bg-white p-3.5 shadow-sm lg:w-64">
        <div className="mb-3 rounded-xl border-l-4 border-l-cyan-600 bg-cyan-50 px-3 py-2">
          <p className="text-[11px] font-black uppercase tracking-wide text-cyan-950">
            {role === 'DISTRIBUTOR'
              ? b2bText(lang, 'B2B Marketplace (Distributor)', 'B2B मार्केटप्लेस (डिस्ट्रीब्यूटर)')
              : b2bText(lang, 'B2B Marketplace (Retailer)', 'B2B मार्केटप्लेस (रिटेलर)')}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-cyan-800">
            {b2bText(lang, 'Connections, KYC, History & Commercial Trade', 'कनेक्शन, KYC, इतिहास और व्यापार')}
          </p>
        </div>

        <nav className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
          {navItems.map(({ id, labelEn, labelHi, descEn, descHi, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`b2b-hub-nav-${id}`}
                onClick={() => {
                  if (role === 'RETAILER' && id === 'CATALOG') setRetailerQuickSubView('BROWSE');
                  setActiveSection(id);
                }}
                className={`flex min-h-[48px] w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-cyan-700 bg-cyan-700 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-cyan-50'
                }`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-cyan-700'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold leading-tight break-words">{b2bText(lang, labelEn, labelHi)}</p>
                  <p className={`mt-0.5 text-[10px] leading-tight break-words ${active ? 'text-cyan-100' : 'text-slate-500'}`}>
                    {b2bText(lang, descEn, descHi)}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0 max-w-full flex-1 space-y-4">
        {role === 'DISTRIBUTOR' ? (
          <div data-testid="b2b-distributor-zero-training-bar" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <button type="button" data-testid="b2b-dist-quick-new-orders" onClick={() => setActiveSection('ORDERS')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50/80 px-3 py-2 text-left hover:bg-indigo-100">
              <span className="flex items-center gap-1 text-xs font-black text-indigo-950"><Boxes className="h-3.5 w-3.5 text-indigo-700 shrink-0" />नए ऑर्डर</span>
              <span className="text-[10px] font-bold text-indigo-800">New Orders</span>
            </button>
            <button type="button" data-testid="b2b-dist-quick-catalog" onClick={() => setActiveSection('CATALOG')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-50/80 px-3 py-2 text-left hover:bg-emerald-100">
              <span className="flex items-center gap-1 text-xs font-black text-emerald-950"><Tag className="h-3.5 w-3.5 text-emerald-700 shrink-0" />कैटलॉग और ऑफ़र</span>
              <span className="text-[10px] font-bold text-emerald-800">Catalogue & Offers</span>
            </button>
            <button type="button" data-testid="b2b-dist-quick-dispatch" onClick={() => setActiveSection('ORDERS')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-amber-200 bg-amber-50/80 px-3 py-2 text-left hover:bg-amber-100">
              <span className="flex items-center gap-1 text-xs font-black text-amber-950"><Truck className="h-3.5 w-3.5 text-amber-700 shrink-0" />स्टॉक और डिस्पैच</span>
              <span className="text-[10px] font-bold text-amber-800">Stock & Dispatch</span>
            </button>
            <button type="button" data-testid="b2b-dist-quick-payments" onClick={() => setActiveSection('FINANCE')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-left hover:bg-slate-100">
              <span className="flex items-center gap-1 text-xs font-black text-slate-950"><FileText className="h-3.5 w-3.5 text-slate-700 shrink-0" />भुगतान और बकाया</span>
              <span className="text-[10px] font-bold text-slate-700">Payments & Dues</span>
            </button>
            <button type="button" data-testid="b2b-dist-quick-retailers" onClick={() => setActiveSection('CONNECTIONS')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-cyan-200 bg-cyan-50/80 px-3 py-2 text-left hover:bg-cyan-100">
              <span className="flex items-center gap-1 text-xs font-black text-cyan-950"><Users className="h-3.5 w-3.5 text-cyan-700 shrink-0" />रिटेलर</span>
              <span className="text-[10px] font-bold text-cyan-800">Retailers</span>
            </button>
          </div>
        ) : (
          <div data-testid="b2b-retailer-zero-training-bar" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <button type="button" data-testid="b2b-ret-quick-buy" onClick={() => jumpRetailerCatalog('BROWSE')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-50/80 px-3 py-2 text-left hover:bg-emerald-100">
              <span className="flex items-center gap-1 text-xs font-black text-emerald-950"><ShoppingBag className="h-3.5 w-3.5 text-emerald-700 shrink-0" />खरीदें</span>
              <span className="text-[10px] font-bold text-emerald-800">Buy from Distributor</span>
            </button>
            <button type="button" data-testid="b2b-ret-quick-compare" onClick={() => jumpRetailerCatalog('BROWSE')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-cyan-200 bg-cyan-50/80 px-3 py-2 text-left hover:bg-cyan-100">
              <span className="flex items-center gap-1 text-xs font-black text-cyan-950"><Tag className="h-3.5 w-3.5 text-cyan-700 shrink-0" />बेहतर रेट देखें</span>
              <span className="text-[10px] font-bold text-cyan-800">Compare Prices</span>
            </button>
            <button type="button" data-testid="b2b-ret-quick-track" onClick={() => jumpRetailerCatalog('MY_ORDERS')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50/80 px-3 py-2 text-left hover:bg-indigo-100">
              <span className="flex items-center gap-1 text-xs font-black text-indigo-950"><Truck className="h-3.5 w-3.5 text-indigo-700 shrink-0" />ऑर्डर ट्रैक करें</span>
              <span className="text-[10px] font-bold text-indigo-800">Track Orders</span>
            </button>
            <button type="button" data-testid="b2b-ret-quick-bills" onClick={() => setActiveSection('FINANCE')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-left hover:bg-slate-100">
              <span className="flex items-center gap-1 text-xs font-black text-slate-950"><FileText className="h-3.5 w-3.5 text-slate-700 shrink-0" />बिल और भुगतान</span>
              <span className="text-[10px] font-bold text-slate-700">Bills & Payments</span>
            </button>
            <button type="button" data-testid="b2b-ret-quick-repeat" onClick={() => jumpRetailerCatalog('MY_ORDERS')} className="flex min-h-[58px] flex-col items-start justify-center rounded-2xl border-2 border-amber-200 bg-amber-50/80 px-3 py-2 text-left hover:bg-amber-100">
              <span className="flex items-center gap-1 text-xs font-black text-amber-950"><RefreshCw className="h-3.5 w-3.5 text-amber-700 shrink-0" />फिर से ऑर्डर करें</span>
              <span className="text-[10px] font-bold text-amber-800">Repeat Order</span>
            </button>
          </div>
        )}

        <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs font-semibold text-slate-500">{b2bText(lang, 'Loading B2B module...', 'B2B मॉड्यूल खुल रहा है...')}</div>}>
          {activeSection === 'CONNECTIONS' && (
            <B2bConnectionsHub
              role={role}
              user={user}
              businessName={companySettings.legalName}
              businessGstin={companySettings.gstin}
              businessCity={companySettings.city}
              businessPhone={companySettings.phone}
              lang={lang}
              demoMode={demoMode}
              onRegisterApprovedRetailer={
                role === 'DISTRIBUTOR' && onQuickCreateRetailer
                  ? (newRet) => {
                      const dup = retailers.some((r) => r.id === newRet.id || (r.gstin && newRet.gstin && r.gstin === newRet.gstin));
                      if (!dup) onQuickCreateRetailer(newRet);
                    }
                  : undefined
              }
              onNotify={onNotify}
            />
          )}

          {activeSection === 'CATALOG' && role === 'DISTRIBUTOR' && (
            <DistributorTradeCatalogPanel
              user={user}
              businessName={companySettings.legalName}
              lang={lang}
              demoMode={demoMode}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'CATALOG' && role === 'RETAILER' && (
            <RetailerBuyFromDistributorPanel
              key={`ret-buy-${retailerQuickSubView}-${retailerNavTick}`}
              user={user}
              lang={lang}
              demoMode={demoMode}
              initialSubView={retailerQuickSubView}
              onOpenConnections={() => setActiveSection('CONNECTIONS')}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'ORDERS' && role === 'DISTRIBUTOR' && (
            <DistributorB2bOrdersPanel
              user={user}
              lang={lang}
              branches={branches}
              products={products}
              batches={batches}
              salesOrders={salesOrders}
              demoMode={demoMode}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'FINANCE' && (
            <B2bInvoicingReconciliationPanel
              role={role}
              user={user}
              lang={lang}
              businessGstin={companySettings.gstin}
              stateCode={companySettings.stateCode}
              demoMode={demoMode}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'CLAIMS_BI' && (
            <B2bClaimsAndBiPanel
              role={role}
              user={user}
              lang={lang}
              demoMode={demoMode}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'DEMO_NET' && (
            <B2bDemoNetworkSandboxPanel lang={lang} onNotify={onNotify} />
          )}
        </Suspense>
      </div>
    </div>
  );
};
