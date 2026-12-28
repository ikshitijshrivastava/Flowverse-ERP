import { AppLanguage } from '../types/domain';
import { AppTabId } from './helpIndex';

export type NavGroupId =
  | 'sales'
  | 'buy'
  | 'stock'
  | 'money'
  | 'field'
  | 'reports'
  | 'setup'
  | 'simple';

export interface NavGroupVisualMeta {
  id: NavGroupId;
  shortChipEn: string;
  shortChipHi: string;
  shortChipHinglish: string;
  titleEn: string;
  titleHi: string;
  titleHinglish: string;
  subtitleEn: string;
  subtitleHi: string;
  subtitleHinglish: string;
  headerBg: string;
  headerText: string;
  accentBar: string;
  dotColor: string;
  iconBoxBg: string;
  iconColor: string;
}

export const NAV_GROUP_META: Record<NavGroupId, NavGroupVisualMeta> = {
  simple: {
    id: 'simple',
    shortChipEn: 'Core',
    shortChipHi: 'मुख्य',
    shortChipHinglish: 'मेन',
    titleEn: 'Daily Essentials',
    titleHi: 'रोज़मर्रा के मुख्य काम',
    titleHinglish: 'रोज़ के Main काम',
    subtitleEn: '5 core screens for everyday billing & stock',
    subtitleHi: 'बिलिंग, स्टॉक और वसूल के 5 ज़रूरी स्क्रीन',
    subtitleHinglish: 'Bill, Stock और वसूली की 5 Main Screens',
    headerBg: 'bg-indigo-50/90',
    headerText: 'text-indigo-950',
    accentBar: 'border-l-indigo-600',
    dotColor: 'bg-indigo-600',
    iconBoxBg: 'bg-indigo-100',
    iconColor: 'text-indigo-700'
  },
  sales: {
    id: 'sales',
    shortChipEn: 'Sales',
    shortChipHi: 'बिक्री',
    shortChipHinglish: 'Sales',
    titleEn: 'Daily Sales & Billing',
    titleHi: 'बिक्री और बिलिंग',
    titleHinglish: 'रोज़ की Sales और Billing',
    subtitleEn: 'Bills, quick counter sale, customer orders & schemes',
    subtitleHi: 'GST बिल, क्विक सेल, ऑर्डर और स्कीम',
    subtitleHinglish: 'GST Bill, Quick Sale, Order और Schemes',
    headerBg: 'bg-indigo-50/90',
    headerText: 'text-indigo-950',
    accentBar: 'border-l-indigo-600',
    dotColor: 'bg-indigo-600',
    iconBoxBg: 'bg-indigo-100',
    iconColor: 'text-indigo-700'
  },
  buy: {
    id: 'buy',
    shortChipEn: 'Buy',
    shortChipHi: 'खरीद',
    shortChipHinglish: 'Buy (खरीद)',
    titleEn: 'Buy & Suppliers',
    titleHi: 'खरीद और सप्लायर',
    titleHinglish: 'Buy (खरीद और सप्लायर)',
    subtitleEn: 'Purchase bills, e-Invoice QR, GRN & supplier dues',
    subtitleHi: 'खरीद बिल, e-Invoice QR, GRN और सप्लायर बकाया',
    subtitleHinglish: 'Purchase Bill, e-Invoice QR, GRN और Supplier बकाया',
    headerBg: 'bg-teal-50/90',
    headerText: 'text-teal-950',
    accentBar: 'border-l-teal-600',
    dotColor: 'bg-teal-600',
    iconBoxBg: 'bg-teal-100',
    iconColor: 'text-teal-700'
  },
  stock: {
    id: 'stock',
    shortChipEn: 'Stock',
    shortChipHi: 'स्टॉक',
    shortChipHinglish: 'Stock',
    titleEn: 'Purchase & Stock',
    titleHi: 'खरीद और गोदाम स्टॉक',
    titleHinglish: 'Purchase और गोदाम Stock',
    subtitleEn: 'Buy bills, e-Invoice QR, FEFO batches & rack count',
    subtitleHi: 'खरीद बिल, e-Invoice QR, स्टॉक और गिनती',
    subtitleHinglish: 'Purchase Bill, e-Invoice QR, Batch और Rack गिनती',
    headerBg: 'bg-emerald-50/90',
    headerText: 'text-emerald-950',
    accentBar: 'border-l-emerald-600',
    dotColor: 'bg-emerald-600',
    iconBoxBg: 'bg-emerald-100',
    iconColor: 'text-emerald-700'
  },
  money: {
    id: 'money',
    shortChipEn: 'Money',
    shortChipHi: 'खाता',
    shortChipHinglish: 'खाता',
    titleEn: 'Money & Accounts',
    titleHi: 'वसूली, खाता और हिसाब',
    titleHinglish: 'Payment वसूली, खाता और Accounts',
    subtitleEn: 'Collections, party khata, vendor dues & P&L books',
    subtitleHi: 'वसूली, पार्टी खाता, उधार और नफा-नुकसान',
    subtitleHinglish: 'Payment वसूली, Party खाता, Day Close और Books',
    headerBg: 'bg-amber-50/90',
    headerText: 'text-amber-950',
    accentBar: 'border-l-amber-600',
    dotColor: 'bg-amber-600',
    iconBoxBg: 'bg-amber-100',
    iconColor: 'text-amber-700'
  },
  field: {
    id: 'field',
    shortChipEn: 'Field',
    shortChipHi: 'फील्ड',
    shortChipHinglish: 'Field',
    titleEn: 'Field Team & Delivery',
    titleHi: 'फील्ड सेल्स और डिलीवरी',
    titleHinglish: 'Field टीम और Delivery',
    subtitleEn: 'Beat visits, offline orders, van dispatch & POD',
    subtitleHi: 'दुकान विजिट, ऑफलाइन ऑर्डर और डिलीवरी',
    subtitleHinglish: 'दुकान Visit, Offline Order और Van POD',
    headerBg: 'bg-sky-50/90',
    headerText: 'text-sky-950',
    accentBar: 'border-l-sky-600',
    dotColor: 'bg-sky-600',
    iconBoxBg: 'bg-sky-100',
    iconColor: 'text-sky-700'
  },
  reports: {
    id: 'reports',
    shortChipEn: 'Reports',
    shortChipHi: 'रिपोर्ट',
    shortChipHinglish: 'Reports',
    titleEn: 'Reports, GST & Brands',
    titleHi: 'रिपोर्ट, टैली और ब्रांड',
    titleHinglish: 'Reports, Tally और GST',
    subtitleEn: 'BI analytics, Tally XML, GSTR-1 & principal claims',
    subtitleHi: 'बिज़नेस रिपोर्ट, टैली, GSTR-1 और कंपनी क्लेम',
    subtitleHinglish: 'Profit Report, Tally XML, GSTR-1 और Brand Claim',
    headerBg: 'bg-violet-50/90',
    headerText: 'text-violet-950',
    accentBar: 'border-l-violet-600',
    dotColor: 'bg-violet-600',
    iconBoxBg: 'bg-violet-100',
    iconColor: 'text-violet-700'
  },
  setup: {
    id: 'setup',
    shortChipEn: 'Setup',
    shortChipHi: 'सेटिंग्स',
    shortChipHinglish: 'Setup',
    titleEn: 'Setup, Controls & Help',
    titleHi: 'मास्टर्स, नियम और मदद',
    titleHinglish: 'Setup, Masters, Rules और Help',
    subtitleEn: 'Parties, items, exceptions, team, GST settings & backup',
    subtitleHi: 'पार्टी/आइटम, अपवाद, स्टाफ, बैकअप और मदद',
    subtitleHinglish: 'Party/Items, Exceptions, Team, भाषा और Backup',
    headerBg: 'bg-slate-100/95',
    headerText: 'text-slate-900',
    accentBar: 'border-l-slate-700',
    dotColor: 'bg-slate-600',
    iconBoxBg: 'bg-slate-200/80',
    iconColor: 'text-slate-700'
  }
};

