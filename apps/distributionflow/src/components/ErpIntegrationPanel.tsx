import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { Download, RefreshCw, CheckCircle2, AlertTriangle, Database, FileCode2, FileSpreadsheet, Truck } from 'lucide-react';
import {
  CompanySettings,
  CreditNote,
  GSTInvoice,
  IntegrationLogEntry,
  PaymentReceipt,
  ProductSKU,
  Retailer,
  UserProfile
} from '../types/domain';
import {
  buildNicEInvoiceJson,
  buildSapInvoicePayload,
  DEFAULT_SAP_FIELD_MAPPINGS,
  generateTallyReceiptXml,
  generateTallySalesVoucherXml,
  validateInvoicesForErpExport
} from '../lib/erpIntegrationEngine';
import {
  buildGstr1B2BCsv,
  buildGstr1CDNRCsv,
  buildGstr1HsnCsv,
  buildGstr1Json,
  buildGstr1Summary
} from '../lib/enterpriseOpsEngine';
import { formatINR } from '../lib/indianFormat';
import {
  buildEWayBillJson,
  EWAY_BILL_THRESHOLD_INR,
  isEWayBillRequired,
  isValidIndianVehicleNumber
} from '../lib/bulkOpsEngine';
import { hasPermission } from '../lib/rbac';
import { filterInvoicesByDateRange } from '../lib/grnAndFieldReconciliationEngine';
import { NumericInput } from './NumericInput';

interface Props {
  user: UserProfile;
  companySettings: CompanySettings;
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  retailers: Retailer[];
  products: ProductSKU[];
  onAudit: (action: string, entityType: string, entityId: string, summary: string) => void;
  onNotify: (msg: string) => void;
}

