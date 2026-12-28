import type {
  AppLanguage,
  RetailDocumentType,
  RetailGstStatus,
  RetailScreenKey,
  RetailShopConfig,
  RetailShopSize,
  RetailShopType
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';

export function rText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

export const RETAIL_SHOP_TYPES: ReadonlyArray<{
  id: RetailShopType;
  labelEn: string;
  labelHinglish: string;
  descEn: string;
  descHinglish: string;
}> = [
  {
    id: 'GENERAL_KIRANA',
    labelEn: 'General / Kirana Store',
    labelHinglish: 'जनरल / किराना दुकान',
    descEn: 'Quick keys, weighed loose items (kg/gm or ₹ amount), MRP guard & fast barcode scan.',
    descHinglish: 'Quick-Key टाइल्स, खुले व तौल वाले आइटम (kg/₹ से), MRP सुरक्षा और तेज़ स्कैन।'
  },
  {
    id: 'GARMENTS_FOOTWEAR',
    labelEn: 'Garments & Footwear',
    labelHinglish: 'कपड़े और जूते (Garments & Footwear)',
    descEn: 'Size/colour barcode tags, easy exchanges, credit notes & seasonal discounts.',
    descHinglish: 'साइज़/रंग टैग स्कैन, आसान एक्सचेंज, Credit Note और त्योहार छूट।'
  },
  {
    id: 'MOBILE_ELECTRONICS',
    labelEn: 'Mobile & Electronics',
    labelHinglish: 'मोबाइल और इलेक्ट्रॉनिक्स',
    descEn: 'Serial/IMEI notes on bills, high-value Tax Invoices & warranty receipts.',
    descHinglish: 'बिल पर Serial/IMEI नंबर, GST Tax Invoice और वारंटी रसीद।'
  },
  {
    id: 'HARDWARE_ELECTRICAL',
    labelEn: 'Hardware & Electrical',
    labelHinglish: 'हार्डवेयर और इलेक्ट्रिकल',
    descEn: 'Box-to-piece units conversion, contractor price tiers, quantity slabs & weighed nails/wire.',
    descHinglish: 'बॉक्स-से-पीस यूनिट, मिस्त्री/ठेकेदार रेट टियर, स्लैब छूट और तौल वाले आइटम।'
  }
] as const;

export const RETAIL_SHOP_SIZES: ReadonlyArray<{
  id: RetailShopSize;
  labelEn: string;
  labelHinglish: string;
  hintEn: string;
  hintHinglish: string;
}> = [
  { id: 'MICRO', labelEn: 'Micro (1 Counter)', labelHinglish: 'छोटी दुकान (Micro)', hintEn: '1 till, owner billing', hintHinglish: '1 काउंटर, मालिक द्वारा बिलिंग' },
  { id: 'SMALL', labelEn: 'Small (1–2 Tills)', labelHinglish: 'स्मॉल दुकान (Small)', hintEn: 'Owner + 1–2 cashiers', hintHinglish: '1–2 कैशियर, Hold/Resume' },
  { id: 'MEDIUM', labelEn: 'Medium (3–5 Tills)', labelHinglish: 'मीडियम (Medium)', hintEn: 'Shifts, manager PIN & tiers', hintHinglish: 'शिफ्ट, Manager PIN और रेट टियर' },
  { id: 'LARGE', labelEn: 'Large / Multi-Outlet', labelHinglish: 'बड़ी / कई दुकानें (Large)', hintEn: 'All screens & multi-till controls', hintHinglish: 'सभी स्क्रीन और कई काउंटर कंट्रोल' }
] as const;

export const RETAIL_GST_STATUS_OPTIONS: ReadonlyArray<{
  id: RetailGstStatus;
  labelEn: string;
  labelHinglish: string;
  docType: RetailDocumentType;
  docLabelEn: string;
  docLabelHinglish: string;
}> = [
  {
    id: 'UNREGISTERED',
    labelEn: 'Unregistered (No GSTIN)',
    labelHinglish: 'बिना GST (Unregistered)',
    docType: 'CASH_MEMO',
    docLabelEn: 'Cash Memo',
    docLabelHinglish: 'Cash Memo (नकद रसीद)'
  },
  {
    id: 'COMPOSITION',
    labelEn: 'Composition GST Dealer',
    labelHinglish: 'Composition GST डीलर',
    docType: 'BILL_OF_SUPPLY',
    docLabelEn: 'Bill of Supply',
    docLabelHinglish: 'Bill of Supply (Composition)'
  },
  {
    id: 'REGULAR',
    labelEn: 'Regular GST Registered',
    labelHinglish: 'Regular GST रजिस्टर्ड',
    docType: 'TAX_INVOICE',
    docLabelEn: 'Tax Invoice',
    docLabelHinglish: 'GST Tax Invoice'
  }
] as const;

/** Strictly maps RetailFlow GST status -> Indian statutory document type. */
export function resolveRetailDocumentType(gstStatus: RetailGstStatus): RetailDocumentType {
  if (gstStatus === 'REGULAR') return 'TAX_INVOICE';
  if (gstStatus === 'COMPOSITION') return 'BILL_OF_SUPPLY';
  return 'CASH_MEMO';
}

export function getRetailDocumentLabel(docType: RetailDocumentType, lang: AppLanguage = 'en'): string {
  if (docType === 'TAX_INVOICE') return rText(lang, 'TAX INVOICE', 'GST Tax Invoice');
  if (docType === 'BILL_OF_SUPPLY') return rText(lang, 'BILL OF SUPPLY', 'Bill of Supply');
  return rText(lang, 'CASH MEMO', 'Cash Memo');
}

/** Switches matching RetailFlow screens ON/OFF cleanly based on shopType and shopSize. */
export function computeRetailEnabledScreens(
  shopType: RetailShopType,
  shopSize: RetailShopSize
): RetailScreenKey[] {
  const screens = new Set<RetailScreenKey>([
    'counter_pos',
    'quick_keys',
    'returns_voids',
    'missed_sales',
    'thermal_receipts'
  ]);

  if (shopType === 'GENERAL_KIRANA' || shopType === 'HARDWARE_ELECTRICAL') {
    screens.add('weighed_loose');
  }
  if (shopType === 'GARMENTS_FOOTWEAR') {
    screens.add('size_color_tags');
  }
  if (shopType === 'MOBILE_ELECTRONICS') {
    screens.add('serial_imei');
  }

  if (shopSize !== 'MICRO') {
    screens.add('hold_resume');
    screens.add('shifts_tills');
  }
  if (shopSize === 'MEDIUM' || shopSize === 'LARGE' || shopType === 'HARDWARE_ELECTRICAL') {
    screens.add('customer_tiers');
  }

  return Array.from(screens);
}

export function buildRetailShopConfig(input: {
  shopType: RetailShopType;
  shopSize: RetailShopSize;
  gstStatus: RetailGstStatus;
  language: 'en' | 'hinglish';
  wizardCompleted?: boolean;
}): RetailShopConfig {
  return {
    shopType: input.shopType,
    shopSize: input.shopSize,
    gstStatus: input.gstStatus,
    language: input.language,
    documentType: resolveRetailDocumentType(input.gstStatus),
    enabledScreens: computeRetailEnabledScreens(input.shopType, input.shopSize),
    wizardCompleted: input.wizardCompleted ?? true,
    updatedAt: getIstDateTimeIso()
  };
}

const CONFIG_PREFIX = 'distflow_retail_cfg_v52_';

export function loadRetailShopConfig(tenantId: string): RetailShopConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${CONFIG_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RetailShopConfig>;
        if (parsed.shopType && parsed.shopSize && parsed.gstStatus) {
          return {
            shopType: parsed.shopType,
            shopSize: parsed.shopSize,
            gstStatus: parsed.gstStatus,
            language: parsed.language === 'hinglish' ? 'hinglish' : 'en',
            documentType: resolveRetailDocumentType(parsed.gstStatus),
            enabledScreens:
              Array.isArray(parsed.enabledScreens) && parsed.enabledScreens.length > 0
                ? parsed.enabledScreens
                : computeRetailEnabledScreens(parsed.shopType, parsed.shopSize),
            wizardCompleted: Boolean(parsed.wizardCompleted),
            updatedAt: parsed.updatedAt || getIstDateTimeIso()
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return buildRetailShopConfig({
    shopType: 'GENERAL_KIRANA',
    shopSize: 'SMALL',
    gstStatus: 'REGULAR',
    language: 'en',
    // Pre-configured Annapurna Kirana Demo opens straight into Counter POS without blocking on first-run setup!
    wizardCompleted: tenantId === 'demo-kirana-annapurna'
  });
}

export function saveRetailShopConfig(tenantId: string, config: RetailShopConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${CONFIG_PREFIX}${tenantId}`, JSON.stringify(config));
    }
  } catch {
    // ignore storage errors
  }
}
