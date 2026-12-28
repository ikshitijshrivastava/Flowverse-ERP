import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bCommercialKycProfile,
  B2bKycDocumentAttachment,
  B2bKycDocumentType,
  B2bKycRequirementConfig,
  Retailer
} from '../types/domain';
import { isValidGSTINWithChecksum, isValidIndianMobile } from './indianFormat';
import { getIstDateTimeIso } from './istDate';

export const DEFAULT_B2B_KYC_REQUIREMENTS: B2bKycRequirementConfig = {
  requirePanDetails: true,
  requireGstDetailsIfRegistered: true,
  requireBankDetails: true,
  requireTradeLicence: false,
  additionalDocsNote: ''
};

export const MAX_KYC_TOTAL_DATAURL_BYTES = 560 * 1024;
export const MAX_SINGLE_KYC_DOC_BYTES = 200 * 1024;

export function isValidIndianPan(pan: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test((pan || '').trim().toUpperCase());
}

export function isValidIndianIfsc(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test((ifsc || '').trim().toUpperCase());
}

export function isValidIndianPincode(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test((pin || '').trim());
}

export function describeKycDocumentType(docType: B2bKycDocumentType, lang: AppLanguage = 'en'): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  switch (docType) {
    case 'PAN_CARD':
      return isHi ? 'PAN कार्ड फोटो' : 'PAN Card Photo';
    case 'GST_CERTIFICATE':
      return isHi ? 'GST पंजीकरण सर्टिफ़िकेट' : 'GST Registration Certificate';
    case 'BANK_PROOF_CHEQUE':
      return isHi ? 'कैंसल्ड चेक / बैंक पासबुक' : 'Cancelled Cheque / Bank Proof';
    case 'SHOP_TRADE_LICENCE':
      return isHi ? 'दुकान / फ़र्म लाइसेंस' : 'Shop / Trade Licence';
    case 'FSSAI_OR_DRUG_LICENCE':
      return isHi ? 'FSSAI / ड्रग लाइसेंस' : 'FSSAI / Drug Licence';
    default:
      return isHi ? 'अन्य कमर्शियल दस्तावेज़' : 'Other Commercial Document';
  }
}

export function estimateKycAttachmentsSizeBytes(docs: readonly B2bKycDocumentAttachment[]): number {
  return docs.reduce((sum, d) => sum + (d.dataUrl ? d.dataUrl.length : d.sizeBytes || 0), 0);
}