export interface ScreenMicroHelp {
  en: string;
  hi: string;
  hinglish: string;
}

export const SCREEN_MICRO_HELP: Record<AppTabId, ScreenMicroHelp> = {
  dashboard: { en: "Today's summary & To-Fix tasks", hi: 'आज का सारांश और ज़रूरी काम', hinglish: 'आज का Summary और To-Fix काम' },
  billing: { en: 'GST bills, Quick Sale, PDF & WhatsApp', hi: 'GST बिल, क्विक सेल और PDF', hinglish: 'GST Bill, Quick Sale, PDF और WhatsApp' },
  orders: { en: 'Customer orders & convert to bill', hi: 'ग्राहक ऑर्डर और बिल बनाएं', hinglish: 'Customer Orders और 1-Tap Bill बनाएं' },
  schemes: { en: 'Discounts, free qty & godown transfer', hi: 'स्कीम, फ्री माल और ट्रांसफर', hinglish: 'Discount Schemes, Free Qty और Transfer' },
  procurement: { en: 'Quick buy bill, e-Invoice QR & GRN', hi: 'खरीद बिल, QR स्कैन और GRN', hinglish: 'Quick Purchase Bill, QR स्कैन और GRN' },
  inventory: { en: 'Live stock, expiry & reorder alerts', hi: 'स्टॉक, एक्सपायरी और कम माल', hinglish: 'Live Stock, Expiry और Reorder Alert' },
  stockAudit: { en: 'Physical count by rack & adjust', hi: 'रैक अनुसार गिनती और सुधार', hinglish: 'Rack के हिसाब से गिनती और Stock Adjust' },
  collections: { en: 'Receive money, Cheque Register & WhatsApp', hi: 'पेमेंट वसूली, चेक रजिस्टर और रिमाइंडर', hinglish: 'Payment वसूली, Cheque Register और WhatsApp' },
  dayClose: { en: 'Cash in hand vs system, UPI & lock day', hi: 'दिन की क्लोज़िंग, नकद मिलान और लॉक', hinglish: 'Cash in Hand, UPI Tally और दिन Lock करें' },
  ledger: { en: 'Customer khata & bill statement', hi: 'ग्राहक खाता और बकाया स्टेटमेंट', hinglish: 'Party खाता और बकाया Statement' },
  payables: { en: 'Supplier bills, ITC & GSTR-3B', hi: 'सप्लायर बिल, ITC और भुगतान', hinglish: 'Supplier Bills, ITC और GSTR-3B' },
  cashbook: { en: 'Daily cash flow, expenses & P&L', hi: 'रोज़ का कैशबुक और खर्च', hinglish: 'रोज़ का Cashbook, खर्च और Profit/Loss' },
  accounting: { en: 'Journal, Trial Balance & Bank Recon', hi: 'जर्नल, ट्रायल बैलेंस और बैंक', hinglish: 'Journal, Trial Balance और Bank Recon' },
  sfa: { en: 'Beat plan, check-in & offline orders', hi: 'दुकान विजिट और ऑफलाइन ऑर्डर', hinglish: 'Beat प्लान, Check-in और Offline Order' },
  delivery: { en: 'Van dispatch, signature POD & cash', hi: 'वैन डिलीवरी, साइन और नकद', hinglish: 'Van Dispatch, Customer Sign और Cash' },
  analytics: { en: 'Sales trends, margins & KPIs', hi: 'बिक्री और मुनाफे की रिपोर्ट', hinglish: 'Sales Report, Margin और Business KPIs' },
  erp: { en: 'Tally XML, SAP CSV & GSTR-1 export', hi: 'टैली XML और GSTR-1 फाइलिंग', hinglish: 'Tally XML, SAP CSV और GSTR-1 Export' },
  principal: { en: 'Brand claims & principal dashboard', hi: 'कंपनी क्लेम और ब्रांड पोर्टल', hinglish: 'Company Claims और Brand पोर्टल' },
  masters: { en: 'Customers, suppliers, items & racks', hi: 'ग्राहक, सप्लायर और आइटम', hinglish: 'Customers, Suppliers, Items और Racks' },
  exceptions: { en: 'Approve overrides & monthly report', hi: 'अपवाद मंज़ूरी और मासिक रिपोर्ट', hinglish: 'Exceptions Approve करें और Monthly Report' },
  settings: { en: 'Company GSTIN, UPI, bank & approval rules', hi: 'कंपनी GSTIN, UPI, बैंक और नियम', hinglish: 'Company GSTIN, UPI, भाषा और Rules' },
  team: { en: 'Staff roles & 12-char invite codes', hi: 'स्टाफ रोल और इनवाइट कोड', hinglish: 'Staff Roles और 12-char Invite Code' },
  saas: { en: 'Backup JSON, restore & plan key', hi: 'बैकअप, रिस्टोर और प्लान', hinglish: 'JSON/CSV Backup, Restore और Plan Key' },
  audit: { en: 'Read-only security activity trail', hi: 'सुरक्षा और गतिविधि लॉग', hinglish: 'Security Activity Log (Read-Only)' },
  help: { en: 'Guides, FAQs & raise support ticket', hi: 'मदद गाइड और सपोर्ट टिकट', hinglish: 'Help Guide, FAQs और Support Ticket' },
  suiteHome: { en: 'Switch between DistributionFlow & RetailFlow', hi: 'प्रोडक्ट चुनें', hinglish: 'DistributionFlow और RetailFlow बदलें' },
  retail: { en: 'Offline-first counter POS, MRP guard & khata', hi: 'रिटेल काउंटर बिलिंग और खाता', hinglish: 'Offline काउंटर POS, MRP और ग्राहक खाता' },
  ownerConsole: { en: 'SaaS tenants, keys & vendor ops', hi: 'SaaS टेनेंट और लाइसेंस कंट्रोल', hinglish: 'SaaS Tenants और License Keys' },
  b2bTrade: { en: 'Integrated B2B Marketplace: invites, KYC, Pic/PDF/Excel catalogues, multi-party orders, invoices & payments', hi: 'एकीकृत B2B मार्केटप्लेस: आमंत्रण, KYC, फोटो/PDF/Excel कैटलॉग, ऑर्डर, बिल व भुगतान', hinglish: 'B2B मार्केटप्लेस: आमंत्रण, KYC, कैटलॉग, ऑर्डर, बिल व भुगतान' }
};

