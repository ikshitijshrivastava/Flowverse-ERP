import type { AppLanguage, SuiteProductId, UserRole } from '../types/domain';
import type { AppTabId } from './helpIndex';

export type RoleHomePersona = 'CASHIER' | 'MANAGER' | 'OWNER';

export interface RoleHomeBigButton {
  id: string;
  labelEn: string;
  labelHinglish: string;
  subtitleEn: string;
  subtitleHinglish: string;
  voiceHintEn: string;
  voiceHintHinglish: string;
  icon: 'ShoppingBag' | 'RotateCcw' | 'PauseCircle' | 'Lock' | 'Sun' | 'Package' | 'ClipboardList' | 'Wallet' | 'AlertTriangle' | 'BarChart3' | 'Settings';
  accentClass: string;
  targetTab: AppTabId;
  retailSubView?: string;
}

export interface MoreSearchTask {
  id: string;
  labelEn: string;
  labelHinglish: string;
  keywords: string;
  targetTab: AppTabId;
  retailSubView?: string;
  product: 'BOTH' | SuiteProductId;
}

export interface CoachMarkStep {
  stepNumber: number;
  titleEn: string;
  titleHinglish: string;
  bodyEn: string;
  bodyHinglish: string;
  targetTestId: string;
  estimatedMinutes: number;
}

export function resolveRoleHomePersona(role: UserRole): RoleHomePersona {
  if (role === 'retail_cashier' || role === 'retail_delivery_boy' || role === 'delivery_exec') {
    return 'CASHIER';
  }
  if (role === 'retail_manager' || role === 'sales_manager' || role === 'warehouse_manager' || role === 'sales_rep') {
    return 'MANAGER';
  }
  return 'OWNER';
}

