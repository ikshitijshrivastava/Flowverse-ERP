import { AppLanguage } from '../types/domain';
import { AppTabId } from './helpIndex';

export type HowDoICategory =
  | 'Sell'
  | 'Buy'
  | 'Stock'
  | 'Money'
  | 'Field'
  | 'Reports'
  | 'Settings';

export interface HowDoIGuideItem {
  id: string;
  number: number;
  category: HowDoICategory;
  questionEn: string;
  questionHinglish: string;
  keywords: string[];
  stepsEn: string[];
  stepsHinglish: string[];
  targetTab: AppTabId;
  ctaEn: string;
  ctaHinglish: string;
  clipSceneId?: string;
  clipDurationSec?: number;
}

export const HOW_DO_I_CATEGORIES: readonly HowDoICategory[] = [
  'Sell',
  'Buy',
  'Stock',
  'Money',
  'Field',
  'Reports',
  'Settings'
] as const;

export const HOW_DO_I_GUIDES: readonly HowDoIGuideItem[] = [
  {
    id: 'hdi-01-quick-bill',
    number: 1,
    category: 'Sell',
    questionEn: 'How do I make a quick GST bill on my phone?',
    questionHinglish: 'मैं फ़ोन पर तुरंत GST bill कैसे बनाऊँ?',
    keywords: ['bill', 'invoice', 'gst', 'quick sale', 'sell', 'phone'],
    stepsEn: [
      'Tap "Bill" on the bottom bar (or the floating "+ New Bill" button).',
      'Pick a customer (or tap Walk-In Cash) and tap items to add quantity.',
      'Check GST total and tap "Create Bill" to save and get the PDF.'
    ],
    stepsHinglish: [
      'नीचे के बार से "Bill" (या "+ New Bill") बटन दबाएँ।',
      'Customer चुनें (या Walk-In Cash) और आइटम पर tap करके मात्रा डालें।',
      'GST कुल देखें और "Create Bill" दबाकर bill सेव करें।'
    ],
    targetTab: 'billing',
    ctaEn: 'Open Sell & Bills',
    ctaHinglish: 'Sell और Bill खोलें'
  },
  {
    id: 'hdi-02-whatsapp-pdf',
    number: 2,
    category: 'Sell',
    questionEn: 'How do I share a bill PDF with UPI QR on WhatsApp?',
    questionHinglish: 'मैं UPI QR के साथ bill PDF को WhatsApp पर कैसे भेजूँ?',
    keywords: ['whatsapp', 'pdf', 'upi', 'qr', 'share', 'print'],
    stepsEn: [
      'Open "Sell & Bills" and scroll to Recent Invoices.',
      'Tap "Download PDF" or "Share on WhatsApp" next to any bill.',
      'Your buyer receives the A4 GST invoice PDF and a scan-to-pay UPI QR.'
    ],
    stepsHinglish: [
      '"Sell और GST Bill" खोलें और Recent Invoices में जाएँ।',
      'किसी भी bill के सामने "Download PDF" या "Share on WhatsApp" दबाएँ।',
      'Customer को A4 GST bill PDF और स्कैन करने वाला UPI QR मिल जाएगा।'
    ],
    targetTab: 'billing',
    ctaEn: 'Open Recent Bills',
    ctaHinglish: 'हाल के Bills देखें'
  },
  {
    id: 'hdi-03-edit-cancel-bill',
    number: 3,
    category: 'Sell',
    questionEn: 'How do I fix a mistake on a bill or issue a Credit Note?',
    questionHinglish: 'मैं bill की गलती कैसे सुधारूँ या Credit Note कैसे बनाऊँ?',
    keywords: ['edit', 'cancel', 'mistake', 'credit note', 'return', 'same day'],
    stepsEn: [
      'For an unpaid bill created today (India time), tap "Edit" or "Cancel" and enter a reason.',
      'For older or paid bills, tap "Credit Note" so GST compliance stays intact.',
      'Stock and customer balance update automatically with a full audit trail.'
    ],
    stepsHinglish: [
      'आज बने unpaid bill के लिए "Edit" या "Cancel" दबाकर कारण लिखें।',
      'पुराने या paid bill के लिए "Credit Note" बनाएँ ताकि GST नियम सही रहें।',
      'Stock और customer बकाया अपने आप सही हो जाएँगे।'
    ],
    targetTab: 'billing',
    ctaEn: 'Open Bills',
    ctaHinglish: 'Bills खोलें'
  },
  {
    id: 'hdi-04-record-payment',
    number: 4,
    category: 'Money',
    questionEn: 'How do I record a customer payment (Cash, UPI, or Cheque)?',
    questionHinglish: 'मैं customer से आया payment (Cash, UPI या Cheque) कैसे दर्ज करूँ?',
    keywords: ['payment', 'collect', 'cash', 'upi', 'cheque', 'pdc', 'receipt'],
    stepsEn: [
      'Tap "Collect" on the bottom bar.',
      'Choose the customer, enter the amount, and pick Cash, UPI, Bank, or Cheque.',
      'Tap "Save Receipt" — open bills settle automatically in oldest-first order.'
    ],
    stepsHinglish: [
      'नीचे के बार से "Collect" बटन दबाएँ।',
      'Customer चुनें, रकम डालें और Cash, UPI, Bank या Cheque चुनें।',
      '"Save Receipt" दबाएँ — पुराने bills अपने आप चुकता हो जाएँगे।'
    ],
    targetTab: 'collections',
    ctaEn: 'Open Collect Money',
    ctaHinglish: 'Payment वसूली खोलें'
  },
  {
    id: 'hdi-05-overdue-reminder',
    number: 5,
    category: 'Money',
    questionEn: 'How do I check who owes me money and send a WhatsApp reminder?',
    questionHinglish: 'मैं किसका उधार बकाया है यह कैसे देखूँ और WhatsApp रिमाइंडर कैसे भेजूँ?',
    keywords: ['overdue', 'udhar', 'reminder', 'whatsapp', 'ledger', 'outstanding'],
    stepsEn: [
      'Open "Reports & Charts" → select #19 "Overdue & Follow-Up" (or open Party Khata).',
      'Review customers sorted by overdue amount.',
      'Tap the 1-tap Call or WhatsApp button beside any customer.'
    ],
    stepsHinglish: [
      '"Reports और Charts" खोलें और #19 "Overdue & Follow-Up" (या Party खाता) चुनें।',
      'बकाया रकम के हिसाब से ग्राहकों की लिस्ट देखें।',
      'किसी भी customer के सामने Call या WhatsApp बटन दबाकर रिमाइंडर भेजें।'
    ],
    targetTab: 'ledger',
    ctaEn: 'Open Party Khata',
    ctaHinglish: 'Party खाता खोलें'
  },
  {
    id: 'hdi-06-scan-purchase-qr',
    number: 6,
    category: 'Buy',
    questionEn: 'How do I enter a supplier purchase bill by scanning e-Invoice QR?',
    questionHinglish: 'मैं e-Invoice QR स्कैन करके supplier का खरीद bill कैसे चढ़ाऊँ?',
    keywords: ['purchase', 'buy', 'grn', 'qr', 'einvoice', 'supplier', 'scan'],
    stepsEn: [
      'Open "Buy Bills & GRN" from the More menu.',
      'Tap "Scan e-Invoice QR" to fill supplier GSTIN, bill number, date, and amount.',
      'Verify item quantities and batch expiry dates, then tap "Save Purchase Bill".'
    ],
    stepsHinglish: [
      'More मेन्यू से "खरीद Bill (GRN)" खोलें।',
      '"Scan e-Invoice QR" दबाएँ — supplier GSTIN, bill नंबर और कुल अपने आप भर जाएगा।',
      'आइटम की मात्रा और expiry तारीख़ जाँचकर "Save Purchase Bill" दबाएँ।'
    ],
    targetTab: 'procurement',
    ctaEn: 'Open Buy Bills',
    ctaHinglish: 'खरीद Bill खोलें'
  },
  {
    id: 'hdi-07-check-expiry-fefo',
    number: 7,
    category: 'Stock',
    questionEn: 'How do I check near-expiry stock and FEFO batches?',
    questionHinglish: 'मैं जल्दी expire होने वाला stock और FEFO batches कैसे देखूँ?',
    keywords: ['expiry', 'fefo', 'batch', 'stock', 'near expiry', 'low stock'],
    stepsEn: [
      'Tap "Stock" on the bottom bar to view all items and batch expiry dates.',
      'Items expiring soon are highlighted automatically; billing picks the earliest batch first (FEFO).',
      'Open Reports #24 "Expiry & Near-Expiry" for a 1m / 3m / 6m rupee value split.'
    ],
    stepsHinglish: [
      'नीचे के बार से "Stock" दबाएँ और सभी आइटम व expiry तारीख़ देखें।',
      'जल्दी expire होने वाले batches अलग रंग में दिखते हैं और billing में पहले निकलते हैं (FEFO)।',
      '1 से 6 महीने के expiry मूल्य के लिए Report #24 खोलें।'
    ],
    targetTab: 'inventory',
    ctaEn: 'Open Stock & Batches',
    ctaHinglish: 'Stock खोलें'
  },
  {
    id: 'hdi-08-stock-count',
    number: 8,
    category: 'Stock',
    questionEn: 'How do I do a physical rack stock count and fix shortages?',
    questionHinglish: 'मैं गोदाम के rack की गिनती (Stock Count) करके कमी कैसे ठीक करूँ?',
    keywords: ['stock count', 'audit', 'rack', 'shortage', 'damage', 'variance'],
    stepsEn: [
      'Open "Stock Count" under the Stock group.',
      'Filter by Rack or Brand, enter the actual counted quantity, and pick a reason (e.g. Damage).',
      'Tap "Submit Adjustment" — Owner approves in 1 tap to update live stock.'
    ],
    stepsHinglish: [
      'Stock ग्रुप से "Stock गिनती" खोलें।',
      'Rack या Brand चुनें, असली गिनी हुई मात्रा डालें और कारण (जैसे Damage) चुनें।',
      '"Submit Adjustment" दबाएँ — Owner की मंजूरी मिलते ही stock सही हो जाएगा।'
    ],
    targetTab: 'stockAudit',
    ctaEn: 'Open Stock Count',
    ctaHinglish: 'Stock गिनती खोलें'
  },
  {
    id: 'hdi-09-day-close',
    number: 9,
    category: 'Money',
    questionEn: 'How do I close the cash counter at night (Day Close)?',
    questionHinglish: 'मैं रात को गल्ले का हिसाब (Day Close) कैसे बंद करूँ?',
    keywords: ['day close', 'cash', 'counter', 'reconcile', 'lock', 'night'],
    stepsEn: [
      'Open "Day Close" under the Money group.',
      'Count the physical cash in your drawer and type the exact amount.',
      'Review any cash difference and tap "Lock Day Close" to seal today\'s books.'
    ],
    stepsHinglish: [
      'Money ग्रुप से "Day Close (हिसाब)" खोलें।',
      'गल्ले का असली cash गिनकर उसकी सही रकम दर्ज करें।',
      'Cash का अंतर जाँचें और "Lock Day Close" दबाकर आज का हिसाब लॉक करें।'
    ],
    targetTab: 'dayClose',
    ctaEn: 'Open Day Close',
    ctaHinglish: 'Day Close खोलें'
  },
  {
    id: 'hdi-10-add-customer',
    number: 10,
    category: 'Settings',
    questionEn: 'How do I add a new customer and set their credit limit?',
    questionHinglish: 'मैं नया customer कैसे जोड़ूँ और उसकी credit limit कैसे सेट करूँ?',
    keywords: ['customer', 'retailer', 'shop', 'credit limit', 'add', 'gstin'],
    stepsEn: [
      'Open "Customers & Items" (Masters) and tap "+ Add Retailer".',
      'Enter shop name, phone, area, optional GSTIN, and Credit Limit.',
      'Tap "Save" — the customer is immediately ready for billing and beats.'
    ],
    stepsHinglish: [
      '"Customers और Items" खोलें और "+ Add Retailer" दबाएँ।',
      'दुकान का नाम, फ़ोन, इलाका, GSTIN (यदि हो) और Credit Limit भरें।',
      '"Save" दबाएँ — अब आप तुरंत इस customer का bill बना सकते हैं।'
    ],
    targetTab: 'masters',
    ctaEn: 'Open Customers & Items',
    ctaHinglish: 'Customers और Items खोलें'
  },
  {
    id: 'hdi-11-add-product-units',
    number: 11,
    category: 'Settings',
    questionEn: 'How do I add a product with HSN, GST rate, and Box-to-Piece units?',
    questionHinglish: 'मैं HSN, GST दर और Box-to-Piece यूनिट के साथ नया product कैसे जोड़ूँ?',
    keywords: ['product', 'sku', 'item', 'hsn', 'gst', 'box', 'case', 'unit'],
    stepsEn: [
      'Open "Customers & Items" → switch to Products → tap "+ Add Product".',
      'Enter item name, HSN code, GST %, MRP, purchase & selling price.',
      'Optional: set Purchase Unit (e.g. BOX) and pieces per box (e.g. 12) for automatic conversion.'
    ],
    stepsHinglish: [
      '"Customers और Items" → Products में जाएँ और "+ Add Product" दबाएँ।',
      'आइटम नाम, HSN कोड, GST %, MRP और खरीद/बिक्री दर भरें।',
      'ज़रूरत हो तो BOX और प्रति बॉक्स पीस (जैसे 12) सेट करें — stock अपने आप पीस में बदल जाएगा।'
    ],
    targetTab: 'masters',
    ctaEn: 'Open Products Master',
    ctaHinglish: 'Products लिस्ट खोलें'
  },
  {
    id: 'hdi-12-schemes',
    number: 12,
    category: 'Sell',
    questionEn: 'How do I create a free-item or slab discount scheme?',
    questionHinglish: 'मैं फ्री आइटम या स्लैब discount scheme कैसे बनाऊँ?',
    keywords: ['scheme', 'offer', 'free', 'discount', 'slab', 'promo'],
    stepsEn: [
      'Open "Offers & Schemes" under the Sell group.',
      'Choose a product, set Minimum Quantity, and pick Free Qty (e.g. Buy 10 Get 1) or Discount %.',
      'Save the scheme — billing applies it automatically whenever quantity qualifies.'
    ],
    stepsHinglish: [
      'Sell ग्रुप से "Offers और Schemes" खोलें।',
      'Product चुनें, कम से कम मात्रा डालें और Free Qty (जैसे 10 पर 1 फ्री) या Discount % चुनें।',
      'Scheme सेव करें — bill बनाते समय सही मात्रा पर यह अपने आप लग जाएगी।'
    ],
    targetTab: 'schemes',
    ctaEn: 'Open Offers & Schemes',
    ctaHinglish: 'Offers और Schemes खोलें'
  },
  {
    id: 'hdi-13-beats-visits',
    number: 13,
    category: 'Field',
    questionEn: 'How do I set up daily beats and track field staff visits?',
    questionHinglish: 'मैं रोज़ के beats कैसे बनाऊँ और field staff की visits कैसे देखूँ?',
    keywords: ['beat', 'route', 'fos', 'visit', 'field', 'sales rep'],
    stepsEn: [
      'Open "Field Visits & Beats" under the Field group.',
      'Create a weekday beat, assign a sales rep (FOS), and add shop stops in order.',
      'Reps check in on their phone even offline; orders and visit outcomes sync automatically.'
    ],
    stepsHinglish: [
      'Field ग्रुप से "Field Visits और Beats" खोलें।',
      'दिन के अनुसार Beat बनाएँ, FOS चुनें और दुकानों की लिस्ट जोड़ें।',
      'FOS फ़ोन पर offline भी visit दर्ज कर सकते हैं और नेट आते ही डेटा sync हो जाएगा।'
    ],
    targetTab: 'sfa',
    ctaEn: 'Open Field Visits & Beats',
    ctaHinglish: 'Field Visits खोलें'
  },
  {
    id: 'hdi-14-attendance-targets',
    number: 14,
    category: 'Field',
    questionEn: 'How do I track FOS attendance and working-day monthly targets?',
    questionHinglish: 'मैं FOS की attendance और working-day मासिक target कैसे देखूँ?',
    keywords: ['attendance', 'target', 'pace', 'holiday', 'incentive', 'fos'],
    stepsEn: [
      'Sales reps tap Day Start / Day End inside "Field Visits & Beats".',
      'Add your shop holidays in "Shop Settings" so Sundays and holidays are excluded from target pace.',
      'Open Report #3 "Target vs Achievement" to see exact working-day pace.'
    ],
    stepsHinglish: [
      'FOS "Field Visits और Beats" में जाकर Day Start / Day End दबाते हैं।',
      '"दुकान Settings" में छुट्टियों की तारीख़ जोड़ें ताकि रविवार और छुट्टियाँ pace से बाहर रहें।',
      'सही working-day रफ़्तार देखने के लिए Report #3 "Target vs Achievement" खोलें।'
    ],
    targetTab: 'sfa',
    ctaEn: 'Open Attendance & Targets',
    ctaHinglish: 'Attendance और Targets खोलें'
  },
  {
    id: 'hdi-15-delivery-pod',
    number: 15,
    category: 'Field',
    questionEn: 'How do I dispatch a delivery van and take a customer signature (POD)?',
    questionHinglish: 'मैं वैन डिलीवरी कैसे भेजूँ और customer का डिजिटल साइन (POD) कैसे लूँ?',
    keywords: ['delivery', 'van', 'pod', 'signature', 'dispatch', 'driver'],
    stepsEn: [
      'Open "Van Delivery" under the Field group and assign billed invoices to a driver.',
      'The driver sees only their assigned stops and collects cash/signature on their phone.',
      'Delivered status and cash collected update live for evening reconciliation.'
    ],
    stepsHinglish: [
      'Field ग्रुप से "Van डिलीवरी" खोलें और bills को ड्राइवर के नाम असाइन करें।',
      'ड्राइवर को फ़ोन पर सिर्फ़ अपनी दुकानें दिखती हैं जहाँ वे साइन (POD) और cash दर्ज करते हैं।',
      'डिलीवरी स्थिति और cash वसूली शाम के हिसाब के लिए तुरंत अपडेट हो जाती है।'
    ],
    targetTab: 'delivery',
    ctaEn: 'Open Van Delivery',
    ctaHinglish: 'Van डिलीवरी खोलें'
  },
  {
    id: 'hdi-16-principal-claims',
    number: 16,
    category: 'Reports',
    questionEn: 'How do I submit and track Principal company scheme or damage claims?',
    questionHinglish: 'मैं कंपनी (Principal) के scheme या damage claims कैसे दर्ज व ट्रैक करूँ?',
    keywords: ['claim', 'principal', 'company', 'scheme', 'damage', 'settled'],
    stepsEn: [
      'Open "Company Claims" under the Reports group.',
      'Tap "+ Raise Claim", choose Principal, type (Scheme / Damage / Expiry / Freight), and amount.',
      'Track ageing and settlement status in Report #14 "Pending Claim Settlement".'
    ],
    stepsHinglish: [
      'Reports ग्रुप से "Company Claims" खोलें।',
      '"+ Raise Claim" दबाकर कंपनी, प्रकार (Scheme / Damage / Expiry) और रकम डालें।',
      'बकाया व सेटलमेंट के लिए Report #14 "Pending Claim Settlement" देखें।'
    ],
    targetTab: 'principal',
    ctaEn: 'Open Company Claims',
    ctaHinglish: 'Company Claims खोलें'
  },
  {
    id: 'hdi-17-gst-tally',
    number: 17,
    category: 'Reports',
    questionEn: 'How do I download GSTR-1 / GSTR-3B or export bills to TallyPrime?',
    questionHinglish: 'मैं GSTR-1 / GSTR-3B या TallyPrime XML फाइल कैसे डाउनलोड करूँ?',
    keywords: ['gst', 'gstr1', 'gstr3b', 'tally', 'xml', 'ca', 'filing'],
    stepsEn: [
      'Open "GST & Tally Export" under the Reports group.',
      'Pick your filing period and tap "Export GSTR-1 JSON/CSV" for your CA.',
      'Tap "Download TallyPrime XML" to import sales & purchase vouchers directly into Tally.'
    ],
    stepsHinglish: [
      'Reports ग्रुप से "GST और Tally Export" खोलें।',
      'महीना चुनें और अपने CA के लिए "Export GSTR-1 JSON/CSV" दबाएँ।',
      'Tally में सीधे इम्पोर्ट करने के लिए "Download TallyPrime XML" दबाएँ।'
    ],
    targetTab: 'erp',
    ctaEn: 'Open GST & Tally Export',
    ctaHinglish: 'GST और Tally Export खोलें'
  },
  {
    id: 'hdi-18-custom-report-health',
    number: 18,
    category: 'Reports',
    questionEn: 'How do I build my own report or run the Owner Data Health Check?',
    questionHinglish: 'मैं अपनी खुद की report कैसे बनाऊँ या Data Health जाँच कैसे चलाऊँ?',
    keywords: ['report', 'custom', 'chart', 'health', 'reconcile', 'mismatch'],
    stepsEn: [
      'Open "Reports & Charts" and tap "Custom Report Builder" (3 simple steps on phone!).',
      'Pick data, columns, and chart type, then save or export as PDF/WhatsApp image.',
      'Tap "Data Health Check" in the top bar anytime to reconcile bills, stock, payments, claims & GST.'
    ],
    stepsHinglish: [
      '"Reports और Charts" खोलें और "Custom Report Builder" दबाएँ (फ़ोन पर आसान 3 स्टेप)।',
      'डेटा, कॉलम और Chart चुनें, फिर सेव करें या PDF/WhatsApp पर भेजें।',
      'सभी लेजर व GST मिलाने के लिए ऊपर "Data Health जाँच" बटन दबाएँ।'
    ],
    targetTab: 'analytics',
    ctaEn: 'Open Reports & Charts',
    ctaHinglish: 'Reports और Charts खोलें'
  },
  {
    id: 'hdi-19-invite-staff',
    number: 19,
    category: 'Settings',
    questionEn: 'How do I invite my staff and restrict what they can see?',
    questionHinglish: 'मैं अपने staff को कैसे जोड़ूँ और उनकी पहुँच कैसे सीमित करूँ?',
    keywords: ['staff', 'team', 'invite', 'role', 'password', 'fos', 'accountant'],
    stepsEn: [
      'Open "Staff & Roles" under Settings and tap "Create Staff Invite Code".',
      'Choose their exact role (Accountant, Warehouse Mgr, Sales Rep, Delivery Exec) and share the code.',
      'Sales reps automatically see only their assigned customers & never see purchase costs.'
    ],
    stepsHinglish: [
      'Settings के अंदर "Staff और Roles" खोलें और "Create Staff Invite Code" दबाएँ।',
      'सही रोल (Accountant, Warehouse Mgr, Sales Rep, Delivery Exec) चुनकर कोड शेयर करें।',
      'Sales Rep को अपने आप सिर्फ़ अपने assigned customers दिखते हैं और खरीद लागत छुपी रहती है।'
    ],
    targetTab: 'team',
    ctaEn: 'Open Staff & Roles',
    ctaHinglish: 'Staff और Roles खोलें'
  },
  {
    id: 'hdi-20-backup-offline-size',
    number: 20,
    category: 'Settings',
    questionEn: 'How do I take a backup, work offline, or change my Business Size?',
    questionHinglish: 'मैं डेटा backup कैसे लूँ, offline काम कैसे करूँ, या Business Size कैसे बदलूँ?',
    keywords: ['backup', 'offline', 'sync', 'business size', 'small shop', 'show everything'],
    stepsEn: [
      'Open "Backup & Plan" under Settings to download a full JSON or CSV backup to Downloads anytime.',
      'If internet drops, keep billing/taking orders — the top Sync bar queues and syncs when back online.',
      'Tap your Business Size badge in the More menu or Sidebar anytime to switch presets or Show everything.'
    ],
    stepsHinglish: [
      'Settings से "Backup और Plan" खोलकर कभी भी पूरा JSON या CSV backup डाउनलोड करें।',
      'इंटरनेट जाने पर भी काम जारी रखें — ऊपर का Sync बार नेट आने पर डेटा अपने आप भेज देगा।',
      'More मेन्यू या Sidebar से कभी भी Business Size बदलें या "सब कुछ दिखाएँ" चुनें।'
    ],
    targetTab: 'saas',
    ctaEn: 'Open Backup & Plan',
    ctaHinglish: 'Backup और Plan खोलें'
  }
] as const;

