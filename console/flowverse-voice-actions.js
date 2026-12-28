// FlowVerse-ERP Voice-First Quick Actions Engine (v40.0.0)
// Supports Devanagari Hinglish (hi-IN), Roman Hinglish & English commands on Android Tablets (Lenovo Tab P12),
// Phones & Desktops — with instant typed/chip fallback when microphone is unavailable.

export const VOICE_QUICK_CHIPS = [
  { labelHi: "रिटेल बिलिंग खोलो", labelEn: "Open Retail POS", cmd: "रिटेल खोलो" },
  { labelHi: "डिस्ट्रीब्यूशन खोलो", labelEn: "Open Distribution", cmd: "डिस्ट्रीब्यूशन खोलो" },
  { labelHi: "गोदाम / स्टॉक खोलो", labelEn: "Open StockFlow", cmd: "स्टॉक खोलो" },
  { labelHi: "साइट / बिल्डफ़्लो", labelEn: "Open BuildFlow", cmd: "बिल्डफ़्लो खोलो" },
  { labelHi: "रेस्टोरेंट / रसोई", labelEn: "Open Restaurant", cmd: "रेस्टोरेंट खोलो" },
  { labelHi: "तनख़्वाह / HRMS", labelEn: "Open HRMSFlow", cmd: "तनख़्वाह खोलो" },
  { labelHi: "ग्राहक / CRM", labelEn: "Open CRMSFlow", cmd: "ग्राहक सीआरएम खोलो" },
  { labelHi: "जीएसटी पैक डाउनलोड", labelEn: "1-Tap GST Filing Pack", cmd: "जीएसटी पैक डाउनलोड करो" },
  { labelHi: "प्लान रिन्यू / UPI", labelEn: "Self-Renew via UPI", cmd: "प्लान रिन्यू करो" },
  { labelHi: "शेयर्ड मास्टर्स", labelEn: "Shared Masters", cmd: "मास्टर पार्टी दिखाओ" },
  { labelHi: "टीम और ऑडिट", labelEn: "Team & MCA Audit", cmd: "टीम दिखाओ" },
  { labelHi: "प्रोफ़ाइल और बैकअप", labelEn: "Profile & Backup", cmd: "प्रोफ़ाइल बैकअप दिखाओ" }
];

const COMMAND_RULES = [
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
    patterns: ["स्टॉक", "गोदाम", "इन्वेंटरी", "माल", "stock", "warehouse", "godown", "inventory", "challan"]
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

export function startVoiceCapture({ lang = "hi-IN", onInterim = null, onResult = null, onError = null, onEnd = null } = {}) {
  const Ctor = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!Ctor) {
    onError?.("Voice mic not supported on this browser — tap any Hindi/English quick chip or type a command below.");
    onEnd?.();
    return null;
  }
  const rec = new Ctor();
  rec.lang = lang || "hi-IN";
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (ev) => {
    let transcript = "";
    let isFinal = false;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      transcript += ev.results[i][0]?.transcript || "";
      if (ev.results[i].isFinal) isFinal = true;
    }
    if (isFinal) onResult?.(transcript.trim());
    else onInterim?.(transcript.trim());
  };
  rec.onerror = (ev) => {
    const code = ev?.error || "error";
    const friendly = code === "not-allowed"
      ? "Microphone permission denied. Allow mic in browser settings or tap any quick chip below."
      : code === "no-speech"
      ? "No voice heard — tap Speak again or choose a quick chip."
      : `Voice capture stopped (${code}). You can type or tap a quick chip below.`;
    onError?.(friendly);
  };
  rec.onend = () => onEnd?.();
  try {
    rec.start();
    return rec;
  } catch (err) {
    onError?.(err?.message || "Could not start microphone.");
    onEnd?.();
    return null;
  }
}
