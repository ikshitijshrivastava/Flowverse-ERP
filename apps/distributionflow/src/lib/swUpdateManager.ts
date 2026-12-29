const DRAFT_PREFIXES = ['distflow_draft_v1_', 'distflow_form_autosave_v60_'];
const RETAIL_STORE_PREFIX = 'distflow_retail_pos_store_v52_';
const RELOAD_GUARD_KEY = 'distflow_sw_reloaded_v60';

/** Checks if ANY unsaved billing, purchase, cart, or day-close draft is currently open on this device. */
export function hasAnyUnsavedDraftAnywhere(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && DRAFT_PREFIXES.some((p) => k.startsWith(p))) {
        return true;
      }
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

/**
 * Checks if any RetailFlow till on this device has unsynced offline bills or an active open shift
 * so an update NEVER interrupts an offline or busy till mid-billing.
 */
export function getTillUpdateSafetyState(): {
  hasOpenShift: boolean;
  hasUnsyncedBills: boolean;
} {
  let hasOpenShift = false;
  let hasUnsyncedBills = false;
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { hasOpenShift: false, hasUnsyncedBills: false };
    }
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(RETAIL_STORE_PREFIX)) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        shifts?: Array<{ status?: string }>;
        bills?: Array<{ syncStatus?: string }>;
      };
      if (Array.isArray(parsed.shifts) && parsed.shifts.some((s) => s?.status === 'OPEN')) {
        hasOpenShift = true;
      }
      if (Array.isArray(parsed.bills) && parsed.bills.some((b) => b?.syncStatus === 'LOCAL_ONLY' || b?.syncStatus === 'FAILED')) {
        hasUnsyncedBills = true;
      }
    }
  } catch {
    // ignore parse errors
  }
  return { hasOpenShift, hasUnsyncedBills };
}

export interface SwUpdateSafetyDecision {
  allowed: boolean;
  reason: 'SAFE' | 'OFFLINE_BLOCKED' | 'DRAFT_OPEN' | 'TILL_UNSYNCED_OFFLINE_GUARD';
  messageEn: string;
  messageHinglish: string;
}

/**
 * Phase 62: Strictly blocks Service Worker updates that could break a till until the device is online
 * AND has no unsaved draft open!
 */
export function canSafelyActivateSwUpdate(overrides?: {
  isOnline?: boolean;
  hasOpenDraft?: boolean;
  hasUnsyncedBills?: boolean;
  allowWithUnsyncedWhenOnline?: boolean;
}): SwUpdateSafetyDecision {
  const isOnline =
    typeof overrides?.isOnline === 'boolean'
      ? overrides.isOnline
      : typeof navigator !== 'undefined'
        ? navigator.onLine !== false
        : true;

  if (!isOnline) {
    return {
      allowed: false,
      reason: 'OFFLINE_BLOCKED',
      messageEn: 'App update is paused while offline so your till keeps working safely; it will activate once internet returns.',
      messageHinglish: 'ऑफ़लाइन होने के कारण अपडेट रोका गया है ताकि आपका Till सुरक्षित चलता रहे; इंटरनेट आते ही अपडेट लागू होगा।'
    };
  }

  const hasDraft =
    typeof overrides?.hasOpenDraft === 'boolean' ? overrides.hasOpenDraft : hasAnyUnsavedDraftAnywhere();
  if (hasDraft) {
    return {
      allowed: false,
      reason: 'DRAFT_OPEN',
      messageEn: 'Finish or save your open cart or draft first before refreshing into the new version.',
      messageHinglish: 'नया वर्ज़न खोलने से पहले अपना अधूरा कार्ट या ड्राफ्ट सेव कर लें।'
    };
  }

  const tillState = getTillUpdateSafetyState();
  const hasUnsynced =
    typeof overrides?.hasUnsyncedBills === 'boolean' ? overrides.hasUnsyncedBills : tillState.hasUnsyncedBills;
  if (hasUnsynced && !overrides?.allowWithUnsyncedWhenOnline) {
    return {
      allowed: false,
      reason: 'TILL_UNSYNCED_OFFLINE_GUARD',
      messageEn: 'Wait for pending offline bills to sync before applying the update on this till.',
      messageHinglish: 'इस Till पर अपडेट लागू करने से पहले बाकी ऑफ़लाइन बिलों को सिंक होने दें।'
    };
  }

  return {
    allowed: true,
    reason: 'SAFE',
    messageEn: 'Safe to update now.',
    messageHinglish: 'अभी अपडेट करना सुरक्षित है।'
  };
}

let waitingWorkerRef: ServiceWorker | null = null;
let watcherInstalled = false;

function activateWaitingWorker(worker: ServiceWorker): void {
  try {
    worker.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    // ignore postMessage errors
  }
}

function handleWaitingWorker(worker: ServiceWorker): void {
  waitingWorkerRef = worker;
  const safety = canSafelyActivateSwUpdate();
  if (safety.allowed) {
    activateWaitingWorker(worker);
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('distflow-sw-update-waiting', { detail: safety }));
  }
}

export function installSwUpdateWatcher(): void {
  if (watcherInstalled || typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  watcherInstalled = true;

  let refreshing = false;
  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener?.('controllerchange', () => {
    // First-time SW claim (no prior controller): never force a mid-boot reload!
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshing) return;
    // Never reload while offline — keep the running till alive!
    if (navigator.onLine === false) return;
    try {
      const lastMs = Number(window.sessionStorage?.getItem(RELOAD_GUARD_KEY) || '0');
      if (Date.now() - lastMs < 10_000) return;
      window.sessionStorage?.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // ignore sessionStorage errors
    }
    refreshing = true;
    window.location.reload();
  });

  const wireRegistration = (reg: ServiceWorkerRegistration | undefined) => {
    if (!reg) return;
    if (reg.waiting) {
      handleWaitingWorker(reg.waiting);
    }
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          handleWaitingWorker(installing);
        }
      });
    });
    if (navigator.onLine !== false) {
      void reg.update().catch(() => {});
    }
  };

  void navigator.serviceWorker.getRegistration?.().then(wireRegistration).catch(() => {});

  window.addEventListener?.('online', () => {
    void navigator.serviceWorker.getRegistration?.().then((reg) => {
      if (reg?.waiting) handleWaitingWorker(reg.waiting);
      void reg?.update().catch(() => {});
    }).catch(() => {});
  });

  document.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine !== false) {
      void navigator.serviceWorker.getRegistration?.().then((reg) => {
        if (reg?.waiting) handleWaitingWorker(reg.waiting);
        void reg?.update().catch(() => {});
      }).catch(() => {});
    }
  });
}

/** Explicitly activates any waiting Service Worker ONLY when online so a till is never broken offline. */
export async function applyPendingSwUpdateNow(): Promise<{ applied: boolean; reason: SwUpdateSafetyDecision['reason'] }> {
  if (typeof window === 'undefined') return { applied: false, reason: 'OFFLINE_BLOCKED' };
  const safety = canSafelyActivateSwUpdate({ allowWithUnsyncedWhenOnline: true });
  if (!safety.allowed) {
    return { applied: false, reason: safety.reason };
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration?.();
      const target = waitingWorkerRef ?? reg?.waiting ?? null;
      if (target) {
        activateWaitingWorker(target);
        window.setTimeout(() => window.location.reload(), 800);
        return { applied: true, reason: 'SAFE' };
      }
      await reg?.update().catch(() => {});
    }
  } catch {
    // ignore and reload directly when online
  }
  window.location.reload();
  return { applied: true, reason: 'SAFE' };
}