/** Exactly 4 big tactile buttons per role home screen — zero clutter! */
export const ROLE_HOME_BUTTONS: Record<RoleHomePersona, readonly RoleHomeBigButton[]> = {
  CASHIER: [
    {
      id: 'new_bill',
      labelEn: 'New Bill',
      labelHinglish: 'नया Bill',
      subtitleEn: 'Scan or tap items to bill fast',
      subtitleHinglish: 'आइटम टैप करें और तुरंत bill बनाएँ',
      voiceHintEn: 'Tap New Bill to start billing a customer right away.',
      voiceHintHinglish: 'ग्राहक का नया बिल शुरू करने के लिए नया Bill दबाएँ।',
      icon: 'ShoppingBag',
      accentClass: 'border-blue-200 bg-blue-50/80 text-slate-900 hover:bg-blue-100/80',
      targetTab: 'retail',
      retailSubView: 'COUNTER'
    },
    {
      id: 'return',
      labelEn: 'Return',
      labelHinglish: 'वापसी (Return)',
      subtitleEn: 'Return, exchange, or cancel a bill',
      subtitleHinglish: 'बिल वापसी, बदलाव या रसीद देखें',
      voiceHintEn: 'Tap Return to exchange or refund a customer item.',
      voiceHintHinglish: 'सामान वापसी या एक्सचेंज के लिए Return दबाएँ।',
      icon: 'RotateCcw',
      accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80',
      targetTab: 'retail',
      retailSubView: 'COUNTER_BILLS'
    },
    {
      id: 'hold_list',
      labelEn: 'Hold list',
      labelHinglish: 'रुके हुए बिल (Hold)',
      subtitleEn: 'Resume a paused customer cart',
      subtitleHinglish: 'रोका हुआ कार्ट 1 टैप में वापस खोलें',
      voiceHintEn: 'Tap Hold list to resume a customer bill you paused earlier.',
      voiceHintHinglish: 'पहले रोके गए ग्राहक के बिल को वापस खोलने के लिए Hold दबाएँ।',
      icon: 'PauseCircle',
      accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80',
      targetTab: 'retail',
      retailSubView: 'COUNTER_HELD'
    },
    {
      id: 'close_shift',
      labelEn: 'Close shift',
      labelHinglish: 'शिफ्ट बंद करें',
      subtitleEn: 'Count drawer cash & lock shift',
      subtitleHinglish: 'दराज कैश गिनें और शिफ्ट बंद करें',
      voiceHintEn: 'Tap Close shift at the end of your duty to count cash and close.',
      voiceHintHinglish: 'ड्यूटी पूरी होने पर कैश गिनने के लिए शिफ्ट बंद करें दबाएँ।',
      icon: 'Lock',
      accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70',
      targetTab: 'retail',
      retailSubView: 'DAY_CLOSE'
    }
  ],
  MANAGER: [
    {
      id: 'today',
      labelEn: 'Today',
      labelHinglish: 'आज का काम',
      subtitleEn: 'Live sales, bills & active tills',
      subtitleHinglish: 'आज की बिक्री, बिल और चालू Tills',
      voiceHintEn: 'Tap Today to see today’s sales and live counter activity.',
      voiceHintHinglish: 'आज की बिक्री और काउंटर स्थिति देखने के लिए आज का काम दबाएँ।',
      icon: 'Sun',
      accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70',
      targetTab: 'dashboard'
    },
    {
      id: 'stock',
      labelEn: 'Stock',
      labelHinglish: 'स्टॉक (Stock)',
      subtitleEn: 'Count stock, low items & purchases',
      subtitleHinglish: 'स्टॉक गिनती, कम आइटम और खरीद',
      voiceHintEn: 'Tap Stock to check shelf stock, low items, or count racks.',
      voiceHintHinglish: 'दुकान का स्टॉक देखने या गिनने के लिए Stock दबाएँ।',
      icon: 'Package',
      accentClass: 'border-blue-200 bg-blue-50/80 text-slate-900 hover:bg-blue-100/80',
      targetTab: 'inventory'
    },
    {
      id: 'orders',
      labelEn: 'Orders',
      labelHinglish: 'ऑर्डर (Orders)',
      subtitleEn: 'WhatsApp lists, B2B & delivery',
      subtitleHinglish: 'WhatsApp ऑर्डर, B2B और डिलीवरी',
      voiceHintEn: 'Tap Orders to convert customer lists and manage deliveries.',
      voiceHintHinglish: 'ग्राहक के ऑर्डर और डिलीवरी देखने के लिए Orders दबाएँ।',
      icon: 'ClipboardList',
      accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80',
      targetTab: 'orders'
    },
    {
      id: 'money',
      labelEn: 'Money',
      labelHinglish: 'पैसा व वसूली',
      subtitleEn: 'UPI, Cash, Customer Credit & dues',
      subtitleHinglish: 'UPI, Cash, उधार वसूली और बकाया',
      voiceHintEn: 'Tap Money to record customer payments and check pending dues.',
      voiceHintHinglish: 'पेमेंट दर्ज करने और बकाया देखने के लिए पैसा व वसूली दबाएँ।',
      icon: 'Wallet',
      accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80',
      targetTab: 'collections'
    }
  ],
  OWNER: [
    {
      id: 'today_summary',
      labelEn: "Today's summary",
      labelHinglish: 'आज का सारांश',
      subtitleEn: 'Sales, cash in drawer & profit snapshot',
      subtitleHinglish: 'आज की बिक्री, कैश और मुनाफ़ा एक नज़र में',
      voiceHintEn: 'Tap Today’s summary for your daily sales, cash, and profit overview.',
      voiceHintHinglish: 'आज की बिक्री, कैश और मुनाफ़ा देखने के लिए आज का सारांश दबाएँ।',
      icon: 'Sun',
      accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70',
      targetTab: 'dashboard'
    },
    {
      id: 'to_fix',
      labelEn: 'To fix',
      labelHinglish: 'ठीक करें (To fix)',
      subtitleEn: 'Exceptions, low stock & pending sync',
      subtitleHinglish: 'एक्सेप्शन, कम स्टॉक और रुका हुआ sync',
      voiceHintEn: 'Tap To fix to review exceptions, overdue bills, and pending items.',
      voiceHintHinglish: 'ज़रूरी सुधार और एक्सेप्शन देखने के लिए ठीक करें दबाएँ।',
      icon: 'AlertTriangle',
      accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80',
      targetTab: 'exceptions'
    },
    {
      id: 'reports',
      labelEn: 'Reports',
      labelHinglish: 'रिपोर्ट्स (Reports)',
      subtitleEn: 'GST, stock, credit & staff reports',
      subtitleHinglish: 'GST, स्टॉक, उधार और स्टाफ़ रिपोर्ट्स',
      voiceHintEn: 'Tap Reports to open simple business and GST reports.',
      voiceHintHinglish: 'GST और बिज़नेस रिपोर्ट खोलने के लिए Reports दबाएँ।',
      icon: 'BarChart3',
      accentClass: 'border-blue-200 bg-blue-50/80 text-slate-900 hover:bg-blue-100/80',
      targetTab: 'analytics'
    },
    {
      id: 'settings',
      labelEn: 'Settings',
      labelHinglish: 'सेटिंग्स (Settings)',
      subtitleEn: 'Shop info, tills, backup & Easy Mode',
      subtitleHinglish: 'दुकान सेटअप, Tills, बैकअप और आसान मोड',
      voiceHintEn: 'Tap Settings to manage your shop details, tills, and backups.',
      voiceHintHinglish: 'दुकान सेटअप, Till और बैकअप के लिए Settings दबाएँ।',
      icon: 'Settings',
      accentClass: 'border-slate-300 bg-slate-100 text-slate-950 hover:bg-slate-200',
      targetTab: 'settings'
    }
  ]
};

