import type { SuiteProductId } from '../types/domain';
import type { AppTabId } from './helpIndex';
import { getIstDateTimeIso } from './istDate';

const BOOT_CACHE_KEY = 'distflow_boot_shell_cache_v58';

export interface BootShellSnapshot {
  tenantId: string;
  companyName: string;
  lastTab: AppTabId;
  lastProduct: SuiteProductId;
  cachedAt: string;
}

export function loadBootShellSnapshot(): BootShellSnapshot | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(BOOT_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<BootShellSnapshot>;
      if (parsed && typeof parsed.tenantId === 'string' && typeof parsed.lastTab === 'string') {
        return {
          tenantId: parsed.tenantId,
          companyName: typeof parsed.companyName === 'string' ? parsed.companyName : '',
          lastTab: parsed.lastTab as AppTabId,
          lastProduct: parsed.lastProduct === 'RETAILFLOW' ? 'RETAILFLOW' : 'DISTRIBUTIONFLOW',
          cachedAt: typeof parsed.cachedAt === 'string' ? parsed.cachedAt : getIstDateTimeIso()
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveBootShellSnapshot(input: {
  tenantId: string;
  companyName: string;
  lastTab: AppTabId;
  lastProduct: SuiteProductId;
}): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const payload: BootShellSnapshot = {
        tenantId: input.tenantId,
        companyName: input.companyName,
        lastTab: input.lastTab,
        lastProduct: input.lastProduct,
        cachedAt: getIstDateTimeIso()
      };
      window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(payload));
    }
  } catch {
    // ignore quota errors
  }
}
