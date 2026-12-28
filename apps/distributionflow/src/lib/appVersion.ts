import packageJson from '../../package.json';
import { AppLanguage, PlatformCommercialConfig, SaasFeatureFlag, SubscriptionPlanId, SuiteProductId } from '../types/domain';
import { getIstDateIso } from './istDate';

export interface AppVersionInfo {
  version: string;
  majorMinor: string;
  buildDate: string;
  buildId: string;
  shortTag: string;
  fullLabel: string;
  exportFooter: string;
}

function resolveVersion(): string {
  if (typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()) {
    return __APP_VERSION__.trim();
  }
  return packageJson.version || '0.0.0';
}

function resolveBuildDate(): string {
  if (typeof __APP_BUILD_DATE__ === 'string' && __APP_BUILD_DATE__.trim()) {
    return __APP_BUILD_DATE__.trim();
  }
  return getIstDateIso();
}

function resolveBuildId(buildDate: string): string {
  if (typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim()) {
    return __APP_BUILD_ID__.trim();
  }
  return `b${buildDate.replace(/-/g, '').slice(2)}`;
}

const rawVersion = resolveVersion();
const numericPart = rawVersion.split('-')[0] || rawVersion;
const parts = numericPart.split('.');
const majorMinor = parts.length >= 2 ? `v${parts[0]}.${parts[1]}` : `v${numericPart}`;
const resolvedDate = resolveBuildDate();
const resolvedId = resolveBuildId(resolvedDate);

export const APP_VERSION_INFO: AppVersionInfo = {
  version: rawVersion,
  majorMinor,
  buildDate: resolvedDate,
  buildId: resolvedId,
  shortTag: `${majorMinor} (${resolvedId})`,
  fullLabel: `v${rawVersion} • ${resolvedDate} • #${resolvedId}`,
  exportFooter: `DistributionFlow-ERP v${rawVersion} (${resolvedDate} • #${resolvedId})`
};