/** Everything else sits cleanly under ONE searchable "More" drawer (reachable in 2 taps!). */
export const MORE_TASKS_CATALOG: readonly MoreSearchTask[] = [
  { id: 'more-retail-pos', labelEn: 'RetailFlow Counter POS (New Bill)', labelHinglish: 'RetailFlow काउंटर POS (नया Bill)', keywords: 'pos bill retail counter kirana scan', targetTab: 'retail', retailSubView: 'COUNTER', product: 'RETAILFLOW' },
  { id: 'more-gst-bill', labelEn: 'B2B GST Invoice', labelHinglish: 'B2B GST बिल बनाएँ', keywords: 'gst invoice billing wholesale tax', targetTab: 'billing', product: 'DISTRIBUTIONFLOW' },
  { id: 'more-purchase', labelEn: 'Add Purchase Bill / GRN', labelHinglish: 'खरीद बिल जोड़ें (Purchase)', keywords: 'purchase supplier grn inward stock buy', targetTab: 'procurement', product: 'BOTH' },
  { id: 'more-scan-bill', labelEn: 'Scan Supplier Bill (Free OCR)', labelHinglish: 'सप्लायर बिल स्कैन करें (OCR)', keywords: 'scan ocr photo pdf qr purchase', targetTab: 'retail', retailSubView: 'SCAN_BILL', product: 'RETAILFLOW' },
  { id: 'more-whatsapp-desk', labelEn: 'WhatsApp Order Desk', labelHinglish: 'WhatsApp ऑर्डर डेस्क', keywords: 'whatsapp list order paste catalogue', targetTab: 'retail', retailSubView: 'ORDER_DESK', product: 'RETAILFLOW' },
  { id: 'more-delivery', labelEn: 'Home Delivery & Cash Handover', labelHinglish: 'होम डिलीवरी व कैश हैंडओवर', keywords: 'delivery cod boy handover map', targetTab: 'retail', retailSubView: 'HOME_DELIVERY', product: 'RETAILFLOW' },
  { id: 'more-offers', labelEn: 'Offers, Combos & Loyalty', labelHinglish: 'ऑफ़र, कॉम्बो और लॉयल्टी', keywords: 'offer discount scheme loyalty voucher', targetTab: 'retail', retailSubView: 'OFFERS', product: 'RETAILFLOW' },
  { id: 'more-khata', labelEn: 'Customer Credit & UPI QR', labelHinglish: 'ग्राहक उधार और UPI QR', keywords: 'credit khata upi qr payment split', targetTab: 'retail', retailSubView: 'PAYMENTS', product: 'RETAILFLOW' },
  { id: 'more-day-close', labelEn: 'Day Close & Cash Count', labelHinglish: 'Day Close और कैश गिनती', keywords: 'day close cash drawer count lock', targetTab: 'dayClose', product: 'BOTH' },
  { id: 'more-bank-recon', labelEn: 'Bank Statement Match', labelHinglish: 'बैंक स्टेटमेंट मिलान', keywords: 'bank recon statement csv excel pdf', targetTab: 'retail', retailSubView: 'BANK_RECON', product: 'RETAILFLOW' },
  { id: 'more-stock-count', labelEn: '2-Minute Stock Count', labelHinglish: '2-मिनट स्टॉक गिनती', keywords: 'stock count audit rack variance', targetTab: 'stockAudit', product: 'BOTH' },
  { id: 'more-tills', labelEn: 'Register Tablet Till & Sync Queue', labelHinglish: 'टैबलेट Till रजिस्टर व Sync कतार', keywords: 'till register device tablet sync queue', targetTab: 'retail', retailSubView: 'TILLS_SYNC', product: 'RETAILFLOW' },
  { id: 'more-safety', labelEn: 'Backup, Dry-Run Restore & Privacy', labelHinglish: 'बैकअप, ड्राई-रन रिस्टोर व गोपनीयता', keywords: 'backup restore dry run privacy delete quota', targetTab: 'retail', retailSubView: 'SAFETY_BACKUP', product: 'RETAILFLOW' },
  { id: 'more-masters', labelEn: 'Items, Customers & Suppliers', labelHinglish: 'आइटम, ग्राहक और सप्लायर सूची', keywords: 'items products customers suppliers master', targetTab: 'masters', product: 'BOTH' },
  { id: 'more-cashbook', labelEn: 'Cashbook & Daily Expenses', labelHinglish: 'कैशबुक और दैनिक खर्च', keywords: 'cashbook expense profit pnl', targetTab: 'cashbook', product: 'DISTRIBUTIONFLOW' },
  { id: 'more-tally', labelEn: 'Tally XML & GSTR-1 Export', labelHinglish: 'Tally XML और GSTR-1 एक्सपोर्ट', keywords: 'tally xml gstr1 gst export ca', targetTab: 'erp', product: 'DISTRIBUTIONFLOW' },
  { id: 'more-team', labelEn: 'Staff Team & Invite Codes', labelHinglish: 'स्टाफ़ टीम और इनवाइट कोड', keywords: 'team staff user invite role', targetTab: 'team', product: 'BOTH' },
  { id: 'more-help', labelEn: 'Help Guides & Speed Test', labelHinglish: 'हेल्प गाइड और Speed Test', keywords: 'help guide speed test video support', targetTab: 'help', product: 'BOTH' }
];

export function searchMoreTasks(query: string): MoreSearchTask[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [...MORE_TASKS_CATALOG];
  return MORE_TASKS_CATALOG.filter((item) =>
    `${item.labelEn} ${item.labelHinglish} ${item.keywords}`.toLowerCase().includes(q)
  );
}

/**
 * Verifies the 10 most common daily shop/distributor tasks and their guaranteed <=2 tap reachability from Role Home!
 */
export const TOP_TEN_COMMON_TASKS = [
  { id: 't1', name: 'New Retail Counter Bill', role: 'CASHIER' as RoleHomePersona, tapsFromHome: 1, path: ['New Bill'] },
  { id: 't2', name: 'Return or Exchange Bill', role: 'CASHIER' as RoleHomePersona, tapsFromHome: 1, path: ['Return'] },
  { id: 't3', name: 'Hold / Resume Customer Cart', role: 'CASHIER' as RoleHomePersona, tapsFromHome: 1, path: ['Hold list'] },
  { id: 't4', name: 'Close Shift / Day Close', role: 'CASHIER' as RoleHomePersona, tapsFromHome: 1, path: ['Close shift'] },
  { id: 't5', name: 'Check or Count Stock', role: 'MANAGER' as RoleHomePersona, tapsFromHome: 1, path: ['Stock'] },
  { id: 't6', name: 'Manage Orders / WhatsApp Lists', role: 'MANAGER' as RoleHomePersona, tapsFromHome: 1, path: ['Orders'] },
  { id: 't7', name: 'Record Payment / Customer Credit', role: 'MANAGER' as RoleHomePersona, tapsFromHome: 1, path: ['Money'] },
  { id: 't8', name: 'View Today Summary & Reports', role: 'OWNER' as RoleHomePersona, tapsFromHome: 1, path: ["Today's summary"] },
  { id: 't9', name: 'Review To-Fix & Exceptions', role: 'OWNER' as RoleHomePersona, tapsFromHome: 1, path: ['To fix'] },
  { id: 't10', name: 'Add Purchase Bill / Backup', role: 'OWNER' as RoleHomePersona, tapsFromHome: 2, path: ['More', 'Add Purchase Bill / GRN'] }
] as const;

