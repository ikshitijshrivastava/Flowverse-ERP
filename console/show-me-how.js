// FlowVerse In-App Bilingual "Show Me How" Micro-Guides (v16.0.0)
// 10 crisp 20-second visual step cards in English & Hinglish so MSME owners & staff
// run daily billing, khata, stock, GST, staff invites & backups with zero training.
import { escapeHtml, getPublicHost } from "/firebase-config.js";

export const SHOW_ME_HOW_GUIDES = [
  {
    id: "first_gst_bill",
    category: "BILLING",
    icon: "🧾",
    duration: "20 sec",
    titleEn: "Create Your First GST Bill / POS Sale",
    titleHi: "पहला GST बिल या POS सेल कैसे बनाएँ",
    stepsEn: [
      "From My Apps, tap Create GST Bill / POS Sale under Today's 4 Quick Tasks.",
      "Pick Customer Party & Item (CGST+SGST or IGST calculates automatically by state).",
      "Tap Save & Share on WhatsApp with your Business UPI ID."
    ],
    stepsHi: [
      "My Apps में 'आज के 4 मुख्य काम' के नीचे नया GST बिल / POS सेल दबाएँ।",
      "कस्टमर और आइटम चुनें — राज्य के हिसाब से CGST/SGST या IGST अपने आप लगेगा।",
      "सेव करें और UPI ID के साथ सीधे WhatsApp पर बिल भेजें।"
    ],
    ctaLabelEn: "Practice GST Bill →",
    ctaLabelHi: "बिल प्रैक्टिस करें →",
    action: "sandbox"
  },
  {
    id: "whatsapp_khata",
    category: "BILLING",
    icon: "💬",
    duration: "15 sec",
    titleEn: "Collect Payment & Send WhatsApp Reminder",
    titleHi: "उधार वसूली और WhatsApp पेमेंट रिमाइंडर",
    stepsEn: [
      "Tap Send WhatsApp Reminder from Today's 4 Quick Tasks on the Home screen.",
      "Enter Party Name, 10-digit WhatsApp number, and pending ₹ amount.",
      "Tap Open in WhatsApp — polite reminder with your UPI ID opens ready to send."
    ],
    stepsHi: [
      "होम स्क्रीन पर 'WhatsApp पेमेंट रिमाइंडर' बटन दबाएँ।",
      "पार्टी का नाम, 10-अंक का मोबाइल नंबर और बकाया राशि भरें।",
      "Open in WhatsApp दबाएँ — आपकी UPI ID के साथ संदेश तैयार मिलेगा।"
    ],
    ctaLabelEn: "Open WhatsApp Reminder →",
    ctaLabelHi: "रिमाइंडर खोलें →",
    action: "wa-reminder"
  },
  {
    id: "shared_masters_once",
    category: "STOCK",
    icon: "📚",
    duration: "30 sec",
    titleEn: "Enter Branches, Parties & Items/HSN Once",
    titleHi: "ब्रांच, पार्टी और आइटम/HSN सिर्फ एक बार जोड़ें",
    stepsEn: [
      "Open the 📚 Shared Masters tab at the top of FlowVerse Console.",
      "Add your Godowns/Branches, Customers/Suppliers, and Items with 4–8 digit HSN & GST slab.",
      "All 5 enabled modules receive these shared masters automatically — no double typing!"
    ],
    stepsHi: [
      "ऊपर दिए गए 📚 Shared Masters टैब को खोलें।",
      "अपने गोदाम/ब्रांच, ग्राहक/सप्लायर और HSN व GST रेट के साथ आइटम जोड़ें।",
      "यह डेटा आपके सभी 5 चालू मॉड्यूल में अपने आप सिंक हो जाता है।"
    ],
    ctaLabelEn: "Open Shared Masters →",
    ctaLabelHi: "Shared Masters खोलें →",
    action: "tab:masters"
  },
  {
    id: "add_staff_ca",
    category: "TEAM_CA",
    icon: "👥",
    duration: "25 sec",
    titleEn: "Add Staff or CA Auditor (Read-Only) via WhatsApp",
    titleHi: "स्टाफ या CA (Read-Only) को WhatsApp से जोड़ें",
    stepsEn: [
      "Open 👥 Team & MCA Audit, pick role (Cashier, Operator, Manager, or CA Auditor) & allowed apps.",
      "Tap Generate Staff Invite Code and tap Copy WhatsApp Invite.",
      "Staff taps the link, signs in, and gets ONLY the modules you allowed (CA is strictly Read-Only)."
    ],
    stepsHi: [
      "👥 Team & MCA Audit खोलें, रोल (Cashier, Operator, या CA Auditor) और ऐप चुनें।",
      "Generate Staff Invite Code दबाएँ और Copy WhatsApp Invite करके भेजें।",
      "स्टाफ लिंक खोलकर जुड़ जाएगा — और आप कभी भी 1 क्लिक में एक्सेस बंद कर सकते हैं।"
    ],
    ctaLabelEn: "Manage Team & Invites →",
    ctaLabelHi: "टीम और इनवाइट खोलें →",
    action: "tab:team"
  },
  {
    id: "three_min_setup",
    category: "BILLING",
    icon: "🪄",
    duration: "3 min",
    titleEn: "Auto-Fill State & PAN From GSTIN + Set UPI",
    titleHi: "GSTIN से राज्य व PAN ऑटो-फिल और UPI सेटअप",
    stepsEn: [
      "Tap 🪄 3-Min Setup in the top bar.",
      "Type your 15-character GSTIN — FlowVerse auto-fills your Indian State & 10-char PAN.",
      "Add your Business UPI ID, Invoice Prefix & preferred language (EN/Hinglish)."
    ],
    stepsHi: [
      "ऊपर बार में 🪄 3-Min Setup बटन दबाएँ।",
      "अपना 15-अंक का GSTIN डालें — राज्य और PAN अपने आप भर जाएगा।",
      "अपनी UPI ID, बिल प्रीफ़िक्स और भाषा (EN/Hinglish) सेव करें।"
    ],
    ctaLabelEn: "Open 3-Min Setup →",
    ctaLabelHi: "3-Min Setup खोलें →",
    action: "wizard:1"
  },
  {
    id: "flex_modes_enterprise",
    category: "TEAM_CA",
    icon: "🏛️",
    duration: "20 sec",
    titleEn: "Switch Simple → Growth → Enterprise Anytime",
    titleHi: "Simple से Growth या Enterprise मोड में बदलें",
    stepsEn: [
      "Start in 🟢 Simple Mode for clutter-free daily shop billing.",
      "Switch to 🔵 Growth or 🟣 Enterprise anytime on the Home bar to enable Maker-Checker & Period Lock.",
      "Configure ₹5 Cr / ₹10 Cr e-Invoice IRP rules without changing your data."
    ],
    stepsHi: [
      "आसान रोज़ाना बिलिंग के लिए 🟢 Simple Mode से शुरू करें।",
      "बिज़नेस बढ़ने पर 🔵 Growth या 🟣 Enterprise दबाकर Maker-Checker व Period Lock चालू करें।",
      "आपका सारा पुराना डेटा बिना बदले नए कंट्रोल्स में जुड़ जाता है।"
    ],
    ctaLabelEn: "Configure Governance →",
    ctaLabelHi: "गवर्नेंस सेटिंग्स →",
    action: "wizard:2"
  },
  {
    id: "mca_ca_export",
    category: "TEAM_CA",
    icon: "📥",
    duration: "15 sec",
    titleEn: "Download MCA Rule 3(1) 8-Year CA Audit Pack",
    titleHi: "CA के लिए MCA Rule 3(1) ऑडिट पैक डाउनलोड",
    stepsEn: [
      "Open 👥 Team & MCA Audit and scroll to the MCA Rule 3(1) Immutable Audit Trail.",
      "Every profile change, staff update & mode change is permanently logged (cannot be edited/deleted).",
      "Tap Export CA Audit Pack (JSON) or Edit Log CSV to send directly to your CA."
    ],
    stepsHi: [
      "👥 Team & MCA Audit में नीचे MCA Rule 3(1) Immutable Audit Trail देखें।",
      "हर बदलाव स्थायी रूप से दर्ज रहता है (कोई भी इसे डिलीट या एडिट नहीं कर सकता)।",
      "Export CA Audit Pack (JSON/CSV) दबाकर सीधे अपने CA को भेजें।"
    ],
    ctaLabelEn: "Open MCA Audit Trail →",
    ctaLabelHi: "ऑडिट लॉग देखें →",
    action: "tab:team"
  },
  {
    id: "local_safety_backup",
    category: "SAFETY",
    icon: "🛡️",
    duration: "15 sec",
    titleEn: "Download 1-Tap Local Safety Backup (Zero Cost)",
    titleHi: "1-क्लिक में अपने टैबलेट/फ़ोन पर पूरा बैकअप लें",
    stepsEn: [
      "Inside any app, check the colored dot on the bottom-left FV FlowVerse button (Green = Safe, Amber = Backup Due).",
      "Tap FV FlowVerse → Download Local Safety Backup to save a JSON copy straight to your device.",
      "Or use 🏢 Business Profile & Safety → Download Full Workspace Backup once a week."
    ],
    stepsHi: [
      "किसी भी ऐप में नीचे बाएँ FV FlowVerse बटन पर रंगीन डॉट देखें (हरा = सुरक्षित, पीला = बैकअप लें)।",
      "FV FlowVerse → Download Local Safety Backup दबाकर JSON फाइल डिवाइस में सेव करें।",
      "या सप्ताह में एक बार Business Profile में Full Workspace Backup डाउनलोड करें।"
    ],
    ctaLabelEn: "Open Backup & Safety →",
    ctaLabelHi: "बैकअप और सुरक्षा →",
    action: "tab:profile"
  },
  {
    id: "switch_apps_sso",
    category: "STOCK",
    icon: "FV",
    duration: "10 sec",
    titleEn: "Switch Across All 5 Apps With Zero Extra Login",
    titleHi: "बिना दोबारा लॉगिन किए 5 ऐप्स में स्विच करें",
    stepsEn: [
      `Sign in once at ${getPublicHost()} with your Work Email & Password.`,
      "Inside any module, tap the bottom-left FV FlowVerse pill to jump straight to any other enabled app.",
      "Use Sign Out Everywhere inside the pill when using a shared shop device."
    ],
    stepsHi: [
      `${getPublicHost()} पर अपने ईमेल व पासवर्ड से एक बार लॉगिन करें।`,
      "किसी भी ऐप के अंदर नीचे बाएँ FV FlowVerse बटन से तुरंत दूसरे ऐप पर जाएँ।",
      "साझा कंप्यूटर/टैबलेट पर काम खत्म करके Sign Out Everywhere दबाएँ।"
    ],
    ctaLabelEn: "View My Apps →",
    ctaLabelHi: "मेरे ऐप्स देखें →",
    action: "tab:apps"
  },
  {
    id: "gst_subscription_invoices",
    category: "SAFETY",
    icon: "📄",
    duration: "15 sec",
    titleEn: "Download FlowVerse GST Tax Invoices for ITC",
    titleHi: "ITC के लिए FlowVerse GST टैक्स इनवॉइस डाउनलोड करें",
    stepsEn: [
      "Open 💼 Plans & Upgrades and scroll to My FlowVerse GST Subscription Invoices.",
      "Review SAC 998314 GST breakdown (CGST+SGST or IGST) and payment status.",
      "Tap View / Print Invoice to save a PDF for your GST Input Tax Credit filing."
    ],
    stepsHi: [
      "💼 Plans & Upgrades में नीचे My FlowVerse GST Subscription Invoices देखें।",
      "SAC 998314 के साथ CGST/SGST या IGST विवरण और पेमेंट स्टेटस जाँचें।",
      "View / Print Invoice दबाकर अपने CA के लिए PDF सेव करें।"
    ],
    ctaLabelEn: "View Plans & Invoices →",
    ctaLabelHi: "प्लान और इनवॉइस देखें →",
    action: "tab:plans"
  }
];

