import type { AppTabId } from './helpIndex';

export interface ScreenVideoClipInfo {
  sceneId: string;
  slug: string;
  durationSec: number;
  titleEn: string;
  titleHinglish: string;
  stepsEn: readonly string[];
  stepsHinglish: readonly string[];
}

const DEFAULT_CLIP: ScreenVideoClipInfo = {
  sceneId: '01',
  slug: 'phone-billing',
  durationSec: 28,
  titleEn: '3-Step GST Bill & WhatsApp Share',
  titleHinglish: '3-Step GST Bill और WhatsApp शेयर',
  stepsEn: ['Pick customer in 1 tap', 'Add items & unit (Box/Pcs)', 'Choose Cash or UPI & Save', 'Print PDF or share on WhatsApp'],
  stepsHinglish: ['1 टैप में ग्राहक चुनें', 'आइटम और यूनिट चुनें', 'Cash या UPI चुनकर Save दबाएँ', 'PDF डाउनलोड करें या WhatsApp पर भेजें']
};

export const SCREEN_VIDEO_CLIPS_BY_TAB: Record<AppTabId, ScreenVideoClipInfo> = {
  dashboard: {
    sceneId: '08', slug: 'dashboard-to-fix', durationSec: 28,
    titleEn: 'Today’s Summary & To-Fix Checklist', titleHinglish: 'आज का सारांश और ठीक करने की सूची',
    stepsEn: ['Check today sales & cash at a glance', 'Tap any red/amber To-Fix item', 'Jump straight to fix in 1 tap', 'Return to Home with Back'],
    stepsHinglish: ['आज की बिक्री और कैश एक नज़र में देखें', 'किसी भी टू-फिक्स आइटम पर टैप करें', '1 टैप में सुधार स्क्रीन खोलें', 'Back दबाकर Home पर लौटें']
  },
  billing: DEFAULT_CLIP,
  procurement: {
    sceneId: '03', slug: 'quick-purchase', durationSec: 28,
    titleEn: 'Quick Purchase Bill & Stock Entry', titleHinglish: 'तेज़ खरीद बिल और स्टॉक एंट्री',
    stepsEn: ['Pick supplier (last supplier auto-fills)', 'Enter bill number & items', 'Check landed rate & GST', 'Save to add stock automatically'],
    stepsHinglish: ['सप्लायर चुनें (पिछला अपने-आप आता है)', 'बिल नंबर और आइटम डालें', 'खरीद रेट और GST जाँचें', 'Save करते ही स्टॉक जुड़ जाता है']
  },
  inventory: {
    sceneId: '02', slug: 'no-stock-exception', durationSec: 28,
    titleEn: 'Stock Check & Proceed With Exception', titleHinglish: 'स्टॉक जाँच और बिना रुके बिलिंग',
    stepsEn: ['View live batch & expiry stock', 'Spot low-stock items quickly', 'Bill even if GRN is pending with a reason', 'Review exceptions anytime'],
    stepsHinglish: ['लाइव बैच और एक्सपायरी स्टॉक देखें', 'कम स्टॉक वाले आइटम तुरंत पहचानें', 'कारण लिखकर बिना रुके बिल बनाएँ', 'बाद में एक्सेप्शन सूची में सुधार करें']
  },
  stockAudit: {
    sceneId: '04', slug: 'stock-count-rack', durationSec: 28,
    titleEn: '2-Minute Rack Stock Count', titleHinglish: '2-मिनट रैक स्टॉक गिनती',
    stepsEn: ['Pick rack or top 10 items', 'Enter counted quantity', 'Pick variance reason', 'Owner approves in 1 tap'],
    stepsHinglish: ['रैक या 10 मुख्य आइटम चुनें', 'गिनी हुई मात्रा डालें', 'अंतर का कारण चुनें', 'Owner 1 टैप में मंज़ूरी दें']
  },
  collections: {
    sceneId: '05', slug: 'collections-cheques', durationSec: 28,
    titleEn: 'Customer Collections & Cheques', titleHinglish: 'ग्राहक वसूली और चेक मिलान',
    stepsEn: ['Open overdue list', 'Record Cash, UPI or Cheque', 'Auto-adjust against oldest bills', 'Send WhatsApp payment reminder'],
    stepsHinglish: ['बकाया सूची खोलें', 'Cash, UPI या Cheque दर्ज करें', 'पुराने बिलों में अपने-आप समायोजन', 'WhatsApp रिमाइंडर भेजें']
  },
  sfa: {
    sceneId: '06', slug: 'offline-order-sync', durationSec: 28,
    titleEn: 'Offline Field Orders & Auto-Sync', titleHinglish: 'ऑफ़लाइन ऑर्डर और ऑटो-सिंक',
    stepsEn: ['Take orders even without internet', 'Orders save safely on phone', 'Auto-syncs when 4G returns', 'Check status in one header dot'],
    stepsHinglish: ['बिना इंटरनेट ऑर्डर दर्ज करें', 'ऑर्डर फ़ोन में सुरक्षित सेव रहते हैं', 'नेटवर्क आते ही अपने-आप sync', 'एक ही डॉट से स्टेटस देखें']
  },
  delivery: {
    sceneId: '16', slug: 'rf-home-delivery-cod', durationSec: 28,
    titleEn: 'Delivery Stops, Maps & Cash Handover', titleHinglish: 'डिलीवरी स्टॉप, मैप और कैश हैंडओवर',
    stepsEn: ['Open ordered delivery stops', 'Tap Call or Google Maps', 'Mark delivered with signature', 'Hand over COD cash at counter'],
    stepsHinglish: ['क्रमबद्ध डिलीवरी स्टॉप खोलें', '1-टैप कॉल या Google Maps खोलें', 'डिजिटल साइन के साथ डिलीवर करें', 'काउंटर पर COD कैश जमा करें']
  },
  dayClose: {
    sceneId: '07', slug: 'day-close', durationSec: 28,
    titleEn: 'Daily Cash Count & Day Close Lock', titleHinglish: 'दैनिक कैश गिनती और Day Close लॉक',
    stepsEn: ['Count notes in the drawer', 'Compare with expected cash & UPI', 'Add note if any difference', 'Lock day & send WhatsApp summary'],
    stepsHinglish: ['दराज के नोट और सिक्के गिनें', 'अपेक्षित कैश और UPI से मिलान करें', 'अंतर होने पर कारण लिखें', 'Day Close लॉक कर WhatsApp सारांश भेजें']
  },
  team: {
    sceneId: '09', slug: 'roles-comparison', durationSec: 28,
    titleEn: 'Staff Roles & Safe Permissions', titleHinglish: 'स्टाफ़ रोल और सुरक्षित अनुमतियाँ',
    stepsEn: ['Invite staff with a 1-time code', 'Assign Cashier, Manager or Delivery role', 'Each role sees only its own buttons', 'Revoke access anytime in 1 tap'],
    stepsHinglish: ['इनवाइट कोड से स्टाफ़ जोड़ें', 'Cashier, Manager या Delivery रोल दें', 'हर रोल को सिर्फ़ अपने ज़रूरी बटन दिखते हैं', 'किसी भी समय एक्सेस बंद करें']
  },
  settings: {
    sceneId: '10', slug: 'backup-undo-safety', durationSec: 28,
    titleEn: 'Backup, Undo & Accessibility Settings', titleHinglish: 'बैकअप, Undo और आसान सेटिंग्स',
    stepsEn: ['Download 1-tap verified backup', 'Turn on Large Text or High Contrast', 'Undo last action anytime', 'Check free cloud quota safely'],
    stepsHinglish: ['1-टैप सत्यापित बैकअप डाउनलोड करें', 'बड़ा टेक्स्ट या हाई कंट्रास्ट चालू करें', 'पिछले काम को तुरंत Undo करें', 'मुफ़्त क्लाउड कोटा सुरक्षित देखें']
  },
  retail: {
    sceneId: '11', slug: 'rf-counter-pos', durationSec: 28,
    titleEn: 'RetailFlow Counter POS: 5 Items in 15s', titleHinglish: 'RetailFlow काउंटर POS: 15 सेकंड में 5 आइटम बिल',
    stepsEn: ['Tap Quick-Key tiles or scan barcode', 'Search items in English or Hindi', 'Pick Cash or UPI & Save offline-first', 'Print 58mm slip or share on WhatsApp'],
    stepsHinglish: ['Quick-Key टाइल्स टैप करें या barcode स्कैन करें', 'English या हिंदी में आइटम खोजें', 'Cash या UPI चुनकर तुरंत Save करें', 'रसीद प्रिंट करें या WhatsApp पर भेजें']
  },
  b2bTrade: {
    sceneId: '06', slug: 'offline-order-sync', durationSec: 28,
    titleEn: 'B2B Trade Network: Invites, KYC & Orders', titleHinglish: 'B2B ट्रेड नेटवर्क: आमंत्रण, KYC व ऑर्डर',
    stepsEn: ['Send invite with KYC requirements', 'Review uploaded PAN, GST & Bank docs', 'Approve & trade live across devices'],
    stepsHinglish: ['KYC आवश्यकताओं के साथ आमंत्रण भेजें', 'अपलोड किए PAN, GST व बैंक दस्तावेज़ देखें', 'मंज़ूर करें और लाइव व्यापार शुरू करें'],
  },
  orders: {
    sceneId: '15', slug: 'rf-whatsapp-order-desk', durationSec: 28,
    titleEn: 'Orders & WhatsApp List to Cart', titleHinglish: 'ऑर्डर और WhatsApp लिस्ट से कार्ट',
    stepsEn: ['Open pending orders or paste WhatsApp list', 'Auto-match item aliases', 'Convert to bill in 1 tap', 'Track dispatch status'],
    stepsHinglish: ['पेंडिंग ऑर्डर या WhatsApp लिस्ट खोलें', 'आइटम अपने-आप कार्ट में जुड़ें', '1 टैप में बिल बनाएँ', 'डिस्पैच स्टेटस देखें']
  },
  analytics: {
    sceneId: '08', slug: 'dashboard-to-fix', durationSec: 28,
    titleEn: 'Simple Business Reports & Exports', titleHinglish: 'आसान बिज़नेस रिपोर्ट और एक्सपोर्ट',
    stepsEn: ['Pick a plain-language report', 'Filter by Today, Week or Month', 'Check green/amber/red status', 'Download CSV or PDF in 1 tap'],
    stepsHinglish: ['सरल भाषा में रिपोर्ट चुनें', 'आज, सप्ताह या महीने के अनुसार देखें', 'हरा/पीला/लाल स्टेटस समझें', '1 टैप में CSV या PDF डाउनलोड करें']
  },
  payables: {
    sceneId: '03', slug: 'quick-purchase', durationSec: 28,
    titleEn: 'Supplier Payables & Payments', titleHinglish: 'सप्लायर बकाया और भुगतान',
    stepsEn: ['View supplier-wise dues', 'Record Cash, UPI or Cheque payment', 'Auto-update supplier ledger', 'Export payment summary'],
    stepsHinglish: ['सप्लायर अनुसार बकाया देखें', 'Cash, UPI या Cheque भुगतान दर्ज करें', 'सप्लायर खाता अपने-आप अपडेट', 'भुगतान सारांश डाउनलोड करें']
  },
  ledger: {
    sceneId: '05', slug: 'collections-cheques', durationSec: 28,
    titleEn: 'Party Ledger & Account Statement', titleHinglish: 'पार्टी लेजर और खाता विवरण',
    stepsEn: ['Pick customer or supplier', 'Review bills and receipts timeline', 'Check running balance', 'Share statement on WhatsApp'],
    stepsHinglish: ['ग्राहक या सप्लायर चुनें', 'बिल और रसीद की पूरी सूची देखें', 'बकाया बैलेंस जाँचें', 'WhatsApp पर स्टेटमेंट भेजें']
  },
  cashbook: {
    sceneId: '07', slug: 'day-close', durationSec: 28,
    titleEn: 'Cashbook, Expenses & Daily Profit', titleHinglish: 'कैशबुक, खर्च और दैनिक मुनाफ़ा',
    stepsEn: ['Log daily shop expenses in 10 seconds', 'Compare Cash vs Bank inflow', 'Check net profit estimate', 'Lock Day Close at night'],
    stepsHinglish: ['10 सेकंड में दुकान का खर्च लिखें', 'Cash और Bank आवक की तुलना करें', 'अनुमानित मुनाफ़ा देखें', 'रात में Day Close लॉक करें']
  },
  accounting: {
    sceneId: '19', slug: 'rf-day-close-bank-recon', durationSec: 28,
    titleEn: 'Auto Journals, Trial Balance & Bank Match', titleHinglish: 'ऑटो जर्नल, ट्रायल बैलेंस और बैंक मिलान',
    stepsEn: ['Every bill posts balanced debit & credit', 'Review Trial Balance & P&L', 'Import bank statement CSV/Excel/PDF', 'Share accountant-ready export'],
    stepsHinglish: ['हर बिल से संतुलित जर्नल अपने-आप बनता है', 'ट्रायल बैलेंस और P&L देखें', 'बैंक स्टेटमेंट से मिलान करें', 'CA/अकाउंटेंट के लिए एक्सपोर्ट करें']
  },
  schemes: {
    sceneId: '13', slug: 'rf-offers-loyalty', durationSec: 28,
    titleEn: 'Offers, Schemes & Combos', titleHinglish: 'ऑफ़र, स्कीम और कॉम्बो पैक',
    stepsEn: ['Create slab or combo offer', 'Offers auto-apply on eligible bills', 'Margin Guard protects cost', 'Track brand vs shop budget'],
    stepsHinglish: ['स्लैब या कॉम्बो ऑफ़र बनाएँ', 'बिल बनाते समय ऑफ़र अपने-आप लागू', 'Margin Guard लागत से नीचे बिक्री रोकता है', 'कंपनी बनाम दुकान खर्च देखें']
  },
  masters: {
    sceneId: '01', slug: 'phone-billing', durationSec: 28,
    titleEn: 'Items, Customers & Suppliers Master', titleHinglish: 'आइटम, ग्राहक और सप्लायर मास्टर',
    stepsEn: ['Add item with MRP, GST & barcode', 'Add Hindi nickname for quick search', 'Save customer with consent flag', 'Edit safely with multi-device lock'],
    stepsHinglish: ['MRP, GST और barcode के साथ आइटम जोड़ें', 'तेज़ सर्च के लिए हिंदी उपनाम जोड़ें', 'सहमति के साथ ग्राहक सेव करें', 'मल्टी-डिवाइस लॉक के साथ सुरक्षित एडिट करें']
  },
  exceptions: {
    sceneId: '02', slug: 'no-stock-exception', durationSec: 28,
    titleEn: 'Review & Approve Exceptions', titleHinglish: 'एक्सेप्शन जाँच और मंज़ूरी',
    stepsEn: ['See all bills made with an exception note', 'Filter unresolved items', 'Approve or fix stock/rate in 1 tap', 'Export full audit trail'],
    stepsHinglish: ['एक्सेप्शन नोट वाले सभी बिल देखें', 'अधूरे आइटम फ़िल्टर करें', '1 टैप में मंज़ूरी या सुधार करें', 'ऑडिट रिपोर्ट एक्सपोर्ट करें']
  },
  audit: {
    sceneId: '20', slug: 'rf-backup-hardening', durationSec: 28,
    titleEn: 'Security Audit Log & Safety Controls', titleHinglish: 'सुरक्षा ऑडिट लॉग और बैकअप',
    stepsEn: ['Track discounts, voids, returns & PIN failures', 'Every entry is timestamped and never deleted', 'Check free cloud quota', 'Run dry-run backup restore anytime'],
    stepsHinglish: ['छूट, Void, वापसी और PIN विफलता देखें', 'हर रिकॉर्ड सुरक्षित है और कभी डिलीट नहीं होता', 'मुफ़्त क्लाउड कोटा जाँचें', 'ड्राई-रन बैकअप रिस्टोर चलाएँ']
  },
  help: {
    sceneId: '10', slug: 'backup-undo-safety', durationSec: 28,
    titleEn: 'Help Guides, Speed Test & Support', titleHinglish: 'हेल्प गाइड, Speed Test और सहायता',
    stepsEn: ['Search How-Do-I step guides', 'Run 1-tap Device Speed Test', 'Replay 5-minute first-run guide', 'Copy privacy-safe diagnostics'],
    stepsHinglish: ['स्टेप-बाय-स्टेप गाइड खोजें', '1-टैप Speed Test चलाएँ', '5-मिनट गाइडेड टूर फिर से देखें', 'डायग्नोस्टिक्स कॉपी करें']
  },
  suiteHome: {
    sceneId: '11', slug: 'rf-counter-pos', durationSec: 28,
    titleEn: 'Switching Between RetailFlow & DistributionFlow', titleHinglish: 'RetailFlow और DistributionFlow स्विच करें',
    stepsEn: ['Pick RetailFlow for shop counter POS', 'Pick DistributionFlow for B2B distribution', 'Both share one stock & accounting core', 'Switch anytime in 1 tap'],
    stepsHinglish: ['दुकान काउंटर के लिए RetailFlow चुनें', 'B2B डिस्ट्रीब्यूशन के लिए DistributionFlow चुनें', 'दोनों एक ही स्टॉक और अकाउंटिंग साझा करते हैं', '1 टैप में कभी भी बदलें']
  },
  principal: DEFAULT_CLIP,
  erp: {
    sceneId: '19', slug: 'rf-day-close-bank-recon', durationSec: 28,
    titleEn: 'Tally XML, GSTR-1 & SAP Exports', titleHinglish: 'Tally XML, GSTR-1 और SAP एक्सपोर्ट',
    stepsEn: ['Pick month or date range', 'Export Tally XML or GSTR-1 CSV', 'Review accountant checklist notes', 'Share directly with your CA'],
    stepsHinglish: ['महीना या तारीख चुनें', 'Tally XML या GSTR-1 CSV डाउनलोड करें', 'अकाउंटेंट नोट्स जाँचें', 'सीधे अपने CA के साथ शेयर करें']
  },
  ownerConsole: DEFAULT_CLIP,
  saas: {
    sceneId: '10', slug: 'backup-undo-safety', durationSec: 28,
    titleEn: 'Backup, Restore & Subscription', titleHinglish: 'बैकअप, रिस्टोर और सब्सक्रिप्शन',
    stepsEn: ['Download full JSON or CSV backup', 'Test Dry-Run before restoring', 'Redeem license key safely', 'Check module entitlements'],
    stepsHinglish: ['पूरा JSON या CSV बैकअप डाउनलोड करें', 'रिस्टोर से पहले ड्राई-रन जाँचें', 'लाइसेंस की सुरक्षित लागू करें', 'मॉड्यूल स्टेटस देखें']
  }
};

