import type { OfflineCashierManifest, OfflineReadinessReport } from '../types/domain';
import { getIstDateTimeIso } from './istDate';

export const OFFLINE_CASHIER_CACHE_NAME = 'retailflow-cashier-offline-v62';
export const OFFLINE_CASHIER_MANIFEST_URL = '/offline-cashier-manifest.json';

function hasCacheStorage(): boolean {
  return typeof window !== 'undefined' && 'caches' in window && typeof window.caches?.match === 'function';
}

function isSwControlled(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && Boolean(navigator.serviceWorker?.controller);
}

/**
 * Loads `/offline-cashier-manifest.json` (checks Cache Storage first when offline, network when online).
 */
export async function loadOfflineCashierManifest(
  fetchImpl?: typeof fetch
): Promise<OfflineCashierManifest | null> {
  const doFetch = fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);

  // Try Cache Storage first when offline so verification works 100% offline!
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline && hasCacheStorage()) {
    try {
      const cached = await window.caches.match(OFFLINE_CASHIER_MANIFEST_URL, { ignoreSearch: true });
      if (cached) {
        const parsed = (await cached.json()) as OfflineCashierManifest;
        if (parsed && Array.isArray(parsed.urls)) return parsed;
      }
    } catch {
      // fall through
    }
  }

  if (doFetch) {
    try {
      const res = await doFetch(OFFLINE_CASHIER_MANIFEST_URL, { cache: 'no-store' });
      if (res.ok) {
        const parsed = (await res.json()) as OfflineCashierManifest;
        if (parsed && Array.isArray(parsed.urls)) return parsed;
      }
    } catch {
      // fall back to Cache Storage
    }
  }

  if (hasCacheStorage()) {
    try {
      const cached = await window.caches.match(OFFLINE_CASHIER_MANIFEST_URL, { ignoreSearch: true });
      if (cached) {
        const parsed = (await cached.json()) as OfflineCashierManifest;
        if (parsed && Array.isArray(parsed.urls)) return parsed;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Verifies EVERY required cashier asset from `/offline-cashier-manifest.json` against real browser Cache Storage.
 * Returns `status: 'READY'` (GREEN) ONLY when `totalCount > 0` AND `missingUrls.length === 0`.
 */
export async function checkCashierOfflineReadiness(options?: {
  manifestOverride?: OfflineCashierManifest | null;
  cacheMatchOverride?: (url: string) => Promise<boolean>;
  swControlledOverride?: boolean;
}): Promise<OfflineReadinessReport> {
  const checkedAtIst = getIstDateTimeIso();
  const swControlled =
    typeof options?.swControlledOverride === 'boolean' ? options.swControlledOverride : isSwControlled();

  const manifest =
    options?.manifestOverride !== undefined
      ? options.manifestOverride
      : await loadOfflineCashierManifest();

  if (!manifest || !Array.isArray(manifest.urls) || manifest.urls.length === 0) {
    return {
      status: 'NOT_READY',
      cachedCount: 0,
      totalCount: 0,
      missingUrls: [],
      totalGzipKb: 0,
      swControlled,
      checkedAtIst,
      error: 'Offline cashier manifest is not cached yet. Tap Prepare for offline while online.'
    };
  }

  const urls = Array.from(new Set(manifest.urls));
  const missingUrls: string[] = [];
  let cachedCount = 0;

  for (const url of urls) {
    let found = false;
    if (options?.cacheMatchOverride) {
      found = await options.cacheMatchOverride(url);
    } else if (hasCacheStorage()) {
      try {
        const hit =
          (await window.caches.match(url, { ignoreSearch: true })) ??
          (url === '/' ? await window.caches.match('/index.html', { ignoreSearch: true }) : undefined);
        found = Boolean(hit);
      } catch {
        found = false;
      }
    }
    if (found) cachedCount += 1;
    else missingUrls.push(url);
  }

  const totalCount = urls.length;
  const totalGzipKb = Math.round(((manifest.totalGzipBytes || 0) / 1024) * 10) / 10;
  const status: OfflineReadinessReport['status'] =
    totalCount > 0 && missingUrls.length === 0
      ? 'READY'
      : cachedCount > 0
        ? 'PARTIAL'
        : 'NOT_READY';

  return {
    status,
    cachedCount,
    totalCount,
    missingUrls,
    totalGzipKb,
    swControlled,
    checkedAtIst
  };
}

/**
 * One-tap "Prepare for offline" action:
 * Downloads & caches every missing cashier asset into dedicated Cache Storage,
 * checks Service Worker registration, and re-verifies 100% readiness.
 */
export async function prepareCashierForOffline(options?: {
  onProgress?: (cached: number, total: number) => void;
  manifestOverride?: OfflineCashierManifest | null;
  fetchImpl?: typeof fetch;
}): Promise<OfflineReadinessReport> {
  const checkedAtIst = getIstDateTimeIso();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cur = await checkCashierOfflineReadiness({ manifestOverride: options?.manifestOverride });
    return {
      ...cur,
      error: 'You are offline right now, so connect to internet once to finish caching missing cashier files.'
    };
  }

  const doFetch = options?.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const manifest =
    options?.manifestOverride !== undefined
      ? options.manifestOverride
      : await loadOfflineCashierManifest(doFetch ?? undefined);

  if (!manifest || manifest.urls.length === 0 || !hasCacheStorage() || !doFetch) {
    return {
      status: 'NOT_READY',
      cachedCount: 0,
      totalCount: manifest?.urls.length ?? 0,
      missingUrls: manifest?.urls ?? [],
      totalGzipKb: Math.round(((manifest?.totalGzipBytes || 0) / 1024) * 10) / 10,
      swControlled: isSwControlled(),
      checkedAtIst,
      error: 'Browser Cache Storage is unavailable in this environment, so offline caching could not complete.'
    };
  }

  const cache = await window.caches.open(OFFLINE_CASHIER_CACHE_NAME);

  // Always cache the manifest itself so offline reloads can verify readiness!
  try {
    const manifestRes = await doFetch(OFFLINE_CASHIER_MANIFEST_URL, { cache: 'no-store' });
    if (manifestRes.ok) {
      await cache.put(OFFLINE_CASHIER_MANIFEST_URL, manifestRes.clone());
    }
  } catch {
    // ignore if synthetic manifest in tests
  }

  const urls = Array.from(new Set(manifest.urls));
  let done = 0;
  for (const url of urls) {
    try {
      const existing = await window.caches.match(url, { ignoreSearch: true });
      if (!existing) {
        const res = await doFetch(url, { cache: 'reload' });
        if (res.ok) {
          await cache.put(url, res.clone());
        }
      }
    } catch {
      // missing URL will be reported cleanly by checkCashierOfflineReadiness
    }
    done += 1;
    options?.onProgress?.(done, urls.length);
  }

  // Gently ask Service Worker to check for updates ONLY while online
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration?.();
      await reg?.update().catch(() => {});
    }
  } catch {
    // ignore
  }

  return checkCashierOfflineReadiness({ manifestOverride: manifest });
}
