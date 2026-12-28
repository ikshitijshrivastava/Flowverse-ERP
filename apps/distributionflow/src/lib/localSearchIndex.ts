export interface SearchableItemDoc {
  id: string;
  name: string;
  skuCode?: string;
  barcode?: string;
  brand?: string;
  category?: string;
  nicknames?: string[];
}

export interface SearchHit {
  id: string;
  score: number;
}

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097F]+/)
    .filter((t) => t.length >= 1);
}

export class LocalItemSearchIndex {
  private docs = new Map<string, SearchableItemDoc>();
  private barcodeMap = new Map<string, string>();
  private prefixIndex = new Map<string, Set<string>>();

  addAll(items: readonly SearchableItemDoc[]): void {
    this.docs.clear();
    this.barcodeMap.clear();
    this.prefixIndex.clear();
    for (const item of items) this.add(item);
  }

  add(item: SearchableItemDoc): void {
    this.docs.set(item.id, item);
    const bc = (item.barcode || '').trim().toLowerCase();
    if (bc) this.barcodeMap.set(bc, item.id);

    const fields = [item.name, item.skuCode || '', item.brand || '', item.category || '', ...(item.nicknames ?? [])];
    for (const field of fields) {
      for (const tok of tokenize(field)) {
        const maxPref = Math.min(tok.length, 10);
        for (let len = 1; len <= maxPref; len++) {
          const pref = tok.slice(0, len);
          let bucket = this.prefixIndex.get(pref);
          if (!bucket) {
            bucket = new Set<string>();
            this.prefixIndex.set(pref, bucket);
          }
          bucket.add(item.id);
        }
      }
    }
  }

  size(): number {
    return this.docs.size;
  }

  search(query: string, limit: number = 50): SearchHit[] {
    const raw = (query || '').trim().toLowerCase();
    if (!raw) {
      const out: SearchHit[] = [];
      for (const id of this.docs.keys()) {
        out.push({ id, score: 1 });
        if (out.length >= limit) break;
      }
      return out;
    }

    const exactBc = this.barcodeMap.get(raw);
    if (exactBc) return [{ id: exactBc, score: 1000 }];

    const qTokens = tokenize(raw);
    if (qTokens.length === 0) return [];

    let candidateIds: Set<string> | null = null;
    for (const qt of qTokens) {
      const bucket = this.prefixIndex.get(qt.slice(0, 10));
      if (!bucket || bucket.size === 0) return [];
      if (candidateIds === null) {
        candidateIds = new Set(bucket);
      } else {
        const nextSet = new Set<string>();
        for (const id of candidateIds) {
          if (bucket.has(id)) nextSet.add(id);
        }
        candidateIds = nextSet;
        if (candidateIds.size === 0) return [];
      }
    }

    const scored: SearchHit[] = [];
    for (const id of candidateIds ?? []) {
      const doc = this.docs.get(id);
      if (!doc) continue;
      const nameLow = doc.name.toLowerCase();
      const codeLow = (doc.skuCode || '').toLowerCase();
      let score = 10;
      if (codeLow === raw) score += 200;
      else if (nameLow === raw) score += 180;
      else if (nameLow.startsWith(raw)) score += 90;
      else if (nameLow.includes(raw)) score += 45;
      scored.push({ id, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }
}

export class WorkerItemSearchClient {
  private worker: Worker | null = null;
  private fallback = new LocalItemSearchIndex();
  private reqSeq = 0;
  private pending = new Map<number, (hits: SearchHit[]) => void>();

  constructor() {
    if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      try {
        this.worker = new Worker(new URL('../workers/searchIndex.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (evt: MessageEvent<{ reqId?: number; hits?: SearchHit[] }>) => {
          const { reqId, hits } = evt.data || {};
          if (typeof reqId === 'number' && this.pending.has(reqId)) {
            const resolver = this.pending.get(reqId)!;
            this.pending.delete(reqId);
            resolver(hits ?? []);
          }
        };
      } catch {
        this.worker = null;
      }
    }
  }

  indexItems(items: readonly SearchableItemDoc[]): void {
    this.fallback.addAll(items);
    if (this.worker) this.worker.postMessage({ type: 'INDEX', items });
  }

  searchAsync(query: string, limit: number = 50): Promise<SearchHit[]> {
    if (!this.worker) return Promise.resolve(this.fallback.search(query, limit));
    const reqId = ++this.reqSeq;
    return new Promise<SearchHit[]>((resolve) => {
      this.pending.set(reqId, resolve);
      this.worker!.postMessage({ type: 'SEARCH', reqId, query, limit });
    });
  }

  searchSync(query: string, limit: number = 50): SearchHit[] {
    return this.fallback.search(query, limit);
  }

  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pending.clear();
  }
}
