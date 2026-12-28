import { LocalItemSearchIndex, type SearchableItemDoc } from '../lib/localSearchIndex';

interface SearchWorkerMessage {
  type: 'INDEX' | 'SEARCH';
  reqId?: number;
  items?: SearchableItemDoc[];
  query?: string;
  limit?: number;
}

const workerScope = self as unknown as {
  onmessage: ((evt: MessageEvent<SearchWorkerMessage>) => void) | null;
  postMessage: (msg: unknown) => void;
};

const index = new LocalItemSearchIndex();

workerScope.onmessage = (evt: MessageEvent<SearchWorkerMessage>) => {
  const msg = evt.data;
  if (!msg) return;
  if (msg.type === 'INDEX' && Array.isArray(msg.items)) {
    index.addAll(msg.items);
    workerScope.postMessage({ type: 'INDEXED', count: index.size() });
  } else if (msg.type === 'SEARCH') {
    const hits = index.search(msg.query ?? '', msg.limit ?? 50);
    workerScope.postMessage({ type: 'RESULTS', reqId: msg.reqId, hits });
  }
};
