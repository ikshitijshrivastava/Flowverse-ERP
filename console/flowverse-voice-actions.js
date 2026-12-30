// FlowVerse-ERP Voice-First Quick Actions Engine (v66.0.0 — Android Chrome Hardened)
// Supports Devanagari Hinglish (hi-IN), Roman Hinglish & English commands on Android Tablets (Lenovo Tab P12),
// Phones & Desktops — with synchronous start(), full-buffer Android onresult/onend recovery & Gboard fallback.

export const VOICE_QUICK_CHIPS = [
  { labelHi: "रिटेल बिलिंग खोलो", labelEn: "Open Retail POS", cmd: "रिटेल खोलो" },
  { labelHi: "डिस्ट्रीब्यूशन खोलो", labelEn: "Open Distribution", cmd: "डिस्ट्रीब्यूशन खोलो" },
  { labelHi: "गोदाम / स्टॉक खोलो", labelEn: "Open StockFlow", cmd: "स्टॉक खोलो" },
  { labelHi: "साइट / बिल्डफ़्लो", labelEn: "Open BuildFlow", cmd: "बिल्डफ़्लो खोलो" },
  { labelHi: "रेस्टोरेंट / रसोई", labelEn: "Open Restaurant", cmd: "रेस्टोरेंट खोलो" },
  { labelHi: "तनख़्वाह / HRMS", labelEn: "Open HRMSFlow", cmd: "तनख़्वाह खोलो" },
  { labelHi: "ग्राहक / CRM", labelEn: "Open CRMSFlow", cmd: "ग्राहक सीआरएम खोलो" },
  { labelHi: "9 PM ओनर रिपोर्ट", labelEn: "Daily Owner Digest", cmd: "ओनर रिपोर्ट दिखाओ" },
  { labelHi: "ई-वे बिल / चालान", labelEn: "E-Way & Rule 55 Challan", cmd: "ई-वे चालान खोलो" },
  { labelHi: "जीएसटी पैक डाउनलोड", labelEn: "1-Tap GST Filing Pack", cmd: "जीएसटी पैक डाउनलोड करो" },
  { labelHi: "प्लान रिन्यू / UPI", labelEn: "Self-Renew via UPI", cmd: "प्लान रिन्यू करो" },
  { labelHi: "सप्लायर पेमेंट एजिंग", labelEn: "Supplier Aging", cmd: "सप्लायर पेमेंट दिखाओ" }
];

