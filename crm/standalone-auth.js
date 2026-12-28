// CRMSFlow Standalone Bootstrap (https://crmsflow.pages.dev)
// Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`) and Authentication.
import { FLOWVERSE_VERSION } from "/firebase-config.js";

if (!window.FlowVerseCrmStandaloneLoaded) {
  window.FlowVerseCrmStandaloneLoaded = true;
  console.info(`[CRMSFlow Standalone v${FLOWVERSE_VERSION}] Unified FlowVerse-ERP Firebase project active.`);
}
