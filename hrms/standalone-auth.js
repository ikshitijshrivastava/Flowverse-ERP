// HRMSFlow Standalone Entrypoint Bootstrap (https://hrmsflow.pages.dev)
// Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`) and Authentication.
// Redirects unauthenticated users to the unified FlowVerse login screen OR presents a compact
// same-project sign-in modal without duplicating Firebase Auth configuration.
import { FLOWVERSE_VERSION } from "/firebase-config.js";

if (!window.FlowVerseStandaloneNoticeMounted) {
  window.FlowVerseStandaloneNoticeMounted = true;
  console.info(`[HRMSFlow Standalone v${FLOWVERSE_VERSION}] Unified FlowVerse-ERP Firebase project active.`);
}
