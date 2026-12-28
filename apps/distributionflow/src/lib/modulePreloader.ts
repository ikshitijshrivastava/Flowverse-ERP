const preloadedKeys = new Set<string>();

export function preloadModuleOnce(key: string, loader: () => Promise<unknown>): void {
  if (preloadedKeys.has(key)) return;
  preloadedKeys.add(key);
  try {
    void loader().catch(() => {
      preloadedKeys.delete(key);
    });
  } catch {
    preloadedKeys.delete(key);
  }
}

export function scheduleIdlePreload(
  key: string,
  loader: () => Promise<unknown>,
  timeoutMs: number = 2500
): () => void {
  if (preloadedKeys.has(key) || typeof window === 'undefined') return () => {};
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(() => preloadModuleOnce(key, loader), { timeout: timeoutMs });
    return () => win.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(() => preloadModuleOnce(key, loader), Math.min(timeoutMs, 1200));
  return () => window.clearTimeout(timer);
}

export function getPreloadedModuleKeys(): string[] {
  return Array.from(preloadedKeys);
}