export function inferGroupIdFromTitle(title: string): NavGroupId {
  const lower = title.toLowerCase();
  if (lower.includes('simple') || lower.includes('essential') || lower.includes('roz')) return 'simple';
  if (lower.includes('sale') || lower.includes('billing') || lower.includes('bikri') || lower.includes('बिक्री')) return 'sales';
  if (lower.includes('purchase') || lower.includes('stock') || lower.includes('kharid') || lower.includes('खरीद') || lower.includes('स्टॉक')) return 'stock';
  if (lower.includes('money') || lower.includes('account') || lower.includes('vasooli') || lower.includes('khata') || lower.includes('वसूली') || lower.includes('खाता')) return 'money';
  if (lower.includes('field') || lower.includes('delivery') || lower.includes('logistics') || lower.includes('फील्ड')) return 'field';
  if (lower.includes('report') || lower.includes('insight') || lower.includes('erp') || lower.includes('रिपोर्ट')) return 'reports';
  if (lower.includes('setup') || lower.includes('admin') || lower.includes('control') || lower.includes('masters') || lower.includes('सेटिंग्स') || lower.includes('मास्टर्स')) return 'setup';
  return 'sales';
}

export function getGroupTitleForLang(meta: NavGroupVisualMeta, lang: AppLanguage): string {
  if (lang === 'hi') return meta.titleHi;
  if (lang === 'hinglish') return meta.titleHinglish;
  return meta.titleEn;
}

export function getGroupSubtitleForLang(meta: NavGroupVisualMeta, lang: AppLanguage): string {
  if (lang === 'hi') return meta.subtitleHi;
  if (lang === 'hinglish') return meta.subtitleHinglish;
  return meta.subtitleEn;
}

export function getGroupChipForLang(meta: NavGroupVisualMeta, lang: AppLanguage): string {
  if (lang === 'hi') return meta.shortChipHi;
  if (lang === 'hinglish') return meta.shortChipHinglish;
  return meta.shortChipEn;
}

export function getScreenMicroHelp(tabId: AppTabId, lang: AppLanguage): string {
  const entry = SCREEN_MICRO_HELP[tabId];
  if (!entry) return '';
  if (lang === 'hi') return entry.hi;
  if (lang === 'hinglish') return entry.hinglish;
  return entry.en;
}
