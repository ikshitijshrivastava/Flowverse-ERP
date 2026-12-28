import type {
  AppLanguage,
  CustomerType,
  DistributionModuleId,
  ProductMasterSwitch,
  RetailModuleId,
  SaasFeatureFlag,
  SuiteModuleId,
  SuiteProductId
} from '../types/domain';
import type { AppTabId } from './helpIndex';

export interface SuiteFeatureItem {
  id: string;
  labelEn: string;
  labelHinglish: string;
}

export interface SuiteModuleCatalogEntry {
  id: SuiteModuleId;
  productId: SuiteProductId;
  labelEn: string;
  labelHinglish: string;
  descriptionEn: string;
  descriptionHinglish: string;
  icon: string;
  accentColor: string;
  prerequisites: SuiteModuleId[];
  features: SuiteFeatureItem[];
  tabs: AppTabId[];
  collections: string[];
  isBeta?: boolean;
}

export interface SuiteProductCatalogEntry {
  id: SuiteProductId;
  masterSwitch: ProductMasterSwitch;
  nameEn: string;
  nameHinglish: string;
  taglineEn: string;
  taglineHinglish: string;
  icon: 'Truck' | 'Store';
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  defaultBeta?: boolean;
  modules: SuiteModuleCatalogEntry[];
}

export const DISTRIBUTION_MODULE_IDS: readonly DistributionModuleId[] = [
  'GST_BILLING',
  'FEFO_INVENTORY',
  'SFA_MOBILE',
  'DELIVERY_POD',
  'B2B_ORDERS',
  'PRINCIPAL_PORTAL',
  'TALLY_XML_EXPORT',
  'GSTR1_FILING',
  'CASHBOOK_PNL',
  'STOCK_AUDIT',
  'BULK_CSV_IMPORT',
  'SAP_ADAPTER',
  'REPORTS_HUB',
  'REPORT_CHARTS',
  'CUSTOM_REPORT_BUILDER',
  'REPORT_SCHEDULING_SHARING',
  'FIELD_FORCE',
  'CLAIMS_MANAGEMENT',
  'DEMO_STUDIO',
  'VOICE_SEARCH'
] as const;

export const RETAIL_MODULE_IDS: readonly RetailModuleId[] = [
  'RETAIL_CORE_BILLING',
  'RETAIL_OFFERS_LOYALTY',
  'RETAIL_PAYMENTS_KHATA',
  'RETAIL_ORDER_DESK',
  'RETAIL_HOME_DELIVERY',
  'RETAIL_PURCHASES',
  'RETAIL_PURCHASE_SCAN',
  'RETAIL_STOCK_CONTROL',
  'RETAIL_DAY_CLOSE',
  'RETAIL_BANK_RECON',
  'RETAIL_REPORTS',
  'RETAIL_MULTI_OUTLET',
  'RETAIL_DISTRIBUTOR_LINK'
] as const;

export const ALL_SUITE_MODULE_IDS: readonly SuiteModuleId[] = [
  ...DISTRIBUTION_MODULE_IDS,
  ...RETAIL_MODULE_IDS
] as const;

export const PRODUCT_MASTER_SWITCHES: readonly ProductMasterSwitch[] = [
  'PRODUCT_DISTRIBUTIONFLOW',
  'PRODUCT_RETAILFLOW'
] as const;

