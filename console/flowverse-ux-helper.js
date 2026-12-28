// FlowVerse-ERP Zero-Training Daily UX Helper (v34.0.0)
// Adds:
//   1. Simple Mode / Full Mode toggle (hides advanced compliance tabs for everyday staff)
//   2. EN / Hinglish everyday language toggle across all 5 ERP modules
//   3. Sticky Bottom Checkout Bar on phones & Lenovo Tab P12 portrait (< 900px) in RetailFlow POS
//   4. Laptop Counter Keyboard Shortcuts (F2 Scan, F4 Cash, F8 Settle) in RetailFlow POS

const MODE_KEY = "fv_ux_simple_mode";
const LANG_KEY = "fv_ux_lang_hinglish";

const APP_CONFIG = {
  distribution: {
    topbarRight: ".df-top-right",
    defaultTab: "dtab-orders",
    advancedTabs: ["dtab-beats", "dtab-returns", "dtab-int"],
    hinglish: {
      "dtab-dash": "🏛️ Mukhya Dashboard",
      "dtab-primary": "📥 Company Se Khareed (PO/GRN)",
      "dtab-orders": "🛒 Dukaan Order & Scheme",
      "dtab-beats": "🗺️ Route & Salesman",
      "dtab-retailers": "🏪 Dukaandar & Vasooli",
      "dtab-stock": "📦 Godown Stock",
      "dtab-returns": "↩️ Wapsi, Expiry & Claim",
      "dtab-int": "🔗 Tally, SAP & Backup"
    }
  },
  retail: {
    topbarRight: ".rt-top-right",
    defaultTab: "ptab-pos",
    advancedTabs: ["ptab-stores", "ptab-promos", "ptab-reports"],
    hinglish: {
      "ptab-pos": "🛒 Fast Bill & Barcode",
      "ptab-bills": "🧾 Bill, Wapsi & Badli",
      "ptab-purchase": "📥 Maal Aaya (GRN)",
      "ptab-stores": "🏪 Stores & StockFlow",
      "ptab-promos": "🎁 Offers & Points",
      "ptab-close": "💵 Aaj Ka Galla Band",
      "ptab-reports": "📊 Munafa, GST & Tally"
    }
  },
  build: {
    topbarRight: ".bf-top-right",
    defaultTab: "btab-projects",
    advancedTabs: ["btab-boq", "btab-bva", "btab-audit"],
    hinglish: {
      "btab-projects": "🏗️ Site & Budget",
      "btab-boq": "📐 BOQ & Kaam Order",
      "btab-materials": "📦 Maal Mangwao & Site Stock",
      "btab-labour": "👷 Thekedar & Mazdoori",
      "btab-finance": "💸 Kharcha, Bill & Payment",
      "btab-bva": "📊 Budget vs Kharcha",
      "btab-audit": "🔒 Approvals & Backup"
    }
  },
  stock: {
    topbarRight: ".sf-top-right",
    defaultTab: "stab-txns",
    advancedTabs: ["stab-ops", "stab-val", "stab-int"],
    hinglish: {
      "stab-dash": "📊 Aaj Ka Stock Haal",
      "stab-items": "📦 Godown & Samaan",
      "stab-txns": "🧾 Khareed & Bikri",
      "stab-ops": "🔄 Transfer & Ginti",
      "stab-parties": "🤝 Party & Udhaar",
      "stab-val": "📈 Stock Value & Khata",
      "stab-int": "🔗 Tally, SAP & Backup"
    }
  },
  restaurant: {
    topbarRight: ".rf-top-right",
    defaultTab: "rtab-pos",
    advancedTabs: ["rtab-menu", "rtab-settings"],
    hinglish: {
      "rtab-floor": "🪑 Table & QR Order",
      "rtab-pos": "🧾 Fast Bill & GST",
      "rtab-kds": "👨‍🍳 Rasoi (KDS)",
      "rtab-menu": "📋 Menu & Table QR",
      "rtab-reports": "📊 Aaj Ki Bikri & GST",
      "rtab-settings": "⚙️ Settings & Audit"
    }
  },
  hrms: {
    topbarRight: ".hr-top-right",
    defaultTab: "htab-dash",
    advancedTabs: ["htab-recruit", "htab-perf", "htab-assets", "htab-exit", "htab-compliance", "htab-setup"],
    hinglish: {
      "htab-dash": "🏠 Mukhya Dashboard",
      "htab-ess": "🙋 Meri Jankari (ESS)",
      "htab-emp": "👥 Staff List",
      "htab-att": "🕒 Hajiri & Shift",
      "htab-leave": "🌴 Chhutti & Holiday",
      "htab-payroll": "💰 Tankhwah & FnF",
      "htab-exp": "🧾 Kharcha Claim",
      "htab-recruit": "🎯 Bharti (Hiring)",
      "htab-perf": "📈 Kaam & Training",
      "htab-assets": "💻 Company Samaan",
      "htab-exit": "🚪 Naukri Chhodna",
      "htab-compliance": "⚖️ Kanooni Niyam",
      "htab-reports": "📊 Report & Excel",
      "htab-setup": "⚙️ Setup & Backup"
    }
  },
  crm: {
    topbarRight: ".cr-top-right",
    defaultTab: "ctab-dash",
    advancedTabs: ["ctab-comms", "ctab-tickets", "ctab-team", "ctab-camp", "ctab-setup"],
    hinglish: {
      "ctab-dash": "🏠 Mukhya Dashboard",
      "ctab-leads": "🎯 Nayi Enquiry (Leads)",
      "ctab-pipe": "📊 Sales Pipeline",
      "ctab-tasks": "⏰ Yaad Dilaana (Follow-Up)",
      "ctab-cust": "👥 Grahak List",
      "ctab-quotes": "📄 GST Quotation",
      "ctab-comms": "💬 Baat-Cheet Log",
      "ctab-tickets": "🎫 Shikayat & Support",
      "ctab-team": "🏆 Sales Team & Target",
      "ctab-camp": "📣 Offer Campaign",
      "ctab-reports": "📈 Report & Excel",
      "ctab-setup": "⚙️ DPDP, Sync & Backup"
    }
  }
};

