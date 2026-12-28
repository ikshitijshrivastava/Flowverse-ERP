import type { ProductSKU } from '../types/domain';
import { getIstDateTimeIso } from './istDate';

const PHOTO_STORE_PREFIX = 'distflow_retail_tile_photos_v63_';
const USAGE_STORE_PREFIX = 'distflow_retail_item_usage_v63_';

export const MAX_PICTURE_TILES = 30;
export const MAX_COMPRESSED_TILE_BYTES = 26_000; // ~25 KB per compressed thumbnail

export interface StoredTilePhoto {
  skuId: string;
  dataUrl: string;
  bytes: number;
  updatedAtIst: string;
}

const memoryPhotos = new Map<string, Record<string, StoredTilePhoto>>();
const memoryUsage = new Map<string, Record<string, number>>();

export function loadRetailTilePhotos(tenantId: string): Record<string, StoredTilePhoto> {
  const key = `${PHOTO_STORE_PREFIX}${tenantId || 'default'}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, StoredTilePhoto>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch { /* fallback */ }
  return memoryPhotos.get(key) ?? {};
}

export function saveRetailTilePhoto(
  tenantId: string,
  skuId: string,
  dataUrl: string
): { ok: true; photos: Record<string, StoredTilePhoto>; bytes: number } | { ok: false; error: string } {
  const clean = (dataUrl || '').trim();
  if (!clean.startsWith('data:image/')) {
    return { ok: false, error: 'Please pick a valid photo from your camera or gallery and try again.' };
  }
  const approxBytes = Math.round((clean.length * 3) / 4);
  if (approxBytes > MAX_COMPRESSED_TILE_BYTES * 2) {
    return { ok: false, error: 'This photo is too large, so pick a smaller photo or retake it closer.' };
  }

  const key = `${PHOTO_STORE_PREFIX}${tenantId || 'default'}`;
  const newEntry: StoredTilePhoto = {
    skuId,
    dataUrl: clean,
    bytes: approxBytes,
    updatedAtIst: getIstDateTimeIso()
  };
  const existingOthers = Object.values(loadRetailTilePhotos(tenantId))
    .filter((item) => item.skuId !== skuId)
    .sort((a, b) => b.updatedAtIst.localeCompare(a.updatedAtIst))
    .slice(0, MAX_PICTURE_TILES - 1);
  const trimmed: Record<string, StoredTilePhoto> = {};
  for (const item of [newEntry, ...existingOthers]) {
    trimmed[item.skuId] = item;
  }

  memoryPhotos.set(key, trimmed);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(trimmed));
    }
  } catch { /* keep in memory */ }

  return { ok: true, photos: trimmed, bytes: approxBytes };
}

export function removeRetailTilePhoto(tenantId: string, skuId: string): Record<string, StoredTilePhoto> {
  const key = `${PHOTO_STORE_PREFIX}${tenantId || 'default'}`;
  const current = { ...loadRetailTilePhotos(tenantId) };
  delete current[skuId];
  memoryPhotos.set(key, current);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(current));
    }
  } catch { /* ignore */ }
  return current;
}

export async function compressImageFileForTile(file: File, maxDim: number = 144): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the chosen photo, so please pick it again.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not open photo'));
      el.src = rawDataUrl;
    });
    const canvas = document.createElement('canvas');
    const ratio = Math.min(maxDim / Math.max(1, img.width), maxDim / Math.max(1, img.height), 1);
    canvas.width = Math.max(32, Math.round(img.width * ratio));
    canvas.height = Math.max(32, Math.round(img.height * ratio));
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.62);
    return compressed.startsWith('data:image/') ? compressed : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

export function loadRetailItemUsageCounts(tenantId: string): Record<string, number> {
  const key = `${USAGE_STORE_PREFIX}${tenantId || 'default'}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch { /* fallback */ }
  return memoryUsage.get(key) ?? {};
}

export function recordRetailItemUsage(tenantId: string, skuId: string): Record<string, number> {
  const key = `${USAGE_STORE_PREFIX}${tenantId || 'default'}`;
  const counts = { ...loadRetailItemUsageCounts(tenantId) };
  counts[skuId] = (counts[skuId] ?? 0) + 1;
  memoryUsage.set(key, counts);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(counts));
    }
  } catch { /* ignore */ }
  return counts;
}

export function selectTop30MostUsedItems(
  products: ProductSKU[],
  tenantId: string,
  limit: number = MAX_PICTURE_TILES
): ProductSKU[] {
  const usage = loadRetailItemUsageCounts(tenantId);
  const photos = loadRetailTilePhotos(tenantId);
  const active = products.filter((p) => p.active !== false);
  return [...active]
    .sort((a, b) => {
      const scoreA = (usage[a.id] ?? 0) * 10 + (a.quickKeyFavorite ? 5 : 0) + (photos[a.id] ? 2 : 0);
      const scoreB = (usage[b.id] ?? 0) * 10 + (b.quickKeyFavorite ? 5 : 0) + (photos[b.id] ? 2 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name);
    })
    .slice(0, Math.min(MAX_PICTURE_TILES, Math.max(1, limit)));
}