export const PRODUCT_CATALOGUE: readonly SuiteProductCatalogEntry[] = [
  {
    id: 'DISTRIBUTIONFLOW',
    masterSwitch: 'PRODUCT_DISTRIBUTIONFLOW',
    nameEn: 'DistributionFlow',
    nameHinglish: 'DistributionFlow (डिस्ट्रीब्यूशन)',
    taglineEn: 'GST billing, FEFO warehouse stock, field sales beats, van delivery POD & principal claims.',
    taglineHinglish: 'GST billing, FEFO गोदाम stock, field sales beats, van delivery POD और company claims।',
    icon: 'Truck',
    accentColor: '#4f46e5',
    badgeBg: 'bg-indigo-100',
    badgeText: 'text-indigo-800',
    borderColor: 'border-indigo-300',
    modules: [
      {
        id: 'GST_BILLING',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'GST Billing & Credit Notes',
        labelHinglish: 'GST Billing और Credit Notes',
        descriptionEn: 'Tax invoices, Bill of Supply, delivery challans, same-day edits & GST credit notes.',
        descriptionHinglish: 'GST bills, Bill of Supply, चालान, same-day सुधार और Credit Notes।',
        icon: 'FileText',
        accentColor: '#4f46e5',
        prerequisites: [],
        features: [
          { id: 'gst_invoice', labelEn: 'A4 GST Invoice PDF & UPI QR', labelHinglish: 'A4 GST Bill PDF और UPI QR' },
          { id: 'credit_notes', labelEn: 'Sales Returns & Credit Notes', labelHinglish: 'वापसी और Credit Notes' }
        ],
        tabs: ['billing'],
        collections: ['invoices', 'credit_notes', 'estimates']
      },
      {
        id: 'FEFO_INVENTORY',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'FEFO Batch Inventory',
        labelHinglish: 'FEFO बैच Stock',
        descriptionEn: 'Batch-wise expiry tracking, earliest-expiry-first dispatch & warehouse transfers.',
        descriptionHinglish: 'बैच व expiry ट्रैकिंग, पहले expire होने वाला stock पहले निकालना।',
        icon: 'Package',
        accentColor: '#059669',
        prerequisites: [],
        features: [
          { id: 'fefo_alloc', labelEn: 'Automatic FEFO Batch Picking', labelHinglish: 'ऑटोमैटिक FEFO बैच चयन' },
          { id: 'expiry_alerts', labelEn: 'Near-Expiry Alerts', labelHinglish: 'जल्दी Expire Stock अलर्ट' }
        ],
        tabs: ['inventory'],
        collections: ['inventory_batches', 'stock_availability', 'stock_movements']
      },
      {
        id: 'SFA_MOBILE',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Field Sales (SFA) & Offline Sync',
        labelHinglish: 'Field Sales (SFA) और Offline Sync',
        descriptionEn: 'Mobile order booking, offline field queue & rep check-ins.',
        descriptionHinglish: 'मोबाइल से field order, offline sync और दुकान check-in।',
        icon: 'MapPin',
        accentColor: '#0284c7',
        prerequisites: [],
        features: [
          { id: 'offline_orders', labelEn: 'Offline Order Queue', labelHinglish: 'Offline Order बुकिंग' },
          { id: 'visit_log', labelEn: 'Retailer Visit Outcomes', labelHinglish: 'Customer Visit परिणाम' }
        ],
        tabs: ['sfa'],
        collections: ['visits']
      },
      {
        id: 'FIELD_FORCE',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Field Force (Visits, Beats & Targets)',
        labelHinglish: 'Field Force (Beats, Attendance और Targets)',
        descriptionEn: 'Weekday beat route plans, daily FOS attendance & working-day targets.',
        descriptionHinglish: 'साप्ताहिक Beat रूट, FOS attendance और working-day targets।',
        icon: 'Users',
        accentColor: '#0369a1',
        prerequisites: ['SFA_MOBILE'],
        features: [
          { id: 'beat_routes', labelEn: 'Weekday Beat Plans', labelHinglish: 'दिन के अनुसार Beat प्लान' },
          { id: 'fos_attendance', labelEn: 'FOS Attendance & Targets', labelHinglish: 'FOS हाज़िरी और Target' }
        ],
        tabs: ['sfa'],
        collections: ['beats', 'attendance', 'targets']
      },
      {
        id: 'DELIVERY_POD',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Delivery Routes & Signature POD',
        labelHinglish: 'Van डिलीवरी और साइन (POD)',
        descriptionEn: 'Driver trip dispatch, doorstep digital signature & COD collection.',
        descriptionHinglish: 'वैन डिस्पैच, दुकान पर डिजिटल साइन और cash वसूली।',
        icon: 'Truck',
        accentColor: '#0d9488',
        prerequisites: ['GST_BILLING'],
        features: [
          { id: 'van_dispatch', labelEn: 'Van Load Sheet & Dispatch', labelHinglish: 'Van Load और डिस्पैच' },
          { id: 'digital_pod', labelEn: 'Digital Signature POD', labelHinglish: 'डिजिटल साइन POD' }
        ],
        tabs: ['delivery'],
        collections: ['deliveries']
      },
      {
        id: 'B2B_ORDERS',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'B2B Sales Order Portal',
        labelHinglish: 'B2B Customer ऑर्डर',
        descriptionEn: 'Self-service retailer orders with approval and 1-tap invoice conversion.',
        descriptionHinglish: 'Retailer orders की मंजूरी और 1-टैप में GST bill बनाना।',
        icon: 'ClipboardCheck',
        accentColor: '#6366f1',
        prerequisites: [],
        features: [
          { id: 'order_portal', labelEn: 'Retailer Order Booking', labelHinglish: 'Customer Order बुकिंग' },
          { id: 'order_to_bill', labelEn: '1-Tap Convert to Invoice', labelHinglish: '1-टैप में Bill बनाएँ' }
        ],
        tabs: ['orders'],
        collections: ['sales_orders']
      },
      {
        id: 'PRINCIPAL_PORTAL',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Principal Company Portal',
        labelHinglish: 'Principal Company पोर्टल',
        descriptionEn: 'Authorized distributor BI snapshots and brand company collaboration.',
        descriptionHinglish: 'Principal कंपनी के साथ स्टॉक व बिक्री विवरण साझा करना।',
        icon: 'Building',
        accentColor: '#7c3aed',
        prerequisites: [],
        features: [
          { id: 'principal_bi', labelEn: 'Secondary Sales BI', labelHinglish: 'Principal बिक्री BI' }
        ],
        tabs: ['principal'],
        collections: ['principals']
      },
      {
        id: 'CLAIMS_MANAGEMENT',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Principal Claims Management',
        labelHinglish: 'Company Claims मैनेजमेंट',
        descriptionEn: 'Scheme reimbursement, damage, expiry & freight claims with settlement ageing.',
        descriptionHinglish: 'Scheme, damage, expiry और भाड़ा claims व सेटलमेंट ट्रैकिंग।',
        icon: 'Receipt',
        accentColor: '#9333ea',
        prerequisites: [],
        features: [
          { id: 'claim_workflow', labelEn: 'Submitted → Verified → Settled', labelHinglish: 'Claim फाइल और सेटलमेंट' }
        ],
        tabs: ['principal'],
        collections: ['principal_claims']
      },
      {
        id: 'TALLY_XML_EXPORT',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'TallyPrime XML Exchange',
        labelHinglish: 'TallyPrime XML एक्सपोर्ट',
        descriptionEn: 'One-tap sales and purchase XML vouchers for TallyPrime.',
        descriptionHinglish: 'TallyPrime के लिए 1-टैप Sales और Purchase XML।',
        icon: 'Database',
        accentColor: '#2563eb',
        prerequisites: ['GST_BILLING'],
        features: [
          { id: 'tally_xml', labelEn: 'TallyPrime Voucher XML', labelHinglish: 'TallyPrime वाउचर XML' }
        ],
        tabs: ['erp'],
        collections: ['integration_logs']
      },
      {
        id: 'GSTR1_FILING',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'GSTR-1 & E-Way Bill Exports',
        labelHinglish: 'GSTR-1 और E-Way Bill Export',
        descriptionEn: 'CA-ready GSTR-1 B2B/B2CS/HSN JSON & CSV plus GSTR-3B ITC summary.',
        descriptionHinglish: 'CA के लिए GSTR-1 JSON/CSV और GSTR-3B ITC सारांश।',
        icon: 'FileSpreadsheet',
        accentColor: '#1d4ed8',
        prerequisites: ['GST_BILLING'],
        features: [
          { id: 'gstr1_json', labelEn: 'GSTR-1 JSON & HSN Summary', labelHinglish: 'GSTR-1 JSON और HSN' }
        ],
        tabs: ['erp'],
        collections: ['integration_logs']
      },
      {
        id: 'SAP_ADAPTER',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'SAP B1 / S/4HANA Adapter',
        labelHinglish: 'SAP B1 / S/4HANA कनेक्टर',
        descriptionEn: 'Enterprise SAP payload builder and integration audit logs.',
        descriptionHinglish: 'बड़े डिस्ट्रीब्यूटर्स के लिए SAP डेटा एक्सपोर्ट।',
        icon: 'Server',
        accentColor: '#334155',
        prerequisites: ['GST_BILLING'],
        features: [
          { id: 'sap_json', labelEn: 'SAP Invoice & GRN Payload', labelHinglish: 'SAP बिल व GRN एक्सपोर्ट' }
        ],
        tabs: ['erp'],
        collections: ['integration_logs']
      },
      {
        id: 'CASHBOOK_PNL',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Cashbook, Expenses & P&L',
        labelHinglish: 'Cashbook, खर्च और P&L',
        descriptionEn: 'Shop expenses, double-entry journals, bank reconciliation, Day Close & Net P&L.',
        descriptionHinglish: 'दुकान के खर्च, Accounts, Bank मिलान, Day Close और P&L।',
        icon: 'Landmark',
        accentColor: '#d97706',
        prerequisites: [],
        features: [
          { id: 'day_close', labelEn: 'Locked Evening Day Close', labelHinglish: 'शाम का Day Close लॉक' },
          { id: 'double_entry', labelEn: 'Trial Balance & P&L', labelHinglish: 'Trial Balance और P&L' }
        ],
        tabs: ['cashbook', 'accounting', 'dayClose'],
        collections: ['expenses', 'journal_entries', 'bank_reconciliations', 'day_closes']
      },
      {
        id: 'STOCK_AUDIT',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Physical Stock Audit & Valuation',
        labelHinglish: 'Physical Stock गिनती',
        descriptionEn: 'Rack-wise physical counting, variance valuation & Owner approval.',
        descriptionHinglish: 'Rack के अनुसार गिनती, अंतर का हिसाब और Owner मंजूरी।',
        icon: 'Scale',
        accentColor: '#15803d',
        prerequisites: ['FEFO_INVENTORY'],
        features: [
          { id: 'rack_count', labelEn: 'Rack-Wise Physical Count', labelHinglish: 'Rack-वार Stock गिनती' }
        ],
        tabs: ['stockAudit'],
        collections: ['stock_adjustments']
      },
      {
        id: 'BULK_CSV_IMPORT',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Bulk CSV Master Importer',
        labelHinglish: 'Bulk CSV इम्पोर्ट',
        descriptionEn: 'Upload hundreds of customers, products, or opening stock batches from CSV.',
        descriptionHinglish: 'CSV से एक साथ customers, products और stock चढ़ाएँ।',
        icon: 'Upload',
        accentColor: '#475569',
        prerequisites: [],
        features: [
          { id: 'csv_upload', labelEn: 'Validated CSV Master Upload', labelHinglish: 'CSV से Master इम्पोर्ट' }
        ],
        tabs: ['masters'],
        collections: ['retailers', 'products', 'inventory_batches']
      },
      {
        id: 'REPORTS_HUB',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: '31 FMCG Reports Hub',
        labelHinglish: '31 FMCG Reports हब',
        descriptionEn: '31 pre-built distributor reports, Data Health Check & PDF/CSV exports.',
        descriptionHinglish: '31 तैयार बिज़नेस reports, Data Health जाँच और PDF/CSV export।',
        icon: 'BarChart3',
        accentColor: '#4338ca',
        prerequisites: [],
        features: [
          { id: 'fmcg_31', labelEn: '31 Hand-Verified Reports', labelHinglish: '31 भरोसेमंद Reports' },
          { id: 'data_health', labelEn: 'Owner Data Health Check', labelHinglish: 'Owner Data Health जाँच' }
        ],
        tabs: ['analytics'],
        collections: ['custom_reports']
      },
      {
        id: 'REPORT_CHARTS',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Report Charts & Drill-Down',
        labelHinglish: 'Report Charts और Drill-Down',
        descriptionEn: 'Interactive bars, donuts, trend lines & tap-to-filter drill-downs.',
        descriptionHinglish: 'आसान बार, डोनट और ट्रेंड चार्ट्स।',
        icon: 'PieChart',
        accentColor: '#4f46e5',
        prerequisites: ['REPORTS_HUB'],
        features: [
          { id: 'svg_charts', labelEn: 'Interactive SVG Charts', labelHinglish: 'इंटरैक्टिव चार्ट्स' }
        ],
        tabs: ['analytics'],
        collections: ['custom_reports']
      },
      {
        id: 'CUSTOM_REPORT_BUILDER',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'No-Code Custom Report Builder',
        labelHinglish: 'Custom Report बिल्डर',
        descriptionEn: '3-step phone wizard & tablet mini-dashboard builder with formula columns.',
        descriptionHinglish: 'फ़ोन पर 3-स्टेप विजार्ड और टैबलेट पर पूरा रिपोर्ट बिल्डर।',
        icon: 'Sliders',
        accentColor: '#0f766e',
        prerequisites: ['REPORTS_HUB'],
        features: [
          { id: 'phone_wizard', labelEn: '3-Step Phone Report Wizard', labelHinglish: '3-स्टेप फ़ोन रिपोर्ट विजार्ड' }
        ],
        tabs: ['analytics'],
        collections: ['custom_reports']
      },
      {
        id: 'REPORT_SCHEDULING_SHARING',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Report Scheduling & WhatsApp Sharing',
        labelHinglish: 'Report रिमाइंडर और WhatsApp शेयर',
        descriptionEn: 'Daily/weekly in-app report reminders & 1-tap WhatsApp chart snapshots.',
        descriptionHinglish: 'रोज़/साप्ताहिक रिमाइंडर और 1-टैप WhatsApp शेयर।',
        icon: 'Share2',
        accentColor: '#059669',
        prerequisites: ['CUSTOM_REPORT_BUILDER'],
        features: [
          { id: 'wa_snapshot', labelEn: 'WhatsApp Image Snapshot', labelHinglish: 'WhatsApp चार्ट इमेज शेयर' }
        ],
        tabs: ['analytics'],
        collections: ['custom_reports']
      },
      {
        id: 'DEMO_STUDIO',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Demo Mode & Video Studio',
        labelHinglish: 'Demo Mode और Practice',
        descriptionEn: 'Safe practice sandbox with deterministic sample data.',
        descriptionHinglish: 'बिना असली डेटा बदले सीखने का सुरक्षित Practice मोड।',
        icon: 'Sparkles',
        accentColor: '#9333ea',
        prerequisites: [],
        features: [
          { id: 'practice_sandbox', labelEn: 'Safe Practice Mode', labelHinglish: 'सुरक्षित Practice मोड' }
        ],
        tabs: ['dashboard'],
        collections: []
      },
      {
        id: 'VOICE_SEARCH',
        productId: 'DISTRIBUTIONFLOW',
        labelEn: 'Voice Search (EN & Hinglish)',
        labelHinglish: 'आवाज़ से खोज (Voice Search)',
        descriptionEn: 'Hands-free voice search for bills, items, and customers.',
        descriptionHinglish: 'बोलकर bill, stock या customer तुरंत खोजें।',
        icon: 'Mic',
        accentColor: '#e11d48',
        prerequisites: [],
        features: [
          { id: 'voice_mic', labelEn: 'Browser Speech Recognition', labelHinglish: 'हिंदी/English बोलकर सर्च' }
        ],
        tabs: ['billing'],
        collections: []
      }
    ]
  },
  {
    id: 'RETAILFLOW',
    masterSwitch: 'PRODUCT_RETAILFLOW',
    nameEn: 'RetailFlow',
    nameHinglish: 'RetailFlow (रिटेल दुकान)',
    taglineEn: 'Offline-first counter POS billing, MRP guard, consumer khata, local home delivery & supplier sync.',
    taglineHinglish: 'तेज़ offline काउंटर billing, MRP सुरक्षा, ग्राहक खाता, होम डिलीवरी और डिस्ट्रीब्यूटर लिंक।',
    icon: 'Store',
    accentColor: '#059669',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    borderColor: 'border-emerald-300',
    defaultBeta: true,
    modules: [
      {
        id: 'RETAIL_CORE_BILLING',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Counter Billing (Offline-First POS)',
        labelHinglish: 'रिटेल काउंटर Billing (Offline POS)',
        descriptionEn: 'Device-first billing never blocked by stock, network or printer; strict MRP guard & <=3 Firestore writes/bill.',
        descriptionHinglish: 'बिना इंटरनेट/stock रुकावट तेज़ billing, MRP सुरक्षा और device-first सेव।',
        icon: 'ShoppingBag',
        accentColor: '#059669',
        prerequisites: [],
        features: [
          { id: 'rf_offline_pos', labelEn: 'Offline-First Device Billing', labelHinglish: 'Offline काउंटर Bill सेव' },
          { id: 'rf_mrp_guard', labelEn: 'Printed MRP Protection', labelHinglish: 'MRP से ऊपर बिक्री रोक' }
        ],
        tabs: ['retail'],
        collections: ['retail_bills'],
        isBeta: true
      },
      {
        id: 'RETAIL_OFFERS_LOYALTY',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Offers & Loyalty Points',
        labelHinglish: 'दुकान Offers और Loyalty पॉइंट्स',
        descriptionEn: 'Combo deals, festival discounts & repeat-shopper points.',
        descriptionHinglish: 'कॉम्बो ऑफर, त्योहार छूट और नियमित ग्राहक पॉइंट्स।',
        icon: 'Percent',
        accentColor: '#10b981',
        prerequisites: ['RETAIL_CORE_BILLING'],
        features: [
          { id: 'rf_loyalty', labelEn: 'Customer Loyalty Points', labelHinglish: 'ग्राहक Loyalty पॉइंट्स' }
        ],
        tabs: ['retail'],
        collections: ['retail_offers'],
        isBeta: true
      },
      {
        id: 'RETAIL_PAYMENTS_KHATA',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Payments & Consumer Khata',
        labelHinglish: 'रिटेल Payment और ग्राहक खाता',
        descriptionEn: 'Split Cash/UPI payments, consumer udhaar khata & 1-tap WhatsApp reminders.',
        descriptionHinglish: 'Cash/UPI भुगतान, ग्राहक उधार खाता और 1-टैप WhatsApp रिमाइंडर।',
        icon: 'IndianRupee',
        accentColor: '#0d9488',
        prerequisites: ['RETAIL_CORE_BILLING'],
        features: [
          { id: 'rf_khata', labelEn: 'Consumer Udhaar Khata', labelHinglish: 'ग्राहक उधार खाता' }
        ],
        tabs: ['retail'],
        collections: ['retail_khata_entries'],
        isBeta: true
      },
      {
        id: 'RETAIL_ORDER_DESK',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Order Desk (Phone / WhatsApp)',
        labelHinglish: 'फ़ोन / WhatsApp Order डेस्क',
        descriptionEn: 'Capture local phone and WhatsApp basket orders and convert to bills.',
        descriptionHinglish: 'ग्राहकों के फ़ोन और WhatsApp ऑर्डर लिखें और bill बनाएँ।',
        icon: 'ClipboardList',
        accentColor: '#0284c7',
        prerequisites: ['RETAIL_CORE_BILLING'],
        features: [
          { id: 'rf_order_desk', labelEn: 'Phone & WhatsApp Orders', labelHinglish: 'फ़ोन व WhatsApp ऑर्डर' }
        ],
        tabs: ['retail'],
        collections: ['retail_orders'],
        isBeta: true
      },
      {
        id: 'RETAIL_HOME_DELIVERY',
        productId: 'RETAILFLOW',
        labelEn: 'Local Home Delivery',
        labelHinglish: 'लोकल होम डिलीवरी',
        descriptionEn: 'Assign neighbourhood deliveries with COD cash confirmation.',
        descriptionHinglish: 'आस-पास की होम डिलीवरी और Cash कन्फर्मेशन।',
        icon: 'Bike',
        accentColor: '#0891b2',
        prerequisites: ['RETAIL_ORDER_DESK'],
        features: [
          { id: 'rf_home_del', labelEn: 'Neighbourhood Delivery Tracker', labelHinglish: 'होम डिलीवरी ट्रैकर' }
        ],
        tabs: ['retail'],
        collections: ['retail_deliveries'],
        isBeta: true
      },
      {
        id: 'RETAIL_PURCHASES',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Supplier Purchases',
        labelHinglish: 'रिटेल खरीद Bills',
        descriptionEn: 'Record shop supplier bills and update shelf stock.',
        descriptionHinglish: 'सप्लायर के खरीद bills चढ़ाएँ और दुकान का stock बढ़ाएँ।',
        icon: 'ShoppingCart',
        accentColor: '#16a34a',
        prerequisites: [],
        features: [
          { id: 'rf_purch', labelEn: 'Supplier Purchase Entry', labelHinglish: 'सप्लायर खरीद एंट्री' }
        ],
        tabs: ['retail'],
        collections: ['retail_purchases'],
        isBeta: true
      },
      {
        id: 'RETAIL_PURCHASE_SCAN',
        productId: 'RETAILFLOW',
        labelEn: 'Purchase Bill QR / Barcode Scan',
        labelHinglish: 'खरीद Bill QR / Barcode स्कैन',
        descriptionEn: 'Scan distributor e-Invoice QR or item barcodes to receive stock quickly.',
        descriptionHinglish: 'e-Invoice QR या Barcode स्कैन करके तुरंत stock चढ़ाएँ।',
        icon: 'ScanLine',
        accentColor: '#15803d',
        prerequisites: ['RETAIL_PURCHASES'],
        features: [
          { id: 'rf_scan', labelEn: 'QR & Barcode Receiving', labelHinglish: 'QR व Barcode से Stock' }
        ],
        tabs: ['retail'],
        collections: ['retail_purchases'],
        isBeta: true
      },
      {
        id: 'RETAIL_STOCK_CONTROL',
        productId: 'RETAILFLOW',
        labelEn: 'Shop Stock Control & Reorder',
        labelHinglish: 'दुकान Stock कंट्रोल और Reorder',
        descriptionEn: 'Shelf stock counts, near-expiry alerts & low-stock reorder lists.',
        descriptionHinglish: 'शेल्फ stock गिनती, expiry अलर्ट और कम stock लिस्ट।',
        icon: 'PackageCheck',
        accentColor: '#047857',
        prerequisites: ['RETAIL_CORE_BILLING'],
        features: [
          { id: 'rf_stock', labelEn: 'Shelf Stock & Expiry Check', labelHinglish: 'शेल्फ Stock व Expiry' }
        ],
        tabs: ['retail'],
        collections: ['retail_stock_counts'],
        isBeta: true
      },
      {
        id: 'RETAIL_DAY_CLOSE',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Counter Day Close',
        labelHinglish: 'रिटेल गल्ला Day Close',
        descriptionEn: 'Evening cash drawer count vs UPI/cash bills with locked variance log.',
        descriptionHinglish: 'शाम के गल्ले का मिलान और Cash/UPI हिसाब लॉक।',
        icon: 'Lock',
        accentColor: '#d97706',
        prerequisites: ['RETAIL_PAYMENTS_KHATA'],
        features: [
          { id: 'rf_dayclose', labelEn: 'Cash Drawer Reconciliation', labelHinglish: 'गल्ला मिलान और लॉक' }
        ],
        tabs: ['retail'],
        collections: ['retail_day_closes'],
        isBeta: true
      },
      {
        id: 'RETAIL_BANK_RECON',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Bank & UPI Recon',
        labelHinglish: 'बैंक और UPI मिलान',
        descriptionEn: 'Match daily UPI QR settlements against bank statement credits.',
        descriptionHinglish: 'रोज़ के UPI भुगतान और बैंक खाते का मिलान।',
        icon: 'Landmark',
        accentColor: '#b45309',
        prerequisites: ['RETAIL_DAY_CLOSE'],
        features: [
          { id: 'rf_bank', labelEn: 'UPI & Bank Statement Match', labelHinglish: 'UPI व बैंक मिलान' }
        ],
        tabs: ['retail'],
        collections: ['retail_bank_recons'],
        isBeta: true
      },
      {
        id: 'RETAIL_REPORTS',
        productId: 'RETAILFLOW',
        labelEn: 'Retail Shop Reports',
        labelHinglish: 'रिटेल दुकान Reports',
        descriptionEn: 'Daily counter sales, fast-moving items, consumer khata & GST summary.',
        descriptionHinglish: 'रोज़ की दुकान बिक्री, तेज़ आइटम, ग्राहक खाता और GST सारांश।',
        icon: 'BarChart3',
        accentColor: '#0f766e',
        prerequisites: ['RETAIL_CORE_BILLING'],
        features: [
          { id: 'rf_reports', labelEn: 'Shop Sales & GST Reports', labelHinglish: 'दुकान बिक्री व GST रिपोर्ट' }
        ],
        tabs: ['analytics', 'retail'],
        collections: ['retail_bills'],
        isBeta: true
      },
      {
        id: 'RETAIL_MULTI_OUTLET',
        productId: 'RETAILFLOW',
        labelEn: 'Multi-Outlet Retail Chains',
        labelHinglish: 'कई रिटेल दुकानें (Multi-Outlet)',
        descriptionEn: 'Manage multiple retail shop locations and inter-shop stock transfers.',
        descriptionHinglish: 'एक से ज़्यादा दुकानों का stock और बिक्री एक साथ संभालें।',
        icon: 'Building2',
        accentColor: '#4f46e5',
        prerequisites: ['RETAIL_STOCK_CONTROL'],
        features: [
          { id: 'rf_multi', labelEn: 'Multi-Shop Locations', labelHinglish: 'कई दुकान लोकेशन' }
        ],
        tabs: ['retail', 'masters'],
        collections: ['branches'],
        isBeta: true
      },
      {
        id: 'RETAIL_DISTRIBUTOR_LINK',
        productId: 'RETAILFLOW',
        labelEn: 'Distributor Auto-Link & Reorder',
        labelHinglish: 'डिस्ट्रीब्यूटर डायरेक्ट लिंक',
        descriptionEn: 'Connect your shop directly to a DistributionFlow distributor for 1-tap restock orders.',
        descriptionHinglish: 'सीधे अपने डिस्ट्रीब्यूटर को 1-टैप में री-स्टॉक ऑर्डर भेजें।',
        icon: 'Link2',
        accentColor: '#7c3aed',
        prerequisites: ['RETAIL_PURCHASES'],
        features: [
          { id: 'rf_dist_link', labelEn: '1-Tap Restock to Distributor', labelHinglish: 'डिस्ट्रीब्यूटर को 1-टैप ऑर्डर' }
        ],
        tabs: ['retail'],
        collections: ['retail_distributor_links'],
        isBeta: true
      }
    ]
  }
] as const;