export function renderShowMeHowContent(bodyEl, { lang = "en", onAction, onLangChange }) {
  if (!bodyEl) return;
  let activeCategory = "ALL";
  let search = "";
  let currentLang = lang === "hi" ? "hi" : "en";

  function draw() {
    const isHi = currentLang === "hi";
    const q = search.trim().toLowerCase();
    const filtered = SHOW_ME_HOW_GUIDES.filter((g) => {
      if (activeCategory !== "ALL" && g.category !== activeCategory) return false;
      if (!q) return true;
      const hay = `${g.titleEn} ${g.titleHi} ${g.stepsEn.join(" ")} ${g.stepsHi.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    const cats = [
      ["ALL", isHi ? "सभी (10)" : "All (10)"],
      ["BILLING", isHi ? "बिलिंग व UPI" : "Billing & UPI"],
      ["STOCK", isHi ? "स्टॉक व मास्टर्स" : "Stock & Masters"],
      ["TEAM_CA", isHi ? "टीम, CA व मोड" : "Team, CA & Modes"],
      ["SAFETY", isHi ? "बैकअप व इनवॉइस" : "Backup & Invoices"]
    ];

    bodyEl.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
        <input id="smh-search" type="search" value="${escapeHtml(search)}" placeholder="${isHi ? "सहायता खोजें (उदा. GST, WhatsApp, CA, बैकअप)..." : "Search guides (e.g., GST, WhatsApp, CA, Backup)..."}" style="flex:1;min-width:180px;padding:9px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:13px;" />
        <button type="button" id="smh-btn-lang" class="btn btn-outline btn-sm">${isHi ? "Switch to English" : "हिन्दी / Hinglish"}</button>
      </div>
      <div class="nav-tabs" style="margin-bottom:12px;">
        ${cats
          .map(
            ([id, label]) =>
              `<button type="button" class="nav-tab ${activeCategory === id ? "active" : ""}" data-smh-cat="${id}">${escapeHtml(label)}</button>`
          )
          .join("")}
      </div>
      <div class="list-stack">
        ${
          filtered.length
            ? filtered
                .map((g) => {
                  const title = isHi ? g.titleHi : g.titleEn;
                  const steps = isHi ? g.stepsHi : g.stepsEn;
                  const cta = isHi ? g.ctaLabelHi : g.ctaLabelEn;
                  return `
                    <div class="item-card" style="flex-direction:column;align-items:stretch;gap:8px;">
                      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
                        <strong style="font-size:14px;">${escapeHtml(g.icon + " " + title)}</strong>
                        <span class="app-badge">⏱ ${escapeHtml(g.duration)}</span>
                      </div>
                      <ol style="margin:0;padding-left:18px;font-size:12px;color:#334155;line-height:1.55;">
                        ${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}
                      </ol>
                      <div>
                        <button type="button" class="btn btn-primary btn-sm" data-smh-act="${escapeHtml(g.action)}">${escapeHtml(cta)}</button>
                      </div>
                    </div>`;
                })
                .join("")
            : '<p class="small-muted">No matching micro-guides found.</p>'
        }
      </div>
    `;

    bodyEl.querySelector("#smh-btn-lang")?.addEventListener("click", () => {
      currentLang = currentLang === "hi" ? "en" : "hi";
      onLangChange?.(currentLang);
      draw();
    });

    bodyEl.querySelector("#smh-search")?.addEventListener("input", (ev) => {
      search = ev.target.value;
      draw();
      const inp = bodyEl.querySelector("#smh-search");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    bodyEl.querySelectorAll("[data-smh-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.getAttribute("data-smh-cat");
        draw();
      });
    });

    bodyEl.querySelectorAll("[data-smh-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        onAction?.(btn.getAttribute("data-smh-act") || "");
      });
    });
  }

  draw();
}
