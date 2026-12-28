import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessInvitation,
  B2bCommercialKycProfile,
  B2bEntityConstitution,
  B2bKycDocumentAttachment,
  B2bKycDocumentType,
  B2bKycRequirementConfig,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  compressKycFileToDataUrl,
  DEFAULT_B2B_KYC_REQUIREMENTS,
  describeKycDocumentType,
  estimateKycAttachmentsSizeBytes,
  MAX_KYC_TOTAL_DATAURL_BYTES,
  validateB2bCommercialKycProfile
} from '../../lib/b2bKycOnboardingEngine';
import { getIstDateTimeIso } from '../../lib/istDate';

interface SubmitProps {
  mode: 'SUBMIT';
  invitation: B2bBusinessInvitation;
  user: UserProfile;
  defaultFirmName: string;
  defaultGstin?: string;
  defaultCity?: string;
  defaultPhone?: string;
  lang: AppLanguage;
  submitting?: boolean;
  onSubmitKyc: (kyc: B2bCommercialKycProfile) => Promise<void> | void;
  onClose: () => void;
}

interface ReviewProps {
  mode: 'REVIEW';
  title: string;
  kyc: B2bCommercialKycProfile;
  lang: AppLanguage;
  canApprove?: boolean;
  onApprove?: () => void;
  onDecline?: () => void;
  onClose: () => void;
}

type Props = SubmitProps | ReviewProps;

const REQUIRED_DOC_SLOTS: readonly B2bKycDocumentType[] = [
  'PAN_CARD',
  'GST_CERTIFICATE',
  'BANK_PROOF_CHEQUE',
  'SHOP_TRADE_LICENCE',
  'FSSAI_OR_DRUG_LICENCE'
];