function detectAppId() {
  const scriptEl = document.querySelector("script[data-ux-app]");
  if (scriptEl) return scriptEl.getAttribute("data-ux-app") || "";
  const seg = (window.location.pathname || "").split("/").filter(Boolean)[0] || "";
  return APP_CONFIG[seg] ? seg : "";
}

function setTabLabelPreservingBadge(btn, newText) {
  if (!btn) return;
  if (!btn.dataset.fvOrigLabel) {
    const firstTextNode = Array.from(btn.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim());
    btn.dataset.fvOrigLabel = firstTextNode ? firstTextNode.textContent.trim() : btn.textContent.trim();
  }
  const badge = btn.querySelector("span");
  const target = newText || btn.dataset.fvOrigLabel;
  if (badge) {
    btn.textContent = target + " ";
    btn.appendChild(badge);
  } else {
    btn.textContent = target;
  }
}

function injectUxStyles() {
  if (document.getElementById("fv-ux-helper-css")) return;
  const style = document.createElement("style");
  style.id = "fv-ux-helper-css";
  style.textContent = `
    .fv-ux-hidden-tab { display: none !important; }
    .fv-ux-pill-btn {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 5px 10px; border-radius: 9px;
      border: 1px solid rgba(255,255,255,0.32);
      background: rgba(255,255,255,0.14); color: #fff;
      font-size: 11.5px; font-weight: 800; cursor: pointer;
      min-height: 33px; white-space: nowrap;
    }
    .fv-ux-pill-btn.active {
      background: #F97316; border-color: #FB923C; color: #fff;
    }
    #fv-sticky-pos-bar {
      position: fixed; left: 10px; right: 10px; bottom: 12px; z-index: 180;
      background: linear-gradient(135deg, #0B1120 0%, #065f46 100%);
      color: #fff; border-radius: 14px; padding: 10px 14px;
      box-shadow: 0 12px 32px rgba(11,17,32,0.42);
      border: 1px solid rgba(255,255,255,0.2);
      display: none; align-items: center; justify-content: space-between; gap: 10px;
    }
    @media (max-width: 900px) {
      #fv-sticky-pos-bar.has-items { display: flex; }
    }
    @media (pointer: coarse) {
      .fv-ux-pill-btn { min-height: 38px; padding: 6px 11px; }
    }
  `;
  document.head.appendChild(style);
}

