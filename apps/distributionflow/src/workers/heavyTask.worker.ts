interface HeavyTaskMessage {
  reqId: number;
  task: 'BUILD_CSV' | 'AGGREGATE_REPORT';
  headers?: string[];
  rows?: Array<Array<string | number>>;
  numericColumnIndex?: number;
}

const workerScope = self as unknown as {
  onmessage: ((evt: MessageEvent<HeavyTaskMessage>) => void) | null;
  postMessage: (msg: unknown) => void;
};

function escapeCsvCell(v: unknown): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

workerScope.onmessage = (evt: MessageEvent<HeavyTaskMessage>) => {
  const { reqId, task } = evt.data || {};
  if (!reqId) return;

  if (task === 'BUILD_CSV') {
    const headers = evt.data.headers ?? [];
    const rows = evt.data.rows ?? [];
    const out: string[] = [headers.map(escapeCsvCell).join(',')];
    const total = Math.max(1, rows.length);
    const step = Math.max(50, Math.floor(total / 10));
    for (let i = 0; i < rows.length; i++) {
      out.push(rows[i].map(escapeCsvCell).join(','));
      if (i > 0 && i % step === 0) {
        workerScope.postMessage({ reqId, type: 'PROGRESS', percent: Math.min(95, Math.round((i / total) * 100)) });
      }
    }
    workerScope.postMessage({ reqId, type: 'DONE', result: out.join('\n') });
    return;
  }

  if (task === 'AGGREGATE_REPORT') {
    const rows = evt.data.rows ?? [];
    const colIdx = evt.data.numericColumnIndex ?? 1;
    let sum = 0;
    const total = Math.max(1, rows.length);
    const step = Math.max(50, Math.floor(total / 10));
    for (let i = 0; i < rows.length; i++) {
      const n = Number(rows[i]?.[colIdx] ?? 0);
      if (Number.isFinite(n)) sum += n;
      if (i > 0 && i % step === 0) {
        workerScope.postMessage({ reqId, type: 'PROGRESS', percent: Math.min(95, Math.round((i / total) * 100)) });
      }
    }
    workerScope.postMessage({ reqId, type: 'DONE', result: { count: rows.length, sum: Math.round(sum * 100) / 100 } });
  }
};
