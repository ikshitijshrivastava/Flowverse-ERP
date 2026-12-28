import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bDataMode,
  B2bMarketplaceDocCategory,
  B2bMarketplaceDocFileKind,
  B2bMarketplaceDocument
} from '../types/domain';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { generateDocumentId } from './idGenerator';

const LIVE_MKT_DOCS_KEY = 'distflow_b2b_marketplace_docs_live_v86';
const DEMO_MKT_DOCS_KEY = 'distflow_b2b_marketplace_docs_demo_v86';

export const MAX_MARKETPLACE_IMAGE_DATAURL_BYTES = 240 * 1024;
export const MAX_MARKETPLACE_RAW_DOC_BYTES = 340 * 1024;
export const MAX_MARKETPLACE_FILE_DATAURL_BYTES = 480 * 1024;
export const MAX_LOCAL_CACHE_BYTES = 1500 * 1024;

export interface B2bLocalMarketplaceDocsStore {
  documents: B2bMarketplaceDocument[];
}

const memLive: B2bLocalMarketplaceDocsStore = { documents: [] };
const memDemo: B2bLocalMarketplaceDocsStore = { documents: [] };

export function computeMarketplaceContentFingerprint(
  dataUrl: string,
  fileName: string,
  fileKind: B2bMarketplaceDocFileKind
): string {
  const payload = `${fileKind}|${(fileName || '').trim().toLowerCase()}|${dataUrl.length}|${dataUrl.slice(0, 256)}|${dataUrl.slice(-256)}`;
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fp_${(h >>> 0).toString(16).padStart(8, '0')}_${dataUrl.length}`;
}

export function detectDuplicateMarketplaceDoc(
  existingDocs: readonly B2bMarketplaceDocument[],
  distributorTenantId: string,
  contentHash: string,
  title: string,
  fileName: string
): B2bMarketplaceDocument | null {
  const cleanTitle = (title || '').trim().toLowerCase();
  const cleanFile = (fileName || '').trim().toLowerCase();
  return (
    existingDocs.find(
      (d) =>
        d.active &&
        d.distributorTenantId === distributorTenantId &&
        ((d.contentHash && d.contentHash === contentHash) ||
          (d.title.trim().toLowerCase() === cleanTitle && d.fileName.trim().toLowerCase() === cleanFile))
    ) ?? null
  );
}

export function isMarketplaceDocExpired(docItem: B2bMarketplaceDocument, todayIso: string = getIstDateIso()): boolean {
  if (!docItem.expiresAtIso) return false;
  return docItem.expiresAtIso < todayIso;
}

export function loadLocalB2bMarketplaceDocsStore(mode: B2bDataMode): B2bLocalMarketplaceDocsStore {
  const key = mode === 'LIVE' ? LIVE_MKT_DOCS_KEY : DEMO_MKT_DOCS_KEY;
  const fallback = mode === 'LIVE' ? memLive : memDemo;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { documents: [...fallback.documents] };
    const raw = window.localStorage.getItem(key);
    if (!raw) return { documents: [...fallback.documents] };
    const parsed = JSON.parse(raw) as Partial<B2bLocalMarketplaceDocsStore>;
    return {
      documents: Array.isArray(parsed.documents)
        ? parsed.documents.filter((d) => d.dataMode === mode)
        : []
    };
  } catch {
    return { documents: [...fallback.documents] };
  }
}

export function saveLocalB2bMarketplaceDocsStore(mode: B2bDataMode, next: B2bLocalMarketplaceDocsStore): void {
  const filteredDocs = next.documents.filter((d) => d.dataMode === mode);
  if (mode === 'LIVE') memLive.documents = [...filteredDocs];
  else memDemo.documents = [...filteredDocs];
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    let runningBytes = 0;
    const safeDocs = filteredDocs.map((d) => {
      const sz = d.dataUrl ? d.dataUrl.length : 0;
      if (runningBytes + sz <= MAX_LOCAL_CACHE_BYTES) {
        runningBytes += sz;
        return d;
      }
      return { ...d, dataUrl: '' };
    });
    window.localStorage.setItem(
      mode === 'LIVE' ? LIVE_MKT_DOCS_KEY : DEMO_MKT_DOCS_KEY,
      JSON.stringify({ documents: safeDocs })
    );
  } catch {
    // Ignore restricted storage errors; cloud remains source of truth
  }
}

export function clearLocalB2bMarketplaceDocsStore(mode: B2bDataMode | 'ALL' = 'ALL'): void {
  if (mode === 'ALL' || mode === 'LIVE') {
    memLive.documents = [];
    try { window.localStorage.removeItem(LIVE_MKT_DOCS_KEY); } catch { /* ignore */ }
  }
  if (mode === 'ALL' || mode === 'DEMO_SANDBOX') {
    memDemo.documents = [];
    try { window.localStorage.removeItem(DEMO_MKT_DOCS_KEY); } catch { /* ignore */ }
  }
}

export function detectMarketplaceFileKind(fileName: string, mimeType: string): B2bMarketplaceDocFileKind | null {
  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (lowerMime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/.test(lowerName)) return 'IMAGE';
  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) return 'PDF';
  if (
    lowerMime.includes('spreadsheet') ||
    lowerMime.includes('excel') ||
    lowerMime === 'text/csv' ||
    /\.(xlsx|xls|csv)$/.test(lowerName)
  ) {
    return 'EXCEL';
  }
  return null;
}

export function validateDataUrlMagicHeader(dataUrl: string, fileKind: B2bMarketplaceDocFileKind, fileName: string): boolean {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return false;
  const b64 = dataUrl.slice(commaIdx + 1, commaIdx + 48);
  if (!b64) return false;
  if (fileKind === 'PDF') return b64.startsWith('JVBERi0');
  if (fileKind === 'EXCEL') {
    if (fileName.toLowerCase().endsWith('.csv')) return dataUrl.length > commaIdx + 4;
    return b64.startsWith('UEsD') || b64.startsWith('0M8R4');
  }
  return dataUrl.startsWith('data:image/');
}

export function triggerFastMarketplaceDownload(docItem: B2bMarketplaceDocument): boolean {
  if (!docItem.dataUrl || typeof document === 'undefined') return false;
  try {
    const a = document.createElement('a');
    let revokeUrl: string | null = null;
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && docItem.dataUrl.includes(';base64,')) {
      const [header, b64] = docItem.dataUrl.split(';base64,');
      const mime = header.replace('data:', '') || docItem.mimeType || 'application/octet-stream';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      revokeUrl = URL.createObjectURL(blob);
      a.href = revokeUrl;
    } else {
      a.href = docItem.dataUrl;
    }
    a.download = docItem.fileName || `${docItem.title}.bin`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revokeUrl) {
      setTimeout(() => URL.revokeObjectURL(revokeUrl!), 4000);
    }
    return true;
  } catch {
    return false;
  }
}

export function formatIstTimestampBadge(iso: string): string {
  if (!iso) return 'IST';
  const clean = iso.replace('T', ' ').slice(0, 16);
  return `${clean} IST`;
}

export function describeMarketplaceDocCategory(cat: B2bMarketplaceDocCategory, lang: AppLanguage = 'en'): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  if (cat === 'CATALOGUE') return isHi ? 'सामान की लिस्ट (कैटलॉग)' : 'Product Catalogue';
  if (cat === 'PRICE_LIST') return isHi ? 'रेट लिस्ट' : 'Price List';
  return isHi ? 'ऑफ़र और स्कीम' : 'Trade Scheme / Offer';
}

export async function prepareMarketplaceFileUpload(file: File): Promise<
  | { ok: true; fileKind: B2bMarketplaceDocFileKind; mimeType: string; sizeBytes: number; dataUrl: string; contentHash: string }
  | { ok: false; error: string }
> {
  if (!file) return { ok: false, error: 'Please select a file (Photo, PDF, or Excel/CSV).' };
  const fileKind = detectMarketplaceFileKind(file.name, file.type);
  if (!fileKind) {
    return { ok: false, error: 'Supported formats: Photos (JPG/PNG/WebP), PDF (.pdf), or Excel/CSV (.xlsx, .xls, .csv).' };
  }

  const readAsDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file from device.'));
      reader.readAsDataURL(blob);
    });

  if (fileKind === 'PDF' || fileKind === 'EXCEL') {
    if (file.size === 0) return { ok: false, error: 'Selected file is empty (0 bytes).' };
    if (file.size > MAX_MARKETPLACE_RAW_DOC_BYTES) {
      return {
        ok: false,
        error: `${fileKind} file is ${Math.round(file.size / 1024)} KB — free Firebase Spark limit is 340 KB raw (compress PDF/Excel or upload clear page photos).`
      };
    }
    const dataUrl = await readAsDataUrl(file);
    if (dataUrl.length > MAX_MARKETPLACE_FILE_DATAURL_BYTES) {
      return { ok: false, error: `${fileKind} exceeds free cloud document size limit (480 KB encoded).` };
    }
    if (!validateDataUrlMagicHeader(dataUrl, fileKind, file.name)) {
      return { ok: false, error: `Invalid ${fileKind} file content — please select a genuine ${fileKind} file.` };
    }
    const fallbackMime =
      fileKind === 'PDF'
        ? 'application/pdf'
        : file.name.toLowerCase().endsWith('.csv')
          ? 'text/csv'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const contentHash = computeMarketplaceContentFingerprint(dataUrl, file.name, fileKind);
    return { ok: true, fileKind, mimeType: file.type || fallbackMime, sizeBytes: dataUrl.length, dataUrl, contentHash };
  }

  try {
    const rawDataUrl = await readAsDataUrl(file);
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      if (rawDataUrl.length > MAX_MARKETPLACE_IMAGE_DATAURL_BYTES) {
        return { ok: false, error: 'Image is too large for free-tier cloud storage (max 240 KB).' };
      }
      const contentHash = computeMarketplaceContentFingerprint(rawDataUrl, file.name, 'IMAGE');
      return { ok: true, fileKind: 'IMAGE', mimeType: file.type || 'image/jpeg', sizeBytes: rawDataUrl.length, dataUrl: rawDataUrl, contentHash };
    }
    const compressed = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const passes: Array<[number, number]> = [
            [1100, 0.72],
            [900, 0.55],
            [720, 0.42]
          ];
          let out = rawDataUrl;
          for (const [maxEdge, quality] of passes) {
            const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) break;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            out = canvas.toDataURL('image/jpeg', quality);
            if (out.length <= MAX_MARKETPLACE_IMAGE_DATAURL_BYTES) break;
          }
          resolve(out);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
    if (compressed.length > MAX_MARKETPLACE_IMAGE_DATAURL_BYTES) {
      return { ok: false, error: 'Compressed photo still exceeds 240 KB — please crop closer and re-upload.' };
    }
    const contentHash = computeMarketplaceContentFingerprint(compressed, file.name, 'IMAGE');
    return { ok: true, fileKind: 'IMAGE', mimeType: 'image/jpeg', sizeBytes: compressed.length, dataUrl: compressed, contentHash };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to process photo.' };
  }
}

export function createB2bMarketplaceDocument(input: {
  distributorTenantId: string;
  distributorBusinessName: string;
  category: B2bMarketplaceDocCategory;
  title: string;
  description?: string;
  fileName: string;
  fileKind: B2bMarketplaceDocFileKind;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  contentHash?: string;
  expiresAtIso?: string;
  scope?: 'ALL_RETAILERS' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP';
  targetRetailerTenantId?: string;
  targetRetailerName?: string;
  retailerGroupId?: string;
  retailerGroupName?: string;
  visibleToRetailerTenantIds?: string[];
  publishedBy: string;
  dataMode?: B2bDataMode;
  timestampIst?: string;
  existingDocs?: readonly B2bMarketplaceDocument[];
}): { ok: true; document: B2bMarketplaceDocument } | { ok: false; error: string; duplicateOfId?: string } {
  const title = (input.title || '').trim();
  if (title.length < 2) return { ok: false, error: 'Document title is required (min 2 characters).' };
  if (!input.dataUrl) return { ok: false, error: 'Attach a Photo, PDF, or Excel file before publishing.' };
  const scope = input.scope ?? 'ALL_RETAILERS';
  if (scope === 'RETAILER_SPECIFIC' && !input.targetRetailerTenantId?.trim()) {
    return { ok: false, error: 'Select the specific retailer for a private document.' };
  }
  const groupMembers = Array.from(new Set((input.visibleToRetailerTenantIds ?? []).map((id) => id.trim()).filter(Boolean)));
  if (scope === 'RETAILER_GROUP' && groupMembers.length === 0) {
    return { ok: false, error: 'Select a retailer group with at least 1 connected retailer.' };
  }
  const contentHash =
    input.contentHash || computeMarketplaceContentFingerprint(input.dataUrl, input.fileName, input.fileKind);
  if (input.existingDocs && input.existingDocs.length > 0) {
    const dup = detectDuplicateMarketplaceDoc(input.existingDocs, input.distributorTenantId, contentHash, title, input.fileName);
    if (dup) {
      return {
        ok: false,
        duplicateOfId: dup.id,
        error: `Duplicate file blocked: "${dup.title}" (${dup.fileName}) is already published.`
      };
    }
  }
  const nowIst = input.timestampIst || getIstDateTimeIso();
  return {
    ok: true,
    document: {
      id: generateDocumentId('b2bdoc'),
      distributorTenantId: input.distributorTenantId,
      distributorBusinessName: input.distributorBusinessName,
      category: input.category,
      title,
      description: input.description?.trim() || undefined,
      fileName: input.fileName,
      fileKind: input.fileKind,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      dataUrl: input.dataUrl,
      scope,
      publicDistributorTenantId: scope === 'ALL_RETAILERS' ? input.distributorTenantId : undefined,
      targetRetailerTenantId: scope === 'RETAILER_SPECIFIC' ? input.targetRetailerTenantId?.trim() : undefined,
      targetRetailerName: scope === 'RETAILER_SPECIFIC' ? input.targetRetailerName?.trim() : undefined,
      retailerGroupId: scope === 'RETAILER_GROUP' ? input.retailerGroupId?.trim() : undefined,
      retailerGroupName: scope === 'RETAILER_GROUP' ? input.retailerGroupName?.trim() : undefined,
      visibleToRetailerTenantIds: scope === 'RETAILER_GROUP' ? groupMembers : undefined,
      contentHash,
      expiresAtIso: input.expiresAtIso?.trim() || undefined,
      publishedAtIst: nowIst,
      updatedAtIst: nowIst,
      publishedBy: input.publishedBy || 'Owner',
      active: true,
      dataMode: input.dataMode ?? 'LIVE'
    }
  };
}

export function listVisibleMarketplaceDocsForRetailer(input: {
  retailerTenantId: string;
  connections: readonly B2bBusinessConnection[];
  documents: readonly B2bMarketplaceDocument[];
  categoryFilter?: B2bMarketplaceDocCategory | 'ALL';
  distributorFilter?: string | 'ALL';
  todayIso?: string;
}): B2bMarketplaceDocument[] {
  const todayIso = input.todayIso || getIstDateIso();
  const activeDistIds = new Set(
    input.connections
      .filter((c) => c.retailerTenantId === input.retailerTenantId && c.status === 'ACTIVE')
      .map((c) => c.distributorTenantId)
  );
  return input.documents
    .filter((docItem) => {
      if (!docItem.active) return false;
      if (isMarketplaceDocExpired(docItem, todayIso)) return false;
      if (!activeDistIds.has(docItem.distributorTenantId)) return false;
      if (docItem.scope === 'RETAILER_SPECIFIC' && docItem.targetRetailerTenantId !== input.retailerTenantId) return false;
      if (docItem.scope === 'RETAILER_GROUP' && !(docItem.visibleToRetailerTenantIds ?? []).includes(input.retailerTenantId)) return false;
      if (input.categoryFilter && input.categoryFilter !== 'ALL' && docItem.category !== input.categoryFilter) return false;
      if (input.distributorFilter && input.distributorFilter !== 'ALL' && docItem.distributorTenantId !== input.distributorFilter) return false;
      return true;
    })
    .sort((a, b) => (b.publishedAtIst || '').localeCompare(a.publishedAtIst || ''));
}
