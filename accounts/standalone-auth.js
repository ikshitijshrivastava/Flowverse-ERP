// AccountsFlow-ERP Standalone Auth Helper (v62.1.0 — accountsflow-erp.pages.dev)
// Uses identical FlowVerse-ERP Firebase project (`flowverse-erp`) & FlowVerse Guard SSO!
window.__FV_STANDALONE_APP_ID = "accounts";
window.__FV_STANDALONE_APP_NAME = "AccountsFlow-ERP";
if (typeof window !== "undefined") {
  window.addEventListener("flowverse:ready", () => {
    document.documentElement.setAttribute("data-accountsflow-standalone", "ready");
  });
}