function setupRetailMobileBarAndShortcuts() {
  if (!document.getElementById("rt-cart-summary")) return;

  // 1. Sticky Bottom Checkout Bar for Phones & Lenovo Tab P12 Portrait (< 900px)
  const bar = document.createElement("div");
  bar.id = "fv-sticky-pos-bar";
  bar.innerHTML = `
    <div>
      <div id="fv-sticky-pos-meta" style="font-size:11px;color:#a7f3d0;font-weight:700;">🛒 Cart Ready</div>
      <strong id="fv-sticky-pos-total" style="font-size:17px;">₹0</strong>
    </div>
    <button id="fv-sticky-pos-go" type="button" style="border:0;background:#F97316;color:#fff;font-weight:800;font-size:13px;padding:10px 16px;border-radius:10px;cursor:pointer;min-height:42px;">
      Checkout &amp; Pay ↓
    </button>
  `;
  document.body.appendChild(bar);

  const syncBar = () => {
    const cartList = document.getElementById("rt-cart-list");
    const cartSum = document.getElementById("rt-cart-summary");
    const posPane = document.getElementById("ppane-pos");
    if (!cartList || !cartSum || !posPane || posPane.classList.contains("hidden")) {
      bar.classList.remove("has-items");
      return;
    }
    const rowCount = cartList.querySelectorAll(".row-card").length;
    if (rowCount === 0) {
      bar.classList.remove("has-items");
      return;
    }
    const m = (cartSum.textContent || "").match(/GRAND TOTAL\s*(₹[\d,]+)/i);
    const totalTxt = m ? m[1] : "";
    const metaEl = document.getElementById("fv-sticky-pos-meta");
    const totEl = document.getElementById("fv-sticky-pos-total");
    if (metaEl) metaEl.textContent = `🛒 ${rowCount} item(s) in cart`;
    if (totEl) totEl.textContent = totalTxt || "Ready";
    bar.classList.add("has-items");
  };

  const obs = new MutationObserver(syncBar);
  const sumEl = document.getElementById("rt-cart-summary");
  const posPane = document.getElementById("ppane-pos");
  if (sumEl) obs.observe(sumEl, { childList: true, subtree: true, characterData: true });
  if (posPane) obs.observe(posPane, { attributes: true, attributeFilter: ["class"] });

  document.getElementById("fv-sticky-pos-go")?.addEventListener("click", () => {
    const checkoutBtn = document.getElementById("rt-btn-checkout");
    checkoutBtn?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // 2. Laptop Counter Keyboard Shortcuts (F2 Scan, F4 Cash, F8 Settle)
  window.addEventListener("keydown", (ev) => {
    const pane = document.getElementById("ppane-pos");
    if (!pane || pane.classList.contains("hidden")) return;
    if (ev.key === "F2") {
      ev.preventDefault();
      document.getElementById("rt-scan-input")?.focus();
    } else if (ev.key === "F4") {
      ev.preventDefault();
      document.querySelector('[data-pay-mode="CASH"]')?.click();
    } else if (ev.key === "F8") {
      const btn = document.getElementById("rt-btn-checkout");
      if (btn && !btn.disabled) {
        ev.preventDefault();
        btn.click();
      }
    }
  });
}

function initUxHelper() {
  const appId = detectAppId();
  const cfg = APP_CONFIG[appId];
  if (!cfg) return;

  injectUxStyles();

  const topbarRight = document.querySelector(cfg.topbarRight);
  if (!topbarRight || document.getElementById("fv-ux-mode-btn")) return;

  let isSimple = localStorage.getItem(MODE_KEY) === "1";
  let isHinglish = localStorage.getItem(LANG_KEY) === "1";

  const modeBtn = document.createElement("button");
  modeBtn.id = "fv-ux-mode-btn";
  modeBtn.type = "button";
  modeBtn.className = "fv-ux-pill-btn";
  modeBtn.title = "Switch between Simple Daily Mode and Full ERP Mode";

  const langBtn = document.createElement("button");
  langBtn.id = "fv-ux-lang-btn";
  langBtn.type = "button";
  langBtn.className = "fv-ux-pill-btn";
  langBtn.title = "Switch tab names between English and Hinglish";

  topbarRight.insertBefore(langBtn, topbarRight.firstChild);
  topbarRight.insertBefore(modeBtn, topbarRight.firstChild);

  function applyMode() {
    modeBtn.textContent = isSimple ? "✨ Simple Mode" : "⚙️ Full Mode";
    modeBtn.classList.toggle("active", isSimple);
    let activeHidden = false;
    for (const tid of cfg.advancedTabs) {
      const el = document.getElementById(tid);
      if (!el) continue;
      if (isSimple && el.classList.contains("active")) activeHidden = true;
      el.classList.toggle("fv-ux-hidden-tab", isSimple);
    }
    if (activeHidden) {
      document.getElementById(cfg.defaultTab)?.click();
    }
  }

  function applyLang() {
    langBtn.textContent = isHinglish ? "🌐 Hinglish" : "🌐 EN";
    langBtn.classList.toggle("active", isHinglish);
    for (const [tid, hiLabel] of Object.entries(cfg.hinglish)) {
      const el = document.getElementById(tid);
      if (el) setTabLabelPreservingBadge(el, isHinglish ? hiLabel : "");
    }
  }

  modeBtn.addEventListener("click", () => {
    isSimple = !isSimple;
    localStorage.setItem(MODE_KEY, isSimple ? "1" : "0");
    applyMode();
  });

  langBtn.addEventListener("click", () => {
    isHinglish = !isHinglish;
    localStorage.setItem(LANG_KEY, isHinglish ? "1" : "0");
    applyLang();
  });

  applyMode();
  applyLang();

  if (appId === "retail") {
    setupRetailMobileBarAndShortcuts();
  }
  setupAutoHubSync(appId);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initUxHelper, { once: true });
} else {
  initUxHelper();
}

function setupAutoHubSync(appId) {
  const syncBtnMap = {
    distribution: "df-btn-sync-hub",
    retail: "rt-btn-sync-hub",
    build: "bf-btn-sync-hub"
  };
  const btnId = syncBtnMap[appId];
  if (!btnId) return;

  const tryAutoSync = (br) => {
    if (!br || br.isReadOnly) return;
    const isMgrOrOwner = Boolean(br.isAdmin || br.role === "workspace_owner" || br.role === "manager");
    if (!isMgrOrOwner) return;
    if (br.syncSettings && br.syncSettings.autoHubSync === false) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const masters = typeof br.getMasters === "function" ? br.getMasters() : null;
    if (!masters) return;
    const totalCount = (masters.parties?.length || 0) + (masters.branches?.length || 0) + (masters.items?.length || 0);
    if (totalCount === 0) return;
    const sig = `${br.workspaceUid || br.uid}_${appId}_${totalCount}_${masters.syncedAt || ""}`;
    const storeKey = `fv_auto_hub_synced_${appId}`;
    if (localStorage.getItem(storeKey) === sig) return;
    setTimeout(() => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      const btn = document.getElementById(btnId);
      if (btn && !btn.disabled) {
        localStorage.setItem(storeKey, sig);
        btn.click();
      }
    }, 3500);
  };

  if (window.FlowVerseBridge) {
    tryAutoSync(window.FlowVerseBridge);
  } else {
    window.addEventListener("flowverse:ready", (ev) => tryAutoSync(ev.detail || window.FlowVerseBridge), { once: true });
  }
}