export const RETAIL_SUBVIEW_CLIPS: Record<string, ScreenVideoClipInfo> = {
  COUNTER: SCREEN_VIDEO_CLIPS_BY_TAB.retail,
  LOOSE_MRP: {
    sceneId: '12', slug: 'rf-loose-mrp-guard', durationSec: 28,
    titleEn: 'Loose-Weight Billing & Printed MRP Guard', titleHinglish: 'खुला तौल बिलिंग और छपे MRP की सुरक्षा',
    stepsEn: ['Tap any loose item (sugar, dal, atta)', 'Enter grams or ₹ amount for auto-weight', 'Printed MRP guard blocks accidental overcharging', 'Add to bill and collect Cash/UPI'],
    stepsHinglish: ['खुला आइटम (चीनी, दाल, आटा) चुनें', 'ग्राम या ₹ राशि डालें, तौल अपने-आप जुड़ेगा', 'छपे MRP से ज़्यादा दाम पर सुरक्षा चेतावनी मिलती है', 'बिल में जोड़कर कैश या UPI लें']
  },
  BUY_B2B: SCREEN_VIDEO_CLIPS_BY_TAB.orders,
  OFFERS: SCREEN_VIDEO_CLIPS_BY_TAB.schemes,
  PAYMENTS: {
    sceneId: '14', slug: 'rf-split-upi-khata', durationSec: 28,
    titleEn: 'Split Payments, Free UPI QR & Credit', titleHinglish: 'Split पेमेंट, मुफ़्त UPI QR और ग्राहक खाता',
    stepsEn: ['Split bill across Cash, UPI & Credit', 'Show free shop UPI QR', 'Match UPI against bank statement', 'Send 1-tap WhatsApp reminder'],
    stepsHinglish: ['बिल को Cash, UPI और खाते में बाँटें', 'स्क्रीन पर मुफ़्त UPI QR दिखाएँ', 'बैंक स्टेटमेंट से UPI मिलान करें', '1-टैप WhatsApp रिमाइंडर भेजें']
  },
  ORDER_DESK: SCREEN_VIDEO_CLIPS_BY_TAB.orders,
  HOME_DELIVERY: SCREEN_VIDEO_CLIPS_BY_TAB.delivery,
  PURCHASES: SCREEN_VIDEO_CLIPS_BY_TAB.procurement,
  SCAN_BILL: {
    sceneId: '17', slug: 'rf-purchase-scan-ocr', durationSec: 28,
    titleEn: 'Free On-Device Purchase Bill Scan', titleHinglish: 'मुफ़्त ऑन-डिवाइस बिल स्कैन OCR',
    stepsEn: ['Snap bill photo, PDF or e-Invoice QR', 'Review extracted items side-by-side', 'Check low-confidence amber fields', 'Confirm to update stock & payables'],
    stepsHinglish: ['बिल फोटो, PDF या e-Invoice QR चुनें', 'निकाले गए आइटम फोटो के साथ मिलाएँ', 'पीले चिह्नित फ़ील्ड जाँचें', 'Confirm दबाकर स्टॉक अपडेट करें']
  },
  STOCK_CONTROL: {
    sceneId: '18', slug: 'rf-stock-mini-count', durationSec: 28,
    titleEn: '2-Minute Stock Mini-Count & Reorder', titleHinglish: '2-मिनट स्टॉक मिनी-काउंट और रीऑर्डर',
    stepsEn: ['Count 10 top items every morning', 'Approve variance with a reason', 'Spot near-expiry & missed sales', 'Send 1-tap supplier WhatsApp PO'],
    stepsHinglish: ['रोज़ सुबह 10 मुख्य आइटम गिनें', 'कारण के साथ अंतर मंज़ूर करें', 'एक्सपायरी और मिस्ड सेल देखें', '1-टैप में सप्लायर को WhatsApp ऑर्डर भेजें']
  },
  DAY_CLOSE: SCREEN_VIDEO_CLIPS_BY_TAB.dayClose,
  BANK_RECON: SCREEN_VIDEO_CLIPS_BY_TAB.accounting,
  REPORTS: SCREEN_VIDEO_CLIPS_BY_TAB.analytics,
  TILLS_SYNC: SCREEN_VIDEO_CLIPS_BY_TAB.audit,
  SAFETY_BACKUP: SCREEN_VIDEO_CLIPS_BY_TAB.audit
};

export function getVideoClipForScreen(tab: AppTabId, retailSubView?: string): ScreenVideoClipInfo {
  if (tab === 'retail' && retailSubView && RETAIL_SUBVIEW_CLIPS[retailSubView]) {
    return RETAIL_SUBVIEW_CLIPS[retailSubView];
  }
  return SCREEN_VIDEO_CLIPS_BY_TAB[tab] ?? DEFAULT_CLIP;
}

export function buildDemoClipUrl(clip: ScreenVideoClipInfo, lang: 'en' | 'hinglish' | string): string {
  const code = lang === 'hinglish' || lang === 'hi' ? 'HI' : 'EN';
  return `/demo-player.html?scene=${encodeURIComponent(clip.sceneId)}&lang=${code}`;
}