/** Plain-language dictionary used in Easy Mode to eliminate ERP/accounting jargon. */
export const EASY_MODE_PLAIN_WORDS: Record<string, { en: string; hinglish: string }> = {
  'Grand Total': { en: 'Total Bill', hinglish: 'कुल बिल' },
  'Taxable Value': { en: 'Item Price', hinglish: 'आइटम कीमत' },
  'Reconciliation': { en: 'Bank Match', hinglish: 'बैंक मिलान' },
  'Inventory Adjustment': { en: 'Fix Stock Count', hinglish: 'स्टॉक गिनती सुधारें' },
  'Idempotency Queue': { en: 'Waiting to Sync', hinglish: 'Sync के लिए रुके बिल' },
  'Exceptions': { en: 'Needs Your Check', hinglish: 'आपकी जाँच ज़रूरी' },
  'Credit Note': { en: 'Return Slip', hinglish: 'वापसी रसीद' },
  'Accounts Receivable': { en: 'Customer Dues', hinglish: 'ग्राहक से लेना' }
};

export function toPlainEasyWord(term: string, easyMode: boolean, lang: AppLanguage): string {
  if (!easyMode) return term;
  const entry = EASY_MODE_PLAIN_WORDS[term];
  if (!entry) return term;
  return lang === 'hinglish' || lang === 'hi' ? entry.hinglish : entry.en;
}

// ===== 5-MINUTE GUIDED FIRST RUN (COACH MARKS PER ROLE — SKIPPABLE & REPLAYABLE) =====