const COMMAND_RULES = [
  {
    actionType: "LAUNCH_APP",
    targetId: "accounts",
    requiredApp: "accounts",
    labelEn: "Open AccountsFlow-ERP (/accounts/)",
    labelHi: "अकाउंट्सफ्लो-ERP खोलें",
    patterns: ["अकाउंट्सफ्लो", "अकाउंट्स खोलो", "accountsflow", "open accounts", "accounts erp"]
  },
  {
    actionType: "OPEN_PHARMADIST",
    targetId: "pharmadist",
    requiredApp: "pharmadist",
    labelEn: "Open PharmaDistFlow-ERP (Pharma Stockist & Wholesale B2B)",
    labelHi: "फार्मा डिस्ट्रीब्यूटर / स्टॉकिस्ट ERP खोलें",
    patterns: ["फार्मा डिस्ट्रीब्यूटर", "स्टॉकिस्ट", "pharmadist", "pharma dist", "pharma stockist", "wholesale pharma"]
  },
  {
    actionType: "OPEN_PHARMAFLOW",
    targetId: "pharma",
    requiredApp: "pharma",
    labelEn: "Open PharmaFlow-ERP (Pharmacy POS, FEFO & Schedule H1)",
    labelHi: "फार्माफ्लो (मेडिकल स्टोर POS व शेड्यूल H1) खोलें",
    patterns: ["फार्मा", "मेडिकल स्टोर", "दवाई", "शेड्यूल h1", "pharma", "pharmaflow", "chemist", "pharmacy", "schedule h1"]
  },
  {
    actionType: "FORM3CD_CLAUSE44",
    targetId: "form3cd-clause44",
    requiredApp: "accounts",
    labelEn: "Open Form 3CD Clause 44 GST Tax Audit Breakup",
    labelHi: "फॉर्म 3CD क्लॉज़ 44 टैक्स ऑडिट खोलें",
    patterns: ["फॉर्म 3सीडी", "क्लॉज़ 44", "form 3cd", "clause 44", "tax audit breakup"]
  },
  {
    actionType: "ASSET_QR_AUDIT",
    targetId: "asset-qr-audit",
    labelEn: "Open Fixed-Asset Tag QR Sheet & Verification Audit",
    labelHi: "एसेट क्यूआर स्टिकर और ऑडिट खोलें",
    patterns: ["एसेट क्यूआर", "एसेट स्टिकर", "asset qr", "asset tag", "physical verification"]
  },
  {
    actionType: "IMPORT_LANDED_COST",
    targetId: "import-landed-cost",
    labelEn: "Open Import Landed-Cost Allocator (BCD / SWS / CHA)",
    labelHi: "इम्पोर्ट लैंडेड कॉस्ट एलोकेटर खोलें",
    patterns: ["इम्पोर्ट कॉस्ट", "कस्टम्स ड्यूटी", "import landed", "landed cost", "customs bcd", "cha clearing"]
  },
  {
    actionType: "GLOBAL_CMD_SEARCH",
    targetId: "global-command-search",
    labelEn: "Open Unified Cross-App Global Command Search",
    labelHi: "ग्लोबल कमांड सर्च खोलें",
    patterns: ["ग्लोबल सर्च", "कमांड सर्च", "global search", "command search", "search all tools"]
  },
  {
    actionType: "EXEC_BRIEFING",
    targetId: "exec-briefing-presets",
    labelEn: "Open Role-Specific Executive Briefing Presets",
    labelHi: "एग्ज़ीक्यूटिव ब्रीफ़िंग प्रीसेट खोलें",
    patterns: ["ब्रीफ़िंग", "सीए ब्रीफ़", "executive briefing", "ca weekly", "branch ops brief"]
  },
  {
    actionType: "GUIDED_DEMO_TOUR",
    targetId: "guided-demo-tour",
    labelEn: "Open Guided 8-App Demo Sandbox Tour Pack",
    labelHi: "8-ऐप गाइडेड डेमो टूर खोलें",
    patterns: ["डेमो टूर", "गाइडेड टूर", "demo tour", "guided tour", "sandbox tour"]
  },
  {
    actionType: "FOREX_AS11",
    targetId: "forex-as11-reval",
    requiredApp: "accounts",
    labelEn: "Open Multi-Currency Forex AS 11 Revaluation Sheet",
    labelHi: "फॉरेक्स AS 11 रीवैल्यूएशन खोलें",
    patterns: ["फॉरेक्स", "एएस 11", "forex", "as 11", "revaluation", "currency gain"]
  },
  {
    actionType: "INDIRECT_CASHFLOW",
    targetId: "indirect-cashflow-as3",
    requiredApp: "accounts",
    labelEn: "Open AS 3 Indirect Cash-Flow Statement Builder",
    labelHi: "AS 3 इनडायरेक्ट कैश-फ्लो स्टेटमेंट खोलें",
    patterns: ["कैश फ्लो स्टेटमेंट", "एएस 3", "indirect cash flow", "cash flow statement", "as 3"]
  },
  {
    actionType: "BANK_CMA_PACK",
    targetId: "bank-cma-pack",
    requiredApp: "accounts",
    labelEn: "Open Bank CMA Working-Capital Pack (MPBF / DSCR)",
    labelHi: "बैंक CMA डेटा और MPBF पैक खोलें",
    patterns: ["सीएमए डेटा", "एमपीबीएफ", "cma data", "mpbf", "dscr", "tandon", "nayak"]
  },
  {
    actionType: "CUSTOMER_WINBACK",
    targetId: "customer-winback-play",
    labelEn: "Open Customer Win-Back & Reactivation Playbook",
    labelHi: "ग्राहक विन-बैक और रीएक्टिवेशन खोलें",
    patterns: ["विन बैक", "डॉर्मेंट ग्राहक", "win back", "winback", "dormant account", "reactivation"]
  },
  {
    actionType: "CATEGORY_GMROI",
    targetId: "retail-category-gmroi",
    labelEn: "Open Retail Category GMROI & Shelf Productivity",
    labelHi: "रिटेल कैटेगरी GMROI एनालाइज़र खोलें",
    patterns: ["जीएमआरओआई", "शेल्फ़ प्रोडक्टिविटी", "gmroi", "shelf productivity", "sales per sqft"]
  },
  {
    actionType: "TERRITORY_INCENTIVE",
    targetId: "territory-quota-inc",
    labelEn: "Open Territory Quota & Tiered Incentive Simulator",
    labelHi: "टेरिटरी कोटा और इंसेंटिव सिम्युलेटर खोलें",
    patterns: ["कोटा इंसेंटिव", "टेरिटरी कोटा", "territory quota", "tiered incentive", "attainment"]
  },
  {
    actionType: "CONSTRUCTION_DLP",
    targetId: "construction-dlp-cal",
    labelEn: "Open Construction DLP & Retention Calendar",
    labelHi: "कंस्ट्रक्शन DLP और रिटेंशन कैलेंडर खोलें",
    patterns: ["डीएलपी", "डिफ़ेक्ट लायबिलिटी", "dlp", "defect liability", "retention release"]
  },
  {
    actionType: "BANQUET_CATERING",
    targetId: "banquet-catering-cost",
    requiredApp: "restaurant",
    labelEn: "Open Banquet / Catering Event Costing & Deposits",
    labelHi: "बैंक्वेट और केटरिंग इवेंट कॉस्टिंग खोलें",
    patterns: ["बैंक्वेट", "केटरिंग", "banquet", "catering", "event costing", "per pax"]
  },
  {
    actionType: "OFFER_LETTER_CTC",
    targetId: "offer-letter-ctc",
    requiredApp: "hrms",
    labelEn: "Open Recruitment Offer-Letter, CTC & Probation",
    labelHi: "ऑफ़र लेटर और CTC ब्रेकअप खोलें",
    patterns: ["ऑफ़र लेटर", "सीटीसी ब्रेकअप", "offer letter", "ctc breakup", "probation tracker"]
  },
  {
    actionType: "GSTR1_HSN_T12",
    targetId: "gstr1-hsn-table12",
    requiredApp: "accounts",
    labelEn: "Open GSTR-1 Table 12 HSN Summary Validator",
    labelHi: "GSTR-1 टेबल 12 HSN वैलिडेटर खोलें",
    patterns: ["टेबल 12", "एचएसएन समरी", "table 12", "hsn summary", "hsn validator"]
  },
  {
    actionType: "INTERBRANCH_CONTRA",
    targetId: "interbranch-contra-recon",
    requiredApp: "accounts",
    labelEn: "Open Inter-Branch Contra Reconciliation",
    labelHi: "इंटर-ब्रांच कॉन्ट्रा मिलान खोलें",
    patterns: ["इंटर ब्रांच", "कॉन्ट्रा मिलान", "contra recon", "inter branch", "inter company"]
  },
  {
    actionType: "SEC194Q_206C1H",
    targetId: "sec194q-206c1h-checker",
    requiredApp: "accounts",
    labelEn: "Open Sec 194Q vs 206C(1H) Overlap Checker",
    labelHi: "सेक्शन 194Q बनाम 206C(1H) चेकर खोलें",
    patterns: ["194क्यू", "206सी", "194q", "206c1h", "206c 1h", "tds tcs overlap"]
  },
  {
    actionType: "CASHIER_TILL_AUDIT",
    targetId: "cashier-till-audit",
    requiredApp: "retail",
    labelEn: "Open Retail Cashier Shift & Till Auditor",
    labelHi: "कैशियर शिफ़्ट और गल्ला ऑडिटर खोलें",
    patterns: ["कैशियर गल्ला", "टिल ऑडिट", "cashier shift", "till audit", "blind till", "shift handover"]
  },
  {
    actionType: "AGGREGATOR_RECON",
    targetId: "aggregator-payout-recon",
    requiredApp: "restaurant",
    labelEn: "Open Swiggy / Zomato Payout Reconciler",
    labelHi: "स्विगी / ज़ोमैटो पेआउट मिलान खोलें",
    patterns: ["स्विगी", "ज़ोमैटो", "swiggy", "zomato", "aggregator payout", "aggregator recon"]
  },
  {
    actionType: "BATCH_RECALL_TRACE",
    targetId: "batch-recall-tracer",
    labelEn: "Open Batch-Recall & Lot-Traceability Finder",
    labelHi: "बैच रिकॉल और लॉट ट्रेसर खोलें",
    patterns: ["बैच रिकॉल", "लॉट ट्रेस", "batch recall", "lot traceability", "quarantine batch"]
  },
  {
    actionType: "BBS_STEEL_EST",
    targetId: "bbs-steel-estimator",
    labelEn: "Open Construction BBS Steel Weight Estimator",
    labelHi: "निर्माण BBS स्टील वज़न एस्टिमेटर खोलें",
    patterns: ["बीबीएस", "स्टील वज़न", "bbs", "bar bending", "steel weight"]
  },
  {
    actionType: "PRINCIPAL_CLAIMS",
    targetId: "principal-claims-ledger",
    labelEn: "Open Distributor Principal Claims Ledger",
    labelHi: "प्रिंसिपल क्लेम और डैमेज लेजर खोलें",
    patterns: ["प्रिंसिपल क्लेम", "ब्रांड क्लेम", "principal claim", "damage claim", "reimbursement ledger"]
  },
  {
    actionType: "EMP_LOAN_EMI",
    targetId: "employee-loan-emi",
    labelEn: "Open Employee Loan / Salary-Advance EMI Schedule",
    labelHi: "कर्मचारी लोन / एडवांस EMI शेड्यूल खोलें",
    patterns: ["स्टाफ़ लोन", "सैलरी एडवांस", "employee loan", "salary advance", "staff emi"]
  },
  {
    actionType: "ITC_HOLD_BLOCKER",
    targetId: "itc-hold-blocker",
    requiredApp: "accounts",
    labelEn: "Open GSTR-2B Vendor ITC-Hold Payment Blocker",
    labelHi: "GSTR-2B वेंडर ITC-होल्ड ब्लॉकर खोलें",
    patterns: ["आईटीसी होल्ड", "पेमेंट ब्लॉकर", "itc hold", "payment blocker", "2b hold", "16 2 aa"]
  },
  {
    actionType: "BRANCH_COST_PNL",
    targetId: "branch-cost-center-pnl",
    requiredApp: "accounts",
    labelEn: "Open Branch Profitability & Cost-Center P&L",
    labelHi: "ब्रांच प्रॉफ़िट और कॉस्ट-सेंटर P&L खोलें",
    patterns: ["ब्रांच प्रॉफ़िट", "कॉस्ट सेंटर", "branch pnl", "cost center", "overhead allocation"]
  },
  {
    actionType: "PARTNER_CAPITAL",
    targetId: "partner-capital-ledger",
    requiredApp: "accounts",
    labelEn: "Open Partner Capital, Drawings & Sec 40(b) Ledger",
    labelHi: "पार्टनर कैपिटल और ड्राइंग्स लेजर खोलें",
    patterns: ["पार्टनर कैपिटल", "ड्राइंग्स", "partner capital", "drawings", "40b", "interest on capital"]
  },
  {
    actionType: "MOQ_EOQ_PLANNER",
    targetId: "moq-eoq-planner",
    labelEn: "Open MOQ & EOQ Purchase Planner",
    labelHi: "MOQ और EOQ परचेज़ प्लानर खोलें",
    patterns: ["ईओक्यू", "एमओक्यू", "eoq", "moq", "economic order", "reorder planner"]
  },
  {
    actionType: "BOQ_SCURVE_BILLING",
    targetId: "boq-scurve-billing",
    labelEn: "Open Construction S-Curve & Milestone Billing",
    labelHi: "साइट S-कर्व और माइलस्टोन बिलिंग खोलें",
    patterns: ["एस कर्व", "माइलस्टोन बिलिंग", "s curve", "milestone billing", "spi", "site progress"]
  },
  {
    actionType: "KITCHEN_PREP_INDENT",
    targetId: "kitchen-prep-indent",
    labelEn: "Open Kitchen Prep-List & Par-Level Daily Indent",
    labelHi: "किचन प्रेप-लिस्ट और डेली इंडेंट खोलें",
    patterns: ["किचन इंडेंट", "प्रेप लिस्ट", "prep list", "par level", "daily indent", "kitchen indent"]
  },
  {
    actionType: "SHIFT_OT_NIGHT",
    targetId: "shift-ot-night-calc",
    labelEn: "Open Shift-Roster Overtime & Night Allowance",
    labelHi: "शिफ़्ट ओवरटाइम और नाइट अलाउंस खोलें",
    patterns: ["ओवरटाइम", "नाइट शिफ़्ट", "overtime", "night allowance", "shift roster", "ot calc"]
  },
  {
    actionType: "SUPPORT_SLA_DESK",
    targetId: "support-sla-aging",
    requiredApp: "crm",
    labelEn: "Open Customer Support SLA & Escalation Desk",
    labelHi: "सपोर्ट SLA और टिकट एस्केलेशन डेस्क खोलें",
    patterns: ["सपोर्ट एसएलए", "एस्केलेशन", "support sla", "ticket sla", "sla breach", "escalation desk"]
  },
  {
    actionType: "RETAILER_CREDIT_SCORE",
    targetId: "retailer-credit-score",
    labelEn: "Open Retailer Credit-Score & Auto-Limit Recommender",
    labelHi: "रिटेलर क्रेडिट-स्कोर और लिमिट खोलें",
    patterns: ["क्रेडिट स्कोर", "ऑटो लिमिट", "credit score", "auto limit", "retailer score"]
  },
  {
    actionType: "RCM_SELF_INVOICE",
    targetId: "rcm-self-invoice",
    requiredApp: "accounts",
    labelEn: "Open RCM Liability & Self-Invoice Generator",
    labelHi: "RCM लायबिलिटी और सेल्फ-इनवॉइस खोलें",
    patterns: ["आरसीएम", "सेल्फ इनवॉइस", "rcm", "reverse charge", "self invoice", "gta rcm"]
  },
  {
    actionType: "MULTIBANK_SWEEP",
    targetId: "multibank-cash-sweep",
    requiredApp: "accounts",
    labelEn: "Open Multi-Bank Cash-Position & Sweep Dashboard",
    labelHi: "मल्टी-बैंक कैश और स्वीप डैशबोर्ड खोलें",
    patterns: ["मल्टी बैंक", "ऑटो स्वीप", "multi bank", "cash position", "fd sweep", "treasury"]
  },
  {
    actionType: "VENDOR_CONFIRMATION",
    targetId: "vendor-balance-confirm",
    labelEn: "Open Vendor Balance-Confirmation Statement",
    labelHi: "वेंडर बैलेंस कन्फर्मेशन खोलें",
    patterns: ["बैलेंस कन्फर्मेशन", "vendor confirmation", "balance confirmation", "ledger confirmation"]
  },
  {
    actionType: "STOCK_SHRINKAGE",
    targetId: "stock-shrinkage-audit",
    labelEn: "Open Stock-Count Shrinkage & Pilferage Auditor",
    labelHi: "स्टॉक श्रिंकेज और पिल्फ़रेज ऑडिटर खोलें",
    patterns: ["श्रिंकेज", "पिल्फ़रेज", "stock shrinkage", "pilferage", "physical count audit"]
  },
  {
    actionType: "BOQ_MATERIAL_RECON",
    targetId: "boq-steel-cement-recon",
    labelEn: "Open Construction BOQ Steel/Cement Reconciliation",
    labelHi: "BOQ स्टील और सीमेंट मिलान खोलें",
    patterns: ["स्टील सीमेंट", "बीओक्यू मिलान", "boq recon", "steel cement", "material reconciliation"]
  },
  {
    actionType: "MENU_ENGINEERING",
    targetId: "menu-engineering-matrix",
    requiredApp: "restaurant",
    labelEn: "Open Restaurant Table-Turnover & Menu Matrix",
    labelHi: "रेस्टोरेंट मेन्यू इंजीनियरिंग मैट्रिक्स खोलें",
    patterns: ["मेन्यू मैट्रिक्स", "टेबल टर्नओवर", "menu engineering", "menu matrix", "revpash", "table turnover"]
  },
  {
    actionType: "EMPLOYEE_FNF",
    targetId: "employee-fnf-letter",
    labelEn: "Open Employee FnF Settlement & Experience Letter",
    labelHi: "कर्मचारी FnF और अनुभव पत्र खोलें",
    patterns: ["फुल एंड फाइनल", "अनुभव पत्र", "fnf", "full and final", "experience letter", "relieving letter"]
  },
  {
    actionType: "WEIGHTED_PIPELINE",
    targetId: "weighted-pipeline-fc",
    requiredApp: "crm",
    labelEn: "Open Weighted Sales-Pipeline Revenue Forecast",
    labelHi: "वेटेड सेल्स पाइपलाइन फ़ोरकास्ट खोलें",
    patterns: ["पाइपलाइन फ़ोरकास्ट", "weighted pipeline", "pipeline forecast", "stage probability"]
  },
  {
    actionType: "SECONDARY_SIT",
    targetId: "secondary-sit-tracker",
    requiredApp: "distribution",
    labelEn: "Open Secondary-Sales & Retailer SIT Tracker",
    labelHi: "सेकेंडरी सेल्स और रिटेलर SIT ट्रैकर खोलें",
    patterns: ["सेकेंडरी सेल्स", "एसआईटी", "secondary sales", "stock in trade", "retailer sit", "sell through"]
  },
  {
    actionType: "GSTR3B_SETOFF",
    targetId: "gstr3b-setoff-88a",
    requiredApp: "accounts",
    labelEn: "Open GSTR-3B Rule 88A ITC Set-Off Optimizer",
    labelHi: "GSTR-3B नियम 88A ITC सेट-ऑफ़ खोलें",
    patterns: ["जीएसटीआर 3बी", "नियम 88ए", "rule 88a", "gstr3b set off", "itc set off", "pmt 06"]
  },
  {
    actionType: "ADVANCE_TAX",
    targetId: "advance-tax-est",
    requiredApp: "accounts",
    labelEn: "Open Advance-Tax & Self-Assessment Estimator",
    labelHi: "एडवांस टैक्स एस्टिमेटर खोलें",
    patterns: ["एडवांस टैक्स", "advance tax", "self assessment", "234b", "208"]
  },
  {
    actionType: "BGLC_REGISTER",
    targetId: "bglc-expiry-register",
    labelEn: "Open Bank-Guarantee & Letter-of-Credit Register",
    labelHi: "बैंक गारंटी / LC रजिस्टर खोलें",
    patterns: ["बैंक गारंटी", "एलसी", "bank guarantee", "letter of credit", "bg lc", "margin money"]
  },
  {
    actionType: "RECIPE_FOOD_COST",
    targetId: "recipe-food-cost",
    labelEn: "Open Kitchen Recipe & Food-Cost Variance Analyzer",
    labelHi: "रेसिपी और फ़ूड-कॉस्ट वेरिएंस खोलें",
    patterns: ["रेसिपी कॉस्ट", "फ़ूड कॉस्ट", "recipe cost", "food cost", "kitchen variance"]
  },
  {
    actionType: "SITE_EQUIP_FUEL",
    targetId: "site-equip-fuel",
    labelEn: "Open Site Equipment Hire & Fuel-Log Costing",
    labelHi: "साइट मशीनरी और डीजल कॉस्टिंग खोलें",
    patterns: ["मशीनरी किराया", "डीजल लॉग", "equipment hire", "fuel log", "jcb cost"]
  },
  {
    actionType: "DEAD_STOCK_LIQ",
    targetId: "dead-stock-liquidator",
    labelEn: "Open Dead-Stock & Slow-Moving Liquidation Planner",
    labelHi: "डेड-स्टॉक लिक्विडेशन प्लानर खोलें",
    patterns: ["डेड स्टॉक", "स्लो मूविंग", "dead stock", "slow moving", "liquidation"]
  },
  {
    actionType: "GRATUITY_BONUS",
    targetId: "gratuity-bonus-est",
    labelEn: "Open Employee Gratuity, Bonus & Leave Estimator",
    labelHi: "ग्रेच्युटी और बोनस लायबिलिटी एस्टिमेटर खोलें",
    patterns: ["ग्रेच्युटी", "बोनस", "gratuity", "statutory bonus", "leave encashment"]
  },
  {
    actionType: "LEAD_CAC_ROI",
    targetId: "lead-cac-roi",
    requiredApp: "crm",
    labelEn: "Open Lead-Source CAC & Channel ROI Scorecard",
    labelHi: "लीड-सोर्स CAC और चैनल ROI स्कोरकार्ड खोलें",
    patterns: ["लीड आरओआई", "चैनल आरओआई", "lead cac", "channel roi", "roas", "cpl"]
  },
  {
    actionType: "VAN_LOAD_PLANNER",
    targetId: "van-load-planner",
    labelEn: "Open Van-Load Dispatch Weight & Cube Planner",
    labelHi: "वैन-लोड वज़न और क्यूब प्लानर खोलें",
    patterns: ["वैन लोड", "ट्रक लोड", "van load", "payload", "truck utilization", "dispatch load"]
  },
  {
    actionType: "CA_AUDIT_BINDER",
    targetId: "ca-audit-binder",
    requiredApp: "accounts",
    labelEn: "Open CA Audit Working-Paper Binder",
    labelHi: "सीए ऑडिट बाइंडर खोलें",
    patterns: ["सीए ऑडिट", "ऑडिट बाइंडर", "ca binder", "working paper", "trial balance binder"]
  },
  {
    actionType: "CHEQUE_ADVICE",
    targetId: "cheque-payment-advice",
    requiredApp: "accounts",
    labelEn: "Open Bank Cheque-Printing & Payment Advice",
    labelHi: "बैंक चेक और पेमेंट एडवाइस खोलें",
    patterns: ["चेक प्रिंट", "पेमेंट एडवाइस", "cheque print", "payment advice", "remittance advice"]
  },
  {
    actionType: "MSME_UDYAM",
    targetId: "msme-udyam",
    labelEn: "Open MSME Udyam / 43B(h) Vendor Tracker",
    labelHi: "MSME उद्यम 43B(h) ट्रैकर खोलें",
    patterns: ["उद्यम", "43b", "udyam", "msme declaration", "43bh"]
  },
  {
    actionType: "BARCODE_LABELS",
    targetId: "barcode-labels",
    labelEn: "Open Barcode / QR Shelf-Label Generator",
    labelHi: "बारकोड शेल्फ़ लेबल खोलें",
    patterns: ["बारकोड लेबल", "शेल्फ़ लेबल", "barcode label", "shelf label", "mrp label"]
  },
  {
    actionType: "RA_RETENTION",
    targetId: "ra-retention",
    labelEn: "Open Subcontractor RA-Bill Retention Ledger",
    labelHi: "ठेकेदार RA-बिल रिटेंशन लेजर खोलें",
    patterns: ["आरए बिल", "रिटेंशन", "ra bill", "retention ledger", "mobilization advance"]
  },
  {
    actionType: "SCRAP_RECOVERY",
    targetId: "scrap-recovery",
    labelEn: "Open Scrap / By-Product Recovery Valuation",
    labelHi: "स्क्रैप रिकवरी वैल्यूएशन खोलें",
    patterns: ["स्क्रैप", "कबाड़", "scrap recovery", "by product", "scrap valuation"]
  },
  {
    actionType: "BEAT_SCORECARD",
    targetId: "beat-scorecard",
    requiredApp: "distribution",
    labelEn: "Open Beat-Route Coverage & Strike-Rate Scorecard",
    labelHi: "बीट कवरेज स्कोरकार्ड खोलें",
    patterns: ["बीट स्कोरकार्ड", "स्ट्राइक रेट", "beat scorecard", "strike rate", "outlet coverage"]
  },
  {
    actionType: "SCHEME_ROI",
    targetId: "scheme-roi",
    labelEn: "Open Festive Combo / Scheme ROI Evaluator",
    labelHi: "फ़ेस्टिव स्कीम ROI इवैल्यूएटर खोलें",
    patterns: ["स्कीम आरओआई", "कॉम्बो ऑफ़र", "scheme roi", "festive combo", "promo roi"]
  },
  {
    actionType: "AMC_RENEWAL_QUEUE",
    targetId: "amc-renewal-queue",
    labelEn: "Open Multi-Channel AMC / Renewal Follow-Up Queue",
    labelHi: "AMC रिन्यूअल फॉलो-अप क्यू खोलें",
    patterns: ["रिन्यूअल क्यू", "एएमसी फॉलोअप", "renewal queue", "amc renewal", "follow up queue"]
  },
  {
    actionType: "CASHFLOW_RUNWAY",
    targetId: "cashflow-runway",
    requiredApp: "accounts",
    labelEn: "Open 90-Day Cashflow Runway Forecast",
    labelHi: "90-दिन कैशफ्लो रनवे खोलें",
    patterns: ["कैशफ्लो", "रनवे", "cashflow runway", "working capital", "90 day forecast"]
  },
  {
    actionType: "PETTY_CASH",
    targetId: "petty-cash",
    requiredApp: "accounts",
    labelEn: "Open Petty-Cash & Branch Imprest Register",
    labelHi: "पेटी कैश और इम्प्रेस्ट रजिस्टर खोलें",
    patterns: ["पेटी कैश", "इम्प्रेस्ट", "petty cash", "imprest", "branch cash"]
  },
  {
    actionType: "STATUTORY_CALENDAR",
    targetId: "statutory-calendar",
    requiredApp: "accounts",
    labelEn: "Open Statutory Compliance Calendar Radar",
    labelHi: "वैधानिक कंप्लायंस कैलेंडर खोलें",
    patterns: ["कैलेंडर", "ड्यू डेट", "statutory calendar", "compliance calendar", "due date radar"]
  },
  {
    actionType: "YEAREND_CLOSE",
    targetId: "yearend-close",
    requiredApp: "accounts",
    labelEn: "Open Year-End Books Closing Checklist",
    labelHi: "ईयर-एंड बुक्स क्लोज़िंग चेकलिस्ट खोलें",
    patterns: ["ईयर एंड", "बुक्स क्लोज", "year end", "closing checklist", "books close"]
  },
  {
    actionType: "VENDOR_RFQ",
    targetId: "vendor-rfq",
    labelEn: "Open Vendor Rate-Comparison & RFQ Matrix",
    labelHi: "वेंडर रेट तुलना (RFQ) खोलें",
    patterns: ["वेंडर तुलना", "आरएफक्यू", "rfq", "vendor comparison", "rate comparison", "l1 vendor"]
  },
  {
    actionType: "SALES_RETURNS",
    targetId: "sales-returns",
    labelEn: "Open Sales-Return & Credit-Note Analytics",
    labelHi: "सेल्स रिटर्न विश्लेषण खोलें",
    patterns: ["रिटर्न विश्लेषण", "क्रेडिट नोट विश्लेषण", "sales return", "return analytics", "credit note analytics"]
  },
  {
    actionType: "STAFF_EXPENSE_TADA",
    targetId: "staff-expense-tada",
    requiredApp: "hrms",
    labelEn: "Open Staff Expense & TA/DA Desk",
    labelHi: "स्टाफ़ ख़र्चा और TA/DA डेस्क खोलें",
    patterns: ["स्टाफ़ ख़र्चा", "टीए डीए", "ta da", "travel allowance", "staff expense", "reimbursement"]
  },
  {
    actionType: "GODOWN_OPTIMIZER",
    targetId: "godown-optimizer",
    labelEn: "Open Multi-Godown Reorder & Transfer Optimizer",
    labelHi: "गोदाम रीऑर्डर ऑप्टिमाइज़र खोलें",
    patterns: ["गोदाम ऑप्टिमाइज़र", "godown optimizer", "transfer optimizer", "surplus stock"]
  },
  {
    actionType: "CUSTOMER_ABC_RFM",
    targetId: "customer-abc-rfm",
    labelEn: "Open Customer ABC / RFM Segmentation",
    labelHi: "ग्राहक ABC / RFM सेगमेंटेशन खोलें",
    patterns: ["ग्राहक वर्गीकरण", "abc rfm", "rfm", "customer segmentation", "vip customer"]
  },
  {
    actionType: "FIXED_ASSETS",
    targetId: "fixed-assets",
    labelEn: "Open Fixed-Asset & Depreciation Register (WDV/SLM)",
    labelHi: "फ़िक्स्ड एसेट और डेप्रिसिएशन रजिस्टर खोलें",
    patterns: ["फ़िक्स्ड एसेट", "फिक्स्ड एसेट", "डेप्रिसिएशन", "fixed asset", "depreciation", "wdv", "slm", "asset register"]
  },
  {
    actionType: "TDS_TRACKER",
    targetId: "tds-tracker",
    labelEn: "Open Automated TDS Deduction & Challan 281 Tracker",
    labelHi: "TDS कटौती और चालान 281 ट्रैकर खोलें",
    patterns: ["टीडीएस", "चालान 281", "tds", "194c", "194j", "194i", "challan 281", "26q"]
  },
  {
    actionType: "QUOTE_TO_INVOICE",
    targetId: "quote-to-invoice",
    labelEn: "Open Smart Quote-to-Invoice Conversion Hub",
    labelHi: "कोटेशन से बिल कन्वर्ज़न हब खोलें",
    patterns: ["कोटेशन", "कोट से बिल", "quote to invoice", "quotation", "convert quote", "estimate to bill"]
  },
  {
    actionType: "POD_LR_TRACKER",
    targetId: "pod-lr-tracker",
    labelEn: "Open Delivery Proof (POD) & Transport LR / Bilty Tracker",
    labelHi: "डिलीवरी POD और बिल्टी / LR ट्रैकर खोलें",
    patterns: ["बिल्टी", "एलआर", "पीओडी", "pod", "bilty", "lr tracker", "delivery proof", "transport"]
  },
  {
    actionType: "WARRANTY_SERIAL",
    targetId: "warranty-serial",
    labelEn: "Open Warranty, Serial / IMEI & Service Ticket Tracker",
    labelHi: "वारंटी और सीरियल / IMEI ट्रैकर खोलें",
    patterns: ["वारंटी", "सीरियल", "आईएमईआई", "warranty", "serial", "imei", "rma", "service ticket"]
  },
  {
    actionType: "PTP_CALENDAR",
    targetId: "ptp-calendar",
    labelEn: "Open Customer Payment Promise (PTP) Collection Calendar",
    labelHi: "पेमेंट वादा (PTP) कलेक्शन कैलेंडर खोलें",
    patterns: ["पेमेंट वादा", "कलेक्शन कैलेंडर", "ptp", "payment promise", "promise to pay", "collection calendar"]
  },
  {
    actionType: "LOAN_EMI_PLANNER",
    targetId: "loan-emi-planner",
    labelEn: "Open Bank Loan, OD / CC Limit & EMI Planner",
    labelHi: "बैंक लोन, OD/CC और EMI प्लानर खोलें",
    patterns: ["लोन", "ईएमआई", "ओडी लिमिट", "loan", "emi", "od limit", "cc limit", "amortization"]
  },
  {
    actionType: "ANNUAL_GST_RECON",
    targetId: "annual-gst-recon",
    labelEn: "Open Annual GST Reconciliation (GSTR-1 vs 3B & GSTR-9)",
    labelHi: "वार्षिक GSTR-1 बनाम 3B मिलान खोलें",
    patterns: ["जीएसटीआर 9", "वार्षिक मिलान", "gstr9", "gstr-9", "gstr1 vs 3b", "annual gst", "annual recon"]
  },
  {
    actionType: "MARGIN_BREAKEVEN",
    targetId: "margin-breakeven",
    labelEn: "Open Smart Margin, Discount & Break-Even Simulator",
    labelHi: "मार्जिन और ब्रेक-ईवन प्राइसिंग सिम्युलेटर खोलें",
    patterns: ["मार्जिन", "ब्रेक ईवन", "डिस्काउंट सिम्युलेटर", "margin simulator", "break even", "breakeven", "discount erosion"]
  },
  {
    actionType: "BOM_COSTING",
    targetId: "bom-costing",
    labelEn: "Open 1-Tap Job-Work & Manufacturing BOM Costing Sheet",
    labelHi: "BOM और जॉब-वर्क कॉस्टिंग शीट खोलें",
    patterns: ["बीओएम", "जॉब वर्क", "मैन्युफैक्चरिंग", "कॉस्टिंग", "bom", "job work", "jobwork", "manufacturing", "costing sheet"]
  },
  {
    actionType: "PDC_TRACKER",
    targetId: "pdc-tracker",
    labelEn: "Open Automated PDC / Cheque Maturity Tracker",
    labelHi: "चेक / PDC मैच्योरिटी ट्रैकर खोलें",
    patterns: ["चेक", "पीडीसी", "चेक ट्रैकर", "pdc", "cheque", "post dated", "maturity"]
  },
  {
    actionType: "MULTI_GSTIN_GSTR1",
    targetId: "multi-gstin-gstr1",
    labelEn: "Open Multi-GSTIN Consolidated GSTR-1 Export",
    labelHi: "मल्टी-GSTIN GSTR-1 एक्सपोर्ट खोलें",
    patterns: ["मल्टी जीएसटी", "ब्रांच जीएसटीआर", "multi gstin", "multi-gstin", "consolidated gstr1", "consolidated gstr-1", "branch gstr1"]
  },
  {
    actionType: "PO_GRN_MATCH",
    targetId: "po-grn-match",
    labelEn: "Open 1-Tap PO to GRN Auto-Matcher",
    labelHi: "PO से GRN मिलान खोलें",
    patterns: ["पीओ", "जीआरएन", "ख़रीद ऑर्डर", "po grn", "po to grn", "grn match", "purchase order"]
  },
  {
    actionType: "SALES_COMMISSION",
    targetId: "sales-commission",
    labelEn: "Open Smart Salesperson Commission Calculator",
    labelHi: "सेल्स कमीशन और इंसेंटिव खोलें",
    patterns: ["कमीशन", "इंसेंटिव", "टारगेट बोनस", "commission", "incentive", "salesperson payout", "sales rep"]
  },
  {
    actionType: "HSN_SAC_FINDER",
    targetId: "hsn-sac-finder",
    labelEn: "Open Automated GST HSN/SAC Rate Finder",
    labelHi: "GST HSN/SAC रेट फ़ाइंडर खोलें",
    patterns: ["एचएसएन", "एसएसी", "जीएसटी रेट", "hsn", "sac", "gst rate", "hsn finder", "tax rate"]
  },
  {
    actionType: "EINVOICE_IRN",
    targetId: "einvoice-irn",
    labelEn: "Open 1-Tap E-Invoice IRN JSON Generator (NIC v1.1)",
    labelHi: "ई-इनवॉइस IRN JSON खोलें",
    patterns: ["ई-इनवॉइस", "ईइनवॉइस", "आईआरएन", "e-invoice", "einvoice", "irn", "nic json", "irp"]
  },
  {
    actionType: "WH_TRANSFER",
    targetId: "wh-transfer",
    labelEn: "Open Multi-Warehouse Stock Transfer Slip",
    labelHi: "गोदाम ट्रांसफ़र स्लिप खोलें",
    patterns: ["ट्रांसफ़र", "ट्रांसफर", "गोदाम ट्रांसफर", "stock transfer", "warehouse transfer", "godown transfer", "stn"]
  },
  {
    actionType: "NPS_FEEDBACK",
    targetId: "nps-feedback",
    labelEn: "Open Customer Feedback / NPS WhatsApp Loop",
    labelHi: "ग्राहक फ़ीडबैक / NPS खोलें",
    patterns: ["फ़ीडबैक", "फीडबैक", "रिव्यू", "एनपीएस", "feedback", "nps", "customer rating", "review loop"]
  },
  {
    actionType: "UNIFIED_PNL",
    targetId: "unified-pnl",
    labelEn: "Open Unified Profit & Loss (P&L) Snapshot",
    labelHi: "लाभ-हानि (P&L) रिपोर्ट खोलें",
    patterns: ["लाभ हानि", "मुनाफ़ा", "मुनाफा", "पी एंड एल", "profit and loss", "p&l", "pnl", "net profit", "profit loss"]
  },
  {
    actionType: "RECURRING_AMC",
    targetId: "recurring-amc",
    labelEn: "Open 1-Tap Recurring & AMC Billing",
    labelHi: "एएमसी / रिकरिंग बिलिंग खोलें",
    patterns: ["एएमसी", "रिकरिंग", "सब्सक्रिप्शन बिल", "amc", "recurring", "retainer", "subscription billing"]
  },
  {
    actionType: "STOCK_FEFO",
    targetId: "stock-fefo",
    labelEn: "Open Stock-Expiry FEFO Alerts",
    labelHi: "एक्सपायरी / FEFO स्टॉक अलर्ट देखें",
    patterns: ["एक्सपायरी", "एक्सपायर", "expiry", "fefo", "batch expiry", "expiring stock"]
  },
  {
    actionType: "UPI_BANK_RECON",
    targetId: "upi-bank-recon",
    labelEn: "Open 1-Tap UPI Bank CSV Auto-Reconciliation",
    labelHi: "यूपीआई बैंक CSV मिलान खोलें",
    patterns: ["यूपीआई मिलान", "बैंक मिलान", "बैंक सीएसवी", "upi recon", "bank recon", "bank csv", "utr match", "payment recon"]
  },
  {
    actionType: "LOYALTY_WALLET",
    targetId: "loyalty-wallet",
    labelEn: "Open Customer Loyalty Wallet",
    labelHi: "ग्राहक लॉयल्टी वॉलेट खोलें",
    patterns: ["लॉयल्टी", "पॉइंट्स", "वॉलेट", "loyalty", "wallet", "reward points", "points"]
  },
  {
    actionType: "WA_BROADCAST",
    targetId: "wa-broadcast",
    labelEn: "Open WhatsApp Broadcast Campaigns",
    labelHi: "व्हाट्सएप ब्रॉडकास्ट कैंपेन खोलें",
    patterns: ["ब्रॉडकास्ट", "कैंपेन", "ऑफ़र मैसेज", "broadcast", "campaign", "whatsapp campaign", "offer message"]
  },
  {
    actionType: "EXPORT_INVOICE",
    targetId: "export-invoice",
    labelEn: "Open Multi-Currency Export Invoicing (USD/EUR/LUT)",
    labelHi: "एक्सपोर्ट बिल (USD/EUR/LUT) खोलें",
    patterns: ["एक्सपोर्ट", "डॉलर", "विदेशी बिल", "export invoice", "export bill", "usd", "lut", "multi currency"]
  },
  {
    actionType: "ATTENDANCE_SLIP",
    targetId: "attendance-slip",
    labelEn: "Open 1-Tap Staff Shift & Attendance WhatsApp Slip",
    labelHi: "स्टाफ़ हाज़िरी & शिफ़्ट स्लिप खोलें",
    patterns: ["हाज़िरी स्लिप", "हाजिरी स्लिप", "शिफ़्ट स्लिप", "अटेंडेंस स्लिप", "attendance slip", "shift slip", "staff slip"]
  },
  {
    actionType: "GSTR2B_RECON",
    targetId: "gstr2b-recon",
    labelEn: "Open Automated GSTR-2B Purchase Reconciliation",
    labelHi: "GSTR-2B ख़रीद मिलान (ITC) खोलें",
    patterns: ["2बी", "2b", "gstr2b", "gstr-2b", "gstr 2b", "purchase recon", "itc match", "ख़रीद मिलान"]
  },
  {
    actionType: "TALLY_BUSY_XML",
    targetId: "tally-busy-xml",
    labelEn: "Open 1-Tap TallyPrime & Busy Direct XML Pack",
    labelHi: "टैली / बिज़ी XML पैक खोलें",
    patterns: ["टैली", "बिज़ी", "बिजी", "tally", "tallyprime", "busy xml", "xml pack"]
  },
  {
    actionType: "CREDIT_HOLDS",
    targetId: "credit-holds",
    labelEn: "Open Automated Credit-Limit Hold Alerts",
    labelHi: "क्रेडिट लिमिट होल्ड अलर्ट देखें",
    patterns: ["क्रेडिट लिमिट", "क्रेडिट होल्ड", "उधार लिमिट", "credit limit", "credit hold", "udhaar limit"]
  },
  {
    actionType: "CASHBOOK_DAYEND",
    targetId: "cashbook-dayend",
    labelEn: "Open Offline Cashbook Day-End Sync",
    labelHi: "गल्ला / कैशबुक क्लोज़िंग खोलें",
    patterns: ["गल्ला", "कैशबुक", "डे एंड", "cashbook", "day end", "galla", "cash close"]
  },
  {
    actionType: "OWNER_DIGEST",
    targetId: "owner-digest",
    labelEn: "Open Smart 9 PM Daily Owner Digest",
    labelHi: "9 PM डेली ओनर रिपोर्ट खोलें",
    patterns: ["ओनर रिपोर्ट", "डेली रिपोर्ट", "आज की रिपोर्ट", "डाइजेस्ट", "owner digest", "daily digest", "9 pm", "aaj ki report"]
  },
  {
    actionType: "EWAY_CHALLAN",
    targetId: "eway-challan",
    labelEn: "Open E-Way Bill & CGST Rule 55 Challan Hub",
    labelHi: "ई-वे बिल & रूल 55 चालान हब",
    patterns: ["ई-वे", "ईवे", "चालान", "रूल 55", "eway", "e-way", "challan", "rule 55"]
  },
  {
    actionType: "SUPPLIER_AGING",
    targetId: "supplier-aging",
    labelEn: "Open Supplier Payment Aging & MSME 43B(h) Radar",
    labelHi: "सप्लायर पेमेंट एजिंग देखें",
    patterns: ["सप्लायर", "पेमेंट एजिंग", "43b", "supplier aging", "payables", "supplier payment", "उधार सप्लायर"]
  },
  {
    actionType: "GST_PACK",
    targetId: "gst-pack",
    labelEn: "Download 1-Tap Monthly GST Filing Pack (ZIP)",
    labelHi: "मंथली जीएसटी फ़ाइलिंग पैक (ZIP)",
    patterns: ["जीएसटी पैक", "जीएसटी डाउनलोड", "जीएसटी फाइल", "gstr", "gst pack", "gst zip", "filing pack", "gst filing", "tax pack"]
  },
  {
    actionType: "SELF_RENEW",
    targetId: "self-renew",
    labelEn: "Open Self-Service UPI Renewal Portal",
    labelHi: "यूपीआई से प्लान रिन्यू करें",
    patterns: ["रिन्यू", "रिन्यूअल", "यूपीआई पे", "प्लान रिन्यू", "renew", "renewal", "upi renew", "pay subscription", "self renew"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "retail",
    labelEn: "Launch RetailFlow POS",
    labelHi: "रिटेलफ़्लो POS खोलें",
    patterns: ["रिटेल", "फ़ास्ट बिल", "फास्ट बिल", "दुकान बिल", "किराना", "retail", "pos", "kirana", "fast bill", "bill banao", "dukaan"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "distribution",
    labelEn: "Launch DistributionFlow-ERP",
    labelHi: "डिस्ट्रीब्यूशनफ़्लो खोलें",
    patterns: ["डिस्ट्रीब्यूशन", "होलसेल", "वितरण", "सप्लाई", "distribution", "dms", "wholesale", "b2b"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "stock",
    labelEn: "Launch StockFlow-ERP",
    labelHi: "स्टॉकफ़्लो (गोदाम) खोलें",
    patterns: ["स्टॉक", "गोदाम", "इन्वेंटरी", "माल", "stock", "warehouse", "godown", "inventory"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "build",
    labelEn: "Launch BuildFlow-ERP",
    labelHi: "बिल्डफ़्लो (साइट) खोलें",
    patterns: ["बिल्ड", "साइट", "निर्माण", "ठेकेदार", "बीओक्यू", "build", "construction", "boq", "site", "thekedar"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "restaurant",
    labelEn: "Launch RestaurantFlow",
    labelHi: "रेस्टोरेंटफ़्लो खोलें",
    patterns: ["रेस्टोरेंट", "रसोई", "होटल", "कैफ़े", "कैफे", "टेबल", "restaurant", "kitchen", "kds", "cafe", "rasoi", "table qr"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "hrms",
    labelEn: "Launch HRMSFlow",
    labelHi: "एचआरएमएसफ़्लो (तनख़्वाह & हाज़िरी) खोलें",
    patterns: ["एचआरएमएस", "तनख़्वाह", "तनख्वाह", "सैलरी", "हाज़िरी", "हाजिरी", "छुट्टी", "कर्मचारी", "hrms", "payroll", "salary", "attendance", "tankhwah", "hajiri", "leave"]
  },
  {
    actionType: "LAUNCH_APP",
    targetId: "crm",
    labelEn: "Launch CRMSFlow",
    labelHi: "सीआरएमएसफ़्लो (ग्राहक & लीड्स) खोलें",
    patterns: ["सीआरएम", "ग्राहक", "लीड", "इन्क्वायरी", "कोटेशन", "crm", "leads", "pipeline", "grahak", "quotation", "follow up"]
  },
  {
    actionType: "SWITCH_TAB",
    targetId: "plans",
    labelEn: "Open Plans & ATO Auto-Suggestions",
    labelHi: "प्लान और अपग्रेड देखें",
    patterns: ["प्लान", "अपग्रेड", "प्राइस", "रेट", "plan", "plans", "upgrade", "pricing"]
  },
  {
    actionType: "SWITCH_TAB",
    targetId: "masters",
    labelEn: "Open Shared Masters (Branches, Parties & Items)",
    labelHi: "शेयर्ड मास्टर्स (ब्रांच, पार्टी & आइटम)",
    patterns: ["मास्टर", "ब्रांच", "पार्टी", "आइटम", "master", "masters", "branch", "branches", "party", "parties"]
  },
  {
    actionType: "SWITCH_TAB",
    targetId: "team",
    labelEn: "Open Team & MCA Audit Trail",
    labelHi: "टीम और ऑडिट लॉग",
    patterns: ["टीम", "स्टाफ़", "स्टाफ", "ऑडिट", "team", "staff", "audit", "mca"]
  },
  {
    actionType: "SWITCH_TAB",
    targetId: "profile",
    labelEn: "Open Business Profile, Devices & Backup",
    labelHi: "बिज़नेस प्रोफ़ाइल, डिवाइस और बैकअप",
    patterns: ["प्रोफ़ाइल", "प्रोफाइल", "बैकअप", "डिवाइस", "डीपीडीपी", "profile", "backup", "devices", "dpdp", "sync settings"]
  },
  {
    actionType: "SWITCH_TAB",
    targetId: "support",
    labelEn: "Open Support & System Health",
    labelHi: "सपोर्ट और सिस्टम हेल्थ",
    patterns: ["सपोर्ट", "मदद", "हेल्प", "टिकट", "हेल्थ", "support", "help", "ticket", "health"]
  }
];

export function normalizeAndroidVoiceTranscript(resultsList) {
  if (!resultsList || !resultsList.length) return { text: "", isFinal: false };
  const parts = [];
  let isFinal = false;
  for (let i = 0; i < resultsList.length; i++) {
    const res = resultsList[i];
    if (!res || !res[0]) continue;
    const t = String(res[0].transcript || "").trim();
    if (!t) continue;
    if (res.isFinal) isFinal = true;
    if (parts.length && t.toLowerCase().startsWith(parts[parts.length - 1].toLowerCase())) {
      parts[parts.length - 1] = t;
    } else if (!parts.length || parts[parts.length - 1].toLowerCase() !== t.toLowerCase()) {
      parts.push(t);
    }
  }
  return { text: parts.join(" ").trim(), isFinal };
}

export function parseVoiceQuickAction(rawTranscript, enabledApps = []) {
  const clean = String(rawTranscript || "").trim().toLowerCase();
  if (!clean) {
    return { matched: false, actionType: "NONE", targetId: "", labelEn: "", labelHi: "", locked: false };
  }
  const activeSet = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  for (const rule of COMMAND_RULES) {
    if (rule.patterns.some((p) => clean.includes(p.toLowerCase()))) {
      const locked = rule.actionType === "LAUNCH_APP" && activeSet.size > 0 && !activeSet.has(rule.targetId);
      return {
        matched: true,
        actionType: rule.actionType,
        targetId: rule.targetId,
        labelEn: rule.labelEn,
        labelHi: rule.labelHi,
        locked
      };
    }
  }
  return { matched: false, actionType: "NONE", targetId: "", labelEn: "", labelHi: "", locked: false };
}

export function isSpeechRecognitionSupported() {
  return typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * MUST be called SYNCHRONOUSLY inside a user click/tap handler (never after `await`)
 * so Android Chrome preserves user gesture activation and binds microphone capture!
 */
export function startVoiceCapture({
  lang = "hi-IN",
  onStatus = null,
  onInterim = null,
  onResult = null,
  onError = null,
  onEnd = null
} = {}) {
  const Ctor = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!Ctor) {
    onError?.("Browser Web Speech API unavailable — tap 'कीबोर्ड माइक' (Gboard) or any quick chip below.");
    onEnd?.();
    return null;
  }

  const rec = new Ctor();
  rec.lang = lang || "hi-IN";
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  let capturedText = "";
  let deliveredFinal = false;

  rec.onaudiostart = () => {
    onStatus?.("🎙️ माइक चालू है — अभी साफ़ बोलें (उदा. 'रिटेल खोलो' या 'जीएसटी पैक')...");
  };
  rec.onspeechstart = () => {
    onStatus?.("🗣️ आवाज़ रिकॉर्ड हो रही है...");
  };
  rec.onresult = (ev) => {
    const parsed = normalizeAndroidVoiceTranscript(ev?.results);
    if (!parsed.text) return;
    capturedText = parsed.text;
    onInterim?.(capturedText);
    if (parsed.isFinal && !deliveredFinal) {
      deliveredFinal = true;
      onResult?.(capturedText);
    }
  };
  rec.onnomatch = () => {
    onError?.("आवाज़ समझ नहीं आई — दोबारा बोलें या नीचे किसी चिप पर टैप करें।");
  };
  rec.onerror = (ev) => {
    const code = ev?.error || "error";
    const friendly = code === "not-allowed" || code === "service-not-allowed"
      ? "माइक की अनुमति नहीं है। Chrome सेटिंग में Microphone Allow करें या नीचे कीबोर्ड माइक / चिप इस्तेमाल करें।"
      : code === "no-speech"
      ? "कोई आवाज़ नहीं मिली — माइक के पास बोलें या नीचे कीबोर्ड माइक (Gboard) दबाएँ।"
      : code === "network"
      ? "वॉइस के लिए इंटरनेट ज़रूरी है — या नीचे किसी भी क्विक चिप पर टैप करें।"
      : `वॉइस रुका (${code}) — आप टाइप कर सकते हैं या क्विक चिप चुन सकते हैं।`;
    onError?.(friendly);
  };
  rec.onend = () => {
    if (capturedText && !deliveredFinal) {
      deliveredFinal = true;
      onResult?.(capturedText);
    }
    onEnd?.();
  };

  try {
    rec.start();
    return rec;
  } catch (err) {
    onError?.(err?.message || "Could not start microphone — tap Gboard keyboard mic or a quick chip.");
    onEnd?.();
    return null;
  }
}

export async function queryMicrophonePermission() {
  try {
    if (typeof navigator !== "undefined" && navigator.permissions && typeof navigator.permissions.query === "function") {
      const st = await navigator.permissions.query({ name: "microphone" });
      return st?.state || "prompt";
    }
  } catch {
    // Safari / older Android WebView may not support permissions.query("microphone")
  }
  return "prompt";
}

/**
 * Explicitly triggers the OS / Chrome Microphone Permission dialog via getUserMedia,
 * then immediately stops all audio tracks so SpeechRecognition can bind the mic cleanly.
 */
export async function requestMicrophonePermission() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    return { granted: false, reason: "NO_MEDIA_DEVICES", message: "Browser does not expose microphone API — tap 'कीबोर्ड माइक' (Gboard) or a quick chip." };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      stream.getTracks().forEach((t) => t.stop());
    } catch {}
    return { granted: true, reason: "GRANTED", message: "माइक की अनुमति मिल गई है! अब '🎤 बोलना शुरू करें' दबाएँ और बोलें।" };
  } catch (err) {
    const name = err?.name || "Error";
    const msg = name === "NotAllowedError" || name === "PermissionDeniedError"
      ? "माइक ब्लॉक है — Chrome के ऊपर लॉक आइकन (🔒) → Permissions → Microphone → Allow करें।"
      : name === "NotFoundError"
      ? "इस डिवाइस पर कोई माइक्रोफ़ोन नहीं मिला — नीचे कीबोर्ड माइक या चिप इस्तेमाल करें।"
      : `माइक अनुमति त्रुटि (${name}) — Chrome Settings में Microphone Allow करें।`;
    return { granted: false, reason: name, message: msg };
  }
}