export function isVersionNewer(
  candidateVersion: string | undefined,
  currentVersion: string = APP_VERSION_INFO.version
): boolean {
  if (!candidateVersion || !candidateVersion.trim()) return false;
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const c = parse(candidateVersion);
  const cur = parse(currentVersion);
  const len = Math.max(c.length, cur.length, 3);
  for (let i = 0; i < len; i++) {
    const a = c[i] ?? 0;
    const b = cur[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

const WHATS_NEW_SEEN_KEY = 'distflow_whats_new_seen_version_v1';

export interface WhatsNewReleaseNotes {
  version: string;
  enabled: boolean;
  titleEn: string;
  titleHinglish: string;
  highlightsEn: string[];
  highlightsHinglish: string[];
}

export interface ReleaseHistoryEntry {
  major: number;
  tag: string;
  titleEn: string;
  titleHinglish: string;
  highlightsEn: string[];
  highlightsHinglish: string[];
}

export const RELEASE_NOTES_HISTORY: readonly ReleaseHistoryEntry[] = [
  {
    major: 95,
    tag: 'v95.0',
    titleEn: "What's New in v95.0 — Vendor Console Mobile Alignment: Zero Double Bottom Nav Overlap, Crisp Environment Banner, Collapsible KPIs & Labeled Billing Forms",
    titleHinglish: 'v95.0 में क्या नया है — वेंडर कंसोल मोबाइल सुधार: दोहरे बॉटम मेनू का ओवरलैप खत्म, साफ़ लाइव बैनर, खुलने-बंद होने वाले KPI और स्पष्ट फॉर्म लेबल',
    highlightsEn: [
      'Eliminated Double Bottom Navigation Overlap on Phones: customer bottom tabs (Home/Bill/Stock/Collect/More) now hide automatically inside Vendor Console while Vendor Quick Navigation (Home/Customers/Revenue/Support/Health) docks cleanly at the bottom edge with safe-area padding.',
      'Fixed Crushed Live Production Banner & Reclaimed ~580px of Mobile Height: stacked the environment banner vertically on narrow phones with a single-line non-wrapping badge and collapsible Info details, made the dark Executive KPI strip collapsible on phones (always open on tablets/laptops), compacted the Practice Mode bar, and hid the customer Feedback pill inside Vendor Console so Export CSV is never obscured.',
      'Beyond-Screenshot Mobile Ergonomics Across All Vendor Sub-Panels: added explicit bilingual labels to every SaaS subscription payment input, converted 3-column mobile grids (Tenants Radar, Revenue Ledger summary, Plan Discounts, GSTIN/State) to responsive 1-col -> 3-col stacks, and added scrollable viewport guards to support consent dialogs.'
    ],
    highlightsHinglish: [
      'बॉटम मेनू ओवरलैप पूरी तरह खत्म: वेंडर कंसोल में फ़ोन पर अब केवल एक साफ़ वेंडर बॉटम बार दिखता है और ग्राहक फ़ीडबैक बटन Export CSV को नहीं ढकता।',
      '~580px अधिक मोबाइल कार्यक्षेत्र: लाइव प्रोडक्शन बैनर व एक्ज़ीक्यूटिव KPI को मोबाइल पर कॉम्पैक्ट व खुलने-बंद होने वाला बनाया गया है।',
      'हर वेंडर स्क्रीन का मोबाइल सुधार: सब्सक्रिप्शन भुगतान फॉर्म में स्पष्ट लेबल जोड़े गए और 3-कॉलम ग्रिड व पॉपअप को मोबाइल के अनुकूल बनाया गया।'
    ]
  },
  {
    major: 94,
    tag: 'v94.0',
    titleEn: "What's New in v94.0 — Commercial Launch UX, Auto Chunk-Error Recovery, Movable Floating Buttons, Click-Outside Menus, Responsive Stock Allocation & Vendor-Controlled Updates",
    titleHinglish: 'v94.0 में क्या नया है — ऑटो अपडेट रिकवरी, चल सकने वाले फ्लोटिंग बटन, बाहर टैप पर मेनू बंद, स्टॉक आवंटन सुधार और वेंडर-नियंत्रित अपडेट बैनर',
    highlightsEn: [
      'Automatic Stale-Build Chunk Recovery: eliminates "Failed to fetch dynamically imported module" crashes after new deployments by clearing stale PWA caches and reloading cleanly once onto the exact same screen.',
      'Fixed Suite Home Purple Button & B2B Allocate Warehouse Stock: wired onSelectProduct in App.tsx so Suite Home cards open immediately, and added inline busy spinner, shortage breakdown & 1-tap Direct Catalog Stock allocation right inside each B2B order card.',
      'Movable Floating Buttons + Click-Outside Popovers + Phone Space Optimization: + New Bill and Feedback buttons can now be dragged anywhere on phone/tablet/laptop screens; Profile Card, System Status (fixed left-edge phone clipping), and Voice popover close automatically when tapping anywhere outside; compacted mobile All Screens drawer and widened workspace auto-fit.',
      'Vendor-Controlled "Update Available" Banner + Idle Preloading: Vendor Console now controls whether customers see the Update Available refresh prompt with custom bilingual messaging, while idle preloading accelerates Dashboard, Billing, and B2B Hub switching.'
    ],
    highlightsHinglish: [
      'ऑटोमैटिक चंक एरर रिकवरी: नए अपडेट के बाद पुराने कैश से होने वाला क्रैश अब अपने-आप ठीक होकर उसी स्क्रीन पर ताज़ा लोड होता है।',
      'Suite Home और गोदाम स्टॉक आवंटन सुधार: Suite Home कार्ड तुरंत खुलते हैं और B2B ऑर्डर कार्ड में ही स्टॉक की कमी का स्पष्ट संदेश व 1-टैप डायरेक्ट आवंटन विकल्प दिखता है।',
      'मूवेबल फ्लोटिंग बटन व क्लीन मोबाइल पॉपअप: नया बिल और फ़ीडबैक बटन स्क्रीन पर कहीं भी खिसकाए जा सकते हैं; प्रोफ़ाइल व सिस्टम स्टेटस कार्ड बाहर टैप करते ही बंद होते हैं।',
      'वेंडर-नियंत्रित अपडेट बैनर: वेंडर कंसोल से ग्राहकों को "नया अपडेट उपलब्ध है" बैनर चालू/बंद और कस्टम संदेश सेट किया जा सकता है।'
    ]
  },
  {
    major: 93,
    tag: 'v93.0',
    titleEn: "What's New in v93.0 — Full Integrated QA Audit Fixes, Live RetailFlow Cloud Sync & Data Isolation, Zero Native Prompts & Vendor Commercial Command Center",
    titleHinglish: 'v93.0 में क्या नया है — पूर्ण QA ऑडिट सुधार, लाइव RetailFlow क्लाउड सिंक व डेटा अलगाव, इन-ऐप मॉडल और वेंडर कॉमर्शियल कमांड सेंटर',
    highlightsEn: [
      'Fixed Critical Live Standalone RetailFlow Data & Sync Gaps: live shop owners now hydrate their own real Firestore masters (companySettings, products/catalog, batches/stock, branches), sync counter bills & day closes to cloud via onSyncRetailDoc, raise real Vendor activation tickets, and reactively track online/offline changes.',
      'Zero-Training Mobile & Multi-Device Polish: eliminated all 6 remaining native browser prompt popups with a clean bilingual InlineReasonModal, fixed the dead Reports/Help navigation callback on standalone RetailFlow, made the 5-button POS payment bar phone-friendly (grid-cols-3 sm:grid-cols-5), added auto-dismissing closeable toasts, and reclaimed ~65px phone footer height.',
      'Enhanced Vendor Console — Commercial Command Center: added live MRR, Projected ARR, ARPU, Trial-to-Paid Conversion %, Revenue At Risk, Cross-Sell Pipeline, Suite Mix, Spark Free-Tier Headroom, Control & Governance Posture, 1-tap WhatsApp Renewal/Conversion Action Queue (with UPI CTA), mobile horizontal section scrolling, and Executive MIS CSV export.'
    ],
    highlightsHinglish: [
      'लाइव RetailFlow डेटा व क्लाउड सिंक सुधार: असली दुकानदार अब अपने लाइव प्रोडक्ट, स्टॉक व सेटिंग्स देखते हैं और हर बिल सीधे क्लाउड में सिंक होता है।',
      'मोबाइल व बिना-प्रशिक्षण उपयोगिता: सभी 6 ब्राउज़र prompt हटाकर सुंदर द्विभाषी मॉडल जोड़े गए, फ़ोन पर भुगतान बटन और फुटर स्पेस सुधारा गया।',
      'वेंडर कॉमर्शियल कमांड सेंटर: लाइव MRR/ARR, ट्रायल रूपांतरण, जोखिम में आय, क्रॉस-सेल अवसर, 1-टैप WhatsApp रिन्यूअल और MIS CSV डाउनलोड जोड़ा गया।'
    ]
  },
  {
    major: 92,
    tag: 'v92.0',
    titleEn: "What's New in v92.0 — Mobile Phone Action-First UI: Collapsible Header Tools, Single-Row Menu Strip, Zero Duplicate Buttons & Bottom-Nav Safe Feedback",
    titleHinglish: 'v92.0 में क्या नया है — मोबाइल फ़ोन के लिए एक्शन-फ़र्स्ट UI: खुलने-बंद होने वाला टूल्स ड्रॉअर, 1-लाइन मेनू बार, डुप्लिकेट बटन हटाए गए और सुरक्षित फ़ीडबैक बटन',
    highlightsEn: [
      'Reclaimed ~440px of Vertical Action Space on Mobile Phones: collapsed the 4-row RetailFlow phone header into a single 48px row with a collapsible Tools drawer, compacted the Demo Mode bar into 1 row, and merged the 2-row mobile utility bar into a single Menu (13) + quick-pills row.',
      'Zero Duplicate Buttons & Zero Clipped Forms on Phones: removed duplicate Ready-for-Offline and Show-Me-How buttons from the standalone RetailFlow center bar and made the center title bar non-sticky on narrow phones so setup wizards, Counter POS, and Today summary scroll freely.',
      'Fixed Mobile Bottom Navigation Overlap on DistributionFlow: moved the floating Feedback pill safely above the mobile bottom navigation bar (fab-safe-bottom) so the Home tab is always 100% accessible.'
    ],
    highlightsHinglish: [
      'मोबाइल फ़ोन पर ~440px अधिक काम की जगह: 4-लाइन हेडर को 1 लाइन + खुलने-बंद होने वाले टूल्स ड्रॉअर में बदला, डेमो बार व मेनू बार को 1-1 लाइन में समेटा।',
      'डुप्लिकेट बटन और कटी हुई स्क्रीन खत्म: अब काउंटर POS व सेटअप विज़ार्ड पूरी मोबाइल स्क्रीन पर साफ़ दिखते हैं।',
      'मोबाइल बॉटम नेविगेशन सुधार: DistributionFlow में फ़ीडबैक बटन को होम टैब के ऊपर सुरक्षित स्थान पर शिफ्ट किया गया।'
    ]
  },
  {
    major: 91,
    tag: 'v91.0',
    titleEn: "What's New in v91.0 — RetailFlow Independent Menu/Main Scrolling, Refresh-Safe Screen Persistence & Smart Multi-Device Space Utilization",
    titleHinglish: 'v91.0 में क्या नया है — RetailFlow में मेनू और मुख्य स्क्रीन की अलग-अलग स्क्रॉलिंग, रीफ़्रेश पर उसी स्क्रीन पर वापसी और स्मार्ट स्पेस उपयोग',
    highlightsEn: [
      'True Independent Dual-Pane Scrolling: locked RetailFlow into an independent viewport split layout where scrolling the Left Menu never moves the Center Main Screen, and scrolling the Main Screen never shifts the Left Menu (with overscroll-behavior: contain to block scroll chaining and accidental pull-to-refresh).',
      'Refresh-Safe Screen Restoration: every refresh or accidental downward pull now returns directly to the exact RetailFlow screen, B2B sub-view, collapsed menu preference, and scroll position — plus fixed #retail, #b2bTrade, and #suiteHome URL hash restoration and demo session persistence.',
      'Smart Screen Space Utilization Across Phones, Tablets & Laptops: widened RetailFlow workspace up to 1,680px on tablets/laptops, added a 1-tap Collapse/Expand Left Menu rail (giving ~96% width for heavy data entry), compacted all 13 left utility cards so nearly twice as many fit per screen, and added collapsible B2B/Tools sections.'
    ],
    highlightsHinglish: [
      'मेनू और मुख्य स्क्रीन की अलग-अलग स्क्रॉलिंग: अब बायाँ मेनू और बीच की मुख्य स्क्रीन पूरी तरह स्वतंत्र रूप से स्क्रॉल होती हैं और गलती से नीचे खींचने पर पेज अचानक रीलोड नहीं होता।',
      'रीफ़्रेश पर उसी स्क्रीन पर वापसी: किसी भी रीफ़्रेश के बाद आप ठीक उसी RetailFlow स्क्रीन, B2B टैब और स्क्रॉल स्थान पर वापस आते हैं।',
      'फ़ोन, टैबलेट और लैपटॉप पर स्मार्ट स्पेस: 1-टैप में बायाँ मेनू छोटा/बड़ा करने की सुविधा, चौड़ा मुख्य कार्यक्षेत्र और कॉम्पैक्ट उपयोगिता कार्ड।'
    ]
  },
  {
    major: 90,
    tag: 'v90.0',
    titleEn: "What's New in v90.0 — Automatic GitHub Actions deploy.yml Updates Directly from Uploaded ZIP Packages",
    titleHinglish: 'v90.0 में क्या नया है — अपलोड किए गए ZIP पैकेज से deploy.yml वर्कफ़्लो का स्वचालित अपडेट',
    highlightsEn: [
      'Automatic deploy.yml Sync from ZIP: after a 1-time free GitHub Personal Access Token secret (WORKFLOW_SYNC_PAT), uploading any future phase ZIP automatically validates and updates .github/workflows/deploy.yml and immediately triggers a fresh run using the new workflow.',
      'Built-In YAML Safety Validator (scripts/validate-workflow-sync.mjs): blocks tabs, syntax truncation, or missing CI/security steps before touching .github/workflows/deploy.yml so a bad archive can never break deployments.',
      'Zero-Breakage Fallback: if WORKFLOW_SYNC_PAT is not set or expires, the pipeline warns clearly and still extracts, tests, and deploys all application files normally using GITHUB_TOKEN.'
    ],
    highlightsHinglish: [
      'ZIP से ऑटोमैटिक deploy.yml अपडेट: एक बार मुफ़्त WORKFLOW_SYNC_PAT सीक्रेट जोड़ने के बाद, भविष्य के किसी भी ZIP को अपलोड करने पर deploy.yml अपने-आप अपडेट होकर नई पाइपलाइन चलाएगा।',
      'YAML सुरक्षा जाँच: अपडेट से पहले सिंटैक्स व सभी सुरक्षा चरणों की पुष्टि होती है ताकि गलत फ़ाइल कभी डिप्लॉयमेंट न रोक सके।',
      'सुरक्षित फ़ॉलबैक: यदि सीक्रेट न हो तो भी ऐप कोड बिना रुके डिप्लॉय होता रहता है।'
    ]
  },
  {
    major: 89,
    tag: 'v89.0',
    titleEn: "What's New in v89.0 — RetailFlow Ergonomic Left-Panel Utility Cards & Focused Center Data-Entry Workspace (Mobile, Tablet & Desktop)",
    titleHinglish: 'v89.0 में क्या नया है — RetailFlow में बाएँ पैनल पर सभी उपयोगिता कार्ड और बीच में साफ़ बिलिंग व डेटा एंट्री स्क्रीन (मोबाइल, टैबलेट और डेस्कटॉप)',
    highlightsEn: [
      'Left-Aligned Scrollable Utility Rail on Tablets & Desktops: moved all 13 RetailFlow Shop Utility Cards, quick workspace tools, and B2B Marketplace shortcuts into a sticky, independently scrollable left panel with instant utility search filtering.',
      'Distraction-Free Center Action & Data Entry Area: replaced the tall multi-row top button cluster and bottom 13-card matrix with a slim single-row screen header so Counter POS, Today, Purchases, Stock, Day Close, and B2B Buy fill the center workspace immediately.',
      'Effortless Mobile Scrolling: compact quick-switch bar + collapsible All Utilities drawer keeps phone screens clean and automatically scrolls directly to the active data-entry screen when a utility is tapped.'
    ],
    highlightsHinglish: [
      'टैबलेट व डेस्कटॉप पर बाएँ पैनल में सभी 13 उपयोगिता कार्ड: अब बाएँ स्क्रॉल होने वाले पैनल में B2B मार्केटप्लेस, दैनिक काउंटर टूल्स और सभी 13 दुकान उपयोगिता कार्ड खोज बॉक्स के साथ एक जगह मिलते हैं।',
      'बीच में पूरा एक्शन व डेटा एंट्री एरिया: ऊपर के बड़े बटन क्लस्टर और नीचे के 13 कार्ड ग्रिड को हटाकर काउंटर POS, खरीद, स्टॉक व डे क्लोज़ को तुरंत बीच की मुख्य स्क्रीन पर लाया गया।',
      'मोबाइल पर आसान स्क्रॉलिंग: फ़ोन पर ऊपर छोटा क्विक बार और खुलने-बंद होने वाला सभी कार्ड पैनल दिया गया है।'
    ]
  },
  {
    major: 88,
    tag: 'v88.0',
    titleEn: "What's New in v88.0 — Live Permission Sync Fixes, Inline Cart Qty Stepper, Distributor Order Qty Revision → Retailer Approval, Retailer Groups, KYC Digital Repository & Books Approval Queue",
    titleHinglish: 'v88.0 में क्या नया है — लाइव परमिशन सिंक सुधार, कार्ट मात्रा कंट्रोल, डिस्ट्रीब्यूटर मात्रा संशोधन व रिटेलर मंज़ूरी, रिटेलर ग्रुप, KYC दस्तावेज़ संग्रह और बही-खाता मंज़ूरी',
    highlightsEn: [
      'Fixed Continuous DistributionFlow Error Banner & RetailFlow Catalogue Permission Error: gated optional module subscriptions (principal_claims, stock_adjustments, field force, reports) by active entitlements and split b2b_price_lists & b2b_schemes queries into zero-index public, private & group channels.',
      'RetailFlow Inline Cart Stepper & Distributor Qty Revision Workflow: Add-to-Cart immediately reveals - / editable count / + / delete controls; Distributors can edit incoming order quantities against live Overall Stock vs B2B+SFA Demand and send revised quantities to the Retailer for approval.',
      'Categorized Invites, Digital KYC Repository & Retailer Groups: filter invites by Pending / Accepted / Rejected / Lapsed, open compressed KYC & Catalogue previews in a New Browser Tab/Window while continuing work, create named Retailer Groups, and see Latest Catalogues first by default.',
      'Full Order Stage Visibility & Quick Books-of-Account Approval: both Distributor and Retailer track Accepted, Dispatched, Delivered, Payment Pending & Received Payment stages and post B2B invoices & payments to Books of Account with 1-tap approval.'
    ],
    highlightsHinglish: [
      'लाइव त्रुटि सुधार: DistributionFlow पर बार-बार दिखने वाला principal_claims बैनर और RetailFlow का कैटलॉग परमिशन सिंक एरर पूरी तरह ठीक किया गया।',
      'कार्ट मात्रा कंट्रोल व मात्रा संशोधन: Add to Cart पर तुरंत घटाएँ/बढ़ाएँ/बदलें बटन; डिस्ट्रीब्यूटर स्टॉक (B2B + SFA) देखकर मात्रा बदलकर रिटेलर को मंज़ूरी के लिए भेज सकता है।',
      'आमंत्रण श्रेणियाँ, डिजिटल KYC संग्रह और रिटेलर ग्रुप: लंबित/स्वीकृत/अस्वीकृत/समय-समाप्त आमंत्रण, नए टैब में KYC व कैटलॉग प्रीव्यू, और नाम वाले रिटेलर ग्रुप।',
      'ऑर्डर चरण और त्वरित बही-खाता मंज़ूरी: दोनों पक्ष हर ऑर्डर चरण देख सकते हैं और 1 टैप में बिल/भुगतान बही-खाते में पोस्ट कर सकते हैं।'
    ]
  },
  {
    major: 87,
    tag: 'v87.0',
    titleEn: "What's New in v87.0 — Durable Multi-Distributor Checkout Recovery, Complete Button Click-Through E2E, Cashier 4-Step Zero-Training Bar & Spark Delete/Storage Guardrails",
    titleHinglish: 'v87.0 में क्या नया है — सुरक्षित मल्टी-डिस्ट्रीब्यूटर चेकआउट रिकवरी, पूरा बटन ऑडिट, कैशियर 4-स्टेप आसान बार और मुफ़्त क्लाउड सीमा सुरक्षा',
    highlightsEn: [
      'Durable Multi-Distributor Checkout Batch: pre-generates & persists one batch reference plus deterministic distributor Order IDs before any cloud write. If Distributor A succeeds and Distributor B fails (even after app close/restart), retrying NEVER duplicates Distributor A and retries ONLY unresolved orders with a clear per-distributor status summary.',
      'Complete Button Audit & Playwright Click-Through E2E: verified zero no-op buttons across 1,000+ controls, added double-submit locking on B2B checkout, preserved user input on validation/PIN errors, and added automated Playwright click-through testing directly into CI.',
      'Zero-Training Cashier 4-Step Progress Bar: Scan/Search -> Add Items -> Payment -> Receipt clearly highlighted in English and natural Devanagari Hindi.',
      'Expanded Firebase Spark Free-Tier Monitoring & 186 Live Emulator Tests: tracks daily deletes & storage alongside reads/writes with 80%/95% advisories, plus 4 new live Emulator proofs for partial-failure retry, 18-step return/credit-note reconciliation, stock race safety, and locked-action server enforcement.'
    ],
    highlightsHinglish: [
      'सुरक्षित मल्टी-डिस्ट्रीब्यूटर चेकआउट रिकवरी: ऑर्डर भेजने से पहले हर डिस्ट्रीब्यूटर की पक्की ID सेव होती है। यदि पहला ऑर्डर सेव हो और दूसरा विफल हो (ऐप बंद होने पर भी), दोबारा प्रयास करने पर पहला ऑर्डर कभी डुप्लीकेट नहीं होगा।',
      'पूरा बटन ऑडिट व ऑटोमेटेड ब्राउज़र परीक्षण: 1,000+ बटनों की जाँच, डबल-क्लिक रोक, त्रुटि पर यूज़र का डेटा सुरक्षित और CI में लाइव क्लिक-थ्रू परीक्षण।',
      'कैशियर के लिए 4-स्टेप आसान बार: 1. स्कैन / खोजें → 2. आइटम जोड़ें → 3. भुगतान → 4. रसीद।',
      'मुफ़्त क्लाउड सुरक्षा व 186 लाइव सुरक्षा परीक्षण: रीड/राइट के साथ डिलीट व स्टोरेज पर 80%/95% चेतावनी।'
    ]
  },
  {
    major: 86,
    tag: 'v86.0',
    titleEn: "What's New in v86.0 — Live Marketplace Reliability, Zero-Stale Deletion Sync, Free-Tier Storage Guardrails, Zero-Training Usability & Vendor PAN/Cloud/Facility Billing",
    titleHinglish: 'v86.0 में क्या नया है — लाइव मार्केटप्लेस विश्वसनीयता, डिलीट सिंक सुधार, मुफ़्त क्लाउड सुरक्षा, आसान 5-बटन होम और वेंडर PAN/क्लाउड/सुविधा बिलिंग',
    highlightsEn: [
      'Fixed Multi-Query Subscription Deletion Sync & Visible Listener Errors: all 13 B2B cloud listeners now use per-query reconciliation (deleted or expired documents disappear everywhere immediately) and visible Offline / Connecting / Confirmed / Failed / Stale banners with IST last-synced timestamps.',
      'Free-Tier Marketplace Storage & Pagination: 3-pass photo compression (≤ 240 KB), binary PDF/Excel validation, duplicate upload blocking, safe 1.5 MB tablet cache, fast Blob downloads, optional document expiry, and incremental Load More pagination for 10,000+ SKUs & 500+ files.',
      'Zero-Training 5-Action Marketplace Home, Detailed Multi-Distributor Checkout & Natural Indian Business Hindi: prominent 5-button home strips for Distributors & Retailers, separated distributor totals/MOQ/delivery/obligations in one cart, and clear business Hindi labels.',
      'Vendor Console PAN/GSTIN Company Cap, Cloud Space & Hybrid Facility Billing: tracks company count per PAN/GSTIN, allocates per-tenant Cloud Storage (MB) & Daily Ops with Spark capacity estimates, and computes Plan + Additional Facility add-on billing with 18% GST.'
    ],
    highlightsHinglish: [
      'लाइव सिंक और डिलीट सुधार: सभी 13 B2B क्लाउड लिसनर अब डिलीट या समय-समाप्त फ़ाइलों को तुरंत हटाते हैं और ऑफ़लाइन/कनेक्टिंग/सिंक/त्रुटि व अंतिम सिंक समय साफ़ दिखाते हैं।',
      'मुफ़्त स्टोरेज सुरक्षा और पेजिनेशन: फ़ोटो अपने-आप ≤ 240 KB कंप्रेस होती हैं, PDF/Excel जाँच, डुप्लीकेट रोक और 10,000+ आइटम के लिए और देखें बटन।',
      'बिना ट्रेनिंग 5-बटन होम और सरल हिंदी: रिटेलर व डिस्ट्रीब्यूटर के लिए 5 बड़े मुख्य बटन, मल्टी-डिस्ट्रीब्यूटर कार्ट में अलग-अलग कुल राशि व भुगतान शर्तें, और सहज भारतीय व्यापार हिंदी।',
      'वेंडर कंसोल में PAN/GSTIN कंपनी सीमा, क्लाउड स्पेस और अतिरिक्त सुविधा बिलिंग: समान PAN/GSTIN पर कंपनी गिनती, क्लाउड स्टोरेज/ऑपरेशन्स कोटा और प्लान + अतिरिक्त सुविधाओं का GST बिल।'
    ]
  },
  {
    major: 85,
    tag: 'v85.0',
    titleEn: "What's New in v85.0 — Full-Scope Integrated B2B Marketplace for Distributors & Retailers (Pic/PDF/Excel Catalogues, Multi-Distributor Cart & Terms-Based Settlement)",
    titleHinglish: 'v85.0 में क्या नया है — डिस्ट्रीब्यूटर व रिटेलर के लिए पूर्ण B2B मार्केटप्लेस (फोटो/PDF/Excel कैटलॉग, मल्टी-डिस्ट्रीब्यूटर कार्ट व भुगतान शर्तें)',
    highlightsEn: [
      'Separate B2B Marketplace Card for Both Distributor & Retailer: handles all commercial actions end-to-end — Connections, KYC & History, Pic/PDF/Excel Catalogue & Price/Scheme Library, Add/Delete Products, Multi-Distributor Ordering, Approvals, Challan/GST Invoice PDFs, Delivery POD & Terms-Based Payment Settlement.',
      'Pic, PDF & Excel Upload with Date/Time Stamps: Distributors can upload, add or delete Product Catalogues, Price Lists & Trade Schemes as Photos (auto-compressed free for Firebase Spark), PDFs or Excel (.xlsx/.xls/.csv) files — visible live to connected Retailers with exact IST date & time stamps, inline preview & 1-tap download.',
      'True Multi-Distributor Simultaneous Cart & Multi-Retailer Order Desk: Retailers can pick & choose same or different products from multiple connected Distributors in one cart and place orders simultaneously; Distributors manage concurrent orders across all Retailers with per-retailer payment terms & due dates.'
    ],
    highlightsHinglish: [
      'डिस्ट्रीब्यूटर व रिटेलर दोनों के लिए अलग B2B मार्केटप्लेस कार्ड: आमंत्रण, KYC, इतिहास, फोटो/PDF/Excel कैटलॉग, प्रोडक्ट जोड़ना/हटाना, मल्टी-डिस्ट्रीब्यूटर ऑर्डर, मंज़ूरी, चालान/GST बिल, डिलीवरी व भुगतान शर्तों के अनुसार वसूली।',
      'फोटो, PDF व Excel अपलोड (तारीख़ और समय के साथ): डिस्ट्रीब्यूटर प्रोडक्ट कैटलॉग, प्राइस लिस्ट व स्कीम को फोटो, PDF या Excel रूप में अपलोड या डिलीट कर सकते हैं — जुड़े हुए रिटेलर को तुरंत IST तारीख़-समय के साथ दिखता है।',
      'मल्टी-डिस्ट्रीब्यूटर कार्ट व मल्टी-रिटेलर ऑर्डर डेस्क: रिटेलर एक ही समय में अलग-अलग डिस्ट्रीब्यूटर से एक ही या अलग प्रोडक्ट चुनकर ऑर्डर भेज सकते हैं, और डिस्ट्रीब्यूटर सभी रिटेलर के ऑर्डर व भुगतान शर्तों के अनुसार प्रबंधित कर सकते हैं।'
    ]
  },
  {
    major: 84,
    tag: 'v84.0',
    titleEn: "What's New in v84.0 — Atomic Firestore Transaction Fix, Full-Screen Responsive Auto-Alignment & Dedicated Left-Panel B2B Trade Hub for Distributors & Retailers",
    titleHinglish: 'v84.0 में क्या नया है — एटॉमिक ट्रांज़ैक्शन सुधार, सभी स्क्रीन पर सही ऑटो-अलाइनमेंट और डिस्ट्रीब्यूटर व रिटेलर दोनों के लिए अलग लेफ़्ट-पैनल B2B कार्ड',
    highlightsEn: [
      'Fixed Firestore Read-Before-Write Transactions Across All B2B Mutations: refactored connection approval, multi-SKU stock allocation + backorders, payment settlements, and claim credit-note transactions to execute every tx.get() strictly before any tx.set(), backed by a permanent CI check and 172 live Emulator tests.',
      'Universal Auto-Alignment & Full Unclipped Error Messages: fixed right-edge clipping on portrait tablets (Lenovo Tab P12), removed single-line truncation on cloud sync/error banners so full messages wrap cleanly, and enabled safe scrolling without hiding buttons.',
      'Separate Left-Panel B2B Trade Network Card for Both Distributor & Retailer + Historical Requests & Commercial Actions Ledger: dedicated left-panel B2B hub card gives 1-tap access to Connections & KYC, Historical Sent/Received Requests (filterable by status), Live Commercial Audit Trail, Catalogue/Prices/Schemes, Orders/Dispatch, Invoices/Payments/Recon, and Claims.'
    ],
    highlightsHinglish: [
      'Firestore एटॉमिक ट्रांज़ैक्शन त्रुटि पूरी तरह ठीक: कनेक्शन मंज़ूरी, स्टॉक आवंटन, भुगतान और क्लेम क्रेडिट नोट में अब सभी रीड्स पहले और राइट्स बाद में होते हैं, साथ ही स्थायी CI जाँच और 172 लाइव एमुलेटर टेस्ट।',
      'हर स्क्रीन पर सही ऑटो-अलाइनमेंट: पोर्ट्रेट टैबलेट व मोबाइल पर दायीं ओर कटने की समस्या और संदेश कटने की समस्या हटाई गई — अब सभी बैनर व बटन साफ़-सुथरे दिखते हैं।',
      'डिस्ट्रीब्यूटर और रिटेलर दोनों के लिए अलग लेफ़्ट-पैनल B2B कार्ड: एक ही जगह पर सभी पुराने व नए आमंत्रणों का इतिहास, कमर्शियल एक्शन लॉग, KYC दस्तावेज़, कैटलॉग, ऑर्डर, बिल, भुगतान और क्लेम।'
    ]
  },
  {
    major: 83,
    tag: 'v83.0',
    titleEn: "What's New in v83.0 — Zero-Masters B2B Invites, Commercial KYC & Document Onboarding, Two-Way Invite Inbox & Deep-Link Auto-Prefill",
    titleHinglish: 'v83.0 में क्या नया है — बिना मास्टर बनाए B2B आमंत्रण, कमर्शियल KYC व दस्तावेज़ अपलोड, दो-तरफ़ा इनवाइट इनबॉक्स और ऑटो-फ़िल लिंक',
    highlightsEn: [
      'Invite Retailers Without Creating Masters First: the Distributor Trade Portal — B2B Retailer Network bar is now always accessible inside B2B Orders even when a new distributor has 0 Retailers or 0 Product SKUs, and approving a retailer connection automatically registers them in Masters.',
      'Complete Commercial KYC & Document Registration: invited retailers (and distributors) submit verified Firm Name, Constitution, Owner Name, Mobile, Email, 10-char PAN + PAN Card photo, GSTIN + GST Certificate, Billing/Delivery Address, Bank Account + IFSC + Cancelled Cheque, Shop/FSSAI/Drug Licence & any additional custom documents — compressed automatically for 100% free Firebase Spark storage.',
      'Two-Way Incoming Invites Inbox & ?b2bInvite Deep-Link Auto-Prefill: Distributors see invites sent by any Retailer (and Retailers see invites sent by any Distributor) with 1-tap Accept (KYC) or Decline; clicking a shared WhatsApp invite link auto-opens and pre-fills the Invite Code & Security Token, and the Copy button now includes the full URL.'
    ],
    highlightsHinglish: [
      'बिना रिटेलर बनाए तुरंत आमंत्रण भेजें: अब नए डिस्ट्रीब्यूटर को पहले मास्टर्स में रिटेलर या आइटम जोड़ने की ज़रूरत नहीं — B2B ऑर्डर स्क्रीन पर सीधे रिटेलर नेटवर्क खुलता है और कनेक्शन मंज़ूर करते ही रिटेलर अपने-आप मास्टर्स में पंजीकृत हो जाता है।',
      'संपूर्ण कमर्शियल KYC व दस्तावेज़ अपलोड: आमंत्रित रिटेलर (या डिस्ट्रीब्यूटर) फ़र्म का नाम, मालिक का नाम, मोबाइल, ईमेल, PAN नंबर व फोटो, GSTIN व सर्टिफ़िकेट, पूरा पता, बैंक खाता, IFSC, कैंसल्ड चेक और अन्य दस्तावेज़ सीधे ऐप से अपलोड कर सकते हैं।',
      'दो-तरफ़ा इनवाइट इनबॉक्स और ऑटो-फ़िल लिंक: डिस्ट्रीब्यूटर किसी भी रिटेलर से आए आमंत्रण सीधे देखकर स्वीकार या अस्वीकार कर सकते हैं (और रिटेलर डिस्ट्रीब्यूटर से आए आमंत्रण)। WhatsApp लिंक खोलते ही कोड व टोकन अपने-आप भर जाते हैं।'
    ]
  },
  {
    major: 82,
    tag: 'v82.0',
    titleEn: "What's New in v82.0 — Final Reliability, Transaction Integrity & Commercial Pilot Verification",
    titleHinglish: 'v82.0 में क्या नया है — अंतिम विश्वसनीयता, लेन-देन सुरक्षा और कमर्शियल पायलट सत्यापन',
    highlightsEn: [
      'One Centralised Cloud-Write Mechanism & CI Static Guard: removed every remaining fire-and-forget LIVE write across all 6 B2B panels; every LIVE mutation now awaits Firebase confirmation, preserves unsaved inputs on failure, supports safe idempotent retry, and is enforced by an automated CI gate (scripts/audit-b2b-cloud-writes.mjs).',
      'Explicit DUPLICATE_ALREADY_PROCESSED & Atomic Financial Audit Logs: atomic Firestore transactions now post append-only b2b_audit_logs for invoices, payments, and credit notes, never silently overwrite posted financial records, and distinguish duplicates from fresh postings.',
      '10 New Simultaneous-User Emulator Concurrency Tests (165 Total), Real App Performance Suite & Fixed Demo Video Publishing: true Promise.allSettled multi-user Firestore tests, actual engine 10,500+ SKU benchmarks, fixed demo-videos.yml publishing to public/demo-videos/, and explicit Firestore rules status in deployment reports.'
    ],
    highlightsHinglish: [
      'एक केंद्रीय क्लाउड-राइट व्यवस्था और CI जाँच: सभी 6 B2B पैनलों से बचे हुए बैकग्राउंड राइट हटाए गए; हर लाइव कार्य अब Firebase पुष्टि के बाद ही सफल दिखता है, त्रुटि पर आपका भरा डेटा सुरक्षित रहता है और सुरक्षित रीट्राई मिलता है।',
      'स्पष्ट डुप्लिकेट पहचान और एटॉमिक ऑडिट लॉग: इनवॉइस, भुगतान और क्रेडिट नोट अब एक ही एटॉमिक ट्रांज़ैक्शन में ऑडिट लॉग दर्ज करते हैं और पुराने वित्तीय रिकॉर्ड को कभी ओवरराइट नहीं करते।',
      '10 नए एकसाथ-यूज़र एमुलेटर कंकरेंसी टेस्ट (कुल 165), असली इंजन पर 10,500+ आइटम स्पीड टेस्ट और सुधारा गया डेमो-वीडियो पब्लिशिंग पाइपलाइन।'
    ]
  },
  {
    major: 81,
    tag: 'v81.0',
    titleEn: "What's New in v81.0 — Commercial Launch Hardening: True Shared B2B Cloud Persistence, Concurrency Locks, 6-Role Home Screens & Clean Hindi",
    titleHinglish: 'v81.0 में क्या नया है — कमर्शियल लॉन्च सुदृढ़ीकरण: रियल क्लाउड B2B सिंक, कंकरेंसी सुरक्षा, 6-रोल होम स्क्रीन और शुद्ध सरल हिंदी',
    highlightsEn: [
      'True Shared B2B Cloud Persistence & Zero Silent Fallback: LIVE B2B invitations, connections, catalogues, price lists, schemes, orders, invoices, payments, claims & credit notes now require confirmed Firebase Firestore writes and atomic transactions before showing success, with clear Saved / Pending / Failed / Synchronised status banners.',
      'Concurrency, Optimistic Locking & Hardened Firebase Rules: added record version checks, atomic stock allocation preventing negative/over-allocated inventory under 2/5/10 simultaneous users, invitation enumeration & server-time expiry blocks, and 155 live Firestore Emulator security tests.',
      'Clean Hindi/Hinglish, 6-Role Home Screens & Honest Demo Player: eliminated all 90 placeholder Hindi entries and awkward translations across the UI dictionary, added dedicated 6-role action screens (Distributor Owner, Salesperson, Warehouse, Retailer Owner, Cashier, Manager), and added honest MP4 vs Storyboard labels plus 10,000+ SKU performance benchmarks.'
    ],
    highlightsHinglish: [
      'असली साझा B2B क्लाउड सिंक: लाइव B2B आमंत्रण, कनेक्शन, कैटलॉग, प्राइस लिस्ट, स्कीम, ऑर्डर, इनवॉइस, भुगतान, क्लेम और क्रेडिट नोट अब Firebase Firestore में पुष्टि होने के बाद ही सफल दिखते हैं — सेव्ड, पेंडिंग, विफल और सिंक स्टेटस बैनर सहित।',
      'कंकरेंसी व सख्त सुरक्षा नियम: वर्ज़न-आधारित लॉकिंग और एटॉमिक स्टॉक आवंटन (2/5/10 एकसाथ यूज़र्स के साथ जाँचा गया), आमंत्रण सूची सुरक्षा व सर्वर एक्सपायरी जाँच और 155 लाइव Firestore सुरक्षा टेस्ट।',
      'शुद्ध हिंदी/हिंग्लिश, 6-रोल होम स्क्रीन व स्पष्ट डेमो प्लेयर: सभी 90 अधूरे प्लेसहोल्डर अनुवाद हटाकर सरल भारतीय व्यापारिक हिंदी जोड़ी गई, सभी 6 रोल के लिए अलग होम स्क्रीन बनाई गई और डेमो प्लेयर में स्पष्ट स्टोरीबोर्ड लेबल व 10,000+ आइटम स्पीड बेंचमार्क जोड़े गए।'
    ]
  },
  {
    major: 80,
    tag: 'v80.0',
    titleEn: "What's New in v80.0 — Unified B2B Commerce Ecosystem Final Release (Phase H): 32 E2E Scenarios, 147 Live Security Tests & Final Acceptance Pack",
    titleHinglish: 'v80.0 में क्या नया है — एकीकृत B2B कॉमर्स अंतिम रिलीज़ (फेज़ H): 32 E2E टेस्ट, 147 लाइव सुरक्षा टेस्ट और फाइनल स्वीकृति पैक',
    highlightsEn: [
      'Complete 32-Scenario Executable B2B End-to-End Test Suite: verifies invitations, multi-distributor connections, catalogues, price lists, schemes, Price Protection, partial fulfilment/backorders, GST invoicing, balanced double-entry accounting, partial payments, digital claims, smart consolidation, reconciliation, offline safety, concurrency & backup/restore.',
      'Expanded 147 Live Firebase Firestore Emulator Security Tests: enforces strict cross-tenant isolation, idempotency (!exists), dataMode == LIVE, and instant access revocation on suspended connections across all B2B collections.',
      'Final Unified Documentation & Acceptance Reports: updated README.md, LENOVO_TAB_P12_HANDBOOK.md, B2B_COMMERCE_FINAL_ACCEPTANCE_REPORT_V80.md & downloadable Excel acceptance workbook with honest PASS / FAIL / NOT TESTED classification and 100% free-tier verification.'
    ],
    highlightsHinglish: [
      'संपूर्ण 32-चरणीय B2B एंड-टू-एंड टेस्ट सूट: आमंत्रण, मल्टी-डिस्ट्रीब्यूटर कनेक्शन, कैटलॉग, प्राइस लिस्ट, स्कीम, प्राइस प्रोटेक्शन, आंशिक पूर्ति व बैकऑर्डर, GST इनवॉइस, संतुलित डबल-एंट्री अकाउंटिंग, आंशिक भुगतान, डिजिटल क्लेम, कंसोलिडेशन, मिलान, ऑफ़लाइन सुरक्षा और बैकअप/रिस्टोर की संपूर्ण जाँच।',
      '147 लाइव Firebase Firestore सुरक्षा टेस्ट: सभी B2B कलेक्शन पर सख्त टेनेंट अलगाव, डुप्लिकेट रोक, केवल LIVE डेटा अनुमति और निलंबित कनेक्शन पर तत्काल रोक।',
      'अंतिम डॉक्यूमेंटेशन और स्वीकृति रिपोर्ट: अपडेटेड README.md, LENOVO_TAB_P12_HANDBOOK.md, फाइनल स्वीकृति रिपोर्ट (Markdown व Excel) और 100% मुफ़्त-टियर सत्यापन।'
    ]
  },
  {
    major: 79,
    tag: 'v79.0',
    titleEn: "What's New in v79.0 — Unified B2B Commerce (Phase G): Isolated 3-Distributor × 5-Retailer × 108-Product Demo Network & 16-Step Guided Demo",
    titleHinglish: 'v79.0 में क्या नया है — एकीकृत B2B कॉमर्स (फेज़ G): 3-डिस्ट्रीब्यूटर × 5-रिटेलर × 108-प्रोडक्ट डेमो नेटवर्क और 16-चरणीय गाइडेड डेमो',
    highlightsEn: [
      'Complete Isolated B2B Demo Network: 3 fictional Indian distributors (6 warehouses), 5 fictional kirana/supermarket retailers, 108 realistic Indian retail products across 9 categories & 5 GST slabs (0%/5%/12%/18%/28%), separate distributor price lists, and retailer-specific schemes.',
      'Real-Engine 16-Step Guided Commerce Demo & Live Transaction Generator: executes actual invitation, acceptance, catalogue, price list, scheme, comparison, ordering, approval, allocation, dispatch, delivery, GST invoicing, accounting, payments, claims & reconciliation workflows.',
      'Full Demo Controls & Downloads: 1-tap Import Demo Data, CSV & JSON dataset downloads, Reset Demo Environment with 1-tap Undo, and downloadable Demo Test Reports — strictly isolated from LIVE business records with zero real money.'
    ],
    highlightsHinglish: [
      'संपूर्ण पृथक B2B डेमो नेटवर्क: 3 काल्पनिक भारतीय डिस्ट्रीब्यूटर (6 गोदाम), 5 किराना/सुपरमार्केट रिटेलर, 9 श्रेणियों व 5 GST दरों (0%/5%/12%/18%/28%) के 108 असली जैसे प्रोडक्ट, अलग प्राइस लिस्ट व रिटेलर-वार स्कीम।',
      'असली इंजन पर 16-चरणीय गाइडेड कॉमर्स डेमो: आमंत्रण, स्वीकृति, कैटलॉग, प्राइस लिस्ट, स्कीम, तुलना, ऑर्डर, मंज़ूरी, स्टॉक आवंटन, डिस्पैच, डिलीवरी, GST इनवॉइस, अकाउंटिंग, भुगतान, क्लेम और मिलान की वास्तविक जाँच।',
      'संपूर्ण डेमो नियंत्रण व डाउनलोड: 1-टैप डेमो डेटा इम्पोर्ट, CSV व JSON डाउनलोड, 1-टैप Undo के साथ डेमो रीसेट और डाउनलोड योग्य डेमो टेस्ट रिपोर्ट — असली लाइव डेटा से पूरी तरह अलग।'
    ]
  },
  {
    major: 78,
    tag: 'v78.0',
    titleEn: "What's New in v78.0 — Unified B2B Commerce (Phase F): Smart Order Consolidation, Digital Claims & Explainable B2B Intelligence",
    titleHinglish: 'v78.0 में क्या नया है — एकीकृत B2B कॉमर्स (फेज़ F): स्मार्ट ऑर्डर कंसोलिडेशन, डिजिटल क्लेम और B2B सुझाव व अलर्ट',
    highlightsEn: [
      'Smart Order Consolidation: groups retailer orders by delivery route & warehouse into optimized dispatch batches with split/combine controls while strictly preserving each retailer’s individual invoice & ledger.',
      'Digital Claims & Dispute Management: retailers raise claims for Damaged, Expired, Short Delivery, Wrong Item, Missing Scheme, or Invoice Discrepancy with photos & supporting documents; distributor approval auto-generates Credit Notes (with balanced reversing journals) or Replacement orders.',
      'Explainable & Overridable B2B Business Intelligence: reorder suggestions, low-stock alerts, scheme expiry & new-launch notifications, price-change alerts, best-distributor selector, overdue/credit-limit warnings & failed sync alerts, backed by 4 new live Firestore security tests (#140-#143).'
    ],
    highlightsHinglish: [
      'स्मार्ट ऑर्डर कंसोलिडेशन: एक ही रूट और गोदाम के रिटेलर ऑर्डर को एक डिस्पैच बैच में जोड़ता है (बांटने/मिलाने की सुविधा सहित), जबकि हर रिटेलर का अलग इनवॉइस और बही-खाता सुरक्षित रहता है।',
      'डिजिटल क्लेम व विवाद प्रबंधन: रिटेलर टूट-फूट, एक्सपायरी, कम माल, गलत आइटम, छूटी स्कीम या बिल अंतर का फ़ोटो सहित क्लेम डाल सकते हैं; डिस्ट्रीब्यूटर की मंज़ूरी पर स्वतः क्रेडिट नोट (संतुलित जर्नल सहित) या रिप्लेसमेंट बनता है।',
      'स्पष्ट B2B बिज़नेस सुझाव व अलर्ट: रिऑर्डर मात्रा सुझाव, कम स्टॉक, स्कीम समाप्ति व नए लॉन्च अलर्ट, दाम बदलाव सूचना, श्रेष्ठ डिस्ट्रीब्यूटर चयन, ओवरड्यू/क्रेडिट सीमा चेतावनी और 4 नए Firestore सुरक्षा टेस्ट (#140-#143)।'
    ]
  },
  {
    major: 77,
    tag: 'v77.0',
    titleEn: "What's New in v77.0 — Unified B2B Commerce (Phase E): Linked GST Invoicing, Verified GRN Stock, Double-Entry Accounting & Payment Reconciliation",
    titleHinglish: 'v77.0 में क्या नया है — एकीकृत B2B कॉमर्स (फेज़ E): लिंक GST इनवॉइस, GRN स्टॉक, डबल-एंट्री अकाउंटिंग और भुगतान मिलान',
    highlightsEn: [
      'Automatic Linked GST Sales & Purchase Invoicing: generates idempotent Distributor Sales Invoices & Retailer Purchase Invoices sharing one transactionRef with multi-rate CGST/SGST or IGST breakup, GSTIN validation, configurable TCS/TDS rules, and E-Invoice / E-Way Bill readiness.',
      'Verified GRN Stock & Balanced Double-Entry Accounting: blocks silent accounting on rejected or unconfirmed orders, posts Distributor outward & Retailer verified inward stock movements (preserving free goods & damage/shortage tracking), and balances both ledgers automatically.',
      'Partial Payments, Dual-Party Ledgers & Shared Reconciliation: supports Cash/UPI/Bank/Cheque partial payments (Invoiced -> Partially Paid -> Paid -> Closed), highlights any quantity, tax or payment mismatch automatically, and adds 4 live Firestore security tests (#136-#139).'
    ],
    highlightsHinglish: [
      'स्वचालित लिंक GST बिक्री व खरीद इनवॉइस: एक ही transactionRef से डिस्ट्रीब्यूटर बिक्री बिल और रिटेलर खरीद बिल बनते हैं — बहु-दर CGST/SGST या IGST, GSTIN जाँच, कॉन्फ़िगरेबल TCS/TDS और E-Invoice/E-Way तैयारी सहित।',
      'सत्यापित GRN स्टॉक और संतुलित डबल-एंट्री अकाउंटिंग: रद्द या अपुष्ट ऑर्डर पर कोई अकाउंटिंग नहीं होती, माल प्राप्ति पर स्टॉक अपडेट होता है और दोनों पक्षों के बही-खाते स्वतः संतुलित रहते हैं।',
      'आंशिक भुगतान और साझा मिलान: कैश/UPI/बैंक/चेक से आंशिक भुगतान (Invoiced -> Partially Paid -> Paid -> Closed), अंतर की स्वतः पहचान और 4 नए Firestore सुरक्षा टेस्ट (#136-#139)।'
    ]
  },
  {
    major: 76,
    tag: 'v76.0',
    titleEn: "What's New in v76.0 — Unified B2B Commerce (Phase D): Ordering, Price Protection, Multi-Warehouse Allocation, Partial Fulfilment & Dispatch",
    titleHinglish: 'v76.0 में क्या नया है — एकीकृत B2B कॉमर्स (फेज़ D): ऑर्डरिंग, प्राइस प्रोटेक्शन, मल्टी-गोदाम आवंटन, आंशिक पूर्ति और डिस्पैच',
    highlightsEn: [
      'RetailFlow B2B Cart, 1-Tap Repeat Order & Delivery POD: add items from connected distributors with automatic MOQ/multiple/credit-limit checks, view pre-confirmation price change alerts on 1-tap Repeat Orders, track live order stages, and confirm verified goods delivery.',
      'Distributor Incoming Orders Dashboard & Price Protection Lock: large Approve, Bulk Approve, Propose Modification, and Reject buttons; accepted orders lock agreed prices & scheme snapshots so later price-list edits never silently alter accepted orders.',
      'Multi-Warehouse Allocation, Partial Fulfilment, Backorders & Dispatch: allocate stock across warehouses, auto-generate linked backorders on shortages, record challan/vehicle dispatch, and enforce strict Firestore security rules on /b2b_orders.'
    ],
    highlightsHinglish: [
      'RetailFlow B2B कार्ट, 1-टैप रिपीट ऑर्डर व डिलीवरी पुष्टि: जुड़े डिस्ट्रीब्यूटर के आइटम MOQ व क्रेडिट सीमा जाँच के साथ कार्ट में जोड़ें, रिपीट ऑर्डर से पहले दाम बदलाव की सूचना देखें, लाइव स्टेटस ट्रैक करें और माल प्राप्ति की पुष्टि करें।',
      'डिस्ट्रीब्यूटर इनकमिंग ऑर्डर डैशबोर्ड व प्राइस प्रोटेक्शन लॉक: बड़े मंज़ूरी, बल्क मंज़ूरी, संशोधन सुझाव और अस्वीकार बटन; मंज़ूर ऑर्डर का दाम व स्कीम लॉक हो जाता है ताकि बाद के रेट बदलाव से उस पर असर न पड़े।',
      'मल्टी-गोदाम स्टॉक आवंटन, आंशिक पूर्ति, बैकऑर्डर और डिस्पैच: कई गोदामों से स्टॉक बाँटें, कम स्टॉक पर स्वतः बैकऑर्डर बनाएँ, चालान/गाड़ी सहित डिस्पैच दर्ज करें और /b2b_orders पर सख्त Firestore सुरक्षा लागू करें।'
    ]
  },
  {
    major: 75,
    tag: 'v75.0',
    titleEn: "What's New in v75.0 — Unified B2B Commerce (Phase C): Catalogues, Price Lists, Schemes, Profitability Calculator & Retailer Discovery",
    titleHinglish: 'v75.0 में क्या नया है — एकीकृत B2B कॉमर्स (फेज़ C): कैटलॉग, प्राइस लिस्ट, स्कीम कैलकुलेटर और रिटेलर प्रोडक्ट खोज',
    highlightsEn: [
      'Distributor Trade Portal Catalogue, Price Lists & Schemes: Excel/CSV catalogue upload, product photos, barcodes, MRP, HSN, GST, MOQ/pack sizes/order multiples, stock availability & replenishment dates, new launches, discontinued flags, versioned general & retailer-specific price lists, and BOGO / Free-Qty / Volume-Slab schemes.',
      'Interactive Scheme Profitability Calculator: computes exact Buy-X-Get-Y-Free effective per-unit cost, CGST/SGST/IGST treatment without distorting free-goods accounting, retailer savings & margin at MRP, and distributor gross margin impact.',
      'RetailFlow "Buy from Distributor" Discovery & Price Comparison: browse connected distributors, search by product/brand/category/barcode, compare effective prices across distributors with Best Price badges, and enforce strict Firestore security isolation on catalogues, retailer price lists & schemes.'
    ],
    highlightsHinglish: [
      'डिस्ट्रीब्यूटर ट्रेड पोर्टल कैटलॉग, प्राइस लिस्ट व स्कीम: CSV कैटलॉग अपलोड, प्रोडक्ट फ़ोटो, बारकोड, MRP, HSN, GST, MOQ/पैक साइज़, स्टॉक व रिप्लेनिशमेंट तिथि, नए लॉन्च, वर्ज़न इतिहास वाली सामान्य व रिटेलर-वार प्राइस लिस्ट और BOGO/फ्री-मात्रा/स्लैब स्कीम।',
      'स्कीम मुनाफ़ा कैलकुलेटर: Buy 10 Get 1 Free जैसी स्कीम में प्रति-यूनिट असली खरीद लागत, सही GST गणना, रिटेलर की बचत व मार्जिन और डिस्ट्रीब्यूटर के ग्रॉस मार्जिन का सटीक हिसाब।',
      'RetailFlow में "डिस्ट्रीब्यूटर से खरीदें" खोज व तुलना: जुड़े हुए डिस्ट्रीब्यूटर के प्रोडक्ट खोजें, ब्रांड/श्रेणी से फ़िल्टर करें, कई डिस्ट्रीब्यूटर के दाम व स्कीम की तुलना करें और Firestore नियमों से गोपनीय प्राइस लिस्ट सुरक्षित रखें।'
    ]
  },
  {
    major: 74,
    tag: 'v74.0',
    titleEn: "What's New in v74.0 — Unified B2B Commerce Ecosystem (Phase A & B): Architecture Assessment, Shared Commerce Layer & Two-Way Connections",
    titleHinglish: 'v74.0 में क्या नया है — एकीकृत B2B कॉमर्स नेटवर्क (फेज़ A व B): आर्किटेक्चर, साझा कॉमर्स लेयर और टू-वे बिज़नेस कनेक्शन',
    highlightsEn: [
      'Phase A Complete Architecture & Compatibility Assessment: full inspection of DistributionFlow-ERP and RetailFlow, shared B2B transaction data model, backward-compatibility plan, and zero-cost Firebase Spark quota design.',
      'Phase B Shared Commerce Layer & Two-Way Invitations: distributors and retailers can invite each other via secure expiring codes, QR codes, or WhatsApp links with mandatory two-party approval before commercial data is shared.',
      'Strict Multi-Tenant Isolation & Relationship Governance: supports multiple distributors per retailer and multiple retailers per distributor, retailer-specific credit limits, price lists & delivery territories, safe suspend/terminate confirmations, and 4 new live Firestore Emulator security tests.'
    ],
    highlightsHinglish: [
      'फेज़ A संपूर्ण आर्किटेक्चर व संगतता योजना: DistributionFlow-ERP और RetailFlow की पूरी जाँच, साझा B2B डेटा मॉडल, बिना डेटा बदलाव के बैकवर्ड संगतता और मुफ़्त Firebase Spark कोटा योजना।',
      'फेज़ B साझा कॉमर्स लेयर और टू-वे आमंत्रण: डिस्ट्रीब्यूटर व रिटेलर सुरक्षित कोड, QR कोड या WhatsApp लिंक से एक-दूसरे को जोड़ सकते हैं और दोनों पक्षों की मंज़ूरी के बाद ही बिज़नेस कनेक्शन सक्रिय होता है।',
      'सख्त टेनेंट अलगाव और कनेक्शन प्रबंधन: एक रिटेलर कई डिस्ट्रीब्यूटर से और एक डिस्ट्रीब्यूटर कई रिटेलर से जुड़ सकता है — रिटेलर-वार क्रेडिट लिमिट, प्राइस लिस्ट, डिलीवरी रूट, सुरक्षित निलंबन पुष्टि और 4 नए Firestore सुरक्षा टेस्ट सहित।'
    ]
  },
  {
    major: 73,
    tag: 'v73.0',
    titleEn: "What's New in v73.0 — Final Usability Polish, Safe Confirmations, Shopkeeper Error Messages & Unified Lenovo Tab P12 Handbook",
    titleHinglish: 'v73.0 में क्या नया है — आसान उपयोगिता सुधार, सुरक्षित पुष्टि बॉक्स, सरल हिंदी/English एरर और संपूर्ण टैबलेट हैंडबुक',
    highlightsEn: [
      'Tablet-First Usability & Safe Confirmations: upgraded cart/header touch targets to 44px+, fixed Android Chrome auto-zoom on setup inputs, replaced browser popups with inline safe confirmations across Logout, Team Suspend, Stock Audit & Customer Data Erase, and added 1-tap Undo for Demo Reset.',
      'Clearer Demo vs Live Clarity & Shopkeeper Errors: fixed RetailFlow Demo header dot to show DEMO_LOCAL instead of CLOUD_LIVE, made Demo banners bilingual, and added 6 plain-language Hindi/English errors (over-return, void after return, credit limit, locked Day Close, split mismatch, cross-site till).',
      'Unified Master Documentation & Zero Contradictions: rewrote README.md to match the actual release, added LENOVO_TAB_P12_HANDBOOK.md (Setup, Daily Use, Demo vs Live, Backup & Rollback), and purged outdated version numbers & obsolete ZIP names across all guides.'
    ],
    highlightsHinglish: [
      'टैबलेट-फ़्रेंडली बटन व सुरक्षित पुष्टि: कार्ट व हेडर बटन 44px+ किए गए, सेटअप इनपुट से ऑटो-ज़ूम हटाया, लॉगआउट, स्टाफ़ निलंबन, स्टॉक ऑडिट व ग्राहक डेटा हटाने के लिए सुरक्षित पुष्टि बॉक्स और डेमो रीसेट के लिए 1-टैप Undo जोड़ा गया।',
      'डेमो बनाम लाइव की साफ़ पहचान व सरल एरर संदेश: डेमो मोड में हेडर अब सही DEMO_LOCAL दिखाता है, डेमो बैनर द्विभाषी हुए और ओवर-रिटर्न, उधार सीमा, लॉक्ड Day Close व स्प्लिट पेमेंट के 6 आसान हिंदी/English एरर संदेश जोड़े गए।',
      'एकसमान संपूर्ण डॉक्यूमेंटेशन: README.md को वर्तमान रिलीज़ के अनुसार अपडेट किया, LENOVO_TAB_P12_HANDBOOK.md जोड़ा और सभी गाइड से पुराने वर्ज़न नंबर व पुराने ZIP नाम हटाए।'
    ]
  },
  {
    major: 72,
    tag: 'v72.0',
    titleEn: "What's New in v72.0 — Independent 3-Shop QA Audit Fixes: Split/Credit Bill Persistence, Over-Return Guard, Outlet-Isolated Day Close & Offline Sync Safety",
    titleHinglish: 'v72.0 में क्या नया है — स्वतंत्र 3-दुकान QA सुधार: स्प्लिट/उधार बिल मिलान, ओवर-रिटर्न रोक, दुकान-वार Day Close और ऑफ़लाइन Sync सुरक्षा',
    highlightsEn: [
      'Exact Split & Credit Bill Reconciliation: RetailBill now persists splitCashINR, splitUpiINR & isCreditSale with accurate multi-tender journal entries (Cash + UPI or Customer Receivable) reflected identically in Day Close and Daily Sales & Tender Reports.',
      'Over-Return Protection & Partial Return UI: blocks duplicate returns on fully returned bills, tracks cumulative returnedQtyBySkuId across multiple partial returns, and adds touch-friendly per-item partial return quantity controls in the Return modal.',
      'Strict Outlet-Scoped Day Close & Offline Sync Guard: Day Close now filters strictly by outletId and deducts same-day cash returns, while manual Sync Now refuses to mark bills SYNCED when offline.'
    ],
    highlightsHinglish: [
      'सटीक स्प्लिट व उधार बिल मिलान: अब हर RetailBill में स्प्लिट कैश, UPI और उधार का सही जर्नल दर्ज होता है तथा Day Close व दैनिक बिक्री रिपोर्ट में बिल्कुल सही दिखता है।',
      'ओवर-रिटर्न सुरक्षा और आंशिक वापसी UI: पूरी तरह वापस हुए बिल पर दोबारा वापसी रुकती है, प्रति-आइटम कुल वापस मात्रा ट्रैक होती है और वापसी मॉडल में आंशिक मात्रा चुनने के बटन जुड़े।',
      'दुकान-वार Day Close और ऑफ़लाइन Sync सुरक्षा: Day Close अब केवल उसी दुकान के बिल व कैश वापसी जोड़ता है और ऑफ़लाइन रहते हुए Sync बटन किसी बिल को सिंक्ड नहीं दिखाता।'
    ]
  },
  {
    major: 71,
    tag: 'v71.0',
    titleEn: "What's New in v71.0 — Hardened Zero-Tolerance Dual-Site CI/CD Pipeline, Independent Live Verification & Rollback Automation",
    titleHinglish: 'v71.0 में क्या नया है — सख्त डुअल-साइट CI/CD डिप्लॉयमेंट, दोनों वेबसाइटों की लाइव जाँच और आसान रोलबैक',
    highlightsEn: [
      'Zero Failure Suppression on Production Deployments: removed silent warning fallbacks so a failure on either distributionflow-erp.pages.dev or retailflow-erp.pages.dev immediately fails the release.',
      'Independent Dual-Site Live Verification: verifies HTTP 200 status, application root mount, primary JS bundle, valid PWA manifest JSON, and RetailFlow offline cashier manifest on BOTH live sites with retry/backoff.',
      'Reproducible Locked Installs, Pre-Extract Auto-Backup & Downloadable Release Reports: strict npm ci lockfile enforcement, verified remote backup branch before ZIP extraction, unified deployment + QA report artifacts, and Lenovo Tab P12 rollback handbook.'
    ],
    highlightsHinglish: [
      'डिप्लॉयमेंट एरर छिपाने पर पूर्ण रोक: किसी भी वेबसाइट (distributionflow-erp या retailflow-erp) का डिप्लॉयमेंट विफल होने पर पाइपलाइन तुरंत लाल होकर रुकती है।',
      'दोनों लाइव वेबसाइटों की स्वतंत्र जाँच: हर डिप्लॉयमेंट के बाद दोनों साइटों का HTTP 200 स्टेटस, रूट ऐप, JS बंडल, PWA मेनिफ़ेस्ट और ऑफ़लाइन कैश मेनिफ़ेस्ट जाँचा जाता है।',
      'लॉक्ड डिपेंडेंसी, ऑटो-बैकअप और डाउनलोड योग्य रिपोर्ट: सख्त npm ci इंस्टॉल, ZIP खोलने से पहले रिमोट बैकअप ब्रांच, समेकित डिप्लॉयमेंट व QA रिपोर्ट और टैबलेट रोलबैक गाइड।'
    ]
  },
  {
    major: 70,
    tag: 'v70.0',
    titleEn: "What's New in v70.0 — Final Commercial Launch Audit: Real Counter Split/Credit/Discount Wiring, Live Day Close & Report Sync",
    titleHinglish: 'v70.0 में क्या नया है — कमर्शियल लॉन्च ऑडिट: असली काउंटर स्प्लिट/उधार/छूट, लाइव Day Close और रिपोर्ट मिलान',
    highlightsEn: [
      'Real Counter Split, Credit (Khata) & Bill Discount Execution: wired 2%/5% quick bill discounts into GST & journal math, enforced Split Cash+UPI validation & shift splits, and auto-posted Counter Credit bills straight into Customer Khata.',
      'Zero Fake Figures in Live Day Close, POS Reports & Khata: Day Close and POS Reports now read actual persisted POS bills, purchases & Khata automatically, and live shop Khata starts clean with zero hardcoded sample customers.',
      'Final Commercial Launch Audit & Lenovo Tab P12 Handbook: added 74th automated test suite, full PASS/FAIL/NOT TESTED commercial readiness report, free-tier verification, and tablet upload/rollback guide.'
    ],
    highlightsHinglish: [
      'असली काउंटर स्प्लिट, उधार (खाता) और 2%/5% छूट: काउंटर की 2%/5% छूट अब GST व जर्नल में सटीक जुड़ती है, स्प्लिट पेमेंट कैश+UPI को अलग गिनता है और उधार बिल सीधे ग्राहक खाते में दर्ज होता है।',
      'लाइव Day Close, POS रिपोर्ट्स और खाते में 0 सैंपल आँकड़े: Day Close व POS रिपोर्ट्स अब असली सेव हुए बिल व खरीद पढ़ती हैं और असली दुकानों के खाते में कोई सैंपल ग्राहक नहीं दिखता।',
      'कमर्शियल लॉन्च ऑडिट और Lenovo Tab P12 गाइड: 74वाँ ऑटोमेटेड टेस्ट सूट, संपूर्ण PASS/FAIL/NOT TESTED रिपोर्ट, मुफ़्त-टियर जाँच और टैबलेट अपलोड व रोलबैक गाइड जोड़े गए।'
    ]
  },
  {
    major: 69,
    tag: 'v69.0',
    titleEn: "What's New in v69.0 — Zero-Training RetailFlow POS, Direct Split/Credit Counter Billing, 3-Shop Demo Data Pack & 24 E2E Scenarios",
    titleHinglish: 'v69.0 में क्या नया है — बिना ट्रेनिंग RetailFlow POS, काउंटर पर स्प्लिट व उधार बिलिंग, 3-दुकान डेमो पैक और 24 E2E जाँच',
    highlightsEn: [
      'Ultra-Simple 5-Step Guided Counter Billing: live progress bar (Open Counter -> Scan/Select -> Quantity -> Payment -> Receipt) with 1-tap Cash, UPI, Split (Cash+UPI), Credit (Khata) & Card right on the counter.',
      'Complete Downloadable 3-Shop Demo Data Package (CSV & JSON): 18 realistic Indian retail products with barcodes, MRP, GST & UOM, 3-shop opening stock, suppliers, Khata customers, purchases, sales, returns, discounts, and Cash/UPI/Split payment scenarios.',
      '1-Tap Demo Data Import, Demo Reset & 24-Point Reconciliation Verifier: isolated demo sandbox strictly separate from live business data, realistic changing transaction generator, and 24 automated end-to-end POS & accounting reconciliation tests.'
    ],
    highlightsHinglish: [
      'अत्यंत सरल 5-स्टेप काउंटर बिलिंग: लाइव गाइड पट्टी (काउंटर खोलें -> स्कैन/चुनें -> मात्रा -> पेमेंट -> रसीद) और काउंटर पर ही 1-टैप कैश, UPI, स्प्लिट (कैश+UPI), उधार (खाता) व कार्ड पेमेंट।',
      'संपूर्ण डाउनलोड योग्य 3-दुकान डेमो डेटा पैक (CSV व JSON): 18 भारतीय रिटेल प्रोडक्ट (barcode, MRP, GST, UOM सहित), 3 दुकानों का ओपनिंग स्टॉक, सप्लायर, खाता ग्राहक, खरीद, बिक्री, वापसी, छूट और कैश/UPI/स्प्लिट पेमेंट उदाहरण।',
      '1-टैप डेमो डेटा इम्पोर्ट, डेमो रीसेट और 24-बिंदु मिलान जाँच: असली व्यापार डेटा से पूरी तरह अलग डेमो सैंडबॉक्स, बदलते लेन-देन जनरेटर और 24 ऑटोमेटेड एंड-टू-एंड POS व स्टॉक/GST/पेमेंट मिलान टेस्ट।'
    ]
  },
  {
    major: 68,
    tag: 'v68.0',
    titleEn: "What's New in v68.0 — Live Three-Shop Pilot Operations Monitoring, Idempotent POS Event Sync & Interactive Demo Simulator",
    titleHinglish: 'v68.0 में क्या नया है — लाइव तीन-दुकान पायलट मॉनिटरिंग, डुप्लीकेट-मुक्त POS इवेंट Sync और इंटरैक्टिव डेमो सिम्युलेटर',
    highlightsEn: [
      'Real POS-to-Vendor Console Monitoring Across 3 Independent Shops: connects actual RetailFlow POS bills, returns, purchases, stock movements, payments, device status, last sync, pending queues & errors directly to consolidated and per-shop Vendor reports.',
      'Idempotent Deduplication & Strict Tenant/Shop Isolation: deterministic event keys prevent duplicate counting across retries, Firestore rules enforce strict tenant isolation and zero personal data, and Live vs Simulated vs Demo modes never mix.',
      'Interactive 3-Shop Demo Simulator & CSV/JSON Exports: generate realistic bills, returns, purchases, stock movements, payment modes, and sync events across all three shops in Demo Mode without real payments, and export consolidated or per-shop CSV & JSON reports.'
    ],
    highlightsHinglish: [
      'तीन स्वतंत्र दुकानों की असली POS मॉनिटरिंग: RetailFlow के bills, वापसी, खरीद, स्टॉक बदलाव, पेमेंट, डिवाइस स्थिति, लास्ट sync, बाकी लेन-देन और एरर सीधे Vendor Console की समेकित व प्रति-दुकान रिपोर्ट से जुड़े।',
      'डुप्लीकेट-मुक्त गिनती और सख्त टेनेंट/दुकान अलगाव: अनोखी इवेंट की से दोबारा गिनती रुकती है, Firestore नियम निजी डेटा व क्रॉस-टेनेंट एक्सेस रोकते हैं, और लाइव, सिम्युलेटेड व डेमो डेटा कभी नहीं मिलते।',
      'इंटरैक्टिव 3-दुकान डेमो सिम्युलेटर व CSV/JSON डाउनलोड: बिना असली ग्राहक या पेमेंट के तीनों दुकानों के लिए बिल, वापसी, खरीद, स्टॉक, पेमेंट व sync इवेंट चलाएँ और समेकित या व्यक्तिगत दुकान की CSV/JSON रिपोर्ट डाउनलोड करें।'
    ]
  },
  {
    major: 67,
    tag: 'v67.0',
    titleEn: "What's New in v67.0 — Simplified No-Code Vendor Console: Live vs Demo Clarity, System Health, Safe Confirmations & Audit History",
    titleHinglish: 'v67.0 में क्या नया है — आसान Vendor Console: लाइव बनाम डेमो पहचान, सिस्टम हेल्थ, सुरक्षित पुष्टि और ऑडिट इतिहास',
    highlightsEn: [
      'Unmistakable Live vs Demonstration Data Distinction: full-width Live Production vs Demo Practice banner at the top of the Vendor Console and inside every confirmation dialog so real customer data is never confused with sample data.',
      'Organized Customers, Subscriptions, Revenue, Support & System Health: dedicated System Health overview (Spark quota, sync errors, unsynced bills, version drift & platform status), searchable Audit History with CSV export, and collapsible Advanced Customer Controls.',
      'Tablet-First Safe Confirmations & Quick Navigation: replaces browser popups with touch-friendly confirmation modals with 1-tap quick reasons, mandatory audit logging, 10-minute Undo, and a thumb-friendly mobile/tablet quick-jump bar.'
    ],
    highlightsHinglish: [
      'लाइव बनाम डेमो डेटा की साफ़ पहचान: Vendor Console के सबसे ऊपर और हर पुष्टि बॉक्स में बड़ा लाइव या डेमो बैनर ताकि असली ग्राहक डेटा और सैंपल डेटा कभी न मिलें।',
      'व्यवस्थित ग्राहक, सदस्यता, राजस्व, सपोर्ट और सिस्टम हेल्थ: समर्पित सिस्टम हेल्थ कार्ड (Spark कोटा, sync एरर, अनसिंक्ड बिल, ऐप वर्ज़न और प्लेटफॉर्म स्थिति), खोजने योग्य ऑडिट इतिहास (CSV सहित) और एडवांस्ड ग्राहक कंट्रोल टॉगल।',
      'टैबलेट-फ़्रेंडली सुरक्षित पुष्टि और आसान नेविगेशन: 1-टैप कारण चिप्स के साथ सुरक्षित पुष्टि बॉक्स, ऑटो ऑडिट लॉग, 10-मिनट Undo और टैबलेट/मोबाइल के लिए नीचे त्वरित नेविगेशन बार।'
    ]
  },
  {
    major: 66,
    tag: 'v66.0',
    titleEn: "What's New in v66.0 — Three-Shop Pilot Readiness: Anonymous Feedback, Vendor Pilot Dashboard, WhatsApp Diagnostics & Playbook",
    titleHinglish: 'v66.0 में क्या नया है — तीन-दुकान पायलट तैयारी: गोपनीय फ़ीडबैक, Vendor पायलट डैशबोर्ड, WhatsApp डायग्नोस्टिक्स और चेकलिस्ट',
    highlightsEn: [
      'In-App Anonymous Feedback & WhatsApp Diagnostics: 1-tap Feedback button with a 1-5 rating and "What confused you?" box stored in Firestore with zero personal data, plus a "Send diagnostics" button sharing version, plan, last sync, cache status, quota, and the last 50 sanitized errors on WhatsApp.',
      'Vendor Pilot Dashboard: live tracking for sessions per day, bills per till, errors, sync failures, slowest actions, and the top five confusing screens inside the 5-section Vendor Console.',
      'Day-by-Day Pilot Playbook, Rollback Plan & Updated Demo Videos: bilingual English & Devanagari Hinglish pilot checklists for both shopkeeper and vendor, clear rollback steps, daily backup reminders, and refreshed demo-video scenes matching the simplified screens.'
    ],
    highlightsHinglish: [
      'इन-ऐप गोपनीय फ़ीडबैक और WhatsApp डायग्नोस्टिक्स: बिना किसी निजी डेटा के 1-5 रेटिंग और "क्या बात समझने में कठिन लगी?" फ़ीडबैक बटन, तथा वर्ज़न, प्लान, लास्ट sync, कैश, कोटा और पिछले 50 एरर WhatsApp पर भेजने का "Send diagnostics" बटन।',
      'Vendor पायलट डैशबोर्ड: प्रति दिन सेशन, प्रति Till बिल, एरर, sync विफलताएँ, सबसे धीमे काम और शीर्ष 5 उलझन वाली स्क्रीन एक जगह।',
      'दिन-वार पायलट चेकलिस्ट, रोलबैक प्लान और अपडेटेड डेमो वीडियो: दुकानदार व Vendor के लिए English व देवनागरी हिंग्लिश चेकलिस्ट, रोलबैक योजना, दैनिक बैकअप रिमाइंडर और सरल स्क्रीन के अनुसार अपडेटेड डेमो वीडियो।'
    ]
  },
  {
    major: 65,
    tag: 'v65.0',
    titleEn: "What's New in v65.0 — Quality Pass: Complete RetailFlow & Vendor i18n, Modular Files (<=1,200 Lines) & Dead-Code Cleanup",
    titleHinglish: 'v65.0 में क्या नया है — क्वालिटी पास: RetailFlow व Vendor का पूरा हिंग्लिश अनुवाद, छोटे मॉड्यूलर फ़ाइल और साफ़ कोडबेस',
    highlightsEn: [
      'Complete English & Natural Devanagari Hinglish Localization: moved all hardcoded English UI strings across RetailFlow and Vendor screens into the centralized language dictionary with an automated test guard that blocks new hardcoded UI text.',
      'Modular Codebase (Every Source File <= 1,200 Lines): split OwnerConsolePanel, RetailPosCounterPanel, StepBillingWizard, CustomReportBuilder, ReportsHubPanel, AppWorkspaceViews, storageService, domain types, and report engines into clean feature files with zero behavior changes.',
      'Dead-Code Cleanup & Architecture Guide: removed unused legacy shims and stale V20/V21 docs, added a concise Architecture Overview to README.md, and preserved all 117 live Firebase Firestore Emulator security tests.'
    ],
    highlightsHinglish: [
      'पूरा English और देवनागरी हिंग्लिश अनुवाद: RetailFlow व Vendor स्क्रीन के सभी हार्डकोडेड English टेक्स्ट को केंद्रीकृत भाषा सिस्टम में जोड़ा गया और नए हार्डकोडेड टेक्स्ट को रोकने का ऑटोमेटेड टेस्ट बनाया गया।',
      'मॉड्यूलर कोडबेस (हर सोर्स फ़ाइल 1,200 लाइनों से कम): सभी बड़े पैनल, टाइप और रिपोर्ट इंजन को बिना व्यवहार बदले छोटे फीचर फ़ाइलों में बाँटा गया।',
      'डेड-कोड सफ़ाई और आर्किटेक्चर नोट: पुराने अनुपयोगी फ़ाइल हटाए गए, README में संक्षिप्त आर्किटेक्चर गाइड जोड़ा गया और सभी 117 लाइव Firestore Emulator सुरक्षा टेस्ट सुरक्षित रखे गए।'
    ]
  },
  {
    major: 64,
    tag: 'v64.0',
    titleEn: "What's New in v64.0 — Redesigned 5-Section Vendor Console, Customer 360, Health Radar & Fair-Use Guard",
    titleHinglish: 'v64.0 में क्या नया है — आसान 5-सेक्शन Vendor Console, Customer 360, हेल्थ स्कोर और Fair-Use गार्ड',
    highlightsEn: [
      '4-Tile Vendor Home, 5 Clear Sections & Virtualized Lists: reduced 8 tabs to 5 searchable sections (Home, Customers, Plans & Revenue, Support & Tools, Settings & Safety) with fast virtual lists and 4 home tiles for attention, ending trials, requests & monthly revenue.',
      'Phone-Friendly Customer 360, 3 Action Wizards & Dual-Admin Safety: full Customer 360 with usage bars, per-site versions, sync errors, support notes & collapsible Advanced switches, previewed wizards with mandatory reasons, 10-minute Undo & second vendor-admin approval for price changes, plan deletes & kill-switch.',
      'Health Score, Fair-Use Guard, Renewals Calendar & Support Tools: 0-100 health score with Who-to-Call WhatsApp list, Spark 70%/90% Fair-Use Guard with per-customer daily limits & soft warnings, Renewals Calendar, Revenue & GST ledger, Help Diagnostics viewer, targeted announcements & scheduled maintenance.'
    ],
    highlightsHinglish: [
      '4-टाइल Vendor होम, 5 सरल सेक्शन और तेज़ वर्चुअल लिस्ट: 8 टैब को खोज के साथ 5 आसान सेक्शन में बदला गया, और होम पर तुरंत ध्यान, समाप्त ट्रायल, लंबित अनुरोध व मासिक आय के 4 बड़े कार्ड दिए गए।',
      'फ़ोन-फ़्रेंडली Customer 360, 3 विज़ार्ड और डबल-एडमिन सुरक्षा: उपयोग बार, प्रति-साइट वर्ज़न, sync एरर, सपोर्ट नोट्स व Advanced सेक्शन, प्रीव्यू और ज़रूरी कारण वाले विज़ार्ड, 10-मिनट Undo और मूल्य बदलाव, प्लान डिलीट व kill-switch के लिए दूसरे Vendor Admin की मंज़ूरी।',
      'हेल्थ स्कोर, Fair-Use गार्ड, नवीनीकरण कैलेंडर और सपोर्ट टूल्स: 0-100 हेल्थ स्कोर और 1-टैप WhatsApp कॉल सूची, 70%/90% Spark कोटा चेतावनी व प्रति-ग्राहक सीमा, नवीनीकरण कैलेंडर, राजस्व व GST बही, डायग्नोस्टिक्स व्यूअर और लक्षित सूचना व मेंटेनेंस शेड्यूल।'
    ]
  },
  {
    major: 63,
    tag: 'v63.0',
    titleEn: "What's New in v63.0 — First-Time Easy RetailFlow, 30 Picture Tiles, 10-Min Setup & 60 Help Guides",
    titleHinglish: 'v63.0 में क्या नया है — पहली बार आसान RetailFlow, 30 फोटो टाइल्स, 10-मिनट सेटअप और 60 हेल्प गाइड',
    highlightsEn: [
      'Clean First-Time Counter & 30 Picture Tiles: opens with only Scan/Search, Cart, Pay, and a clearly labelled More menu hiding Discount, Customer, Hold, Offers, and Returns, plus compressed on-device camera/gallery photos for the 30 most-used items.',
      '10-Minute Setup, Per-User Language/Text Size & Plain Errors: step-by-step shop type, GST, printer test print & scanner test with plain fixes, Excel/CSV & photo price-list import with review screen, per-user language & text size on shared tablets, and plain errors with zero codes.',
      'Owner Today Home, Hinglish Voice Commands, 60 Help Guides & Usability Kit: tappable 6-card Today home for owners, Hinglish voice commands, 60 Help how-to entries with 30-second clips, and a 5-journey usability test kit with timer, tap counter & feedback report.'
    ],
    highlightsHinglish: [
      'आसान काउंटर और 30 फोटो टाइल्स: खुलते ही सिर्फ़ Scan/Search, Cart, Pay और More बटन दिखते हैं; Discount, Customer, Hold, Offers और Returns साफ़ बटन के पीछे रहते हैं, और 30 मुख्य आइटम पर कैमरे/गैलरी से छोटी फोटो सेव होती है।',
      '10-मिनट सेटअप, प्रति-यूज़र भाषा/टेक्स्ट और सरल एरर: प्रिंटर व स्कैनर टेस्ट, Excel/CSV या रेट-लिस्ट फोटो से रिव्यू के साथ आइटम लोड, साझा टैबलेट पर हर यूज़र की अपनी भाषा/फ़ॉन्ट और बिना कोड के सरल एरर संदेश।',
      'मालिक का Today होम, हिंग्लिश वॉइस कमांड, 60 हेल्प गाइड व यूज़ेबिलिटी किट: मालिक के लिए 6 टैप करने वाले कार्ड, वॉइस कमांड, 30-सेकंड क्लिप के साथ 60 गाइड और 5-यात्रा टाइमर व टैप काउंटर टेस्ट किट।'
    ]
  },
  {
    major: 62,
    tag: 'v62.0',
    titleEn: "What's New in v62.0 — Full Offline-First RetailFlow, Ready-for-Offline Indicator & Synced Audits",
    titleHinglish: 'v62.0 में क्या नया है — पूरा ऑफ़लाइन RetailFlow, Ready-for-Offline बैज और सिंक्ड ऑडिट',
    highlightsEn: [
      'True Offline Cashier Pre-Cache & Raised Runtime Cache Limits: pre-caches shell, counter, returns, receipt, till, day close, sync, search worker & language assets without exceeding the 200 KB gzipped boot budget, with 500-entry / 365-day runtime caching.',
      'Ready for Offline Indicator & Till-Safe Updates: green Ready for offline indicator verified against live Cache Storage with a 1-tap Prepare for offline button, plus update blocking whenever a till is offline or mid-shift.',
      'Synced Retail Audit Queue & Isolated Product Builds: retail audit entries sync through the same offline queue as bills with deterministic IDs and Owner cross-till visibility, and RetailFlow/DistributionFlow builds strictly strip each other\'s code.'
    ],
    highlightsHinglish: [
      'पूरा ऑफ़लाइन कैशियर प्री-कैश: शेल, काउंटर, वापसी, रसीद, Till, Day Close, sync, सर्च वर्कर और भाषा डेटा 200 KB बूट बजट के अंदर ऑफ़लाइन के लिए पहले से सेव रहते हैं।',
      'Ready for Offline बैज और सुरक्षित अपडेट: असली कैश सत्यापन के बाद ही हरा बैज दिखता है, 1-टैप Prepare for offline बटन मिलता है और ऑफ़लाइन Till का अपडेट अपने-आप रुका रहता है।',
      'सिंक्ड रिटेल ऑडिट और छोटे प्रोडक्ट बिल्ड: रिटेल ऑडिट उसी ऑफ़लाइन कतार से Firestore में सेव होते हैं जिसे Owner सभी Tills पर देख सकता है, और RetailFlow व DistributionFlow बिल्ड अलग-अलग छोटे बनते हैं।'
    ]
  },
  {
    major: 61,
    tag: 'v61.1',
    titleEn: "What's New in v61.1 — Dedicated RetailFlow Website & Clean Customer/Vendor Logins",
    titleHinglish: 'v61.1 में क्या नया है — RetailFlow वेबसाइट और अलग ग्राहक/Vendor लॉगिन',
    highlightsEn: [
      'Separate RetailFlow Installable PWA: dedicated emerald branding, icons, logo, manifest, start URL & scope via npm run build:retailflow so shop staff install RetailFlow separately from DistributionFlow while sharing the exact same Firebase database.',
      'Smart Landing, Cross-Site Switching & Till Site Protection: RetailFlow-only customers open straight to Counter POS, dual-product users & vendor see both cards with Open in DistributionFlow / Open in RetailFlow links, locked products show Ask vendor to enable, and tills warn if opened on two different sites.',
      'RetailFlow Hosted pay.html & shop.html + Vendor Site Telemetry: customer payment & shop catalogue links point to retailflow-erp.pages.dev, Cloudflare SPA fallback + security headers included, and Vendor Console tracks last site & app version per customer user and till.'
    ],
    highlightsHinglish: [
      'RetailFlow की अपनी अलग इंस्टॉल होने वाली वेबसाइट: अलग हरा लोगो, आइकन, रंग व मैनिफ़ेस्ट ताकि स्टाफ़ RetailFlow और DistributionFlow को अलग-अलग इंस्टॉल कर सकें और दोनों एक ही Firebase डेटा साझा करें।',
      'स्मार्ट होम, क्रॉस-साइट लिंक और Till सुरक्षा: RetailFlow ग्राहक सीधे काउंटर POS पर खुलते हैं, दोनों प्रोडक्ट वाले यूज़र और Vendor को दोनों कार्ड व Open in लिंक दिखते हैं, बंद प्रोडक्ट पर Ask vendor to enable दिखता है और Till दो साइट पर खुलने पर चेतावनी मिलती है।',
      'RetailFlow पर pay.html / shop.html और Vendor टेलीमेट्री: पेमेंट व शॉप कैटलॉग लिंक retailflow-erp.pages.dev पर खुलते हैं और Vendor Console में हर ग्राहक के यूज़र व Till की आख़िरी वेबसाइट व वर्ज़न दिखता है।'
    ]
  },
  {
    major: 60,
    tag: 'v60.0',
    titleEn: "What's New in v60.0 — Zero-Training UX, Role Home Screens, Easy Mode & Guided First Run",
    titleHinglish: 'v60.0 में क्या नया है — बिना ट्रेनिंग आसान इस्तेमाल, Role Home, Easy Mode और गाइडेड टूर',
    highlightsEn: [
      'Role Home Screens (4 Big Buttons) & Easy Mode: Cashier (New Bill, Return, Hold list, Close shift), Manager (Today, Stock, Orders, Money), and Owner (Today\'s summary, To fix, Reports, Settings), with everything else under one searchable More drawer and top 10 tasks reachable in 2 taps.',
      'Guided First Run, Smart Defaults & Universal Safety: 5-minute skippable/replayable role coach marks, hands-on First Bill Challenge with sample data, auto-fill for last supplier/customer/rate + today\'s IST date + 1-tap repeat, last-action Undo everywhere, risky-only confirmations, auto-saved forms & 1-sentence plain errors.',
      'One Header Status Dot, Accessibility & Show-Me-How Clips: single status dot explaining network, sync, printer & unsynced bills in plain words, Large-Text & High-Contrast WCAG AA settings with voice hints, and 30-second Show-Me-How video clips on every screen.'
    ],
    highlightsHinglish: [
      'रोल होम स्क्रीन (सिर्फ़ 4 बड़े बटन) और Easy Mode: Cashier, Manager और Owner के लिए अलग आसान होम स्क्रीन, बाकी सब एक खोजने वाले More में और 10 मुख्य काम सिर्फ़ 2 टैप में।',
      '5-मिनट गाइडेड टूर, स्मार्ट डिफ़ॉल्ट और Undo: स्किप/रिप्ले होने वाले कोच मार्क्स, First Bill Challenge, पिछला सप्लायर/ग्राहक/रेट ऑटो-फ़िल, 1-टैप रिपीट, हर जगह Undo, ऑटो-सेव और 1 वाक्य में सरल एरर।',
      'एक स्टेटस डॉट, बड़ा टेक्स्ट व Show-Me-How वीडियो: नेटवर्क, सिंक, प्रिंटर और अनसिंक्ड बिल एक ही डॉट में, बड़ा टेक्स्ट + हाई कंट्रास्ट + वॉइस हिंट और हर स्क्रीन पर 30-सेकंड वीडियो गाइड।'
    ]
  },
  {
    major: 59,
    tag: 'v59.0',
    titleEn: "What's New in v59.0 — RetailFlow Hardening, Privacy Controls, Crash Recovery & Kirana Demo",
    titleHinglish: 'v59.0 में क्या नया है — RetailFlow सुरक्षा, गोपनीयता, क्रैश रिकवरी और किराना डेमो',
    highlightsEn: [
      'Security & Privacy Hardening: outlet-scoped & module-gated firestore.rules across all RetailFlow collections (including RETAIL_REPORTS), zero card numbers stored, customer mobile consent with 1-tap export & delete-on-request, and mandatory audit trails for discounts, voids, returns, price changes, stock adjustments, till open/close, PIN failures & exceptions.',
      'Crash Recovery, Dry-Run Restore & Spark Quota Monitor: automatic recovery for open carts & half-finished day closes, unsynced-bills logout warning + clear-data block, backup/restore with dry-run preview & rollback, and live Firestore read/write quota monitor with 80% warnings.',
      'Kirana Demo Mode & 10 RetailFlow Demo Videos: realistic Annapurna Kirana sample shop preset and 10 new 30-second English & Devanagari Hinglish RetailFlow videos in the demo-video pipeline.'
    ],
    highlightsHinglish: [
      'सुरक्षा और गोपनीयता: हर RetailFlow कलेक्शन पर आउटलेट व मॉड्यूल नियम (RETAIL_REPORTS सहित), कार्ड नंबर संग्रहण बंद, ग्राहक मोबाइल सहमति के साथ 1-टैप एक्सपोर्ट व डिलीट और हर बदलाव का ऑडिट लॉग।',
      'क्रैश रिकवरी, ड्राई-रन रिस्टोर व कोटा मॉनिटर: अधूरे कार्ट और Day Close की ऑटो-रिकवरी, अनसिंक्ड बिल चेतावनी, ड्राई-रन बैकअप रिस्टोर और 80% पर मुफ़्त Firestore रीड/राइट कोटा चेतावनी।',
      'किराना डेमो मोड और 10 RetailFlow वीडियो: अन्नपूर्णा किराना सैंपल दुकान और English व हिंग्लिश में 10 नए 30-सेकंड डेमो वीडियो।'
    ]
  },
  {
    major: 58,
    tag: 'v58.0',
    titleEn: "What's New in v58.0 — 4G Speed, Lazy Chunking & Performance Budgets",
    titleHinglish: 'v58.0 में क्या नया है — 4G स्पीड, तेज़ लोडिंग और Performance Budget',
    highlightsEn: [
      'Lean Chunking & Product Builds: removed forced shared chunks, lazy-loaded PDF/OCR/barcode/charts/vendor console & secondary RetailFlow modules with hover/idle preloading, plus dedicated VITE_PRODUCT_MODE (suite, distributionflow, retailflow) builds.',
      'Instant Boot & Fast Actions: cached boot shell, screen-scoped date-limited subscriptions, persistent Firestore cache, stale-while-revalidate Service Worker with draft-safe update bar, Web Worker local search index, virtualised lists & worker progress bars.',
      'CI Performance Budgets & Device Speed Test: automated GitHub budget gates (<=200 KB gz RetailFlow, <=250 KB gz DistributionFlow) and a 1-tap Speed Test inside Help.'
    ],
    highlightsHinglish: [
      'तेज़ लोडिंग और प्रोडक्ट बिल्ड: भारी मॉड्यूल (PDF, OCR, Barcode, Vendor Console, Charts) सिर्फ़ खोलने पर लोड होते हैं; अलग retailflow व distributionflow बिल्ड मोड उपलब्ध।',
      'तुरंत बूट और स्मूद बिलिंग: कैश्ड बूट शेल, खुली स्क्रीन के लिए ही सिंक, ड्राफ्ट-सुरक्षित अपडेट बार, Web Worker आइटम सर्च, वर्चुअल लिस्ट और प्रोग्रेस बार।',
      'CI बजट जाँच और Speed Test: Help में 1-टैप Speed Test बटन से अपने फ़ोन/टैबलेट की लाइव स्पीड जाँचें।'
    ]
  },
  {
    major: 57,
    tag: 'v57.0',
    titleEn: "What's New in v57.0 — RetailFlow Multi-Device Safety (IndexedDB, Atomic Sync & Till Locks)",
    titleHinglish: 'v57.0 में क्या नया है — RetailFlow मल्टी-डिवाइस सुरक्षा (IndexedDB, Atomic Sync और Till लॉक)',
    highlightsEn: [
      'Till Registration & Device Locks: Owner or Manager registers each tablet as a unique till with its own never-reused bill series (e.g. RF-T2); unregistered devices cannot bill and two tablets cannot share a till.',
      'IndexedDB Offline Store: migrated safely from localStorage (with rollback snapshot kept) to 1 record per bill in IndexedDB, fast in-memory summaries, storage persistence request, size warnings & 1-tap export.',
      'Atomic Cloud Sync & Optimistic Locking: each bill syncs atomically (bill + 1 consolidated stock doc + 1 journal + per-till checkpoint every 10 bills/shift close) in ordered batches of 20 with backoff, restart recovery, closed-day next-open-day roll-forward & version conflict guards.'
    ],
    highlightsHinglish: [
      'Till रजिस्ट्रेशन और डिवाइस लॉक: केवल Owner या Manager नया टैबलेट रजिस्टर कर सकते हैं, हर Till की अलग बिल सीरीज़ (जैसे RF-T2) जो दोबारा इस्तेमाल नहीं होती; बिना रजिस्टर डिवाइस बिल नहीं बना सकता।',
      'IndexedDB ऑफ़लाइन स्टोर: पुराने localStorage डेटा का सुरक्षित माइग्रेशन (रोलबैक सहित), हर बिल का अलग रिकॉर्ड, तेज़ मेमोरी सारांश, स्टोरेज चेतावनी और 1-टैप बैकअप।',
      'Atomic Cloud Sync और वर्ज़न लॉक: हर बिल एक साथ (बिल + 1 स्टॉक डॉक + 1 जर्नल + हर 10 बिल पर Till चेकपॉइंट) 20 के बैच में सिंक होता है; बंद दिन का ऑफ़लाइन बिल अगले खुले दिन में एक्सेप्शन नोट के साथ स्वीकार होता है।'
    ]
  },
  {
    major: 56,
    tag: 'v56.0',
    titleEn: "What's New in v56.0 — Complete RetailFlow Suite (Day Close, Bank Recon, 18 Reports, Multi-Outlet & Distributor Link)",
    titleHinglish: 'v56.0 में क्या नया है — पूरा RetailFlow Suite (Day Close, बैंक मिलान, 18 रिपोर्ट्स, Multi-Outlet व Distributor Link)',
    highlightsEn: [
      'Day Close (RETAIL_DAY_CLOSE): expected cash formula, Indian note/coin denomination count, variance with Owner self-approval & day lock, Soundbox UPI & EDC Card slip check, quick expense entry, delivery-boy cash handover & WhatsApp owner summary.',
      'Bank Reconciliation (RETAIL_BANK_RECON): CSV / Excel (.xlsx) / text-PDF import with remembered column mapper, UPI/NEFT/IMPS/RTGS/Card/Cash matching (1-to-many & many-to-1), 30-day learning mode, duplicate row hash guard, Unmatched Money screen & bank charge/interest journals.',
      'RetailFlow Reports (RETAIL_REPORTS): 18 POS & B2C GST/Composition reports in Reports Hub + 5 new Custom Report Builder sources (POS Sales, POS Payments, POS Stock, Deliveries, Customer Credit) with charts, Data covered line, CSV/PDF/WhatsApp & role/outlet limits.',
      'Multi-Outlet (RETAIL_MULTI_OUTLET) & Distributor Link (RETAIL_DISTRIBUTOR_LINK): central items with outlet price overrides, In-Transit transfers with receipt confirmation, Head-Office dashboard, warehouse-to-shop auto-orders & B2B invite-code reorders.'
    ],
    highlightsHinglish: [
      'Day Close: अपेक्षित कैश फ़ॉर्मूला, नोट/सिक्के गिनती, Owner self-approval व लॉक, Soundbox UPI व Card स्लिप तुलना, त्वरित खर्च और मालिक को WhatsApp सारांश।',
      'बैंक मिलान: CSV / Excel (.xlsx) / PDF स्टेटमेंट इम्पोर्ट, कॉलम मैपर, UPI/Card/Cash/ग्राहक/सप्लायर मिलान, 30-दिन लर्निंग मोड, डुप्लिकेट रोकथाम और बैंक चार्ज/ब्याज जर्नल।',
      '18 RetailFlow रिपोर्ट्स + 5 नए Custom Report स्रोत (POS Sales, Payments, Stock, Deliveries, Customer Credit), चार्ट, B2C GST व Composition निर्यात।',
      'Multi-Outlet (सेंट्रल आइटम, आउटलेट रेट, In-Transit ट्रांसफर व हेड-ऑफिस डैशबोर्ड) और Distributor Link (गोदाम-से-दुकान व B2B इनवाइट-कोड ऑर्डर)।'
    ]
  },
  {
    major: 55,
    tag: 'v55.0',
    titleEn: "What's New in v55.0 — RetailFlow Purchases, Bill Scan OCR & Stock Control",
    titleHinglish: 'v55.0 में क्या नया है — RetailFlow खरीद बिल, Bill Scan OCR और Stock Control',
    highlightsEn: [
      'Purchases (RETAIL_PURCHASES): Quick Purchase Bill with no PO, inline supplier creation, free goods/schemes, trade discount, GST, Same-as-Last-Purchase, rate change & MRP advisor with suggested selling price, short/damaged debit notes, expiry/damage credit-note tracker, supplier payables & price history.',
      'Scan Purchase Bill (RETAIL_PURCHASE_SCAN, quota-controlled): photo or PDF in — e-Invoice QR first, PDF text second, free on-device Tesseract.js (EN+HI) third, with GSTIN checksum, lines+tax=total check, remembered supplier aliases, side-by-side image review, low-confidence highlights & pluggable paid extractor interface.',
      'Stock Control (RETAIL_STOCK_CONTROL): daily 2-minute 10-item mini-count with Owner self-approval, full shelf count, 0-30/31-60/61-90/90+ ageing & dead-stock actions, expiry buckets, missed-sales analysis, supplier reorder PO via 1-tap WhatsApp or PDF & wastage/shrinkage report.'
    ],
    highlightsHinglish: [
      'खरीद (RETAIL_PURCHASES): बिना PO तेज़ खरीद बिल, सप्लायर तुरंत जोड़ें, फ्री गुड्स/स्कीम, ट्रेड छूट, GST, पिछले जैसा बिल, रेट बदलाव व MRP सुझाव, शॉर्ट/डैमेज डेबिट नोट, एक्सपायरी वापसी और सप्लायर भुगतान।',
      'बिल स्कैन (RETAIL_PURCHASE_SCAN, कोटा सहित): फोटो या PDF से पहले e-Invoice QR, फिर PDF टेक्स्ट, फिर मुफ़्त Tesseract.js (English+हिंदी) OCR — GSTIN चेकसम, कुल मिलान, साइड-बाय-साइड रिव्यू और ड्राफ्ट कन्फर्म।',
      'स्टॉक कंट्रोल (RETAIL_STOCK_CONTROL): रोज़ का 2-मिनट 10-आइटम मिनी-काउंट (Owner self-approval), शेल्फ गिनती, 0-30/31-60/61-90/90+ एजिंग, एक्सपायरी बकेट, मिस्ड-सेल, 1-टैप WhatsApp/PDF ऑर्डर और वेस्टेज रिपोर्ट।'
    ]
  },
  {
    major: 54,
    tag: 'v54.0',
    titleEn: "What's New in v54.0 — RetailFlow Order Desk & Home Delivery",
    titleHinglish: 'v54.0 में क्या नया है — RetailFlow Order Desk और लोकल होम डिलीवरी',
    highlightsEn: [
      'Order Desk (RETAIL_ORDER_DESK): paste or Android-share WhatsApp lists ("2 kg cheeni, 1 packet atta") into cart items using Hindi/Hinglish aliases & remembered corrections with unmatched lines highlighted.',
      'Repeat-last-order, order photos & voice notes, free static shareable catalogue page (/shop.html with ONLY owner-selected items & zero private data), and full status tracking with substitutions & out-of-stock handling.',
      'Home Delivery (RETAIL_HOME_DELIVERY): area & bill-value delivery charges, time slots, minimum order, delivery boy phone view with call/map links, partial delivery & rejected items, Cash/UPI collection, photo/signature POD, running cash balance cleared at handover & 1-tap WhatsApp updates.'
    ],
    highlightsHinglish: [
      'Order Desk: WhatsApp मैसेज पेस्ट या शेयर करके तुरंत कार्ट आइटम बनाएँ, हिंदी/हिंग्लिश उपनाम और याद किए गए सुधारों के साथ; न मिलने वाली लाइनें अलग दिखेंगी।',
      'पिछला ऑर्डर 1-टैप में दोहराएँ, फोटो व वॉइस नोट सेव करें, मुफ़्त शेयर करने योग्य कैटलॉग पेज (/shop.html — सिर्फ़ चुने हुए आइटम, कोई निजी डेटा नहीं) और विकल्प/आउट-ऑफ-स्टॉक प्रबंधन।',
      'होम डिलीवरी: इलाक़े व राशि अनुसार डिलीवरी शुल्क, टाइम स्लॉट, न्यूनतम ऑर्डर, डिलीवरी बॉय फ़ोन व्यू (कॉल/मैप, आंशिक डिलीवरी/रिजेक्ट आइटम, Cash/UPI, फोटो या साइन), रनिंग कैश बैलेंस हैंडओवर और 1-टैप WhatsApp संदेश।'
    ]
  },
  {
    major: 53,
    tag: 'v53.0',
    titleEn: "What's New in v53.0 — RetailFlow Offers, Loyalty, Split Payments & Khata",
    titleHinglish: 'v53.0 में क्या नया है — RetailFlow Offers, Loyalty, Split Payment और ग्राहक खाता',
    highlightsEn: [
      'Full Offers & Loyalty engine (RETAIL_OFFERS_LOYALTY): item/brand/category % or ₹ off, Buy-X-Get-Y, combos, bill-value discounts, quantity slabs, IST time-based & customer-group offers, coupons/gift vouchers, distributor/manufacturer free-goods cost tracking, overlap rules, role discount PIN limits, consent-based mobile loyalty points, margin guard & offer performance report.',
      'Full Payments & Khata engine (RETAIL_PAYMENTS_KHATA): split tender (Cash + change, Shop/Bill UPI QR + free /pay.html page marked unconfirmed until bank match, Card approval code + last 4 digits only, Wallet, Voucher, Cheque, Advance & Khata).',
      'Consumer Khata & Monthly Pay-Later accounts: credit limits, FIFO part-payment allocation to oldest bills, unallocated advances, settlement discounts, write-offs with exception notes, statements, WhatsApp reminders, "Who to Call Today" list & shared accounting ledger posting.'
    ],
    highlightsHinglish: [
      'पूरा Offers और Loyalty सिस्टम: आइटम/ब्रांड/कैटेगरी % या ₹ छूट, Buy-X-Get-Y, कॉम्बो, बिल-वैल्यू छूट, स्लैब, समय-आधारित व ग्राहक-ग्रुप ऑफर, कूपन/गिफ्ट वाउचर, कंपनी स्कीम खर्च ट्रैकिंग, रोल डिस्काउंट PIN, मोबाइल Loyalty पॉइंट्स (सहमति के साथ), मार्जिन गार्ड और ऑफर रिपोर्ट।',
      'पूरा Split Payment सिस्टम: Cash (बाकी चेंज के साथ), Shop व Bill UPI QR + मुफ़्त /pay.html पेज (बैंक मिलान तक अनकन्फ़र्म), कार्ड (सिर्फ़ अप्रूवल कोड और आख़िरी 4 अंक), वॉलेट, वाउचर, चेक, एडवांस और ग्राहक खाता।',
      'ग्राहक खाता व मासिक Pay-Later: क्रेडिट लिमिट, पुराने bills पर FIFO भुगतान मिलान, एडवांस, सेटलमेंट छूट, Write-Off नोट, स्टेटमेंट, WhatsApp रिमाइंडर, "आज किसे कॉल करें" लिस्ट और साझा अकाउंटिंग एंट्री।'
    ]
  },
  {
    major: 52,
    tag: 'v52.0',
    titleEn: "What's New in v52.0 — RetailFlow POS Base (Offline Counter Billing)",
    titleHinglish: 'v52.0 में क्या नया है — RetailFlow दुकान POS (तेज़ Offline Billing)',
    highlightsEn: [
      'RetailFlow First-Run Wizard (shop type, size, GST status & language) automatically picks Cash Memo, Bill of Supply, or Tax Invoice and matching screens.',
      '15-second Counter POS: Camera BarcodeDetector + ZXing-js fallback, USB/Bluetooth scanner typing, Hindi/nickname & voice search, quick-key tiles, loose/weighed items by weight or ₹ amount, price tiers, quantity slabs, strict MRP guard, hold/resume & missed-sale log.',
      'Registered Till PIN login with 5-attempt lockout & idle lock, never-repeating per-till bill series with tamper-detection hash chain, manager-PIN returns/exchanges/voids, 58mm & 80mm thermal receipts, PDF & 1-tap WhatsApp.',
      'Fully offline-first with visible sync status, sharing the Item Catalogue, Stock Ledger & Accounting engine with DistributionFlow.'
    ],
    highlightsHinglish: [
      'RetailFlow फर्स्ट-रन विजार्ड (दुकान का प्रकार, आकार, GST स्थिति और भाषा) अपने आप Cash Memo, Bill of Supply या Tax Invoice चुनता है।',
      '15 सेकंड में 5 आइटम Billing: कैमरा Barcode + ZXing-js, स्कैनर टाइपिंग, हिंदी/लोकल नाम व वॉइस सर्च, Quick-Key टाइल्स, खुले/तौल वाले आइटम (वज़न या ₹ से), स्लैब छूट, MRP सुरक्षा, Hold/Resume और Missed-Sale लॉग।',
      'रजिस्टर्ड Till पर PIN लॉगिन (5 गलत प्रयास पर लॉक व Idle Lock), न दोहराने वाली बिल सीरीज़ + हैश चेन, Manager PIN से Return/Exchange/Void, 58mm/80mm थर्मल रसीद, PDF व 1-टैप WhatsApp।',
      'पूरी तरह offline-first सिंक बार के साथ — Items, Stock Ledger और Accounts सीधे DistributionFlow के साथ साझा होते हैं।'
    ]
  },
  {
    major: 51,
    tag: 'v51.0',
    titleEn: "What's New in v51.0 — Suite Vendor Console (DistributionFlow + RetailFlow)",
    titleHinglish: 'v51.0 में क्या नया है — पूरा Suite Vendor Console अपग्रेड',
    highlightsEn: [
      'New Product Catalogue screen, RetailFlow & Combined Bundle Plan Designer (Micro, Small, Standard, Chain & Add-on Packs) with 9 new Unlimited/Zero quotas.',
      'Per-customer Product → Module → Feature switch tree with start/expiry dates, dependency checks, per-product release channels, kill switches & bulk apply preview.',
      'Effective Access Preview (Phone & Tablet), Upsell view with 1-tap trials, per-till Usage & Health dashboard, and subscription invoices with itemized product lines.'
    ],
    highlightsHinglish: [
      'नया Product Catalogue, RetailFlow और Combined Bundle Plan Designer (Micro, Small, Standard, Chain व Add-on Packs) और 9 नए Unlimited/Zero कोटा।',
      'हर customer के लिए Product → Module → Feature स्विच ट्री, start/expiry तारीख़, dependency जाँच, release channel, kill switch और bulk apply।',
      'Phone व Tablet के लिए Effective Access Preview, Upsell 1-tap ट्रायल, प्रति-till Usage & Health और प्रोडक्ट लाइनों के साथ सब्सक्रिप्शन बिल।'
    ]
  },
  {
    major: 50,
    tag: 'v50.0',
    titleEn: "What's New in v50.0 — Multi-Product Suite (DistributionFlow + RetailFlow)",
    titleHinglish: 'v50.0 में क्या नया है — DistributionFlow और RetailFlow एक ही Suite में',
    highlightsEn: [
      'Unified product catalogue & resolved entitlements map on each workspace — vendor plans & product switches enforce automatically across screens, menus, links, and Firestore Rules.',
      'New Suite Home launcher & Product Switcher in header and More menu (single-product users go straight in with zero extra clicks).',
      'Choose Distributor only, Retailer only, or Both at signup (changeable anytime by Vendor); Reports Hub now supports a Product filter.',
      'Product name & version appear on every screen footer and inside Help → Copy Diagnostics.'
    ],
    highlightsHinglish: [
      'एक ही Product Catalogue और resolved entitlements — Vendor के प्लान व स्विच अब स्क्रीन, मेन्यू, डायरेक्ट लिंक और Firestore Rules पर अपने आप लागू होते हैं।',
      'नया Suite Home लॉन्चर और Header/More में Product Switcher (एक प्रोडक्ट वाले यूज़र सीधे काम पर जाते हैं)।',
      'Sign-up पर Distributor only, Retailer only या Both चुनें; Reports Hub में प्रोडक्ट फ़िल्टर जुड़ गया है।',
      'हर स्क्रीन के Footer और Help Diagnostics में अब प्रोडक्ट का नाम और वर्ज़न दिखता है।'
    ]
  },
  {
    major: 41,
    tag: 'v41.0',
    titleEn: "What's New in v41.0 — Simpler for 5-Person Distributors",
    titleHinglish: 'v41.0 में क्या नया है — छोटे डिस्ट्रीब्यूटर के लिए और आसान',
    highlightsEn: [
      'First-run Business Size choice ("Small shop", "Distributor with field staff", "Multi-branch") switches on only the screens you need, with 1-tap "Show everything".',
      'More menu is now cleanly grouped with icons under Sell, Buy, Stock, Money, Field, Reports & Settings using plain, easy screen names.',
      'New searchable "How do I…?" help list in Help Center with 20 common tasks and short guided steps in English & Hinglish.',
      'Report Builder now opens as a simple 3-step wizard (What data? Columns? Chart?) on phones, while keeping the full editor on tablets.',
      'Clear empty-state messages with one helpful action button now appear on every screen when no records exist yet.'
    ],
    highlightsHinglish: [
      'पहली बार लॉगिन पर Business Size चुनें ("छोटी दुकान", "फील्ड स्टाफ़ के साथ डिस्ट्रीब्यूटर", "कई गोदाम") — सिर्फ़ ज़रूरी screens दिखेंगी और 1-टैप में "सब कुछ दिखाएँ"।',
      'More मेन्यू अब आइकन के साथ 7 साफ़ ग्रुप (Sell, Buy, Stock, Money, Field, Reports, Settings) और आसान नामों में बंटा है।',
      'Help में नया "मैं यह काम कैसे करूँ? (How do I…?)" सर्च बॉक्स — 20 रोज़मर्रा के कामों के आसान स्टेप्स।',
      'फ़ोन पर Custom Report Builder अब आसान 3-स्टेप विजार्ड (डेटा → कॉलम → Chart) में खुलता है और टैबलेट पर पूरा एडिटर मिलता है।',
      'हर खाली स्क्रीन पर अब साफ़ संदेश और तुरंत काम शुरू करने का एक बड़ा बटन दिखता है।'
    ]
  },
  {
    major: 40,
    tag: 'v40.0',
    titleEn: "What's New in v40.0 — Trustworthy Reports & Data Health",
    titleHinglish: 'v40.0 में क्या नया है — भरोसेमंद Reports और Data Health जाँच',
    highlightsEn: [
      'Every report now shows a "Data covered" bar with exact date range, record count, and a 1-tap "Load older records" button.',
      'Target vs Achievement now uses real working days (excluding Sundays & your Company Holidays in Settings) instead of 4 equal weeks.',
      'New Owner "Data Health Check" in Reports Hub reconciles bills, retailer ledgers, stock movements, payments, claims & GST with Fix & Explain buttons.'
    ],
    highlightsHinglish: [
      'हर report में अब "कवर डेटा" बार दिखता है — सही तारीख़ रेंज, records गिनती और "पुराने records लोड करें" बटन के साथ।',
      'Target vs Achievement अब रविवार और Settings की छुट्टियाँ छोड़कर असली Working Days के हिसाब से रफ़्तार गिनता है।',
      'Reports में नया Owner "Data Health जाँच" — bills, ledger, stock, payments, claims और GST का मिलान करके Fix व Explain देता है।'
    ]
  },
  {
    major: 39,
    tag: 'v39.0',
    titleEn: "What's New in v39.0 — India Time & Reliability",
    titleHinglish: 'v39.0 में क्या नया है — India Time और बेहतर भरोसा',
    highlightsEn: [
      'All dates, bills, GST periods, Day Close & Financial Years now strictly follow India Time (Asia/Kolkata) — even between midnight and 5:30 AM.',
      'Global Error Boundary protects your screen with a friendly "your work is saved" recovery screen plus a free 50-entry In-App Error Log in Help.',
      'Clear Offline / Sync status bar & save-failure alerts ensure saves never fail silently; Vendor Console is lazy-loaded out of the customer app.'
    ],
    highlightsHinglish: [
      'सभी तारीख़ें, GST bills, Day Close और Financial Year अब हमेशा India Time (IST) से चलते हैं।',
      'किसी अचानक त्रुटि पर खाली पेज की जगह सुरक्षित Recovery स्क्रीन और Help में 50-एंट्री लोकल Error Log जुड़ गया है।',
      'नया Offline / Sync बार और Save-Failure अलर्ट सुनिश्चित करते हैं कि कोई भी सेव चुपचाप फेल न हो।'
    ]
  },
  {
    major: 38,
    tag: 'v38.0',
    titleEn: "What's New in v38.0 — Security Hardening",
    titleHinglish: 'v38.0 में क्या नया है — सुरक्षा मज़बूती',
    highlightsEn: [
      'Sales reps (FOS) now see only their own assigned customers, bills, payments & visits unless the Owner turns on "FOS can see all customers" in Settings.',
      'Custom report cost/margin hiding now checks the actual columns & formulas used, and every module switch is enforced in Firestore Rules.',
      'All core dependencies upgraded and private vendor configuration moved out of public config.'
    ],
    highlightsHinglish: [
      'हर FOS को अब सिर्फ़ अपने assigned customers, bills, payments और visits दिखते हैं (जब तक Owner Settings से सभी ग्राहक न खोलें)।',
      'Custom report में लागत/मार्जिन सुरक्षा अब असली कॉलम व फॉर्मूले जाँचकर लागू होती है।',
      'सभी मुख्य लाइब्रेरी अपडेट की गई हैं और निजी vendor जानकारी अलग सुरक्षित डॉक्यूमेंट में रखी गई है।'
    ]
  }
] as const;

export function getReleaseNotesForVersion(version: string = APP_VERSION_INFO.version): WhatsNewReleaseNotes {
  const majorNum = Number.parseInt(version.replace(/^v/i, '').split('.')[0] || '0', 10) || 0;
  const matched =
    RELEASE_NOTES_HISTORY.find((entry) => entry.major === majorNum) ??
    RELEASE_NOTES_HISTORY[0];
  return {
    version,
    enabled: true,
    titleEn: matched.titleEn,
    titleHinglish: matched.titleHinglish,
    highlightsEn: [...matched.highlightsEn],
    highlightsHinglish: [...matched.highlightsHinglish]
  };
}

export const DEFAULT_WHATS_NEW: WhatsNewReleaseNotes = getReleaseNotesForVersion(APP_VERSION_INFO.version);

export function resolveEffectiveWhatsNew(
  platformConfig?: PlatformCommercialConfig | null
): WhatsNewReleaseNotes {
  const custom = platformConfig?.whatsNew;
  if (!custom) return DEFAULT_WHATS_NEW;

  const customVersion = custom.version?.trim() || '';
  // CRITICAL: If cloud platformConfig.whatsNew was saved during an OLDER app version
  // (e.g. v36/v37/v38), ignore the stale cloud notes so customers ALWAYS see the current build's real What's New!
  if (customVersion && isVersionNewer(APP_VERSION_INFO.version, customVersion)) {
    return DEFAULT_WHATS_NEW;
  }

  return {
    version: customVersion || APP_VERSION_INFO.version,
    enabled: custom.enabled !== false,
    titleEn: custom.titleEn?.trim() || DEFAULT_WHATS_NEW.titleEn,
    titleHinglish: custom.titleHinglish?.trim() || DEFAULT_WHATS_NEW.titleHinglish,
    highlightsEn:
      Array.isArray(custom.highlightsEn) && custom.highlightsEn.length > 0
        ? custom.highlightsEn
        : DEFAULT_WHATS_NEW.highlightsEn,
    highlightsHinglish:
      Array.isArray(custom.highlightsHinglish) && custom.highlightsHinglish.length > 0
        ? custom.highlightsHinglish
        : DEFAULT_WHATS_NEW.highlightsHinglish
  };
}

export function hasSeenWhatsNewForVersion(version: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(WHATS_NEW_SEEN_KEY) === version;
  } catch {
    return false;
  }
}

export function markWhatsNewSeen(version: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(WHATS_NEW_SEEN_KEY, version);
  } catch {
    // ignore storage errors
  }
}

export interface DiagnosticsSnapshotInput {
  activeProduct?: SuiteProductId;
  enabledProducts?: SuiteProductId[];
  planId: SubscriptionPlanId | 'DEMO';
  planStatus: string;
  enabledModules: SaasFeatureFlag[];
  lockedModules: SaasFeatureFlag[];
  lastSyncAtIso?: string | null;
  offlineQueueSize: number;
  isOnline: boolean;
  lang: AppLanguage;
}

/**
 * Generates privacy-safe support diagnostics with strictly ZERO personal/customer data
 * (no emails, no phones, no GSTINs, no company names, no user names).
 */
export function buildPrivacySafeDiagnostics(input: DiagnosticsSnapshotInput): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown';
  const browser =
    /Edg\//.test(ua) ? 'Edge'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Safari\//.test(ua) ? 'Safari'
    : 'Browser';
  const os =
    /Android/i.test(ua) ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux'
    : 'Device';
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';

  return [
    'DistributionFlow-ERP Diagnostics (No Personal Data)',
    `Active Product: ${input.activeProduct === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow'}`,
    `Enabled Products: ${(input.enabledProducts && input.enabledProducts.length > 0 ? input.enabledProducts : ['DISTRIBUTIONFLOW']).join(', ')}`,
    `App Version: ${APP_VERSION_INFO.version}`,
    `Build Date: ${APP_VERSION_INFO.buildDate}`,
    `Build ID: ${APP_VERSION_INFO.buildId}`,
    `Plan: ${input.planId} (${input.planStatus})`,
    `Enabled Modules (${input.enabledModules.length}): ${input.enabledModules.join(', ') || 'None'}`,
    `Locked Modules (${input.lockedModules.length}): ${input.lockedModules.join(', ') || 'None'}`,
    `Last Sync: ${input.lastSyncAtIso || 'Local / Not synced yet'}`,
    `Network: ${input.isOnline ? 'Online' : 'Offline'}`,
    `Offline Queue Size: ${Math.max(0, Math.floor(input.offlineQueueSize))}`,
    `Language: ${input.lang}`,
    `Client: ${browser} on ${os} (${viewport})`
  ].join('\n');
}

export function isDemoBuildEnabled(override?: boolean): boolean {
  if (typeof override === 'boolean') return override;
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('demo') === '1' || params.get('practice') === '1') return true;
  }
  const env = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env;
  if (env?.VITE_DEMO_BUILD === 'false') return false;
  if (env?.VITE_DEMO_BUILD === 'true' || env?.VITE_PRACTICE_BUILD === 'true') return true;
  if (typeof __APP_DEMO_BUILD__ === 'boolean') return __APP_DEMO_BUILD__;
  return Boolean(env?.DEV || env?.MODE === 'test');
}
