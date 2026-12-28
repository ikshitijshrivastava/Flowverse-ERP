const CHUNK_RECOVERY_TS_KEY = 'distflow_chunk_recovery_ts_v94';
const RECOVERY_COOLDOWN_MS = 20_000;

export function isDynamicChunkLoadError(errOrMessage: unknown): boolean {
  const msg =
    typeof errOrMessage === 'string'
      ? errOrMessage
      : errOrMessage instanceof Error
        ? `${errOrMessage.name} ${errOrMessage.message}`
        : String(errOrMessage ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Unable to preload CSS|Loading chunk \d+ failed/i.test(
    msg
  );
}

export function canAttemptAutoChunkRecovery(nowMs: number = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const raw = window.sessionStorage?.getItem(CHUNK_RECOVERY_TS_KEY);
    if (raw) {
      const prev = Number(raw);
      if (Number.isFinite(prev) && nowMs - prev < RECOVERY_COOLDOWN_MS) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function clearStaleCachesAndReload(): void {
  if (typeof window === 'undefined') return;
  const doReload = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('_refresh', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  try {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) =>
          Promise.all(
            regs.map((r) => {
              if (r.waiting) {
                r.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
              return r.update().catch(() => {});
            })
          )
        )
        .catch(() => {});
    }
    if ('caches' in window) {
      void window.caches
        .keys()
        .then((names) => Promise.all(names.map((n) => window.caches.delete(n).catch(() => false))))
        .finally(doReload);
      return;
    }
  } catch {
    // fall through to reload
  }
  doReload();
}

export function attemptAutoChunkRecovery(nowMs: number = Date.now()): boolean {
  if (!canAttemptAutoChunkRecovery(nowMs)) return false;
  try {
    window.sessionStorage?.setItem(CHUNK_RECOVERY_TS_KEY, String(nowMs));
  } catch {
    // ignore storage errors
  }
  clearStaleCachesAndReload();
  return true;
}

export function installVitePreloadErrorGuard(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (ev) => {
    ev.preventDefault();
    attemptAutoChunkRecovery();
  });
}