export function validateB2bCommercialKycProfile(
  profile: B2bCommercialKycProfile,
  requirements: B2bKycRequirementConfig = DEFAULT_B2B_KYC_REQUIREMENTS,
  lang: AppLanguage = 'en'
): { ok: true; normalized: B2bCommercialKycProfile } | { ok: false; errors: string[] } {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const errors: string[] = [];

  const firmLegalName = (profile.firmLegalName || '').trim();
  const ownerContactName = (profile.ownerContactName || '').trim();
  const mobile = (profile.mobile || '').replace(/\D/g, '').slice(-10);
  const email = (profile.email || '').trim().toLowerCase();
  const pan = (profile.incomeTaxPan || '').trim().toUpperCase();
  const gstin = (profile.gstin || '').trim().toUpperCase();
  const billingAddress = (profile.billingAddress || '').trim();
  const city = (profile.city || '').trim();
  const stateCode = (profile.stateCode || '29').trim().padStart(2, '0').slice(0, 2);
  const pincode = (profile.pincode || '').trim();
  const holder = (profile.bankAccountHolderName || '').trim();
  const bankName = (profile.bankName || '').trim();
  const accNo = (profile.bankAccountNumber || '').replace(/\s+/g, '');
  const ifsc = (profile.bankIfscCode || '').trim().toUpperCase();
  const docs = Array.isArray(profile.documents) ? profile.documents : [];

  if (firmLegalName.length < 2) errors.push(isHi ? 'फ़र्म / व्यवसाय का कानूनी नाम आवश्यक है।' : 'Firm / Legal Business Name is required.');
  if (ownerContactName.length < 2) errors.push(isHi ? 'मालिक / संपर्क व्यक्ति का नाम आवश्यक है।' : 'Owner / Contact Person Name is required.');
  if (!isValidIndianMobile(mobile)) errors.push(isHi ? 'सही 10 अंकों का भारतीय मोबाइल नंबर डालें।' : 'Enter a valid 10-digit Indian mobile number.');
  if (billingAddress.length < 5) errors.push(isHi ? 'पूरा बिलिंग पता (कम से कम 5 अक्षर) दर्ज करें।' : 'Enter complete billing address (at least 5 characters).');
  if (city.length < 2) errors.push(isHi ? 'शहर का नाम आवश्यक है।' : 'City name is required.');
  if (!isValidIndianPincode(pincode)) errors.push(isHi ? 'सही 6 अंकों का भारतीय पिनकोड डालें।' : 'Enter a valid 6-digit Indian pincode.');

  if (requirements.requirePanDetails) {
    if (!isValidIndianPan(pan)) errors.push(isHi ? 'सही 10 अंकों का PAN नंबर डालें (उदा. ABCDE1234F)।' : 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).');
    if (!docs.some((d) => d.docType === 'PAN_CARD' && Boolean(d.dataUrl))) errors.push(isHi ? 'कृपया PAN कार्ड की फोटो / कॉपी अपलोड करें।' : 'Please upload a PAN Card photo / copy.');
  } else if (pan && !isValidIndianPan(pan)) {
    errors.push(isHi ? 'PAN नंबर का फ़ॉर्मेट सही नहीं है (ABCDE1234F)।' : 'PAN number format is invalid (ABCDE1234F).');
  }

  if (profile.gstRegistered) {
    if (!isValidGSTINWithChecksum(gstin)) errors.push(isHi ? 'सही 15 अंकों का GSTIN दर्ज करें (चेकसम सहित)।' : 'Enter a valid 15-character GSTIN (with valid checksum).');
    if (requirements.requireGstDetailsIfRegistered && !docs.some((d) => d.docType === 'GST_CERTIFICATE' && Boolean(d.dataUrl))) {
      errors.push(isHi ? 'GST पंजीकृत फ़र्म के लिए GST सर्टिफ़िकेट अपलोड करें।' : 'Please upload the GST Registration Certificate.');
    }
  }

  if (requirements.requireBankDetails) {
    if (holder.length < 2 || bankName.length < 2 || accNo.length < 8 || accNo.length > 20 || !/^[0-9]+$/.test(accNo)) {
      errors.push(isHi ? 'सही बैंक खाता धारक नाम, बैंक नाम और खाता संख्या (8–20 अंक) दर्ज करें।' : 'Enter valid Bank Account Holder Name, Bank Name, and Account Number (8–20 digits).');
    }
    if (!isValidIndianIfsc(ifsc)) errors.push(isHi ? 'सही 11 अंकों का IFSC कोड दर्ज करें (उदा. SBIN0001234)।' : 'Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
  } else if (ifsc && !isValidIndianIfsc(ifsc)) {
    errors.push(isHi ? 'IFSC कोड का फ़ॉर्मेट सही नहीं है (उदा. SBIN0001234)।' : 'IFSC code format is invalid (e.g. SBIN0001234).');
  }

  if (requirements.requireTradeLicence && !(profile.tradeLicenceNumber || '').trim() && !docs.some((d) => d.docType === 'SHOP_TRADE_LICENCE' || d.docType === 'FSSAI_OR_DRUG_LICENCE')) {
    errors.push(isHi ? 'दुकान / फ़र्म / FSSAI लाइसेंस नंबर या दस्तावेज़ आवश्यक है।' : 'Shop / Trade / FSSAI Licence number or document is required.');
  }

  const totalBytes = estimateKycAttachmentsSizeBytes(docs);
  if (totalBytes > MAX_KYC_TOTAL_DATAURL_BYTES) {
    errors.push(
      isHi
        ? `कुल दस्तावेज़ आकार सीमा (${Math.round(MAX_KYC_TOTAL_DATAURL_BYTES / 1024)} KB) से अधिक है — कृपया बड़ी फ़ाइल हटाकर फिर अपलोड करें।`
        : `Total uploaded document size exceeds the free cloud limit (${Math.round(MAX_KYC_TOTAL_DATAURL_BYTES / 1024)} KB) — remove a large file or upload a smaller photo.`
    );
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    normalized: {
      ...profile,
      firmLegalName,
      tradeShopName: (profile.tradeShopName || '').trim() || undefined,
      ownerContactName,
      mobile,
      email,
      incomeTaxPan: pan,
      gstin: profile.gstRegistered ? gstin : undefined,
      tradeLicenceNumber: (profile.tradeLicenceNumber || '').trim() || undefined,
      billingAddress,
      deliveryAddress: (profile.deliveryAddress || '').trim() || billingAddress,
      city,
      stateCode,
      pincode,
      bankAccountHolderName: holder,
      bankName,
      bankAccountNumber: accNo,
      bankIfscCode: ifsc,
      upiId: (profile.upiId || '').trim() || undefined,
      documents: docs,
      notes: (profile.notes || '').trim() || undefined,
      submittedAtIst: profile.submittedAtIst || getIstDateTimeIso()
    }
  };
}

export async function compressKycFileToDataUrl(file: File): Promise<{ ok: true; dataUrl: string; mimeType: string; sizeBytes: number } | { ok: false; error: string }> {
  if (!file) return { ok: false, error: 'No file selected.' };
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isImage && !isPdf) return { ok: false, error: 'Only JPG, PNG, WebP images or PDF documents are supported.' };

  const readAsDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(blob);
    });

  if (isPdf) {
    if (file.size > 140 * 1024) {
      return { ok: false, error: 'PDF must be under 140 KB (or take a photo of the certificate — photos are auto-compressed).' };
    }
    const dataUrl = await readAsDataUrl(file);
    return { ok: true, dataUrl, mimeType: 'application/pdf', sizeBytes: dataUrl.length };
  }

  try {
    const rawDataUrl = await readAsDataUrl(file);
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      if (rawDataUrl.length > MAX_SINGLE_KYC_DOC_BYTES) return { ok: false, error: 'Image is too large for free-tier cloud storage.' };
      return { ok: true, dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg', sizeBytes: rawDataUrl.length };
    }
    const compressed = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxEdge = 960;
          const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(rawDataUrl); return; }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let out = canvas.toDataURL('image/jpeg', 0.68);
          if (out.length > MAX_SINGLE_KYC_DOC_BYTES) out = canvas.toDataURL('image/jpeg', 0.45);
          resolve(out);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
    if (compressed.length > MAX_SINGLE_KYC_DOC_BYTES) {
      return { ok: false, error: 'Compressed image still exceeds 200 KB — please capture a clearer, closer crop.' };
    }
    return { ok: true, dataUrl: compressed, mimeType: 'image/jpeg', sizeBytes: compressed.length };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not process document.' };
  }
}