export const ErpIntegrationPanel: React.FC<Props> = ({
  user, companySettings, invoices, creditNotes, payments, retailers, products, onAudit, onNotify
}) => {
  const [logs, setLogs] = useState<IntegrationLogEntry[]>([]);
  const [filingPeriod, setFilingPeriod] = useState<string>('122026');
  const [gstrFromDate, setGstrFromDate] = useState<string>('');
  const [gstrToDate, setGstrToDate] = useState<string>('');
  const [ewayInvoiceId, setEwayInvoiceId] = useState<string>(invoices[0]?.id ?? '');
  const [ewayVehicleNo, setEwayVehicleNo] = useState<string>('KA01AB1234');
  const [ewayTransporter, setEwayTransporter] = useState<string>('VRL Logistics Ltd');
  const [ewayTransporterId, setEwayTransporterId] = useState<string>('');
  const [ewayMode, setEwayMode] = useState<'1' | '2' | '3' | '4'>('1');
  const [ewayDistance, setEwayDistance] = useState<number>(45);
  const [ewayToPin, setEwayToPin] = useState<string>('560038');

  if (!hasPermission(user, 'manage_erp_integrations')) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-rose-600 shadow-sm">
        Access Denied: ERP &amp; GST Compliance tools require <strong>Owner / Admin</strong> or <strong>Accountant</strong> role.
      </div>
    );
  }

  const validation = validateInvoicesForErpExport(invoices, products);
  const gstrInvoices = filterInvoicesByDateRange(invoices, gstrFromDate || undefined, gstrToDate || undefined);
  const gstrCreditNotes = creditNotes.filter((c) => (!gstrFromDate || c.date >= gstrFromDate) && (!gstrToDate || c.date <= gstrToDate));
  const gstr1 = buildGstr1Summary(gstrInvoices, gstrCreditNotes);
  const companyLegalName = companySettings.legalName || 'Sharma Distributors';
  const companyGstin = companySettings.gstin || '29AABCU9603R1ZM';

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const recordLog = (
    targetSystem: IntegrationLogEntry['targetSystem'],
    direction: IntegrationLogEntry['direction'],
    recordCount: number
  ) => {
    const entry: IntegrationLogEntry = {
      id: generateDocumentId('int'),
      targetSystem,
      direction,
      recordCount,
      status: validation.valid ? 'SUCCESS' : 'PARTIAL_ERROR',
      errors: validation.errors,
      createdAt: new Date().toISOString()
    };
    setLogs((prev) => [entry, ...prev]);
    onAudit(
      `ERP_${targetSystem}_${direction}`,
      'integration',
      entry.id,
      `Generated ${targetSystem} package for ${recordCount} record(s)`
    );
  };

  const handleTallySalesExport = () => {
    const xml = generateTallySalesVoucherXml(invoices, companyLegalName);
    downloadFile('tallyprime-sales-vouchers.xml', xml, 'application/xml;charset=utf-8;');
    recordLog('TALLY_PRIME', 'EXPORT', invoices.length);
    onNotify(`Exported ${invoices.length} GST Sales Voucher(s) in TallyPrime XML format.`);
  };

  const handleTallyReceiptExport = () => {
    const xml = generateTallyReceiptXml(payments, retailers, companyLegalName);
    downloadFile('tallyprime-receipt-vouchers.xml', xml, 'application/xml;charset=utf-8;');
    recordLog('TALLY_PRIME', 'EXPORT', payments.length);
    onNotify(`Exported ${payments.length} Receipt Voucher(s) in TallyPrime XML format.`);
  };

  const handleSapExport = (target: 'SAP_B1' | 'SAP_S4HANA') => {
    const payload = buildSapInvoicePayload(invoices, target);
    downloadFile(`${target.toLowerCase()}-staging-payload.json`, JSON.stringify(payload, null, 2), 'application/json');
    recordLog(target, 'MOCK_SYNC', invoices.length);
    onNotify(`Generated ${target} staging JSON (${invoices.length} invoices).`);
  };

  const handleNicEInvoiceExport = () => {
    const payloads = invoices.map((inv) =>
      buildNicEInvoiceJson(inv, companyGstin, companyLegalName)
    );
    downloadFile('nic-einvoice-v1.1-batch.json', JSON.stringify(payloads, null, 2), 'application/json');
    recordLog('NIC_EINVOICE', 'EXPORT', payloads.length);
    onNotify(`Exported ${payloads.length} NIC E-Invoice v1.1 JSON record(s) for IRP upload.`);
  };

  const handleGstr1Export = (kind: 'B2B' | 'CDNR' | 'HSN' | 'JSON') => {
    if (kind === 'B2B') {
      downloadFile(`GSTR1-B2B-${filingPeriod}.csv`, buildGstr1B2BCsv(gstrInvoices), 'text/csv;charset=utf-8;');
      onNotify(`Downloaded GSTR-1 B2B CSV (${gstr1.b2bInvoices.length} registered invoices).`);
    } else if (kind === 'CDNR') {
      downloadFile(`GSTR1-CDNR-${filingPeriod}.csv`, buildGstr1CDNRCsv(gstrCreditNotes), 'text/csv;charset=utf-8;');
      onNotify(`Downloaded GSTR-1 CDNR CSV (${creditNotes.length} credit notes).`);
    } else if (kind === 'HSN') {
      downloadFile(`GSTR1-HSN-${filingPeriod}.csv`, buildGstr1HsnCsv(gstrInvoices), 'text/csv;charset=utf-8;');
      onNotify('Downloaded GSTR-1 HSN-wise Summary CSV.');
    } else {
      const payload = buildGstr1Json(companySettings, filingPeriod, gstrInvoices, gstrCreditNotes);
      downloadFile(`GSTR1-COMPLETE-${filingPeriod}.json`, JSON.stringify(payload, null, 2), 'application/json');
      onNotify(`Downloaded Complete GSTR-1 JSON return for period ${filingPeriod}.`);
    }
    recordLog('NIC_EINVOICE', 'EXPORT', invoices.length + creditNotes.length);
  };

  const handleEWayBillExport = () => {
    const inv = invoices.find((i) => i.id === (ewayInvoiceId || invoices[0]?.id));
    if (!inv) {
      onNotify('Select a GST Invoice first to generate an E-Way Bill JSON.');
      return;
    }
    if (ewayMode === '1' && !isValidIndianVehicleNumber(ewayVehicleNo)) {
      onNotify('Invalid Indian Vehicle Number (expected e.g. KA01AB1234 or 22BH1234AA).');
      return;
    }
    const payload = buildEWayBillJson(inv, companySettings, {
      transMode: ewayMode,
      transDistanceKm: ewayDistance,
      transporterName: ewayTransporter,
      transporterId: ewayTransporterId,
      vehicleNo: ewayVehicleNo,
      fromPincode: companySettings.pincode || '560058',
      toPincode: ewayToPin || '560001'
    });
    downloadFile(
      `NIC-EWayBill-${inv.invoiceNumber.replace(/[^a-zA-Z0-9]+/g, '-')}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    recordLog('NIC_EINVOICE', 'EXPORT', 1);
    onNotify(`Exported NIC E-Way Bill (v1.03) JSON for ${inv.invoiceNumber} (Vehicle: ${ewayVehicleNo.toUpperCase()}).`);
  };

  return (
    <div className="space-y-6">
      {/* Pre-Export Reconciliation Banner */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
          validation.valid
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        {validation.valid ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        )}
        <div>
          <p className="font-semibold">
            {validation.valid
              ? `Reconciliation Passed: ${invoices.length} invoice(s), ${creditNotes.length} credit note(s) & ${products.length} SKU(s) validated.`
              : `Reconciliation Warnings (${validation.errors.length})`}
          </p>
          {!validation.valid && (
            <ul className="mt-1 list-disc pl-4">
              {validation.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* GSTR-1 Return Filing Pack */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Indian GSTR-1 Return Filing Pack</h2>
              <p className="text-xs text-slate-500">
                GST Portal offline tool CSVs (B2B, CDNR, HSN) &amp; Complete GSTR-1 JSON export
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" aria-label="GSTR-1 From" value={gstrFromDate} onChange={(e) => setGstrFromDate(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1" />
            <span className="text-slate-400">to</span>
            <input type="date" aria-label="GSTR-1 To" value={gstrToDate} onChange={(e) => setGstrToDate(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1" />
            <label className="text-slate-500">Period:</label>
            <input
              type="text"
              value={filingPeriod}
              onChange={(e) => setFilingPeriod(e.target.value)}
              className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-500">B2B (GSTIN) Invoices</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">{gstr1.b2bInvoices.length}</p>
            <p className="text-[11px] text-slate-500">{formatINR(gstr1.b2bTaxableTotal)} taxable</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-500">B2CS (URP) Invoices</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">{gstr1.b2csInvoices.length}</p>
            <p className="text-[11px] text-slate-500">{formatINR(gstr1.b2csTaxableTotal)} taxable</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="text-amber-700">CDNR Credit Notes</p>
            <p className="mt-0.5 text-base font-bold text-amber-900">{gstr1.cdnrCreditNotes.length}</p>
            <p className="text-[11px] text-amber-700">-{formatINR(gstr1.cdnrCreditTotal)}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-3">
            <p className="text-indigo-700">Net Output GST</p>
            <p className="mt-0.5 text-base font-bold text-indigo-900">{formatINR(gstr1.totalOutputTax)}</p>
            <p className="text-[11px] text-indigo-600">After CN reversals</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          <button
            onClick={() => handleGstr1Export('B2B')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" /> GSTR-1 B2B (CSV)
          </button>
          <button
            onClick={() => handleGstr1Export('CDNR')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <Download className="h-3.5 w-3.5" /> GSTR-1 CDNR (CSV)
          </button>
          <button
            onClick={() => handleGstr1Export('HSN')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" /> GSTR-1 HSN (CSV)
          </button>
          <button
            onClick={() => handleGstr1Export('JSON')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Full GSTR-1 (JSON)
          </button>
        </div>
      </div>

      {/* Indian GST E-Way Bill (v1.03) Generator */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Indian GST E-Way Bill (v1.03) JSON Generator</h2>
              <p className="text-xs text-slate-500">
                Mandatory for consignments &ge; {formatINR(EWAY_BILL_THRESHOLD_INR)} — ready for NIC E-Way Bill portal offline JSON upload
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            {invoices.filter(isEWayBillRequired).length} Invoice(s) &ge; ₹50,000
          </span>
        </div>

        {invoices.length === 0 ? (
          <p className="text-xs text-slate-500">Generate a GST Invoice first to prepare an E-Way Bill.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3 text-xs">
            <div className="md:col-span-2">
              <label className="mb-1 block font-medium text-slate-600">Select Invoice</label>
              <select
                value={ewayInvoiceId || invoices[0]?.id || ''}
                onChange={(e) => setEwayInvoiceId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.retailerName} ({formatINR(inv.grandTotal)}) {isEWayBillRequired(inv) ? '• E-WAY MANDATORY' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Vehicle No (Road) *</label>
              <input
                value={ewayVehicleNo}
                onChange={(e) => setEwayVehicleNo(e.target.value.toUpperCase())}
                placeholder="KA01AB1234"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Transporter Name</label>
              <input
                value={ewayTransporter}
                onChange={(e) => setEwayTransporter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium text-slate-600">Mode</label>
                <select
                  value={ewayMode}
                  onChange={(e) => setEwayMode(e.target.value as '1' | '2' | '3' | '4')}
                  className="w-full rounded-xl border border-slate-200 px-2 py-2"
                >
                  <option value="1">1 - Road</option>
                  <option value="2">2 - Rail</option>
                  <option value="3">3 - Air</option>
                  <option value="4">4 - Ship</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Dist (km)</label>
                <NumericInput
                  min={1}
                  value={ewayDistance}
                  onChange={setEwayDistance}
                  className="w-full rounded-xl border border-slate-200 px-2 py-2 font-semibold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium text-slate-600">To Pincode</label>
                <input
                  value={ewayToPin}
                  onChange={(e) => setEwayToPin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Trans. GSTIN</label>
                <input
                  value={ewayTransporterId}
                  onChange={(e) => setEwayTransporterId(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-2 py-2 font-mono uppercase"
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <button
                type="button"
                onClick={handleEWayBillExport}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" /> Export NIC E-Way Bill (v1.03) JSON
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tally / SAP / NIC Integration Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <FileCode2 className="h-5 w-5 text-indigo-600" /> TallyPrime XML Exchange
          </div>
          <p className="text-xs text-slate-500">
            Export GST Sales &amp; Receipt Vouchers directly importable via Gateway of Tally → Import → Vouchers.
          </p>
          <button
            onClick={handleTallySalesExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" /> Export Sales Vouchers (XML)
          </button>
          <button
            onClick={handleTallyReceiptExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Download className="h-4 w-4" /> Export Receipts (XML)
          </button>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Database className="h-5 w-5 text-emerald-600" /> SAP B1 / S/4HANA Adapter
          </div>
          <p className="text-xs text-slate-500">
            Modular staging adapter. Generates Service Layer / OData JSON payloads (live push activates with customer SAP licence).
          </p>
          <button
            onClick={() => handleSapExport('SAP_B1')}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <RefreshCw className="h-4 w-4" /> Stage SAP Business One JSON
          </button>
          <button
            onClick={() => handleSapExport('SAP_S4HANA')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <RefreshCw className="h-4 w-4" /> Stage SAP S/4HANA OData JSON
          </button>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <FileCode2 className="h-5 w-5 text-amber-600" /> NIC E-Invoice (v1.1)
          </div>
          <p className="text-xs text-slate-500">
            Generates IRP-compliant JSON for B2B GST invoices. Ready for offline IRP upload or future GSP API credentials.
          </p>
          <button
            onClick={handleNicEInvoiceExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <Download className="h-4 w-4" /> Export NIC E-Invoice JSON
          </button>
        </div>
      </div>

      {/* Transparent Integration Scope: Included Free vs External Paid Connectors */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
        <h2 className="font-semibold text-slate-900">Integration Capability &amp; Commercial Boundary Disclosure</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-1.5">
            <p className="font-bold text-emerald-900">Included Free &amp; Live Now (Offline File Exchange)</p>
            <ul className="list-disc pl-4 text-emerald-800 space-y-0.5">
              <li>TallyPrime XML Exports (Sales, Receipts, Payment/Expense Vouchers)</li>
              <li>Indian GSTR-1 Filing Pack (B2B CSV, CDNR CSV, HSN CSV, Full JSON)</li>
              <li>NIC E-Invoice v1.1 JSON &amp; NIC E-Way Bill v1.03 JSON (Portal Offline Upload)</li>
              <li>SAP Business One / S/4HANA Validated Staging JSON Payloads</li>
            </ul>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1.5">
            <p className="font-bold text-amber-900">Requires External Credentials / Paid Services (Not Auto-Connected)</p>
            <ul className="list-disc pl-4 text-amber-900 space-y-0.5">
              <li>Live One-Click IRP IRN / E-Way Bill API (requires paid Indian GSP credentials)</li>
              <li>Live SAP B1 Service Layer / S/4HANA OData Push (requires customer SAP endpoint &amp; license)</li>
              <li>Direct TallyPrime HTTP/ODBC Push (requires local Windows Tally server on LAN)</li>
              <li>Automated Recurring Card/UPI Mandate Billing (requires Razorpay/Stripe merchant KYC)</li>
              <li>Server-side Cloud Function Triggers (requires Firebase Blaze pay-as-you-go plan)</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Configurable SAP Field Mapping Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="font-semibold text-slate-900">SAP Field Mapping Configuration</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">DistributionFlow-ERP Field</th>
                <th className="py-2 pr-3">SAP B1 Service Layer</th>
                <th className="py-2">SAP S/4HANA OData</th>
              </tr>
            </thead>
            <tbody>
              {DEFAULT_SAP_FIELD_MAPPINGS.map((m, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2 pr-3 font-semibold">{m.entity}</td>
                  <td className="py-2 pr-3 font-mono text-indigo-700">{m.sourceField}</td>
                  <td className="py-2 pr-3 font-mono">{m.sapB1Field}</td>
                  <td className="py-2 font-mono">{m.sapS4Field}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Integration Execution Logs */}
      {logs.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2">
          <h2 className="font-semibold text-slate-900">Recent Integration Logs</h2>
          {logs.map((l) => (
            <div key={l.id} className="flex justify-between rounded-xl border border-slate-100 p-3 text-xs">
              <span>
                <strong>{l.targetSystem}</strong> ({l.direction}) — {l.recordCount} record(s)
              </span>
              <span className="font-semibold text-emerald-700">{l.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