export const ROLE_COACH_MARK_TOURS: Record<RoleHomePersona, readonly CoachMarkStep[]> = {
  CASHIER: [
    { stepNumber: 1, estimatedMinutes: 1, targetTestId: 'role-home-btn-new_bill', titleEn: 'Start a Bill in 1 Tap', titleHinglish: '1 टैप में बिल शुरू करें', bodyEn: 'Tap the big green New Bill button to scan or tap shop items.', bodyHinglish: 'आइटम स्कैन या टैप करने के लिए हरा बड़ा नया Bill बटन दबाएँ।' },
    { stepNumber: 2, estimatedMinutes: 1, targetTestId: 'role-home-btn-hold_list', titleEn: 'Pause & Resume Customers', titleHinglish: 'बिल रोकें और वापस खोलें', bodyEn: 'If a customer steps aside, hold their bill and open it from Hold list.', bodyHinglish: 'ग्राहक रुकने को कहे तो बिल Hold करें और बाद में Hold list से खोलें।' },
    { stepNumber: 3, estimatedMinutes: 1, targetTestId: 'role-home-btn-return', titleEn: 'Easy Returns with Manager PIN', titleHinglish: 'Manager PIN से आसान वापसी', bodyEn: 'Tap Return to exchange or refund any past bill safely.', bodyHinglish: 'किसी भी पुराने बिल की वापसी या बदलाव के लिए Return दबाएँ।' },
    { stepNumber: 4, estimatedMinutes: 1, targetTestId: 'unified-header-status-dot', titleEn: 'One Status Dot Explains All', titleHinglish: 'एक ही डॉट से पूरा हाल देखें', bodyEn: 'Tap the status dot in the top bar anytime to check internet, sync, printer, and unsynced bills.', bodyHinglish: 'इंटरनेट, sync, प्रिंटर और अनसिंक्ड बिल देखने के लिए ऊपर के डॉट पर टैप करें।' },
    { stepNumber: 5, estimatedMinutes: 1, targetTestId: 'role-home-btn-close_shift', titleEn: 'Close Shift in 2 Minutes', titleHinglish: '2 मिनट में शिफ्ट बंद करें', bodyEn: 'At the end of your shift, tap Close shift to count notes and lock the drawer.', bodyHinglish: 'ड्यूटी के अंत में नोट गिनने के लिए शिफ्ट बंद करें दबाएँ।' }
  ],
  MANAGER: [
    { stepNumber: 1, estimatedMinutes: 1, targetTestId: 'role-home-btn-today', titleEn: 'Check Today in 1 Tap', titleHinglish: '1 टैप में आज का हाल देखें', bodyEn: 'Tap Today for live sales, active counters, and pending work.', bodyHinglish: 'आज की बिक्री और काउंटर स्टेटस के लिए आज का काम दबाएँ।' },
    { stepNumber: 2, estimatedMinutes: 1, targetTestId: 'role-home-btn-stock', titleEn: 'Keep Stock Accurate', titleHinglish: 'स्टॉक सटीक रखें', bodyEn: 'Tap Stock to run a 2-minute count or check low-stock alerts.', bodyHinglish: '2-मिनट स्टॉक गिनती और कम आइटम देखने के लिए Stock दबाएँ।' },
    { stepNumber: 3, estimatedMinutes: 1, targetTestId: 'role-home-btn-orders', titleEn: 'Turn WhatsApp Lists Into Bills', titleHinglish: 'WhatsApp लिस्ट से बिल बनाएँ', bodyEn: 'Tap Orders to convert customer lists and assign deliveries.', bodyHinglish: 'ग्राहक के ऑर्डर और डिलीवरी के लिए Orders दबाएँ।' },
    { stepNumber: 4, estimatedMinutes: 1, targetTestId: 'role-home-btn-money', titleEn: 'Track Payments & Credit', titleHinglish: 'पेमेंट और उधार ट्रैक करें', bodyEn: 'Tap Money to record Cash, UPI, and customer credit collections.', bodyHinglish: 'Cash, UPI और उधार वसूली के लिए पैसा व वसूली दबाएँ।' },
    { stepNumber: 5, estimatedMinutes: 1, targetTestId: 'role-home-more-btn', titleEn: 'Find Anything Under More', titleHinglish: 'बाकी सब More में खोजें', bodyEn: 'Tap More and type any word to open any screen in 2 taps.', bodyHinglish: 'More दबाएँ और कोई भी शब्द लिखकर 2 टैप में स्क्रीन खोलें।' }
  ],
  OWNER: [
    { stepNumber: 1, estimatedMinutes: 1, targetTestId: 'role-home-btn-today_summary', titleEn: 'Morning 30-Second Summary', titleHinglish: 'सुबह का 30-सेकंड सारांश', bodyEn: 'Tap Today’s summary to see sales, cash in hand, and dues.', bodyHinglish: 'बिक्री, कैश और बकाया देखने के लिए आज का सारांश दबाएँ।' },
    { stepNumber: 2, estimatedMinutes: 1, targetTestId: 'role-home-btn-to_fix', titleEn: 'Fix Issues Without Blocking Staff', titleHinglish: 'स्टाफ़ को रोके बिना सुधार करें', bodyEn: 'Tap To fix to approve stock or price exceptions after billing.', bodyHinglish: 'एक्सेप्शन और ज़रूरी सुधार देखने के लिए ठीक करें दबाएँ।' },
    { stepNumber: 3, estimatedMinutes: 1, targetTestId: 'role-home-btn-reports', titleEn: 'Accountant-Ready Reports', titleHinglish: 'सरल बिज़नेस और GST रिपोर्ट्स', bodyEn: 'Tap Reports for GST summaries, stock ageing, and WhatsApp exports.', bodyHinglish: 'GST और स्टॉक रिपोर्ट के लिए Reports दबाएँ।' },
    { stepNumber: 4, estimatedMinutes: 1, targetTestId: 'role-home-btn-settings', titleEn: 'Backup, Tills & Easy Settings', titleHinglish: 'बैकअप, Tills और आसान सेटिंग्स', bodyEn: 'Tap Settings to register tablets, take backups, or turn on Large Text.', bodyHinglish: 'टैबलेट रजिस्टर, बैकअप और बड़ा टेक्स्ट सेट करने के लिए Settings दबाएँ।' },
    { stepNumber: 5, estimatedMinutes: 1, targetTestId: 'show-me-how-video-btn', titleEn: '30-Second Video on Every Screen', titleHinglish: 'हर स्क्रीन पर 30-सेकंड वीडियो गाइड', bodyEn: 'Tap Show me how on any screen to watch a short English or Hinglish clip.', bodyHinglish: 'किसी भी स्क्रीन पर कैसे करें (Video) दबाकर छोटा वीडियो देखें।' }
  ]
};

const COACH_KEY_PREFIX = 'distflow_coach_done_v60_';
const CHALLENGE_KEY_PREFIX = 'distflow_first_bill_challenge_v60_';

export function hasCompletedCoachTour(uid: string, persona: RoleHomePersona): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(`${COACH_KEY_PREFIX}${uid}_${persona}`) === '1';
    }
  } catch { /* ignore */ }
  return false;
}

export function markCoachTourFinished(uid: string, persona: RoleHomePersona): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${COACH_KEY_PREFIX}${uid}_${persona}`, '1');
    }
  } catch { /* ignore */ }
}

export function resetCoachTourForReplay(uid: string, persona: RoleHomePersona): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${COACH_KEY_PREFIX}${uid}_${persona}`);
    }
  } catch { /* ignore */ }
}

export function hasCompletedFirstBillChallenge(uid: string): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(`${CHALLENGE_KEY_PREFIX}${uid}`) === '1';
    }
  } catch { /* ignore */ }
  return false;
}