export function buildRetailerMasterFromB2bConnection(
  connection: B2bBusinessConnection,
  kyc?: B2bCommercialKycProfile | null
): Retailer {
  const srcKyc = kyc ?? connection.retailerKyc;
  const gstin = (srcKyc?.gstin || connection.retailerGstin || '').trim().toUpperCase();
  const stateCode = (srcKyc?.stateCode || (gstin.length >= 2 ? gstin.slice(0, 2) : '29')).padStart(2, '0');
  const addressParts = [
    srcKyc?.billingAddress || '',
    srcKyc?.pincode ? `PIN ${srcKyc.pincode}` : ''
  ].filter(Boolean);
  return {
    id: `ret_b2b_${connection.retailerTenantId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 36)}`,
    name: srcKyc?.firmLegalName || connection.retailerBusinessName,
    gstin: gstin || undefined,
    phone: (srcKyc?.mobile || connection.retailerPhone || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999',
    address: addressParts.join(', ') || `${srcKyc?.city || connection.retailerCity || 'India'}`,
    city: srcKyc?.city || connection.retailerCity || 'India',
    stateCode,
    territory: connection.terms.deliveryTerritory || 'General Territory',
    segment: 'B_REGULAR',
    creditLimit: Math.max(0, connection.terms.creditLimitINR || 50000),
    outstandingBalance: 0,
    active: true,
    version: 1,
    detailsPending: !srcKyc,
    partyKind: 'retailer'
  };
}
