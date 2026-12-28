import React from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { Printer, X, FileText, Smartphone } from 'lucide-react';
import {
  AppLanguage,
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SubscriptionPlan
} from '../types/domain';
import { PlanPricingQuote } from '../lib/ownerConsoleEngine';
import { buildSaasGstTaxSplit, buildUpiPaymentLink } from '../lib/commercialGrowthEngine';
import { amountToIndianWords, formatINR } from '../lib/indianFormat';
import { getIstDateIso } from '../lib/istDate';

export type VendorDocModalState =
  | {
      kind: 'saas_invoice';
      invoice: SaasBillingInvoice;
    }
  | {
      kind: 'commercial_proposal';
      prospectName: string;
      plan: SubscriptionPlan;
      extraUsers: number;
      extraScreens: number;
      quote: PlanPricingQuote;
    };

interface Props {
  lang?: AppLanguage;
  doc: VendorDocModalState;
  platformConfig: PlatformCommercialConfig;
  onClose: () => void;
}

export const VendorDocumentPreviewModal: React.FC<Props> = ({
  lang = 'en',
  doc,
  platformConfig,
  onClose
}) => {
  const vendorName = platformConfig.vendorLegalName || platformConfig.platformBrandName || 'FlowSoftwares Technologies';
  const vendorGstin = platformConfig.vendorGstin || '29AABCF1234R1Z5';
  const vendorState = platformConfig.vendorStateCode || '29';
  const vendorAddress = platformConfig.vendorAddress || 'Bengaluru, Karnataka';
  const vendorBank = platformConfig.vendorBankDetails || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="print-only-container max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5 text-xs text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 print:hidden">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <FileText className="h-4 w-4 text-indigo-600" />
            <span>
              {doc.kind === 'saas_invoice'
                ? `Indian SaaS GST Tax Invoice — ${doc.invoice.invoiceNumber}`
                : `Commercial Proposal & Subscription Quote`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" /> {tUi(lang, 'ui_print_save_pdf_93bc')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              aria-label="Close Document Preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              {doc.kind === 'saas_invoice' ? 'TAX INVOICE (ORIGINAL FOR RECIPIENT)' : 'COMMERCIAL SUBSCRIPTION PROPOSAL'}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-slate-900">{vendorName}</h2>
            <p className="text-slate-600">{vendorAddress}</p>
            <p className="mt-1 font-mono text-[11px] text-slate-700">
              GSTIN: <strong>{vendorGstin}</strong> {tUi(lang, 'ui_state_code_b029')} <strong>{vendorState}</strong> • SAC: <strong>998314</strong>
            </p>
          </div>
          <div className="text-right space-y-0.5">
            {doc.kind === 'saas_invoice' ? (
              <>
                <p className="font-mono text-sm font-bold text-slate-900">{doc.invoice.invoiceNumber}</p>
                <p>{tUi(lang, 'ui_date_0d8d')} <strong>{doc.invoice.paidDate}</strong></p>
                <p>{tUi(lang, 'ui_status_24a2')} <strong className="text-emerald-700">{doc.invoice.status}</strong></p>
                <p>{tUi(lang, 'ui_ref_e78b')} <span className="font-mono">{doc.invoice.referenceNo}</span> ({doc.invoice.paymentMode})</p>
              </>
            ) : (
              <>
                <p className="font-mono text-sm font-bold text-slate-900">QUOTE / {getIstDateIso()}</p>
                <p>{tUi(lang, 'ui_prepared_for_8671')} <strong>{doc.prospectName || 'Valued Distributor'}</strong></p>
                <p>{tUi(lang, 'ui_validity_df38')} <strong>{tUi(lang, 'ui_15_days_29ca')}</strong></p>
                <p>Support: {platformConfig.ownerSupportPhone}</p>
              </>
            )}
          </div>
        </div>

        {doc.kind === 'saas_invoice' ? (
          (() => {
            const split = buildSaasGstTaxSplit(doc.invoice, vendorState, doc.invoice.customerStateCode);
            return (
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">{tUi(lang, 'ui_billed_to_customer_tenant_6900')}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{doc.invoice.companyName}</p>
                  <p className="text-slate-600">
                    {tUi(lang, 'ui_tenant_id_21ad')} <span className="font-mono">{doc.invoice.tenantId}</span>
                    {doc.invoice.customerGstin ? ` • GSTIN: ${doc.invoice.customerGstin}` : ''}
                    {doc.invoice.customerStateCode ? ` • State: ${doc.invoice.customerStateCode}` : ''}
                  </p>
                </div>

                <div className="overflow-x-auto"><table className="w-full border-collapse border border-slate-300 text-left">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="border border-slate-300 p-2.5">{tUi(lang, 'ui_description_of_saas_service_e100')}</th>
                      <th className="border border-slate-300 p-2.5">SAC</th>
                      <th className="border border-slate-300 p-2.5 text-right">{tUi(lang, 'ui_cycle_46e4')}</th>
                      <th className="border border-slate-300 p-2.5 text-right">{tUi(lang, 'ui_taxable_value_2c34')}</th>
                    </tr>
                  </thead>
                  <tbody data-testid="subscription-invoice-lines-tbody">
                    {doc.invoice.productLines && doc.invoice.productLines.length > 0 ? (
                      doc.invoice.productLines.map((pl, idx) => (
                        <tr key={`${pl.productId}-${idx}`} data-testid={`sub-inv-product-line-${idx}`}>
                          <td className="border border-slate-300 p-2.5">
                            <p className="font-semibold text-slate-900">{pl.label}</p>
                            <p className="text-[11px] text-slate-500">
                              Product: {pl.productId} • Qty {pl.quantity} × {formatINR(pl.unitPriceINR)}
                            </p>
                          </td>
                          <td className="border border-slate-300 p-2.5 font-mono">{pl.sacCode || split.sacCode}</td>
                          <td className="border border-slate-300 p-2.5 text-right">{doc.invoice.billingCycleDays} Days</td>
                          <td className="border border-slate-300 p-2.5 text-right font-semibold">{formatINR(pl.lineTotalINR)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="border border-slate-300 p-2.5">
                          <p className="font-semibold text-slate-900">
                            {platformConfig.platformBrandName} — {doc.invoice.planId} Subscription License
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Cloud ERP Software Access, GST Compliance &amp; Data Sync Services
                          </p>
                        </td>
                        <td className="border border-slate-300 p-2.5 font-mono">{split.sacCode}</td>
                        <td className="border border-slate-300 p-2.5 text-right">{doc.invoice.billingCycleDays} Days</td>
                        <td className="border border-slate-300 p-2.5 text-right font-semibold">{formatINR(split.baseAmountINR)}</td>
                      </tr>
                    )}
                  </tbody>
                </table></div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <p className="font-bold text-slate-900">{tUi(lang, 'ui_amount_chargeable_in_words_e108')}</p>
                    <p className="italic text-slate-700">{amountToIndianWords(split.grandTotalINR)}</p>
                    {vendorBank && (
                      <p className="pt-2 text-[11px] text-slate-600">
                        <strong>Bank:</strong> {vendorBank}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600">
                      <strong>UPI ID:</strong> <span className="font-mono">{platformConfig.ownerUpiId}</span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <div className="flex justify-between"><span>{tUi(lang, 'ui_taxable_value_1674')}</span><span>{formatINR(split.baseAmountINR)}</span></div>
                    {split.supplyType === 'INTRA_STATE' ? (
                      <>
                        <div className="flex justify-between"><span>CGST @ {split.cgstRate}%:</span><span>{formatINR(split.cgstAmountINR)}</span></div>
                        <div className="flex justify-between"><span>SGST @ {split.sgstRate}%:</span><span>{formatINR(split.sgstAmountINR)}</span></div>
                      </>
                    ) : (
                      <div className="flex justify-between"><span>IGST @ {split.igstRate}%:</span><span>{formatINR(split.igstAmountINR)}</span></div>
                    )}
                    <div className="flex justify-between border-t border-slate-900 pt-2 text-sm font-extrabold text-slate-900">
                      <span>{tUi(lang, 'ui_grand_total_inr_3e2b')}</span>
                      <span>{formatINR(split.grandTotalINR)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          (() => {
            const upiLink = buildUpiPaymentLink({
              upiId: platformConfig.ownerUpiId,
              payeeName: vendorName,
              amountINR: doc.quote.grandTotalINR,
              note: `${doc.plan.id} ${doc.quote.durationDays}d License`
            });
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-indigo-50/70 p-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] uppercase text-indigo-700">{tUi(lang, 'ui_selected_tier_072b')}</p>
                    <p className="mt-0.5 font-bold text-slate-900">{doc.plan.name}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-indigo-700">{tUi(lang, 'ui_duration_e02d')}</p>
                    <p className="mt-0.5 font-bold text-slate-900">{doc.quote.durationDays} Days</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-indigo-700">{tUi(lang, 'ui_named_users_d841')}</p>
                    <p className="mt-0.5 font-bold text-slate-900">{doc.plan.maxUsers + doc.extraUsers} Users</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-indigo-700">{tUi(lang, 'ui_simultaneous_screens_966c')}</p>
                    <p className="mt-0.5 font-bold text-slate-900">{doc.plan.maxConcurrentScreens + doc.extraScreens} Active Screens</p>
                  </div>
                </div>

                <div className="overflow-x-auto"><table className="w-full border-collapse border border-slate-300 text-left">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="border border-slate-300 p-2.5">{tUi(lang, 'ui_commercial_package_component_b58b')}</th>
                      <th className="border border-slate-300 p-2.5 text-right">{tUi(lang, 'ui_amount_eea8')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 p-2.5">
                        Base Subscription ({doc.plan.name} • {formatINR(doc.quote.monthlyBaseINR)}/mo + {formatINR(doc.quote.addOnMonthlyINR)}/mo add-ons × {doc.quote.durationDays} days)
                      </td>
                      <td className="border border-slate-300 p-2.5 text-right">{formatINR(doc.quote.grossPeriodINR)}</td>
                    </tr>
                    {doc.quote.discountPercent > 0 && (
                      <tr className="text-emerald-700">
                        <td className="border border-slate-300 p-2.5 font-semibold">
                          Multi-Month Duration Discount ({doc.quote.discountPercent}% Off)
                        </td>
                        <td className="border border-slate-300 p-2.5 text-right font-semibold">-{formatINR(doc.quote.discountAmountINR)}</td>
                      </tr>
                    )}
                    <tr>
                      <td className="border border-slate-300 p-2.5 font-semibold">{tUi(lang, 'ui_net_subscription_base_fee_sac_9983_cd40')}</td>
                      <td className="border border-slate-300 p-2.5 text-right font-semibold">{formatINR(doc.quote.netBaseINR)}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 p-2.5">{tUi(lang, 'ui_gst_18_eligible_for_b2b_itc_d172')}</td>
                      <td className="border border-slate-300 p-2.5 text-right">{formatINR(doc.quote.gst18INR)}</td>
                    </tr>
                    <tr className="bg-slate-900 text-sm font-bold text-white">
                      <td className="border border-slate-900 p-2.5">{tUi(lang, 'ui_total_commercial_payable_4424')}</td>
                      <td className="border border-slate-900 p-2.5 text-right">{formatINR(doc.quote.grandTotalINR)}</td>
                    </tr>
                  </tbody>
                </table></div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="space-y-0.5">
                    <p className="font-bold text-emerald-950">{tUi(lang, 'ui_zero_fee_upi_payment_initiation_ma_9602')}</p>
                    <p className="text-emerald-800">
                      {tUi(lang, 'ui_pay_via_upi_id_faa1')} <strong className="font-mono">{platformConfig.ownerUpiId}</strong> • Share UTR on WhatsApp ({platformConfig.ownerSupportPhone}) to receive your single-use License Key.
                    </p>
                    {vendorBank && <p className="text-[11px] text-emerald-800">NEFT/IMPS: {vendorBank}</p>}
                  </div>
                  {upiLink && (
                    <a
                      href={upiLink}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 print:hidden"
                    >
                      <Smartphone className="h-4 w-4" /> {tUi(lang, 'ui_initiate_upi_payment_10f8')}
                    </a>
                  )}
                </div>
              </div>
            );
          })()
        )}

        <p className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-400">
          Computer-generated document from {vendorName} • No physical signature required.
        </p>
      </div>
    </div>
  );
};
