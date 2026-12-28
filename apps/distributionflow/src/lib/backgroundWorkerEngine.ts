export interface BackgroundTaskProgress {
  percent: number;
  stageLabel: string;
}

function escapeCsvCellSafe(v: unknown): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function runCsvExportInWorker(input: {
  headers: string[];
  rows: Array<Array<string | number>>;
  onProgress?: (p: BackgroundTaskProgress) => void;
}): Promise<string> {
  input.onProgress?.({ percent: 5, stageLabel: 'Starting export...' });

  if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
    try {
      return await new Promise<string>((resolve, reject) => {
        const worker = new Worker(new URL('../workers/heavyTask.worker.ts', import.meta.url), { type: 'module' });
        const reqId = Date.now();
        worker.onmessage = (evt: MessageEvent<{ reqId: number; type: string; percent?: number; result?: string }>) => {
          if (evt.data?.reqId !== reqId) return;
          if (evt.data.type === 'PROGRESS') {
            input.onProgress?.({ percent: evt.data.percent ?? 50, stageLabel: 'Formatting rows...' });
          } else if (evt.data.type === 'DONE') {
            input.onProgress?.({ percent: 100, stageLabel: 'Ready' });
            worker.terminate();
            resolve(evt.data.result ?? '');
          }
        };
        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.postMessage({ reqId, task: 'BUILD_CSV', headers: input.headers, rows: input.rows });
      });
    } catch {
      // fall through
    }
  }

  const lines: string[] = [input.headers.map(escapeCsvCellSafe).join(',')];
  const chunkSize = 250;
  for (let i = 0; i < input.rows.length; i += chunkSize) {
    const end = Math.min(input.rows.length, i + chunkSize);
    for (let j = i; j < end; j++) lines.push(input.rows[j].map(escapeCsvCellSafe).join(','));
    const pct = input.rows.length > 0 ? Math.min(99, Math.round((end / input.rows.length) * 100)) : 100;
    input.onProgress?.({ percent: pct, stageLabel: `Processing ${end}/${input.rows.length} rows...` });
  }
  input.onProgress?.({ percent: 100, stageLabel: 'Ready' });
  return lines.join('\n');
}