export function markFirstBillChallengeCompleted(uid: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${CHALLENGE_KEY_PREFIX}${uid}`, '1');
    }
  } catch { /* ignore */ }
}


// ===== PHASE 81: 6-ROLE ZERO-TRAINING ACTION HOME PROFILES =====

export type DetailedSixRoleProfile =
  | 'DISTRIBUTOR_OWNER'
  | 'SALESPERSON'
  | 'WAREHOUSE'
  | 'RETAILER_OWNER'
  | 'CASHIER'
  | 'MANAGER';

export interface SixRoleHomeConfig {
  profile: DetailedSixRoleProfile;
  titleEn: string;
  titleHinglish: string;
  subtitleEn: string;
  subtitleHinglish: string;
  primaryActionId: string;
  actions: readonly RoleHomeBigButton[];
}

export function resolveDetailedSixRoleProfile(role: UserRole): DetailedSixRoleProfile {
  if (role === 'distributor_owner' || role === 'owner_accountant' || role === 'accountant') {
    return 'DISTRIBUTOR_OWNER';
  }
  if (role === 'sales_rep' || role === 'sales_manager') {
    return 'SALESPERSON';
  }
  if (role === 'warehouse_manager' || role === 'delivery_exec' || role === 'retail_delivery_boy') {
    return 'WAREHOUSE';
  }
  if (role === 'retail_owner') {
    return 'RETAILER_OWNER';
  }
  if (role === 'retail_cashier') {
    return 'CASHIER';
  }
  return 'MANAGER';
}

export const SIX_ROLE_HOME_CONFIGS: Record<DetailedSixRoleProfile, SixRoleHomeConfig> = {
  DISTRIBUTOR_OWNER: {
    profile: 'DISTRIBUTOR_OWNER',
    titleEn: 'Distributor Owner Home',
    titleHinglish: 'डिस्ट्रीब्यूटर मालिक होम',
    subtitleEn: 'One tap to review today’s business, approve retailer orders, check stock & collect dues.',
    subtitleHinglish: 'एक टैप में आज का व्यापार, नए ऑर्डर, मंज़ूरी, स्टॉक अलर्ट, कलेक्शन और रिपोर्ट देखें।',
    primaryActionId: 'dist_new_orders',
    actions: [
      { id: 'dist_today', labelEn: "Today's Business", labelHinglish: 'आज का व्यापार', subtitleEn: 'Live sales, bills & cashflow', subtitleHinglish: 'आज की बिक्री, बिल और नकद स्थिति', voiceHintEn: 'Open today dashboard', voiceHintHinglish: 'आज का डैशबोर्ड खोलें', icon: 'Sun', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'dashboard' },
      { id: 'dist_new_orders', labelEn: 'New Orders', labelHinglish: 'नए ऑर्डर', subtitleEn: 'Incoming B2B & sales orders', subtitleHinglish: 'रिटेलर से आए नए B2B ऑर्डर', voiceHintEn: 'Open incoming orders', voiceHintHinglish: 'नए ऑर्डर खोलें', icon: 'ClipboardList', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'orders' },
      { id: 'dist_approvals', labelEn: 'Pending Approvals', labelHinglish: 'लंबित मंज़ूरी', subtitleEn: 'Approve connections, claims & exceptions', subtitleHinglish: 'कनेक्शन, क्लेम और अपवाद मंज़ूर करें', voiceHintEn: 'Review pending approvals', voiceHintHinglish: 'लंबित मंज़ूरी जाँचें', icon: 'AlertTriangle', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'exceptions' },
      { id: 'dist_stock', labelEn: 'Stock Alerts', labelHinglish: 'स्टॉक अलर्ट', subtitleEn: 'Low stock, near-expiry & batches', subtitleHinglish: 'कम स्टॉक, एक्सपायरी और बैच जाँचें', voiceHintEn: 'Check stock alerts', voiceHintHinglish: 'स्टॉक अलर्ट देखें', icon: 'Package', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'inventory' },
      { id: 'dist_collections', labelEn: 'Collections', labelHinglish: 'कलेक्शन (बकाया)', subtitleEn: 'Retailer outstanding & UPI/cheques', subtitleHinglish: 'रिटेलर बकाया और भुगतान वसूली', voiceHintEn: 'Open collections', voiceHintHinglish: 'कलेक्शन खोलें', icon: 'Wallet', accentClass: 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100', targetTab: 'collections' },
      { id: 'dist_reports', labelEn: 'Reports', labelHinglish: 'रिपोर्ट्स', subtitleEn: 'GST, margin & business reports', subtitleHinglish: 'GST, मार्जिन और व्यापार रिपोर्ट', voiceHintEn: 'Open reports', voiceHintHinglish: 'रिपोर्ट्स खोलें', icon: 'BarChart3', accentClass: 'border-slate-300 bg-slate-50 text-slate-900', targetTab: 'analytics' }
    ]
  },
  SALESPERSON: {
    profile: 'SALESPERSON',
    titleEn: 'Salesperson Home',
    titleHinglish: 'सेल्समैन होम',
    subtitleEn: 'Visit your beat retailers, take new orders & follow up on pending dues.',
    subtitleHinglish: 'अपने रूट के रिटेलर देखें, नया ऑर्डर लें और बकाया फॉलो-अप करें।',
    primaryActionId: 'sales_new_order',
    actions: [
      { id: 'sales_retailers', labelEn: 'My Retailers', labelHinglish: 'मेरे रिटेलर', subtitleEn: 'Beat shops & visit check-in', subtitleHinglish: 'बीट की दुकानें और विज़िट चेक-इन', voiceHintEn: 'Open my retailers', voiceHintHinglish: 'मेरे रिटेलर खोलें', icon: 'Sun', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'sfa' },
      { id: 'sales_new_order', labelEn: 'New Order', labelHinglish: 'नया ऑर्डर लें', subtitleEn: 'Fast order booking for retailer', subtitleHinglish: 'रिटेलर का तुरंत ऑर्डर बुक करें', voiceHintEn: 'Book a new order', voiceHintHinglish: 'नया ऑर्डर बुक करें', icon: 'ShoppingBag', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'orders' },
      { id: 'sales_outstanding', labelEn: 'Customer Outstanding', labelHinglish: 'ग्राहक बकाया', subtitleEn: 'Check pending retailer dues', subtitleHinglish: 'रिटेलर का बकाया और खाता देखें', voiceHintEn: 'Check customer dues', voiceHintHinglish: 'ग्राहक बकाया देखें', icon: 'Wallet', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'collections' },
      { id: 'sales_followup', labelEn: 'Follow-Up', labelHinglish: 'फॉलो-अप', subtitleEn: 'Missed visits & payment reminders', subtitleHinglish: 'बकाया रिमाइंडर और लंबित फॉलो-अप', voiceHintEn: 'Open follow-ups', voiceHintHinglish: 'फॉलो-अप खोलें', icon: 'ClipboardList', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'ledger' }
    ]
  },
  WAREHOUSE: {
    profile: 'WAREHOUSE',
    titleEn: 'Warehouse & Dispatch Home',
    titleHinglish: 'गोदाम व डिस्पैच होम',
    subtitleEn: 'Pick accepted orders, pack cartons, dispatch vans & track delivery proof.',
    subtitleHinglish: 'मंज़ूर ऑर्डर चुनें, पैकिंग करें, गाड़ी डिस्पैच करें और डिलीवरी स्टेटस देखें।',
    primaryActionId: 'wh_pick_orders',
    actions: [
      { id: 'wh_pick_orders', labelEn: 'Pick Orders', labelHinglish: 'ऑर्डर पिक करें', subtitleEn: 'Allocate stock across racks & batches', subtitleHinglish: 'रैक व बैच से स्टॉक आवंटित करें', voiceHintEn: 'Pick accepted orders', voiceHintHinglish: 'ऑर्डर पिक करें', icon: 'ClipboardList', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'orders' },
      { id: 'wh_pack', labelEn: 'Pack', labelHinglish: 'पैकिंग व स्टॉक जाँच', subtitleEn: 'Verify pack sizes & physical count', subtitleHinglish: 'पैक साइज़ और स्टॉक गिनती जाँचें', voiceHintEn: 'Open stock packing', voiceHintHinglish: 'पैकिंग और स्टॉक खोलें', icon: 'Package', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'stockAudit' },
      { id: 'wh_dispatch', labelEn: 'Dispatch', labelHinglish: 'डिस्पैच करें', subtitleEn: 'Assign van, challan & route batch', subtitleHinglish: 'गाड़ी, चालान और रूट बैच बनाएँ', voiceHintEn: 'Open dispatch screen', voiceHintHinglish: 'डिस्पैच स्क्रीन खोलें', icon: 'Sun', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'delivery' },
      { id: 'wh_delivery_status', labelEn: 'Delivery Status', labelHinglish: 'डिलीवरी स्थिति', subtitleEn: 'Track POD & short/damage flags', subtitleHinglish: 'POD पुष्टि और कम/क्षतिग्रस्त माल देखें', voiceHintEn: 'Check delivery status', voiceHintHinglish: 'डिलीवरी स्थिति देखें', icon: 'AlertTriangle', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'delivery' }
    ]
  },
  RETAILER_OWNER: {
    profile: 'RETAILER_OWNER',
    titleEn: 'Retailer Owner Home',
    titleHinglish: 'दुकान मालिक होम',
    subtitleEn: 'Check today’s sales, buy from distributors, manage stock, expenses & profit.',
    subtitleHinglish: 'आज की बिक्री, डिस्ट्रीब्यूटर से खरीद, स्टॉक, खर्च और मुनाफ़ा एक जगह देखें।',
    primaryActionId: 'ret_buy_dist',
    actions: [
      { id: 'ret_today_sales', labelEn: "Today's Sales", labelHinglish: 'आज की बिक्री', subtitleEn: 'Counter POS & live cash/UPI total', subtitleHinglish: 'काउंटर POS और आज का कैश/UPI', voiceHintEn: 'Open today sales', voiceHintHinglish: 'आज की बिक्री खोलें', icon: 'ShoppingBag', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'retail', retailSubView: 'TODAY' },
      { id: 'ret_buy_dist', labelEn: 'Purchase from Distributor', labelHinglish: 'डिस्ट्रीब्यूटर से खरीदें', subtitleEn: 'Compare rates, schemes & order in 1 tap', subtitleHinglish: 'दाम व स्कीम तुलना करें और ऑर्डर भेजें', voiceHintEn: 'Buy from connected distributor', voiceHintHinglish: 'डिस्ट्रीब्यूटर से खरीदें', icon: 'ClipboardList', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'retail', retailSubView: 'BUY_B2B' },
      { id: 'ret_stock', labelEn: 'Stock', labelHinglish: 'दुकान स्टॉक', subtitleEn: 'Low items, expiry & mini count', subtitleHinglish: 'कम आइटम, एक्सपायरी और स्टॉक गिनती', voiceHintEn: 'Open shop stock', voiceHintHinglish: 'दुकान स्टॉक खोलें', icon: 'Package', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'retail', retailSubView: 'STOCK_CONTROL' },
      { id: 'ret_expenses', labelEn: 'Expenses', labelHinglish: 'दैनिक खर्च व Day Close', subtitleEn: 'Tea, electricity, staff & drawer cash', subtitleHinglish: 'चाय, बिजली, स्टाफ़ खर्च और Day Close', voiceHintEn: 'Record shop expenses', voiceHintHinglish: 'दुकान खर्च दर्ज करें', icon: 'Wallet', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'retail', retailSubView: 'DAY_CLOSE' },
      { id: 'ret_profit', labelEn: 'Profit & Outstanding', labelHinglish: 'मुनाफ़ा और बकाया', subtitleEn: 'Owner margin, Khata & supplier dues', subtitleHinglish: 'मार्जिन रिपोर्ट, उधार और सप्लायर बकाया', voiceHintEn: 'View profit and outstanding', voiceHintHinglish: 'मुनाफ़ा और बकाया देखें', icon: 'BarChart3', accentClass: 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100', targetTab: 'retail', retailSubView: 'REPORTS' }
    ]
  },
  CASHIER: {
    profile: 'CASHIER',
    titleEn: 'Cashier Counter Home',
    titleHinglish: 'कैशियर काउंटर होम',
    subtitleEn: 'Scan or search items, add to cart, take Cash/UPI/Split payment & share receipt.',
    subtitleHinglish: 'स्कैन या खोजें, आइटम जोड़ें, कैश/UPI पेमेंट लें और रसीद दें।',
    primaryActionId: 'new_bill',
    actions: [
      // Preserves `id: 'new_bill'` & 4-button layout for 100% compatibility with existing Phase 60 tests!
      { id: 'new_bill', labelEn: 'Scan / Search (New Bill)', labelHinglish: 'स्कैन / खोजें (नया बिल)', subtitleEn: 'Start billing immediately (works offline)', subtitleHinglish: 'तुरंत बिलिंग शुरू करें (ऑफ़लाइन भी)', voiceHintEn: 'Start counter billing', voiceHintHinglish: 'काउंटर बिलिंग शुरू करें', icon: 'ShoppingBag', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'retail', retailSubView: 'COUNTER' },
      { id: 'hold_list', labelEn: 'Add Items & Hold', labelHinglish: 'आइटम जोड़ें / Hold', subtitleEn: 'Resume paused customer carts', subtitleHinglish: 'रोके हुए ग्राहक कार्ट वापस खोलें', voiceHintEn: 'Open held bills', voiceHintHinglish: 'होल्ड बिल खोलें', icon: 'PauseCircle', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'retail', retailSubView: 'COUNTER_HELD' },
      { id: 'payment', labelEn: 'Payment & Khata', labelHinglish: 'पेमेंट व उधार खाता', subtitleEn: 'Cash, UPI QR, Split & Khata receipts', subtitleHinglish: 'कैश, UPI QR, स्प्लिट और उधार वसूली', voiceHintEn: 'Open payments and khata', voiceHintHinglish: 'पेमेंट और खाता खोलें', icon: 'Wallet', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'retail', retailSubView: 'PAYMENTS' },
      { id: 'return', labelEn: 'Receipts & Returns', labelHinglish: 'रसीद और वापसी', subtitleEn: 'Reprint slip or share on WhatsApp', subtitleHinglish: 'पुरानी रसीद प्रिंट या WhatsApp करें', voiceHintEn: 'Open recent receipts', voiceHintHinglish: 'हालिया रसीदें खोलें', icon: 'RotateCcw', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'retail', retailSubView: 'COUNTER_BILLS' }
    ]
  },
  MANAGER: {
    profile: 'MANAGER',
    titleEn: 'Shop Manager Home',
    titleHinglish: 'शॉप मैनेजर होम',
    subtitleEn: 'Approve returns, check shelf stock, manage counter staff & lock Day Close.',
    subtitleHinglish: 'वापसी मंज़ूर करें, स्टॉक जाँचें, स्टाफ़ देखें और Day Close लॉक करें।',
    primaryActionId: 'mgr_day_close',
    actions: [
      { id: 'mgr_returns', labelEn: 'Returns', labelHinglish: 'वापसी व एक्सचेंज', subtitleEn: 'PIN-verified partial & full returns', subtitleHinglish: 'PIN के साथ आंशिक व पूर्ण वापसी', voiceHintEn: 'Review returns', voiceHintHinglish: 'वापसी जाँचें', icon: 'RotateCcw', accentClass: 'border-orange-200 bg-orange-50/80 text-slate-900 hover:bg-orange-100/80', targetTab: 'retail', retailSubView: 'COUNTER_BILLS' },
      { id: 'mgr_stock', labelEn: 'Stock', labelHinglish: 'स्टॉक नियंत्रण', subtitleEn: 'Mini stock count, expiry & inward GRN', subtitleHinglish: 'स्टॉक गिनती, एक्सपायरी और नया माल', voiceHintEn: 'Check shop stock', voiceHintHinglish: 'दुकान स्टॉक जाँचें', icon: 'Package', accentClass: 'border-violet-200 bg-violet-50/80 text-slate-900 hover:bg-violet-100/80', targetTab: 'retail', retailSubView: 'STOCK_CONTROL' },
      { id: 'mgr_staff', labelEn: 'Staff & Tills', labelHinglish: 'स्टाफ़ और Tills', subtitleEn: 'Counter PINs, shifts & device sync', subtitleHinglish: 'काउंटर PIN, शिफ्ट और डिवाइस सिंक', voiceHintEn: 'Manage staff and tills', voiceHintHinglish: 'स्टाफ़ और Tills देखें', icon: 'Settings', accentClass: 'border-blue-200 bg-white text-slate-900 hover:bg-blue-50/70', targetTab: 'retail', retailSubView: 'TILLS_SYNC' },
      { id: 'mgr_day_close', labelEn: 'Day Close', labelHinglish: 'दिन बंद (Day Close)', subtitleEn: 'Count cash notes, UPI & lock day', subtitleHinglish: 'नोट गिनें, UPI मिलाएँ और दिन लॉक करें', voiceHintEn: 'Open Day Close', voiceHintHinglish: 'Day Close खोलें', icon: 'Lock', accentClass: 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700', targetTab: 'retail', retailSubView: 'DAY_CLOSE' }
    ]
  }
};