export const MODULE_CATALOG_BY_ID: Record<SuiteModuleId, SuiteModuleCatalogEntry> =
  PRODUCT_CATALOGUE.flatMap((p) => p.modules).reduce((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {} as Record<SuiteModuleId, SuiteModuleCatalogEntry>);

export const PRODUCT_CATALOG_BY_ID: Record<SuiteProductId, SuiteProductCatalogEntry> = {
  DISTRIBUTIONFLOW: PRODUCT_CATALOGUE[0],
  RETAILFLOW: PRODUCT_CATALOGUE[1]
};

export function getMasterSwitchForProduct(productId: SuiteProductId): ProductMasterSwitch {
  return productId === 'RETAILFLOW' ? 'PRODUCT_RETAILFLOW' : 'PRODUCT_DISTRIBUTIONFLOW';
}

export function isProductMasterSwitch(flag: SaasFeatureFlag): flag is ProductMasterSwitch {
  return flag === 'PRODUCT_DISTRIBUTIONFLOW' || flag === 'PRODUCT_RETAILFLOW';
}

export function getProductForModule(moduleId: SuiteModuleId): SuiteProductId {
  return MODULE_CATALOG_BY_ID[moduleId].productId;
}

export function getModulesForProduct(productId: SuiteProductId): readonly SuiteModuleCatalogEntry[] {
  return PRODUCT_CATALOG_BY_ID[productId].modules;
}

export function getTransitivePrerequisites(moduleId: SuiteModuleId): SuiteModuleId[] {
  const visited = new Set<SuiteModuleId>();
  const stack: SuiteModuleId[] = [...(MODULE_CATALOG_BY_ID[moduleId]?.prerequisites ?? [])];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const parentPrereqs = MODULE_CATALOG_BY_ID[cur]?.prerequisites ?? [];
    for (const p of parentPrereqs) {
      if (!visited.has(p)) stack.push(p);
    }
  }
  return Array.from(visited);
}