export function filterHowDoIGuides(
  query: string,
  category: 'ALL' | HowDoICategory,
  allowedTabs?: Set<AppTabId>
): HowDoIGuideItem[] {
  const q = query.trim().toLowerCase();
  return HOW_DO_I_GUIDES.filter((item) => {
    if (allowedTabs && !allowedTabs.has(item.targetTab)) return false;
    if (category !== 'ALL' && item.category !== category) return false;
    if (!q) return true;
    const hay = `${item.questionEn} ${item.questionHinglish} ${item.category} ${item.keywords.join(' ')} ${item.stepsEn.join(' ')} ${item.stepsHinglish.join(' ')}`.toLowerCase();
    return hay.includes(q);
  });
}

export function getHowDoIGuideText(item: HowDoIGuideItem, lang: AppLanguage): {
  question: string;
  steps: string[];
  cta: string;
} {
  const isHi = lang === 'hinglish' || lang === 'hi';
  return {
    question: isHi ? item.questionHinglish : item.questionEn,
    steps: isHi ? item.stepsHinglish : item.stepsEn,
    cta: isHi ? item.ctaHinglish : item.ctaEn
  };
}

export const RETAIL_AND_SUITE_HOW_DO_I_GUIDES: readonly HowDoIGuideItem[] = [
  {
    id: "hdi-21-rf-clean-counter",
    number: 21,
    category: "Sell",
    questionEn: "How do I bill fast on the clean RetailFlow counter?",
    questionHinglish: "साफ़ RetailFlow काउंटर पर तुरंत bill कैसे बनाएँ?",
    keywords: ["retail", "counter", "pos", "bill", "fast"],
    stepsEn: ["Open RetailFlow Counter \u2014 only Scan/Search, Cart, Pay and More appear.", "Tap item picture tiles or scan a barcode.", "Pick Cash or UPI and tap Pay & Save Bill."],
    stepsHinglish: ["RetailFlow काउंटर खोलें — सिर्फ़ Scan/Search, Cart, Pay और More दिखते हैं।", "आइटम की फोटो टाइल दबाएँ या barcode स्कैन करें।", "Cash या UPI चुनें और Pay & Save Bill दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-22-rf-picture-tiles",
    number: 22,
    category: "Sell",
    questionEn: "How do I add photos to the 30 most-used item tiles?",
    questionHinglish: "30 सबसे ज़्यादा बिकने वाले आइटम टाइल्स में फोटो कैसे जोड़ें?",
    keywords: ["photo", "picture", "tile", "camera", "gallery", "30"],
    stepsEn: ["On Counter POS, tap More and choose Manage Tile Photos.", "Tap the camera icon on any of the 30 top items.", "Take a photo or choose from gallery \u2014 it compresses and saves on your device."],
    stepsHinglish: ["काउंटर पर More दबाएँ और फोटो टाइल्स चुनें।", "30 मुख्य आइटम में किसी पर भी कैमरा आइकन दबाएँ।", "कैमरा या गैलरी से फोटो चुनें — यह छोटी होकर डिवाइस में सेव हो जाती है।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-23-rf-loose-items",
    number: 23,
    category: "Sell",
    questionEn: "How do I bill loose items by weight or rupee amount?",
    questionHinglish: "खुले सामान (चीनी, दाल) का वजन या रुपये से bill कैसे बनाएँ?",
    keywords: ["loose", "weight", "kg", "gram", "rupees", "sugar", "dal"],
    stepsEn: ["Tap a loose item like Sugar or Toor Dal on Counter POS.", "Pick By Weight (grams/kg) or By Rupees (like \u20b950).", "Tap Add to Cart \u2014 exact weight and price calculate automatically."],
    stepsHinglish: ["काउंटर पर चीनी या दाल जैसे खुले आइटम पर टैप करें।", "वजन (ग्राम/किग्रा) या रुपये (जैसे ₹50) चुनें।", "कार्ट में जोड़ें दबाएँ — सही वजन और दाम अपने-आप जुड़ जाएँगे।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "12",
    clipDurationSec: 28
  },
  {
    id: "hdi-24-rf-mrp-guard",
    number: 24,
    category: "Sell",
    questionEn: "What happens if a price is higher than printed MRP?",
    questionHinglish: "अगर दाम छपे हुए MRP से ज़्यादा हो तो क्या होता है?",
    keywords: ["mrp", "guard", "price", "override", "exception"],
    stepsEn: ["RetailFlow blocks selling packaged items above printed MRP automatically.", "Lower the selling price to MRP or below.", "If an exception is truly required, add a short reason note for the audit log."],
    stepsHinglish: ["RetailFlow पैक्ड आइटम को छपे हुए MRP से ज़्यादा पर बिकने से रोकता है।", "दाम को MRP के बराबर या कम करें।", "विशेष स्थिति में छोटा कारण लिखकर ऑडिट के साथ आगे बढ़ें।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "12",
    clipDurationSec: 28
  },
  {
    id: "hdi-25-rf-hold-resume",
    number: 25,
    category: "Sell",
    questionEn: "How do I hold a customer cart and resume it later?",
    questionHinglish: "ग्राहक का कार्ट Hold करके बाद में कैसे खोलें?",
    keywords: ["hold", "pause", "resume", "cart", "queue"],
    stepsEn: ["Tap More on Counter POS and tap Hold Cart.", "Serve the next customer cleanly with an empty cart.", "Tap More \u2192 Held Bills to bring the paused cart back in one tap."],
    stepsHinglish: ["काउंटर पर More दबाएँ और Hold चुनें।", "अगले ग्राहक का bill बिना रुके बनाएँ।", "More → रुके हुए बिल दबाकर पहले ग्राहक का कार्ट 1 टैप में वापस लाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-26-rf-discount-tier",
    number: 26,
    category: "Sell",
    questionEn: "How do I give a discount or pick VIP/Bulk rates?",
    questionHinglish: "bill पर छूट (Discount) या VIP/Bulk रेट कैसे दें?",
    keywords: ["discount", "vip", "bulk", "tier", "rate"],
    stepsEn: ["Tap More on the Counter screen and tap Discount & Rate Tier.", "Choose Standard, VIP, or Bulk rate.", "Every discount is saved with an automatic audit entry for the owner."],
    stepsHinglish: ["काउंटर पर More दबाएँ और Discount चुनें।", "Standard, VIP या Bulk रेट चुनें।", "हर छूट मालिक के लिए ऑडिट लॉग में अपने-आप सेव होती है।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "13",
    clipDurationSec: 28
  },
  {
    id: "hdi-27-rf-return-exchange",
    number: 27,
    category: "Sell",
    questionEn: "How do I take a return, exchange, or void a bill?",
    questionHinglish: "सामान वापसी (Return), एक्सचेंज या bill रद्द (Void) कैसे करें?",
    keywords: ["return", "exchange", "void", "refund", "credit note"],
    stepsEn: ["Tap More on Counter POS and tap Returns.", "Tap Return / Void on the customer's bill.", "Type a short reason, enter Manager PIN, and tap Confirm."],
    stepsHinglish: ["काउंटर पर More दबाएँ और Returns चुनें।", "ग्राहक के bill पर Return / Void दबाएँ।", "छोटा कारण और Manager PIN डालकर Confirm दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Returns",
    ctaHinglish: "वापसी खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-28-rf-customer-on-bill",
    number: 28,
    category: "Sell",
    questionEn: "How do I add a customer name and WhatsApp phone to a bill?",
    questionHinglish: "bill पर ग्राहक का नाम और WhatsApp नंबर कैसे जोड़ें?",
    keywords: ["customer", "whatsapp", "phone", "mobile", "consent"],
    stepsEn: ["Tap More on Counter POS and tap Customer.", "Enter the customer name and 10-digit WhatsApp mobile number.", "Save the bill and tap Share on WhatsApp on the receipt screen."],
    stepsHinglish: ["काउंटर पर More दबाएँ और Customer चुनें।", "ग्राहक का नाम और 10 अंकों का WhatsApp नंबर डालें।", "bill सेव करें और रसीद पर WhatsApp शेयर दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-29-rf-repeat-last-bill",
    number: 29,
    category: "Sell",
    questionEn: "How do I repeat the last bill in one tap?",
    questionHinglish: "पिछले bill को 1 टैप में दोबारा कैसे बनाएँ?",
    keywords: ["repeat", "last bill", "copy", "fast"],
    stepsEn: ["After saving at least one bill, tap Repeat Last near the search box.", "All items and payment mode refill into your cart immediately.", "Adjust quantities if needed and tap Pay & Save Bill."],
    stepsHinglish: ["एक bill सेव करने के बाद सर्च बॉक्स के पास पिछला दोहराएँ दबाएँ।", "सभी आइटम और पेमेंट तरीका तुरंत कार्ट में आ जाएँगे।", "मात्रा बदलकर Pay & Save Bill दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-30-rf-missed-sale",
    number: 30,
    category: "Sell",
    questionEn: "How do I note an item a customer asked for that is out of stock?",
    questionHinglish: "जो आइटम ग्राहक ने माँगा पर दुकान में नहीं था, उसे कैसे लिखें?",
    keywords: ["missed", "out of stock", "not available", "demand"],
    stepsEn: ["Tap More on Counter POS and open Not Available Log.", "Type the requested item name and tap Save.", "Review the list weekly in Stock Control to order fast-moving items."],
    stepsHinglish: ["काउंटर पर More दबाएँ और न मिला आइटम खोलें।", "माँगे गए आइटम का नाम लिखें और Save दबाएँ।", "सप्ताह में Stock कंट्रोल में देखकर नया स्टॉक मँगवाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "18",
    clipDurationSec: 28
  },
  {
    id: "hdi-31-rf-10min-setup",
    number: 31,
    category: "Settings",
    questionEn: "How do I finish full shop setup in 10 minutes?",
    questionHinglish: "10 मिनट में पूरी दुकान का सेटअप कैसे पूरा करें?",
    keywords: ["setup", "10 minute", "wizard", "first time", "gst"],
    stepsEn: ["Tap Shop Setup to choose your Shop Type and GST status.", "Run the one-time Printer Test Print and Scanner Test.", "Load your items from Excel/CSV or a photo of your price list and tap Start Billing."],
    stepsHinglish: ["दुकान सेटअप खोलकर दुकान का प्रकार और GST स्थिति चुनें।", "प्रिंटर Test Print और स्कैनर टेस्ट एक बार जाँच लें।", "Excel/CSV या रेट-लिस्ट की फोटो से आइटम लोड करें और Billing शुरू करें।"],
    targetTab: "retail",
    ctaEn: "Open Shop Setup",
    ctaHinglish: "दुकान सेटअप खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-32-rf-printer-test",
    number: 32,
    category: "Settings",
    questionEn: "How do I test my thermal receipt printer or fix blank paper?",
    questionHinglish: "रसीद प्रिंटर टेस्ट कैसे करें या खाली कागज़ की समस्या कैसे ठीक करें?",
    keywords: ["printer", "58mm", "80mm", "bluetooth", "blank", "test"],
    stepsEn: ["Open Shop Setup \u2192 Hardware Check and tap Printer Test Print.", "If paper prints blank, flip the thermal roll so the shiny side faces the print head.", "No printer? Skip it and send free WhatsApp receipts instead."],
    stepsHinglish: ["दुकान सेटअप में Hardware Check खोलें और Printer Test Print दबाएँ।", "कागज़ खाली निकले तो थर्मल रोल को पलटकर चमकदार हिस्सा ऊपर रखें।", "प्रिंटर न हो तो मुफ़्त WhatsApp रसीद से काम चलाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Shop Setup",
    ctaHinglish: "दुकान सेटअप खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-33-rf-scanner-test",
    number: 33,
    category: "Settings",
    questionEn: "How do I test my USB or Bluetooth barcode scanner?",
    questionHinglish: "USB या Bluetooth barcode स्कैनर की जाँच कैसे करें?",
    keywords: ["scanner", "barcode", "usb", "bluetooth", "hid", "camera"],
    stepsEn: ["Open Shop Setup \u2192 Hardware Check and tap inside the Scanner Test box.", "Scan any product barcode or tap Sample Barcode Test.", "If it beeps without typing, switch the scanner to Keyboard (HID) mode."],
    stepsHinglish: ["दुकान सेटअप में Scanner Test बॉक्स में टैप करें।", "किसी आइटम का barcode स्कैन करें या Sample Test दबाएँ।", "बीप होने पर भी नंबर न आए तो स्कैनर को Keyboard (HID) मोड में करें।"],
    targetTab: "retail",
    ctaEn: "Open Shop Setup",
    ctaHinglish: "दुकान सेटअप खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-34-rf-import-csv-excel",
    number: 34,
    category: "Buy",
    questionEn: "How do I load items from Excel or a CSV file?",
    questionHinglish: "Excel या CSV फ़ाइल से दुकान के आइटम कैसे लोड करें?",
    keywords: ["excel", "csv", "import", "items", "upload", "bulk"],
    stepsEn: ["Open Shop Setup \u2192 Load Items and choose Load Excel / CSV.", "Pick your CSV file or paste rows straight from Excel.", "Check MRP and selling price on the Review Screen and tap Confirm & Load."],
    stepsHinglish: ["दुकान सेटअप में आइटम लोड करें खोलें और Excel/CSV चुनें।", "अपनी CSV फ़ाइल चुनें या Excel से कॉपी-पेस्ट करें।", "रिव्यू स्क्रीन पर MRP व दाम जाँचें और Confirm दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Shop Setup",
    ctaHinglish: "दुकान सेटअप खोलें",
    clipSceneId: "17",
    clipDurationSec: 28
  },
  {
    id: "hdi-35-rf-import-photo-pricelist",
    number: 35,
    category: "Buy",
    questionEn: "How do I load items from a photo of a price list or purchase bill?",
    questionHinglish: "रेट-लिस्ट या खरीद बिल की फोटो से आइटम कैसे लोड करें?",
    keywords: ["photo", "price list", "ocr", "scan", "purchase bill"],
    stepsEn: ["Open Shop Setup \u2192 Load Items and tap Photo of Price List / Bill.", "Pick a clear photo or paste scanned text from your bill.", "Edit any amber-marked price on the Review Screen and tap Confirm."],
    stepsHinglish: ["दुकान सेटअप में फोटो से लोड करें चुनें।", "रेट-लिस्ट या खरीद बिल की साफ़ फोटो चुनें।", "रिव्यू स्क्रीन पर पीले निशान वाले दाम जाँचें और Confirm दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Shop Setup",
    ctaHinglish: "दुकान सेटअप खोलें",
    clipSceneId: "17",
    clipDurationSec: 28
  },
  {
    id: "hdi-36-rf-per-user-lang-size",
    number: 36,
    category: "Settings",
    questionEn: "How can each staff member pick their own language and text size on one tablet?",
    questionHinglish: "एक ही टैबलेट पर हर स्टाफ़ अपनी भाषा और टेक्स्ट साइज़ कैसे चुने?",
    keywords: ["language", "text size", "large", "shared tablet", "user", "hinglish"],
    stepsEn: ["Tap your Language (EN / \u0939\u093f\u0902\u0926\u0940) and Text Size (A / A+ / A++) buttons in the top bar.", "Your choice is saved strictly for your own login or cashier PIN.", "When another person signs in on the same tablet, their own size and language load automatically."],
    stepsHinglish: ["ऊपर के बार से अपनी भाषा (EN / हिंदी) और टेक्स्ट साइज़ (A / A+ / A++) चुनें।", "आपकी पसंद सिर्फ़ आपके लॉगिन या कैशियर PIN के लिए सेव होती है।", "दूसरे स्टाफ़ के लॉगिन करते ही उनकी चुनी हुई भाषा व साइज़ अपने-आप खुलते हैं।"],
    targetTab: "retail",
    ctaEn: "Open RetailFlow",
    ctaHinglish: "RetailFlow खोलें",
    clipSceneId: "09",
    clipDurationSec: 28
  },
  {
    id: "hdi-37-rf-voice-commands",
    number: 37,
    category: "Sell",
    questionEn: "How do I use Hinglish voice commands like 'naya bill' or 'stock dekho'?",
    questionHinglish: "'नया बिल' या 'स्टॉक देखो' जैसे हिंग्लिश वॉइस कमांड कैसे चलाएँ?",
    keywords: ["voice", "hinglish", "naya bill", "stock dekho", "mic", "command"],
    stepsEn: ["Tap the Voice Command microphone button in the RetailFlow bar.", "Speak naturally in Hinglish or English (for example: 'naya bill', 'stock dekho', or 'day close').", "The app jumps straight to that screen and confirms aloud."],
    stepsHinglish: ["RetailFlow बार में वॉइस कमांड माइक बटन दबाएँ।", "सामान्य हिंग्लिश या English में बोलें (जैसे 'नया बिल', 'स्टॉक देखो', 'Day Close')।", "ऐप सीधे उसी स्क्रीन पर पहुँच जाएगा।"],
    targetTab: "retail",
    ctaEn: "Open RetailFlow",
    ctaHinglish: "RetailFlow खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  },
  {
    id: "hdi-38-rf-owner-today-home",
    number: 38,
    category: "Reports",
    questionEn: "How do I read the Owner's 'Today' home screen?",
    questionHinglish: "मालिक की 'Today' होम स्क्रीन कैसे पढ़ें?",
    keywords: ["owner", "today", "sales", "cash", "upi", "order", "due", "fix"],
    stepsEn: ["Open RetailFlow \u2192 Today to see 6 big tappable cards: Sales, Cash, UPI, What to Order, What is Due, and What Needs Fixing.", "Tap any card to jump straight to the matching action screen.", "Check it every morning and evening in 30 seconds."],
    stepsHinglish: ["RetailFlow में Today खोलें — 6 बड़े कार्ड दिखेंगे: बिक्री, कैश, UPI, क्या मँगवाना है, क्या बकाया है और क्या ठीक करना है।", "किसी भी कार्ड पर टैप करके सीधे उस स्क्रीन पर जाएँ।", "सुबह और शाम 30 सेकंड में पूरी दुकान का हाल देखें।"],
    targetTab: "retail",
    ctaEn: "Open Today Home",
    ctaHinglish: "Today होम खोलें",
    clipSceneId: "08",
    clipDurationSec: 28
  },
  {
    id: "hdi-39-rf-offline-ready",
    number: 39,
    category: "Settings",
    questionEn: "How do I make sure RetailFlow is ready for offline billing?",
    questionHinglish: "RetailFlow को बिना इंटरनेट (ऑफ़लाइन) बिलिंग के लिए कैसे तैयार करें?",
    keywords: ["offline", "ready", "prepare", "cache", "wifi"],
    stepsEn: ["While Wi-Fi is on, look at the Offline badge in the RetailFlow header.", "If it is not green, tap Prepare for offline once.", "When it turns green ('Ready for offline'), the counter works even if internet shuts down and you reload."],
    stepsHinglish: ["इंटरनेट चालू होने पर ऊपर ऑफ़लाइन बैज देखें।", "अगर हरा न हो तो एक बार ऑफ़लाइन तैयार करें दबाएँ।", "हरा ('ऑफ़लाइन के लिए तैयार') दिखने पर बिना इंटरनेट भी काउंटर चलता रहेगा।"],
    targetTab: "retail",
    ctaEn: "Open RetailFlow",
    ctaHinglish: "RetailFlow खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-40-rf-sync-pending-bills",
    number: 40,
    category: "Settings",
    questionEn: "How do offline bills and audits sync when internet returns?",
    questionHinglish: "इंटरनेट आने पर ऑफ़लाइन bills और ऑडिट कैसे sync होते हैं?",
    keywords: ["sync", "queue", "offline", "bills", "audit"],
    stepsEn: ["Every offline bill and audit entry saves on the tablet first with a unique ID.", "As soon as internet returns, they upload automatically in batches without duplicates.", "Tap the single status dot in the top bar anytime to see pending count or tap Sync Now."],
    stepsHinglish: ["हर ऑफ़लाइन bill और ऑडिट पहले टैबलेट पर सुरक्षित सेव होता है।", "नेटवर्क आते ही सब बिना डुप्लीकेट के अपने-आप sync हो जाता है।", "ऊपर के एक स्टेटस डॉट पर टैप करके बाकी संख्या देखें या Sync Now दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Tills & Sync",
    ctaHinglish: "Tills व Sync खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-41-rf-offers-combos",
    number: 41,
    category: "Sell",
    questionEn: "How do I create a combo pack or slab offer?",
    questionHinglish: "कॉम्बो पैक या स्लैब ऑफ़र कैसे बनाएँ?",
    keywords: ["offer", "combo", "slab", "discount", "bogo"],
    stepsEn: ["Open RetailFlow \u2192 Offers & Loyalty.", "Choose Slab Discount, Combo Pack, or Buy X Get Y.", "Save the offer \u2014 Margin Guard warns if an offer drops below cost."],
    stepsHinglish: ["RetailFlow में ऑफ़र व लॉयल्टी खोलें।", "स्लैब छूट, कॉम्बो पैक या Buy X Get Y चुनें।", "सेव करें — Margin Guard लागत से नीचे बिक्री होने पर चेतावनी देता है।"],
    targetTab: "retail",
    ctaEn: "Open Offers",
    ctaHinglish: "ऑफ़र खोलें",
    clipSceneId: "13",
    clipDurationSec: 28
  },
  {
    id: "hdi-42-rf-loyalty-vouchers",
    number: 42,
    category: "Sell",
    questionEn: "How do loyalty points and gift vouchers work?",
    questionHinglish: "लॉयल्टी पॉइंट्स और गिफ़्ट वाउचर कैसे काम करते हैं?",
    keywords: ["loyalty", "points", "voucher", "gift"],
    stepsEn: ["Open Offers & Loyalty and record customer consent for their mobile number.", "Customers earn points automatically on bills and can redeem them on future visits.", "Issue prepaid vouchers that deduct balance safely on each bill."],
    stepsHinglish: ["ऑफ़र व लॉयल्टी में ग्राहक की सहमति से मोबाइल नंबर जोड़ें।", "हर bill पर पॉइंट्स अपने-आप जुड़ते हैं जिन्हें अगली बार भुना सकते हैं।", "गिफ़्ट वाउचर बनाएँ जिसका बैलेंस हर bill पर अपने-आप घटता है।"],
    targetTab: "retail",
    ctaEn: "Open Offers & Loyalty",
    ctaHinglish: "ऑफ़र व लॉयल्टी खोलें",
    clipSceneId: "13",
    clipDurationSec: 28
  },
  {
    id: "hdi-43-rf-split-payment-upi",
    number: 43,
    category: "Money",
    questionEn: "How do I accept split payments (Cash + UPI) and show a free UPI QR?",
    questionHinglish: "आधा Cash और आधा UPI पेमेंट कैसे लें और मुफ़्त UPI QR कैसे दिखाएँ?",
    keywords: ["split", "upi", "qr", "cash", "pay.html"],
    stepsEn: ["Open RetailFlow \u2192 Payments & Credit.", "Enter Cash and UPI amounts \u2014 the screen calculates change to return.", "Show the live Bill UPI QR or send the free pay.html link on WhatsApp."],
    stepsHinglish: ["RetailFlow में पेमेंट व उधार खोलें।", "Cash और UPI राशि डालें — बाकी चेंज अपने-आप दिख जाएगा।", "स्क्रीन पर मुफ़्त UPI QR दिखाएँ या WhatsApp पर पेमेंट लिंक भेजें।"],
    targetTab: "retail",
    ctaEn: "Open Payments & UPI",
    ctaHinglish: "पेमेंट व UPI खोलें",
    clipSceneId: "14",
    clipDurationSec: 28
  },
  {
    id: "hdi-44-rf-khata-credit",
    number: 44,
    category: "Money",
    questionEn: "How do I track customer Credit (Khata) and send reminders?",
    questionHinglish: "ग्राहक का उधार खाता (Credit) कैसे रखें और रिमाइंडर कैसे भेजें?",
    keywords: ["khata", "credit", "udhar", "reminder", "whatsapp"],
    stepsEn: ["Open RetailFlow \u2192 Payments & Credit and pick the customer's Credit account.", "Record credit given or payment received (partial or full).", "Tap Send WhatsApp Reminder for a polite balance message in one tap."],
    stepsHinglish: ["RetailFlow में पेमेंट व उधार खोलें और ग्राहक का खाता चुनें।", "दिया गया उधार या मिला भुगतान दर्ज करें।", "1 टैप में ग्राहक को WhatsApp रिमाइंडर भेजें।"],
    targetTab: "retail",
    ctaEn: "Open Customer Credit",
    ctaHinglish: "ग्राहक खाता खोलें",
    clipSceneId: "14",
    clipDurationSec: 28
  },
  {
    id: "hdi-45-rf-whatsapp-order-desk",
    number: 45,
    category: "Sell",
    questionEn: "How do I turn a WhatsApp customer message into a bill?",
    questionHinglish: "ग्राहक के WhatsApp संदेश से सीधा bill कैसे बनाएँ?",
    keywords: ["whatsapp", "order", "desk", "list", "paste"],
    stepsEn: ["Open RetailFlow \u2192 Order Desk and paste the customer's WhatsApp list.", "Tap Auto-Match Items \u2014 Hindi nicknames and aliases match automatically.", "Convert the matched cart straight into a Counter bill or delivery order."],
    stepsHinglish: ["RetailFlow में ऑर्डर डेस्क खोलें और WhatsApp लिस्ट पेस्ट करें।", "Auto-Match दबाएँ — हिंदी नाम और शॉर्टकट अपने-आप मिल जाते हैं।", "1 टैप में bill बनाएँ या होम डिलीवरी में भेजें।"],
    targetTab: "retail",
    ctaEn: "Open Order Desk",
    ctaHinglish: "ऑर्डर डेस्क खोलें",
    clipSceneId: "15",
    clipDurationSec: 28
  },
  {
    id: "hdi-46-rf-share-shop-catalogue",
    number: 46,
    category: "Sell",
    questionEn: "How do I share my free online shop catalogue on WhatsApp?",
    questionHinglish: "अपनी दुकान का मुफ़्त ऑनलाइन कैटलॉग WhatsApp पर कैसे शेयर करें?",
    keywords: ["catalogue", "shop.html", "share", "whatsapp", "link"],
    stepsEn: ["Open RetailFlow \u2192 Order Desk \u2192 Free Shareable Shop Catalogue.", "Tick only the items you want customers to see (purchase cost is never shared).", "Tap Copy Link or Share on WhatsApp so customers can tap items to order."],
    stepsHinglish: ["ऑर्डर डेस्क में मुफ़्त दुकान कैटलॉग खोलें।", "सिर्फ़ वे आइटम चुनें जो ग्राहक को दिखाने हैं (खरीद दाम कभी नहीं दिखता)।", "WhatsApp पर लिंक शेयर करें ताकि ग्राहक आसानी से ऑर्डर भेज सकें।"],
    targetTab: "retail",
    ctaEn: "Open Order Desk",
    ctaHinglish: "ऑर्डर डेस्क खोलें",
    clipSceneId: "15",
    clipDurationSec: 28
  },
  {
    id: "hdi-47-rf-home-delivery-cod",
    number: 47,
    category: "Field",
    questionEn: "How do I dispatch home deliveries and settle COD cash?",
    questionHinglish: "होम डिलीवरी कैसे भेजें और डिलीवरी बॉय से COD कैश कैसे मिलाएँ?",
    keywords: ["delivery", "home", "cod", "handover", "map"],
    stepsEn: ["Open RetailFlow \u2192 Home Delivery and assign packed bills to a delivery boy.", "Delivery boy taps Call or Maps and captures customer signature on delivery.", "At the counter, record Cash Handover to clear the delivery boy's balance."],
    stepsHinglish: ["RetailFlow में होम डिलीवरी खोलें और डिलीवरी बॉय को bill सौंपें।", "डिलीवरी बॉय कॉल/मैप खोलकर और साइन लेकर डिलीवरी पूरा करे।", "दुकान लौटने पर Cash Handover दर्ज करके हिसाब बराबर करें।"],
    targetTab: "retail",
    ctaEn: "Open Home Delivery",
    ctaHinglish: "होम डिलीवरी खोलें",
    clipSceneId: "16",
    clipDurationSec: 28
  },
  {
    id: "hdi-48-rf-receive-purchase",
    number: 48,
    category: "Buy",
    questionEn: "How do I enter a supplier purchase bill and update shop stock?",
    questionHinglish: "सप्लायर का खरीद bill कैसे दर्ज करें और स्टॉक कैसे बढ़ाएँ?",
    keywords: ["purchase", "supplier", "stock", "grn", "inward"],
    stepsEn: ["Open RetailFlow \u2192 Purchases and pick your supplier (last supplier auto-fills).", "Enter the supplier bill number, items, and purchase rates.", "Tap Save Purchase \u2014 shelf stock and supplier payables update immediately."],
    stepsHinglish: ["RetailFlow में खरीद बिल खोलें और सप्लायर चुनें।", "बिल नंबर, आइटम और खरीद रेट डालें।", "Save Purchase दबाएँ — दुकान का स्टॉक और सप्लायर खाता तुरंत अपडेट होगा।"],
    targetTab: "retail",
    ctaEn: "Open Purchases",
    ctaHinglish: "खरीद बिल खोलें",
    clipSceneId: "03",
    clipDurationSec: 28
  },
  {
    id: "hdi-49-rf-scan-purchase-ocr",
    number: 49,
    category: "Buy",
    questionEn: "How do I scan a paper supplier bill using free on-device OCR?",
    questionHinglish: "कागज़ के सप्लायर बिल को मुफ़्त OCR से कैसे स्कैन करें?",
    keywords: ["scan", "ocr", "paper bill", "photo", "pdf"],
    stepsEn: ["Open RetailFlow \u2192 Scan Bill and pick a photo, PDF, or e-Invoice QR.", "Review the extracted items side by side with the photo; check any amber fields.", "Tap Confirm Purchase to add stock without typing every line."],
    stepsHinglish: ["RetailFlow में बिल स्कैन खोलें और फोटो, PDF या QR चुनें।", "फोटो के साथ आइटम मिलाएँ और पीले चिह्नित फ़ील्ड जाँचें।", "Confirm दबाकर बिना टाइप किए स्टॉक जोड़ें।"],
    targetTab: "retail",
    ctaEn: "Open Scan Bill",
    ctaHinglish: "बिल स्कैन खोलें",
    clipSceneId: "17",
    clipDurationSec: 28
  },
  {
    id: "hdi-50-rf-2min-stock-count",
    number: 50,
    category: "Stock",
    questionEn: "How do I do a 2-minute morning stock count of top items?",
    questionHinglish: "सुबह 2 मिनट में 10 मुख्य आइटम का स्टॉक कैसे गिनें?",
    keywords: ["mini count", "stock count", "morning", "variance", "shelf"],
    stepsEn: ["Open RetailFlow \u2192 Stock Control \u2192 Daily Mini-Count.", "Enter physical quantities for the 10 suggested fast-moving items.", "Pick a reason for any difference and tap Save (Owner self-approves in 1 tap)."],
    stepsHinglish: ["RetailFlow में Stock कंट्रोल → Daily Mini-Count खोलें।", "10 मुख्य आइटम की गिनी हुई मात्रा डालें।", "अंतर का कारण चुनकर Save दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Stock Control",
    ctaHinglish: "Stock कंट्रोल खोलें",
    clipSceneId: "18",
    clipDurationSec: 28
  },
  {
    id: "hdi-51-rf-reorder-whatsapp",
    number: 51,
    category: "Stock",
    questionEn: "How do I send a WhatsApp reorder list to my supplier?",
    questionHinglish: "कम स्टॉक का WhatsApp रीऑर्डर सप्लायर को कैसे भेजें?",
    keywords: ["reorder", "low stock", "supplier", "whatsapp", "po"],
    stepsEn: ["Open RetailFlow \u2192 Stock Control \u2192 Reorder.", "Review items running low based on daily sales.", "Tap Send WhatsApp PO to message the supplier directly."],
    stepsHinglish: ["Stock कंट्रोल में Reorder टैब खोलें।", "कम हो रहे आइटम की सूची देखें।", "1 टैप में सप्लायर को WhatsApp ऑर्डर भेजें।"],
    targetTab: "retail",
    ctaEn: "Open Stock Control",
    ctaHinglish: "Stock कंट्रोल खोलें",
    clipSceneId: "18",
    clipDurationSec: 28
  },
  {
    id: "hdi-52-rf-day-close-drawer",
    number: 52,
    category: "Money",
    questionEn: "How do I count drawer notes and lock RetailFlow Day Close?",
    questionHinglish: "दराज के नोट गिनकर RetailFlow Day Close कैसे लॉक करें?",
    keywords: ["day close", "drawer", "notes", "cash", "lock", "soundbox"],
    stepsEn: ["Open RetailFlow \u2192 Day Close and enter note counts (\u20b9500, \u20b9200, \u20b9100, etc.).", "Compare POS UPI against your UPI Soundbox total.", "Add a short reason if there is any difference and tap Lock Day."],
    stepsHinglish: ["RetailFlow में Day Close खोलें और दराज के नोट गिनकर डालें।", "POS UPI को अपने Soundbox के कुल से मिलाएँ।", "अंतर हो तो छोटा कारण लिखें और Day Close लॉक करें।"],
    targetTab: "retail",
    ctaEn: "Open Day Close",
    ctaHinglish: "Day Close खोलें",
    clipSceneId: "19",
    clipDurationSec: 28
  },
  {
    id: "hdi-53-rf-bank-statement-match",
    number: 53,
    category: "Money",
    questionEn: "How do I match UPI and card receipts with my bank statement?",
    questionHinglish: "UPI और कार्ड पेमेंट को बैंक स्टेटमेंट से कैसे मिलाएँ?",
    keywords: ["bank", "recon", "statement", "upi", "match", "csv"],
    stepsEn: ["Open RetailFlow \u2192 Bank Recon.", "Upload your bank statement CSV, Excel, or text-PDF.", "Review matched vs unmatched UPI payouts and lock the period."],
    stepsHinglish: ["RetailFlow में बैंक मिलान खोलें।", "बैंक स्टेटमेंट की CSV, Excel या PDF फ़ाइल चुनें।", "मिली और बाकी UPI एंट्री जाँचकर मिलान पूरा करें।"],
    targetTab: "retail",
    ctaEn: "Open Bank Recon",
    ctaHinglish: "बैंक मिलान खोलें",
    clipSceneId: "19",
    clipDurationSec: 28
  },
  {
    id: "hdi-54-rf-register-second-till",
    number: 54,
    category: "Settings",
    questionEn: "How do I register a second tablet or phone as a new billing till?",
    questionHinglish: "दूसरे टैबलेट या फ़ोन को नए बिलिंग Till के रूप में कैसे जोड़ें?",
    keywords: ["till", "second tablet", "device", "series", "register"],
    stepsEn: ["Open RetailFlow \u2192 Tills & Sync on the new tablet as Owner or Manager.", "Tap Register This Device as Till \u2014 it gets its own unique bill prefix (like RF-T2).", "Keep each till on one website so offline bills never split."],
    stepsHinglish: ["नए टैबलेट पर Owner/Manager लॉगिन से Tills & Sync खोलें।", "इस डिवाइस को नया Till रजिस्टर करें — इसे अपनी अलग बिल सीरीज़ मिलेगी।", "ऑफ़लाइन डेटा सुरक्षित रखने के लिए हर Till को एक ही वेबसाइट पर रखें।"],
    targetTab: "retail",
    ctaEn: "Open Tills & Sync",
    ctaHinglish: "Tills व Sync खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-55-rf-cashier-pin-switch",
    number: 55,
    category: "Settings",
    questionEn: "How do cashiers switch shifts using a 4-digit PIN?",
    questionHinglish: "कैशियर 4 अंकों के PIN से शिफ्ट कैसे बदलें?",
    keywords: ["pin", "cashier", "lock", "shift", "switch"],
    stepsEn: ["Tap the Lock button at the top of Counter POS when stepping away.", "The next cashier enters their 4-digit PIN to unlock the counter.", "Their own language, text size, and shift log activate immediately."],
    stepsHinglish: ["काउंटर से उठते समय ऊपर का Lock बटन दबाएँ।", "अगला कैशियर अपना 4 अंकों का PIN डालकर काउंटर खोले।", "उनकी भाषा, टेक्स्ट साइज़ और शिफ्ट अपने-आप चालू हो जाएगी।"],
    targetTab: "retail",
    ctaEn: "Open Counter POS",
    ctaHinglish: "काउंटर POS खोलें",
    clipSceneId: "09",
    clipDurationSec: 28
  },
  {
    id: "hdi-56-rf-multi-outlet-transfer",
    number: 56,
    category: "Stock",
    questionEn: "How do I transfer stock or set different prices across two shops?",
    questionHinglish: "दो दुकानों के बीच स्टॉक ट्रांसफर या अलग रेट कैसे रखें?",
    keywords: ["multi outlet", "branch", "transfer", "price override"],
    stepsEn: ["Open RetailFlow \u2192 Multi-Outlet.", "Select From Shop, To Shop, item, and quantity, then tap Dispatch.", "The receiving shop confirms receipt in one tap; outlet price overrides stay capped at MRP."],
    stepsHinglish: ["RetailFlow में Multi-Outlet खोलें।", "दोनों दुकानें, आइटम और मात्रा चुनकर Dispatch दबाएँ।", "दूसरी दुकान 1 टैप में माल प्राप्त दर्ज करे; अलग रेट MRP से ज़्यादा नहीं होंगे।"],
    targetTab: "retail",
    ctaEn: "Open Multi-Outlet",
    ctaHinglish: "Multi-Outlet खोलें",
    clipSceneId: "18",
    clipDurationSec: 28
  },
  {
    id: "hdi-57-rf-owner-audit-all-tills",
    number: 57,
    category: "Reports",
    questionEn: "How can the Owner see discounts, voids, and PIN failures across all tills?",
    questionHinglish: "मालिक सभी Tills की छूट, Void और गलत PIN का ऑडिट कैसे देखें?",
    keywords: ["audit", "all tills", "void", "discount", "pin failure"],
    stepsEn: ["Open RetailFlow \u2192 Safety & Backup and scroll to Retail Security Audit Trail.", "Every discount, void, return, price change, stock count, and PIN failure syncs automatically.", "Tap Sync Audits to push any pending offline audit entries immediately."],
    stepsHinglish: ["RetailFlow में सुरक्षा व Backup खोलें और ऑडिट लॉग देखें।", "हर छूट, Void, वापसी, रेट बदलाव और गलत PIN अपने-आप सेव व sync होते हैं।", "बाकी ऑफ़लाइन ऑडिट भेजने के लिए Sync Audits दबाएँ।"],
    targetTab: "retail",
    ctaEn: "Open Safety & Backup",
    ctaHinglish: "सुरक्षा व Backup खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-58-rf-customer-privacy-erase",
    number: 58,
    category: "Settings",
    questionEn: "How do I export or delete a customer's mobile number on request?",
    questionHinglish: "ग्राहक के कहने पर उनका मोबाइल नंबर एक्सपोर्ट या डिलीट कैसे करें?",
    keywords: ["privacy", "delete", "mobile", "export", "consent"],
    stepsEn: ["Open RetailFlow \u2192 Safety & Backup \u2192 Customer Privacy Controls.", "Enter the customer's 10-digit mobile number.", "Tap Export Data for a JSON copy or Delete Mobile/PII to anonymize while keeping GST bills intact."],
    stepsHinglish: ["सुरक्षा व Backup में ग्राहक गोपनीयता कार्ड खोलें।", "ग्राहक का 10 अंकों का मोबाइल नंबर लिखें।", "डेटा देने के लिए Export या हटाने के लिए Delete दबाएँ — GST बिल सुरक्षित रहेंगे।"],
    targetTab: "retail",
    ctaEn: "Open Safety & Backup",
    ctaHinglish: "सुरक्षा व Backup खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-59-rf-backup-dryrun-restore",
    number: 59,
    category: "Settings",
    questionEn: "How do I take a backup and test restore safely with Dry-Run?",
    questionHinglish: "बैकअप कैसे लें और Dry-Run से सुरक्षित रिस्टोर कैसे जाँचें?",
    keywords: ["backup", "restore", "dry run", "checksum", "safe"],
    stepsEn: ["Open RetailFlow \u2192 Safety & Backup and tap Download Verified Backup.", "Before restoring any file, tap Run Dry-Run Check to verify checksum and bill counts.", "Restore creates an automatic safety snapshot first so no data is ever lost."],
    stepsHinglish: ["सुरक्षा व Backup में सत्यापित बैकअप डाउनलोड करें दबाएँ।", "रिस्टोर से पहले Run Dry-Run Check से फ़ाइल की सही जाँच करें।", "रिस्टोर से पहले पुराना डेटा अपने-आप सुरक्षित सेव रहता है।"],
    targetTab: "retail",
    ctaEn: "Open Safety & Backup",
    ctaHinglish: "सुरक्षा व Backup खोलें",
    clipSceneId: "20",
    clipDurationSec: 28
  },
  {
    id: "hdi-60-rf-usability-test-kit",
    number: 60,
    category: "Settings",
    questionEn: "How do I run the 5-journey Usability Test Kit with new staff?",
    questionHinglish: "नए स्टाफ़ के साथ 5-यात्रा यूज़ेबिलिटी टेस्ट किट कैसे चलाएँ?",
    keywords: ["usability", "test kit", "timer", "tap counter", "training", "practice"],
    stepsEn: ["Open RetailFlow \u2192 Usability Kit and pick one of the 5 shopkeeper journeys.", "Tap Start Timer, let the staff member complete the steps, and answer the 1-question feedback box.", "Review the Journey Report \u2014 anything over 6 taps or 90 seconds is highlighted clearly."],
    stepsHinglish: ["RetailFlow में यूज़ेबिलिटी किट खोलें और 5 में से कोई एक अभ्यास चुनें।", "टाइमर शुरू करें, स्टाफ़ को काम पूरा करने दें और 1-सवाल फ़ीडबैक भरें।", "रिपोर्ट में हर यात्रा के टैप और सेकंड देखें।"],
    targetTab: "retail",
    ctaEn: "Open Usability Kit",
    ctaHinglish: "यूज़ेबिलिटी किट खोलें",
    clipSceneId: "11",
    clipDurationSec: 28
  }
] as const;

const CORE_20_CLIP_SCENES: Record<string, string> = {
  'hdi-01-quick-bill': '01', 'hdi-02-whatsapp-pdf': '01', 'hdi-03-edit-cancel-bill': '01',
  'hdi-04-record-payment': '05', 'hdi-05-overdue-reminder': '05', 'hdi-06-scan-purchase-qr': '03',
  'hdi-07-check-expiry-fefo': '02', 'hdi-08-stock-count': '04', 'hdi-09-day-close': '07',
  'hdi-10-add-customer': '01', 'hdi-11-offline-orders': '06', 'hdi-12-delivery-pod': '16',
  'hdi-13-add-expense': '07', 'hdi-14-party-ledger': '05', 'hdi-15-exceptions-override': '02',
  'hdi-16-principal-claims': '08', 'hdi-17-gst-tally': '19', 'hdi-18-custom-report-health': '08',
  'hdi-19-invite-staff': '09', 'hdi-20-backup-offline-size': '10'
};

export const ALL_60_HOW_DO_I_GUIDES: readonly HowDoIGuideItem[] = [
  ...HOW_DO_I_GUIDES.map((g) => ({ ...g, clipSceneId: g.clipSceneId ?? CORE_20_CLIP_SCENES[g.id] ?? '01', clipDurationSec: 28 })),
  ...RETAIL_AND_SUITE_HOW_DO_I_GUIDES
];

export function getHowDoIGuideClip(guide: HowDoIGuideItem, lang: AppLanguage): {
  sceneId: string;
  durationSec: number;
  clipUrlEn: string;
  clipUrlHinglish: string;
  activeClipUrl: string;
} {
  const sceneId = guide.clipSceneId ?? CORE_20_CLIP_SCENES[guide.id] ?? '01';
  const durationSec = Math.min(30, guide.clipDurationSec ?? 28);
  const clipUrlEn = `/demo-player.html?scene=${encodeURIComponent(sceneId)}&lang=EN`;
  const clipUrlHinglish = `/demo-player.html?scene=${encodeURIComponent(sceneId)}&lang=HI`;
  const isHi = lang === 'hinglish' || lang === 'hi';
  return { sceneId, durationSec, clipUrlEn, clipUrlHinglish, activeClipUrl: isHi ? clipUrlHinglish : clipUrlEn };
}

export function filterAllHowDoIGuides(
  query: string,
  category: HowDoICategory | 'ALL',
  allowedTabs?: ReadonlySet<AppTabId>
): HowDoIGuideItem[] {
  const q = (query || '').trim().toLowerCase();
  return ALL_60_HOW_DO_I_GUIDES.filter((g) => {
    if (category !== 'ALL' && g.category !== category) return false;
    if (allowedTabs && !allowedTabs.has(g.targetTab)) return false;
    if (!q) return true;
    const haystack = `${g.questionEn} ${g.questionHinglish} ${g.keywords.join(' ')} ${g.stepsEn.join(' ')} ${g.stepsHinglish.join(' ')}`.toLowerCase();
    return haystack.includes(q);
  });
}
