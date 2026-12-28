import React, { useMemo, useState } from 'react';
import { Layers, Link2, Search, Store, Truck } from 'lucide-react';
import { AppLanguage, SuiteProductId } from '../types/domain';
import {
  getDependentModules,
  getSuiteSwitchLabel,
  PRODUCT_CATALOGUE
} from '../lib/productCatalogue';
import { getCatalogueSummaryStats } from '../lib/vendorSuiteEngine';
import { vText } from '../lib/vendorUpgradeEngine';

interface Props {
  lang: AppLanguage;
}

export const VendorSuiteCataloguePanel: React.FC<Props> = ({ lang }) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState<'ALL' | SuiteProductId>('ALL');

  const stats = useMemo(() => getCatalogueSummaryStats(), []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PRODUCT_CATALOGUE.filter((p) => productFilter === 'ALL' || p.id === productFilter).map((prod) => ({
      ...prod,
      modules: prod.modules.filter((m) => {
        if (!q) return true;
        const hay = `${m.id} ${m.labelEn} ${m.labelHinglish} ${m.descriptionEn} ${m.features.map((f) => `${f.labelEn} ${f.labelHinglish}`).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
    }));
  }, [search, productFilter]);

  return (
    <div data-testid="vendor-suite-catalogue-panel" className="space-y-4">
      <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-indigo-600 shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, 'Suite Product Catalogue (Source of Truth)', 'Suite प्रोडक्ट कैटलॉग (सभी प्रोडक्ट व मॉड्यूल)')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {vText(
                  lang,
                  `${stats.productCount} Products • ${stats.moduleCount} Modules • ${stats.featureCount} Sub-Features with live dependency rules`,
                  `${stats.productCount} प्रोडक्ट • ${stats.moduleCount} मॉड्यूल • ${stats.featureCount} फीचर और उनकी निर्भरता (dependencies)`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ['ALL', vText(lang, 'All Products', 'सभी प्रोडक्ट')],
              ['DISTRIBUTIONFLOW', 'DistributionFlow (20)'],
              ['RETAILFLOW', 'RetailFlow (13)']
            ] as const).map(([pid, lbl]) => (
              <button
                key={pid}
                type="button"
                data-testid={`catalogue-filter-${pid}`}
                onClick={() => setProductFilter(pid)}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                  productFilter === pid
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            data-testid="catalogue-search-input"
            aria-label="Search product catalogue"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={vText(lang, 'Search module, feature, or switch key...', 'मॉड्यूल, फीचर या स्विच खोजें...')}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-3 text-base focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {filteredProducts.map((prod) => {
        const PIcon = prod.icon === 'Store' ? Store : Truck;
        return (
          <div
            key={prod.id}
            data-testid={`catalogue-product-${prod.id}`}
            className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${prod.badgeBg} ${prod.badgeText}`}>
                  <PIcon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {isHi ? prod.nameHinglish : prod.nameEn}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {isHi ? prod.taglineHinglish : prod.taglineEn}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-[11px] font-bold text-slate-700">
                {prod.masterSwitch} • {prod.modules.length} {vText(lang, 'modules', 'मॉड्यूल')}
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {prod.modules.map((mod) => {
                const dependents = getDependentModules(mod.id);
                return (
                  <div
                    key={mod.id}
                    data-testid={`catalogue-module-${mod.id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-slate-900">
                          {isHi ? mod.labelHinglish : mod.labelEn}
                        </p>
                        <p className="font-mono text-[10px] text-slate-500">{mod.id}</p>
                      </div>
                      <span
                        className="h-3 w-3 shrink-0 rounded-full mt-1"
                        style={{ backgroundColor: mod.accentColor }}
                        title={mod.accentColor}
                      />
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-600">
                      {isHi ? mod.descriptionHinglish : mod.descriptionEn}
                    </p>

                    <div className="flex flex-wrap gap-1">
                      {mod.features.map((feat) => (
                        <span
                          key={feat.id}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-700"
                        >
                          {isHi ? feat.labelHinglish : feat.labelEn}
                        </span>
                      ))}
                    </div>

                    {(mod.prerequisites.length > 0 || dependents.length > 0) && (
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 px-2.5 py-1.5 text-[10px] text-indigo-950 space-y-0.5">
                        {mod.prerequisites.length > 0 && (
                          <p className="flex items-center gap-1">
                            <Link2 className="h-3 w-3 shrink-0 text-indigo-600" />
                            <span>
                              <strong>{vText(lang, 'Requires:', 'ज़रूरी:')}</strong>{' '}
                              {mod.prerequisites.map((p) => getSuiteSwitchLabel(p, lang)).join(', ')}
                            </span>
                          </p>
                        )}
                        {dependents.length > 0 && (
                          <p className="text-slate-600">
                            <strong>{vText(lang, 'Required by:', 'इस पर निर्भर:')}</strong>{' '}
                            {dependents.slice(0, 4).map((d) => getSuiteSwitchLabel(d, lang)).join(', ')}
                            {dependents.length > 4 ? ` +${dependents.length - 4}` : ''}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