export const B2bKycOnboardingModal: React.FC<Props> = (props) => {
  const { lang, onClose } = props;
  const [previewDoc, setPreviewDoc] = useState<B2bKycDocumentAttachment | null>(null);

  if (props.mode === 'REVIEW') {
    const { kyc, title, canApprove, onApprove, onDecline } = props;
    return (
      <div
        data-testid="b2b-kyc-review-modal"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 overflow-y-auto"
      >
        <div className="my-auto w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
                <p className="text-[11px] text-slate-500">
                  {b2bText(lang, `Submitted on ${kyc.submittedAtIst.slice(0, 16)} by ${kyc.submittedBy}`, `${kyc.submittedBy} द्वारा ${kyc.submittedAtIst.slice(0, 16)} को जमा किया गया`)}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-extrabold text-slate-900">{b2bText(lang, 'Firm & Tax Identity', 'फ़र्म व टैक्स विवरण')}</p>
              <p><span className="text-slate-500">{b2bText(lang, 'Legal Name:', 'कानूनी नाम:')}</span> <strong>{kyc.firmLegalName}</strong></p>
              {kyc.tradeShopName && <p><span className="text-slate-500">{b2bText(lang, 'Shop / Trade Name:', 'दुकान का नाम:')}</span> <strong>{kyc.tradeShopName}</strong></p>}
              <p><span className="text-slate-500">{b2bText(lang, 'Constitution:', 'प्रकार:')}</span> <strong>{kyc.entityConstitution}</strong></p>
              <p><span className="text-slate-500">{b2bText(lang, 'Owner / Contact:', 'मालिक / संपर्क:')}</span> <strong>{kyc.ownerContactName}</strong></p>
              <p><span className="text-slate-500">{b2bText(lang, 'Mobile / Email:', 'मोबाइल / ईमेल:')}</span> <strong>{kyc.mobile} {kyc.email ? `• ${kyc.email}` : ''}</strong></p>
              <p className="font-mono"><span className="text-slate-500">PAN:</span> <strong>{kyc.incomeTaxPan || '—'}</strong></p>
              <p className="font-mono"><span className="text-slate-500">GSTIN:</span> <strong>{kyc.gstRegistered ? (kyc.gstin || '—') : b2bText(lang, 'Unregistered', 'अपंजीकृत')}</strong></p>
              {kyc.tradeLicenceNumber && <p><span className="text-slate-500">{b2bText(lang, 'Licence No:', 'लाइसेंस नंबर:')}</span> <strong>{kyc.tradeLicenceNumber}</strong></p>}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-extrabold text-slate-900">{b2bText(lang, 'Address & Bank Account', 'पता व बैंक खाता विवरण')}</p>
              <p><span className="text-slate-500">{b2bText(lang, 'Billing Address:', 'बिलिंग पता:')}</span> <strong>{kyc.billingAddress}, {kyc.city} ({kyc.stateCode}) - {kyc.pincode}</strong></p>
              {kyc.deliveryAddress && kyc.deliveryAddress !== kyc.billingAddress && (
                <p><span className="text-slate-500">{b2bText(lang, 'Delivery Address:', 'डिलीवरी पता:')}</span> <strong>{kyc.deliveryAddress}</strong></p>
              )}
              <p><span className="text-slate-500">{b2bText(lang, 'A/C Holder:', 'खाता धारक:')}</span> <strong>{kyc.bankAccountHolderName || '—'}</strong></p>
              <p><span className="text-slate-500">{b2bText(lang, 'Bank:', 'बैंक:')}</span> <strong>{kyc.bankName || '—'}</strong></p>
              <p className="font-mono"><span className="text-slate-500">{b2bText(lang, 'A/C No:', 'खाता संख्या:')}</span> <strong>{kyc.bankAccountNumber || '—'}</strong></p>
              <p className="font-mono"><span className="text-slate-500">IFSC:</span> <strong>{kyc.bankIfscCode || '—'}</strong> {kyc.upiId ? `• UPI: ${kyc.upiId}` : ''}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-extrabold text-slate-900">
              {b2bText(lang, `Uploaded Commercial Documents (${kyc.documents.length})`, `अपलोड किए गए कमर्शियल दस्तावेज़ (${kyc.documents.length})`)}
            </p>
            {kyc.documents.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                {b2bText(lang, 'No document attachments were uploaded.', 'कोई दस्तावेज़ संलग्न नहीं किया गया है।')}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {kyc.documents.map((docItem) => (
                  <div key={docItem.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {docItem.mimeType.startsWith('image/') ? (
                        <img src={docItem.dataUrl} alt={docItem.label} className="h-11 w-11 rounded-lg border border-slate-200 object-cover shrink-0" />
                      ) : (
                        <FileText className="h-8 w-8 text-indigo-700 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-slate-900">{docItem.label}</p>
                        <p className="truncate text-[10px] text-slate-500">{docItem.fileName} • {Math.round(docItem.sizeBytes / 1024)} KB</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(docItem)}
                        className="min-h-[36px] rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 font-bold text-indigo-900"
                      >
                        {b2bText(lang, 'View', 'देखें')}
                      </button>
                      <a
                        href={docItem.dataUrl}
                        download={docItem.fileName}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {previewDoc && (
            <div className="rounded-xl border-2 border-indigo-300 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-indigo-950">{previewDoc.label} — {previewDoc.fileName}</p>
                <button type="button" onClick={() => setPreviewDoc(null)} className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 font-bold">
                  {b2bText(lang, 'Close Preview', 'प्रीव्यू बंद करें')}
                </button>
              </div>
              {previewDoc.mimeType.startsWith('image/') ? (
                <img src={previewDoc.dataUrl} alt={previewDoc.label} className="max-h-72 w-auto mx-auto rounded-lg border border-slate-200" />
              ) : (
                <p className="text-[11px] text-slate-700">
                  {b2bText(lang, 'PDF document ready — tap the download icon above to inspect in your tablet PDF viewer.', 'PDF दस्तावेज़ तैयार है — देखने के लिए ऊपर डाउनलोड आइकन दबाएँ।')}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
            <button type="button" onClick={onClose} className="min-h-[44px] rounded-xl border border-slate-300 px-4 font-bold text-slate-700">
              {b2bText(lang, 'Close', 'बंद करें')}
            </button>
            {canApprove && onDecline && (
              <button type="button" data-testid="b2b-kyc-review-decline-btn" onClick={onDecline} className="min-h-[44px] rounded-xl border border-rose-300 bg-rose-50 px-4 font-extrabold text-rose-800">
                {b2bText(lang, 'Decline', 'अस्वीकार करें')}
              </button>
            )}
            {canApprove && onApprove && (
              <button type="button" data-testid="b2b-kyc-review-approve-btn" onClick={onApprove} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 font-extrabold text-white">
                <CheckCircle2 className="h-4 w-4" />
                <span>{b2bText(lang, 'Approve & Register Business', 'मंज़ूर करें व पंजीकृत करें')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <KycSubmitForm {...props} />;
};

const KycSubmitForm: React.FC<SubmitProps> = ({
  invitation,
  user,
  defaultFirmName,
  defaultGstin,
  defaultCity,
  defaultPhone,
  lang,
  submitting,
  onSubmitKyc,
  onClose
}) => {
  const reqs: B2bKycRequirementConfig = invitation.requestedKycFields ?? DEFAULT_B2B_KYC_REQUIREMENTS;
  const [firmLegalName, setFirmLegalName] = useState(defaultFirmName || '');
  const [tradeShopName, setTradeShopName] = useState('');
  const [entityConstitution, setEntityConstitution] = useState<B2bEntityConstitution>('PROPRIETORSHIP');
  const [ownerContactName, setOwnerContactName] = useState(user.displayName || '');
  const [mobile, setMobile] = useState((defaultPhone || '').replace(/\D/g, '').slice(-10));
  const [email, setEmail] = useState(user.email || '');
  const [incomeTaxPan, setIncomeTaxPan] = useState('');
  const [gstRegistered, setGstRegistered] = useState(Boolean(defaultGstin));
  const [gstin, setGstin] = useState((defaultGstin || '').toUpperCase());
  const [tradeLicenceNumber, setTradeLicenceNumber] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [city, setCity] = useState(defaultCity || '');
  const [stateCode, setStateCode] = useState(defaultGstin && defaultGstin.length >= 2 ? defaultGstin.slice(0, 2) : '29');
  const [pincode, setPincode] = useState('');
  const [bankAccountHolderName, setBankAccountHolderName] = useState(defaultFirmName || '');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfscCode, setBankIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [notes, setNotes] = useState('');
  const [documents, setDocuments] = useState<B2bKycDocumentAttachment[]>([]);
  const [customDocLabel, setCustomDocLabel] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  const usedKb = Math.round(estimateKycAttachmentsSizeBytes(documents) / 1024);
  const maxKb = Math.round(MAX_KYC_TOTAL_DATAURL_BYTES / 1024);

  const handleFileUpload = async (docType: B2bKycDocumentType, file: File | null, customLabel?: string) => {
    if (!file) return;
    setFormErrors([]);
    setUploadingSlot(docType);
    try {
      const res = await compressKycFileToDataUrl(file);
      if (!res.ok) {
        setFormErrors([res.error]);
        return;
      }
      const att: B2bKycDocumentAttachment = {
        id: `kycdoc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        docType,
        label: (customLabel || describeKycDocumentType(docType, lang)).trim(),
        fileName: file.name,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        dataUrl: res.dataUrl,
        uploadedAtIst: getIstDateTimeIso()
      };
      setDocuments((prev) => {
        const next = docType === 'OTHER_DOCUMENT'
          ? [...prev, att]
          : [...prev.filter((d) => d.docType !== docType), att];
        if (estimateKycAttachmentsSizeBytes(next) > MAX_KYC_TOTAL_DATAURL_BYTES) {
          setFormErrors([b2bText(lang, `Total attachments exceed ${maxKb} KB limit — remove a large file first.`, `कुल दस्तावेज़ आकार ${maxKb} KB सीमा से अधिक है।`)]);
          return prev;
        }
        return next;
      });
      if (docType === 'OTHER_DOCUMENT') setCustomDocLabel('');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    const candidate: B2bCommercialKycProfile = {
      firmLegalName,
      tradeShopName,
      entityConstitution,
      ownerContactName,
      mobile,
      email,
      incomeTaxPan,
      gstRegistered,
      gstin,
      tradeLicenceNumber,
      billingAddress,
      deliveryAddress,
      city,
      stateCode,
      pincode,
      bankAccountHolderName,
      bankName,
      bankAccountNumber,
      bankIfscCode,
      upiId,
      documents,
      notes,
      submittedAtIst: getIstDateTimeIso(),
      submittedBy: user.displayName || 'Owner'
    };
    const check = validateB2bCommercialKycProfile(candidate, reqs, lang);
    if (!check.ok) {
      setFormErrors(check.errors);
      return;
    }
    await onSubmitKyc(check.normalized);
  };

  return (
    <div
      data-testid="b2b-kyc-submit-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 overflow-y-auto"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="my-auto w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-700 shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {b2bText(lang, `Commercial Registration & KYC — ${invitation.initiatorBusinessName}`, `कमर्शियल पंजीकरण व KYC — ${invitation.initiatorBusinessName}`)}
              </h3>
              <p className="text-[11px] text-slate-500">
                {b2bText(lang, `Invite ${invitation.inviteCode} • Submit business details & documents for verification.`, `आमंत्रण ${invitation.inviteCode} • सत्यापन के लिए व्यापारिक विवरण व दस्तावेज़ भरें।`)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        {reqs.additionalDocsNote && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] font-bold text-indigo-950">
            {b2bText(lang, 'Requested by Inviting Business:', 'आमंत्रित करने वाले का संदेश:')} {reqs.additionalDocsNote}
          </div>
        )}

        {formErrors.length > 0 && (
          <div role="alert" data-testid="b2b-kyc-errors" className="rounded-xl border border-rose-300 bg-rose-50 p-3 space-y-1 text-rose-900 font-bold">
            {formErrors.map((err, i) => (
              <p key={i} className="flex items-start gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{err}</span>
              </p>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <p className="font-extrabold text-slate-900">{b2bText(lang, '1. Firm & Contact Details', '1. फ़र्म व संपर्क विवरण')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="text" data-testid="b2b-kyc-firm-name" value={firmLegalName} onChange={(e) => setFirmLegalName(e.target.value)} placeholder={b2bText(lang, 'Firm / Legal Business Name *', 'फ़र्म / कानूनी नाम *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" required />
            <input type="text" value={tradeShopName} onChange={(e) => setTradeShopName(e.target.value)} placeholder={b2bText(lang, 'Shop / Trade Name (optional)', 'दुकान का नाम (वैकल्पिक)')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" />
            <select value={entityConstitution} onChange={(e) => setEntityConstitution(e.target.value as B2bEntityConstitution)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-bold">
              <option value="PROPRIETORSHIP">{b2bText(lang, 'Proprietorship', 'प्रोप्राइटरशिप')}</option>
              <option value="PARTNERSHIP">{b2bText(lang, 'Partnership Firm', 'पार्टनरशिप फ़र्म')}</option>
              <option value="PRIVATE_LIMITED">{b2bText(lang, 'Private Limited', 'प्राइवेट लिमिटेड')}</option>
              <option value="LLP">LLP</option>
              <option value="HUF">HUF</option>
              <option value="OTHER">{b2bText(lang, 'Other', 'अन्य')}</option>
            </select>
            <input type="text" data-testid="b2b-kyc-owner-name" value={ownerContactName} onChange={(e) => setOwnerContactName(e.target.value)} placeholder={b2bText(lang, 'Owner / Authorized Person Name *', 'मालिक / अधिकृत व्यक्ति का नाम *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" required />
            <input type="tel" data-testid="b2b-kyc-mobile" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder={b2bText(lang, '10-digit Mobile Number *', '10 अंकों का मोबाइल नंबर *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" required />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={b2bText(lang, 'Business Email', 'बिज़नेस ईमेल')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" />
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-extrabold text-slate-900">{b2bText(lang, '2. PAN, GSTIN & Licences', '2. PAN, GSTIN व लाइसेंस')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="text" data-testid="b2b-kyc-pan" value={incomeTaxPan} onChange={(e) => setIncomeTaxPan(e.target.value.toUpperCase().slice(0, 10))} placeholder={b2bText(lang, `PAN Number (ABCDE1234F)${reqs.requirePanDetails ? ' *' : ''}`, `PAN नंबर (ABCDE1234F)${reqs.requirePanDetails ? ' *' : ''}`)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono uppercase" />
            <input type="text" value={tradeLicenceNumber} onChange={(e) => setTradeLicenceNumber(e.target.value)} placeholder={b2bText(lang, 'Shop Act / FSSAI / Drug Licence No.', 'शॉप एक्ट / FSSAI / ड्रग लाइसेंस नंबर')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" />
            <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 font-bold text-slate-800">
              <input type="checkbox" data-testid="b2b-kyc-gst-toggle" checked={gstRegistered} onChange={(e) => setGstRegistered(e.target.checked)} className="h-4 w-4" />
              <span>{b2bText(lang, 'GST Registered Business', 'GST पंजीकृत व्यवसाय')}</span>
            </label>
            {gstRegistered && (
              <input type="text" data-testid="b2b-kyc-gstin" value={gstin} onChange={(e) => { const v = e.target.value.toUpperCase().slice(0, 15); setGstin(v); if (v.length >= 2 && /^\d{2}/.test(v)) setStateCode(v.slice(0, 2)); }} placeholder={b2bText(lang, '15-Char GSTIN *', '15 अंकों का GSTIN *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono uppercase" />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-extrabold text-slate-900">{b2bText(lang, '3. Billing & Delivery Address', '3. बिलिंग व डिलीवरी पता')}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input type="text" data-testid="b2b-kyc-address" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} placeholder={b2bText(lang, 'Full Billing Address *', 'पूरा बिलिंग पता *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 sm:col-span-3" required />
            <input type="text" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder={b2bText(lang, 'Delivery Address (if different)', 'डिलीवरी पता (यदि अलग हो)')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 sm:col-span-3" />
            <input type="text" data-testid="b2b-kyc-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder={b2bText(lang, 'City *', 'शहर *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3" required />
            <input type="text" value={stateCode} onChange={(e) => setStateCode(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder={b2bText(lang, 'State Code (e.g. 29)', 'राज्य कोड (जैसे 29)')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono" />
            <input type="text" data-testid="b2b-kyc-pincode" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={b2bText(lang, '6-digit Pincode *', '6 अंकों का पिनकोड *')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono" required />
          </div>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
            <Landmark className="h-4 w-4 text-indigo-700" />
            <span>{b2bText(lang, '4. Bank Account Details (Commercial Settlements / Refunds)', '4. बैंक खाता विवरण (व्यापारिक भुगतान व रिफंड हेतु)')}</span>
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="text" data-testid="b2b-kyc-bank-holder" value={bankAccountHolderName} onChange={(e) => setBankAccountHolderName(e.target.value)} placeholder={b2bText(lang, `Account Holder Name${reqs.requireBankDetails ? ' *' : ''}`, `खाता धारक का नाम${reqs.requireBankDetails ? ' *' : ''}`)} className="min-h-[44px] rounded-xl border border-slate-300 px-3" />
            <input type="text" data-testid="b2b-kyc-bank-name" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder={b2bText(lang, `Bank Name${reqs.requireBankDetails ? ' *' : ''}`, `बैंक का नाम${reqs.requireBankDetails ? ' *' : ''}`)} className="min-h-[44px] rounded-xl border border-slate-300 px-3" />
            <input type="text" data-testid="b2b-kyc-bank-account" value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 20))} placeholder={b2bText(lang, `Bank Account Number${reqs.requireBankDetails ? ' *' : ''}`, `बैंक खाता संख्या${reqs.requireBankDetails ? ' *' : ''}`)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono" />
            <input type="text" data-testid="b2b-kyc-bank-ifsc" value={bankIfscCode} onChange={(e) => setBankIfscCode(e.target.value.toUpperCase().slice(0, 11))} placeholder={b2bText(lang, `IFSC Code (SBIN0001234)${reqs.requireBankDetails ? ' *' : ''}`, `IFSC कोड (SBIN0001234)${reqs.requireBankDetails ? ' *' : ''}`)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono uppercase" />
            <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder={b2bText(lang, 'Business UPI ID (optional)', 'बिज़नेस UPI ID (वैकल्पिक)')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 sm:col-span-2" />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-extrabold text-slate-900">
              {b2bText(lang, '5. Upload Documents (Camera Photo or Small PDF)', '5. दस्तावेज़ अपलोड करें (कैमरा फोटो या छोटा PDF)')}
            </p>
            <span className="text-[10px] font-bold text-slate-500">{usedKb} KB / {maxKb} KB</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {REQUIRED_DOC_SLOTS.map((slot) => {
              const existing = documents.find((d) => d.docType === slot);
              const isReq =
                (slot === 'PAN_CARD' && reqs.requirePanDetails) ||
                (slot === 'GST_CERTIFICATE' && gstRegistered && reqs.requireGstDetailsIfRegistered);
              return (
                <div key={slot} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {describeKycDocumentType(slot, lang)}{isReq ? ' *' : ''}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {existing ? `${existing.fileName} (${Math.round(existing.sizeBytes / 1024)} KB)` : b2bText(lang, 'JPG / PNG / PDF', 'JPG / PNG / PDF')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg bg-indigo-600 px-2.5 font-bold text-white">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingSlot === slot ? '...' : existing ? b2bText(lang, 'Replace', 'बदलें') : b2bText(lang, 'Upload', 'अपलोड')}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        data-testid={`b2b-kyc-upload-${slot}`}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] ?? null;
                          e.target.value = '';
                          void handleFileUpload(slot, f);
                        }}
                      />
                    </label>
                    {existing && (
                      <button
                        type="button"
                        onClick={() => setDocuments((prev) => prev.filter((d) => d.id !== existing.id))}
                        className="inline-flex min-h-[38px] min-w-[36px] items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              value={customDocLabel}
              onChange={(e) => setCustomDocLabel(e.target.value)}
              placeholder={b2bText(lang, 'Additional document name (e.g. Rental Agreement / Aadhaar)', 'अतिरिक्त दस्तावेज़ का नाम (जैसे रेंट एग्रीमेंट)')}
              className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3"
            />
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 font-extrabold text-indigo-900">
              <Plus className="h-4 w-4" />
              <span>{b2bText(lang, 'Add Other Document', 'अन्य दस्तावेज़ जोड़ें')}</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                data-testid="b2b-kyc-upload-OTHER_DOCUMENT"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  void handleFileUpload('OTHER_DOCUMENT', f, customDocLabel || undefined);
                }}
              />
            </label>
          </div>

          {documents.filter((d) => d.docType === 'OTHER_DOCUMENT').length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {documents.filter((d) => d.docType === 'OTHER_DOCUMENT').map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-[10px] font-bold text-indigo-950">
                  <span>{d.label} ({Math.round(d.sizeBytes / 1024)} KB)</span>
                  <button type="button" onClick={() => setDocuments((prev) => prev.filter((x) => x.id !== d.id))} className="text-rose-700">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={b2bText(lang, 'Optional commercial note (credit request, delivery timings, etc.)', 'वैकल्पिक टिप्पणी (क्रेडिट अनुरोध, डिलीवरी समय आदि)')}
          className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3"
        />

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-xl border border-slate-300 px-4 font-bold text-slate-700">
            {b2bText(lang, 'Cancel', 'रद्द करें')}
          </button>
          <button
            type="submit"
            disabled={Boolean(submitting)}
            data-testid="b2b-kyc-submit-accept-btn"
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 font-extrabold text-white disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? b2bText(lang, 'Submitting to Cloud...', 'क्लाउड में भेज रहे हैं...') : b2bText(lang, 'Submit KYC & Accept Invitation', 'KYC जमा करें व आमंत्रण स्वीकार करें')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
