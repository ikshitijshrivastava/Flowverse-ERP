import React from 'react';
import { tUi } from '../lib/uiTextDictionary';
import type { AppLanguage, PlatformCommercialConfig } from '../types/domain';
import { APP_VERSION_INFO, DEFAULT_WHATS_NEW } from '../lib/appVersion';
import { NumericInput } from './NumericInput';

interface Props {
  lang?: AppLanguage;
  cfgForm: PlatformCommercialConfig;
  setCfgForm: React.Dispatch<React.SetStateAction<PlatformCommercialConfig>>;
  handleSaveConfig: (e: React.FormEvent) => void;
}

export const VendorPlatformSettingsForm: React.FC<Props> = ({
  lang = 'en',
  cfgForm,
  setCfgForm,
  handleSaveConfig
}) => (
        <form onSubmit={handleSaveConfig} className="rounded-2xl bg-white p-6 shadow-sm space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Global Commercial Controls &amp; Payment Collection Details</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_saas_brand_name_2f79')}</label>
              <input
                value={cfgForm.platformBrandName}
                onChange={(e) => setCfgForm({ ...cfgForm, platformBrandName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_owner_upi_id_shown_to_customers_fo_7e4c')}</label>
              <input
                value={cfgForm.ownerUpiId}
                onChange={(e) => setCfgForm({ ...cfgForm, ownerUpiId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_owner_whatsapp_support_mobile_288e')}</label>
              <input
                value={cfgForm.ownerSupportPhone}
                onChange={(e) => setCfgForm({ ...cfgForm, ownerSupportPhone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_owner_support_email_30e2')}</label>
              <input
                value={cfgForm.ownerSupportEmail}
                onChange={(e) => setCfgForm({ ...cfgForm, ownerSupportEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_default_free_trial_duration_days_432f')}</label>
              <NumericInput
                min={1}
                max={90}
                value={cfgForm.defaultTrialDays}
                onChange={(v) => setCfgForm({ ...cfgForm, defaultTrialDays: v })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
              />
            </div>
            <div className="flex flex-col justify-center gap-2 pt-2">
              <label className="flex items-center gap-2 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={cfgForm.allowPublicSignups}
                  onChange={(e) => setCfgForm({ ...cfgForm, allowPublicSignups: e.target.checked })}
                />
                {tUi(lang, 'ui_allow_public_self_service_company__4ec9')}
              </label>
              <label className="flex items-center gap-2 font-semibold text-rose-700">
                <input
                  type="checkbox"
                  checked={cfgForm.maintenanceMode}
                  onChange={(e) => setCfgForm({ ...cfgForm, maintenanceMode: e.target.checked })}
                />
                {tUi(lang, 'ui_enable_global_maintenance_notice_0e7b')}
              </label>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_parent_company_legal_name_on_sac_9_8069')}</label>
              <input
                value={cfgForm.vendorLegalName ?? ''}
                onChange={(e) => setCfgForm({ ...cfgForm, vendorLegalName: e.target.value })}
                placeholder="e.g. FlowSoftwares Technologies"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_vendor_gstin_15_char_3c03')}</label>
                <input
                  value={cfgForm.vendorGstin ?? ''}
                  onChange={(e) => setCfgForm({ ...cfgForm, vendorGstin: e.target.value.toUpperCase() })}
                  placeholder="29AABCF1234R1Z5"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_state_code_be12')}</label>
                <input
                  value={cfgForm.vendorStateCode ?? '29'}
                  onChange={(e) => setCfgForm({ ...cfgForm, vendorStateCode: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_vendor_registered_address_140a')}</label>
              <input
                value={cfgForm.vendorAddress ?? ''}
                onChange={(e) => setCfgForm({ ...cfgForm, vendorAddress: e.target.value })}
                placeholder="City, State - Pincode"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_vendor_bank_account_neft_imps_deta_8e5b')}</label>
              <input
                value={cfgForm.vendorBankDetails ?? ''}
                onChange={(e) => setCfgForm({ ...cfgForm, vendorBankDetails: e.target.value })}
                placeholder="Bank Name • A/C No • IFSC"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_global_broadcast_banner_shown_to_a_c1df')}</label>
              <input
                value={cfgForm.globalAnnouncement}
                onChange={(e) => setCfgForm({ ...cfgForm, globalAnnouncement: e.target.value })}
                placeholder="e.g. GSTR-1 filing due on 11th! Annual plan 20% discount available via WhatsApp."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-indigo-950">
                App Version &amp; Vendor-Controlled &ldquo;What&apos;s New&rdquo; Release Notes
              </p>
              <span className="font-mono text-[11px] font-semibold text-indigo-700">
                Current Build: {APP_VERSION_INFO.fullLabel}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{tUi(lang, 'ui_latest_published_version_triggers__cb4f')}</label>
                <input
                  data-testid="vendor-latest-version-input"
                  value={cfgForm.latestAppVersion ?? APP_VERSION_INFO.version}
                  onChange={(e) => setCfgForm({ ...cfgForm, latestAppVersion: e.target.value })}
                  placeholder={APP_VERSION_INFO.version}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">What&apos;s New Title (English)</label>
                <input
                  data-testid="vendor-whatsnew-title-en"
                  value={cfgForm.whatsNew?.titleEn ?? DEFAULT_WHATS_NEW.titleEn}
                  onChange={(e) =>
                    setCfgForm({
                      ...cfgForm,
                      whatsNew: {
                        ...(cfgForm.whatsNew ?? DEFAULT_WHATS_NEW),
                        version: cfgForm.latestAppVersion || APP_VERSION_INFO.version,
                        titleEn: e.target.value
                      }
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">What&apos;s New Title (Devanagari Hinglish)</label>
                <input
                  data-testid="vendor-whatsnew-title-hi"
                  value={cfgForm.whatsNew?.titleHinglish ?? DEFAULT_WHATS_NEW.titleHinglish}
                  onChange={(e) =>
                    setCfgForm({
                      ...cfgForm,
                      whatsNew: {
                        ...(cfgForm.whatsNew ?? DEFAULT_WHATS_NEW),
                        version: cfgForm.latestAppVersion || APP_VERSION_INFO.version,
                        titleHinglish: e.target.value
                      }
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                  <input
                    type="checkbox"
                    data-testid="vendor-update-prompt-toggle"
                    checked={Boolean(cfgForm.customerUpdatePromptEnabled)}
                    onChange={(e) => setCfgForm({ ...cfgForm, customerUpdatePromptEnabled: e.target.checked })}
                  />
                  <span>
                    {lang === 'hinglish' || lang === 'hi'
                      ? 'ग्राहकों को "नया अपडेट उपलब्ध है" बैनर दिखाएँ (वेंडर नियंत्रण)'
                      : 'Show "Update Available" refresh banner to customers (Vendor Controlled)'}
                  </span>
                </label>
                <button
                  type="button"
                  data-compact-touch="true"
                  data-testid="vendor-sync-current-version-btn"
                  onClick={() =>
                    setCfgForm({
                      ...cfgForm,
                      latestAppVersion: APP_VERSION_INFO.version,
                      customerUpdatePromptEnabled: true
                    })
                  }
                  className="min-h-[34px] rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-900 hover:bg-indigo-100"
                >
                  {lang === 'hinglish' || lang === 'hi'
                    ? `मौजूदा बिल्ड (${APP_VERSION_INFO.version}) लागू करें`
                    : `Publish Current Build (${APP_VERSION_INFO.version})`}
                </button>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  data-testid="vendor-update-notice-en"
                  value={cfgForm.customerUpdateNoticeEn ?? ''}
                  onChange={(e) => setCfgForm({ ...cfgForm, customerUpdateNoticeEn: e.target.value })}
                  placeholder="Optional customer update message (English)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                />
                <input
                  data-testid="vendor-update-notice-hi"
                  value={cfgForm.customerUpdateNoticeHinglish ?? ''}
                  onChange={(e) => setCfgForm({ ...cfgForm, customerUpdateNoticeHinglish: e.target.value })}
                  placeholder="वैकल्पिक ग्राहक अपडेट संदेश (देवनागरी हिंग्लिश)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={cfgForm.whatsNew?.enabled !== false}
                onChange={(e) =>
                  setCfgForm({
                    ...cfgForm,
                    whatsNew: {
                      ...(cfgForm.whatsNew ?? DEFAULT_WHATS_NEW),
                      enabled: e.target.checked
                    }
                  })
                }
              />
              Show &ldquo;What&apos;s New&rdquo; popup on first open after update
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">What&apos;s New Bullets (English — 1 per line)</label>
                <textarea
                  rows={4}
                  data-testid="vendor-whatsnew-bullets-en"
                  value={(cfgForm.whatsNew?.highlightsEn ?? DEFAULT_WHATS_NEW.highlightsEn).join('\n')}
                  onChange={(e) =>
                    setCfgForm({
                      ...cfgForm,
                      whatsNew: {
                        ...(cfgForm.whatsNew ?? DEFAULT_WHATS_NEW),
                        version: cfgForm.latestAppVersion || APP_VERSION_INFO.version,
                        highlightsEn: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                      }
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">What&apos;s New Bullets (Devanagari Hinglish — 1 per line)</label>
                <textarea
                  rows={4}
                  data-testid="vendor-whatsnew-bullets-hi"
                  value={(cfgForm.whatsNew?.highlightsHinglish ?? DEFAULT_WHATS_NEW.highlightsHinglish).join('\n')}
                  onChange={(e) =>
                    setCfgForm({
                      ...cfgForm,
                      whatsNew: {
                        ...(cfgForm.whatsNew ?? DEFAULT_WHATS_NEW),
                        version: cfgForm.latestAppVersion || APP_VERSION_INFO.version,
                        highlightsHinglish: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                      }
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="button"
              data-testid="vendor-whatsnew-reset-default-btn"
              onClick={() =>
                setCfgForm({
                  ...cfgForm,
                  latestAppVersion: APP_VERSION_INFO.version,
                  whatsNew: { ...DEFAULT_WHATS_NEW }
                })
              }
              className="min-h-[40px] rounded-xl border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-50"
            >
              Reset What&apos;s New to Current Build ({APP_VERSION_INFO.shortTag})
            </button>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {tUi(lang, 'ui_publish_global_platform_settings_049e')}
          </button>
        </form>
);