export function getDependentModules(moduleId: SuiteModuleId): SuiteModuleId[] {
  const dependents = new Set<SuiteModuleId>();
  const queue: SuiteModuleId[] = [moduleId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const mod of Object.values(MODULE_CATALOG_BY_ID)) {
      if (mod.prerequisites.includes(cur) && !dependents.has(mod.id)) {
        dependents.add(mod.id);
        queue.push(mod.id);
      }
    }
  }
  return Array.from(dependents);
}

export function getSuiteSwitchLabel(flag: SaasFeatureFlag, lang: AppLanguage = 'en'): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  if (flag === 'PRODUCT_DISTRIBUTIONFLOW') {
    return isHi ? PRODUCT_CATALOG_BY_ID.DISTRIBUTIONFLOW.nameHinglish : PRODUCT_CATALOG_BY_ID.DISTRIBUTIONFLOW.nameEn;
  }
  if (flag === 'PRODUCT_RETAILFLOW') {
    return isHi ? PRODUCT_CATALOG_BY_ID.RETAILFLOW.nameHinglish : PRODUCT_CATALOG_BY_ID.RETAILFLOW.nameEn;
  }
  const mod = MODULE_CATALOG_BY_ID[flag];
  if (!mod) return flag;
  return isHi ? mod.labelHinglish : mod.labelEn;
}

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, { en: string; hinglish: string; descEn: string; descHinglish: string }> = {
  DISTRIBUTOR: {
    en: 'Distributor only',
    hinglish: 'सिर्फ़ Distributor (डिस्ट्रीब्यूटर)',
    descEn: 'DistributionFlow: GST billing, FEFO godown, field reps & principal claims',
    descHinglish: 'DistributionFlow: GST billing, गोदाम stock, field staff और company claims'
  },
  RETAILER: {
    en: 'Retailer only',
    hinglish: 'सिर्फ़ Retailer (रिटेल दुकान)',
    descEn: 'RetailFlow: Offline counter POS, MRP guard, consumer khata & home delivery',
    descHinglish: 'RetailFlow: तेज़ offline काउंटर billing, MRP सुरक्षा और ग्राहक खाता'
  },
  BOTH: {
    en: 'Both (Distributor + Retailer)',
    hinglish: 'दोनों (Distributor + Retailer)',
    descEn: 'Full suite: DistributionFlow + RetailFlow sharing one item, party & GST core',
    descHinglish: 'पूरा Suite: एक ही stock, item और GST कोर पर DistributionFlow और RetailFlow दोनों'
  }
};
