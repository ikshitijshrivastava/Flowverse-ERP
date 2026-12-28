import type { B2bDataMode } from '../types/domain';
import type { B2bCloudBannerState } from './b2bConcurrencyControlEngine';
import { getIstDateTimeIso } from './istDate';

export type B2bCloudCommitOutcome =
  | 'CREATED'
  | 'UPDATED'
  | 'DUPLICATE_ALREADY_PROCESSED'
  | 'DEMO_LOCAL'
  | 'FAILED';

export interface CloudWriteAttemptResult {
  ok: boolean;
  cloudConfirmed: boolean;
  duplicateAlreadyProcessed?: boolean;
  outcome?: B2bCloudCommitOutcome;
  conflict?: boolean;
  error?: string;
}

export type StrictB2bCloudWriteResponse =
  | {
      ok: true;
      cloudConfirmed: boolean;
      duplicateAlreadyProcessed: boolean;
      outcome: 'CREATED' | 'UPDATED' | 'DUPLICATE_ALREADY_PROCESSED' | 'DEMO_LOCAL';
    }
  | {
      ok: false;
      cloudConfirmed: false;
      duplicateAlreadyProcessed: false;
      outcome: 'FAILED';
      error: string;
      conflict?: boolean;
    };

/**
 * Single centralised LIVE B2B persistence gate used by ALL B2B panels.
 * - DEMO_SANDBOX: never writes to Firestore; returns DEMO_LOCAL.
 * - LIVE: awaits Firebase confirmation first; explicitly flags DUPLICATE_ALREADY_PROCESSED;
 *   on any failure sets SYNC_FAILED and returns ok:false so callers preserve unsaved form input
 *   and never show false success or silently fall back to local storage.
 */
export async function executeStrictB2bCloudWrite(input: {
  dataMode: B2bDataMode;
  actionLabelEn: string;
  actionLabelHinglish: string;
  runCloudWrite: () => Promise<CloudWriteAttemptResult>;
  onBannerChange?: (state: B2bCloudBannerState) => void;
  onRegisterRetry?: (retryFn: (() => void) | null) => void;
  retryCallback?: () => void;
}): Promise<StrictB2bCloudWriteResponse> {
  if (input.dataMode !== 'LIVE') {
    input.onRegisterRetry?.(null);
    input.onBannerChange?.({
      status: 'DEMO_SANDBOX',
      messageEn: `${input.actionLabelEn} saved in isolated Demo Sandbox.`,
      messageHinglish: `${input.actionLabelHinglish} पृथक डेमो सैंडबॉक्स में सेव हुआ।`
    });
    return {
      ok: true,
      cloudConfirmed: false,
      duplicateAlreadyProcessed: false,
      outcome: 'DEMO_LOCAL'
    };
  }

  input.onBannerChange?.({
    status: 'PENDING_CLOUD',
    messageEn: `Confirming ${input.actionLabelEn} in Firebase Cloud...`,
    messageHinglish: `${input.actionLabelHinglish} को क्लाउड में पक्का किया जा रहा है...`
  });

  let res: CloudWriteAttemptResult;
  try {
    res = await input.runCloudWrite();
  } catch (err: unknown) {
    res = {
      ok: false,
      cloudConfirmed: false,
      outcome: 'FAILED',
      error: err instanceof Error ? err.message : 'Uncertain network response — verify connection and tap Retry safely.'
    };
  }

  if (!res.ok) {
    const errText = res.error || 'Cloud write failed — verify internet connection and permissions.';
    input.onRegisterRetry?.(input.retryCallback ?? null);
    input.onBannerChange?.({
      status: 'SYNC_FAILED',
      conflictDetected: res.conflict,
      messageEn: errText,
      messageHinglish: res.conflict
        ? 'किसी अन्य डिवाइस ने यह रिकॉर्ड अभी बदला है। कृपया ताज़ा डेटा लोड करके फिर सेव करें।'
        : `क्लाउड सेव विफल रहा — आपका भरा डेटा सुरक्षित है, कृपया फिर प्रयास करें। (${errText})`
    });
    return {
      ok: false,
      cloudConfirmed: false,
      duplicateAlreadyProcessed: false,
      outcome: 'FAILED',
      error: errText,
      conflict: res.conflict
    };
  }

  input.onRegisterRetry?.(null);
  const nowIst = getIstDateTimeIso();

  if (res.duplicateAlreadyProcessed || res.outcome === 'DUPLICATE_ALREADY_PROCESSED') {
    input.onBannerChange?.({
      status: 'CLOUD_SYNCHRONISED',
      lastConfirmedAtIst: nowIst,
      messageEn: `${input.actionLabelEn} was already processed in cloud (duplicate safely prevented).`,
      messageHinglish: `${input.actionLabelHinglish} पहले ही क्लाउड में दर्ज है (डुप्लिकेट सुरक्षित रूप से रोका गया)।`
    });
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: true,
      outcome: 'DUPLICATE_ALREADY_PROCESSED'
    };
  }

  input.onBannerChange?.({
    status: 'CLOUD_SYNCHRONISED',
    lastConfirmedAtIst: nowIst,
    messageEn: `${input.actionLabelEn} confirmed in cloud.`,
    messageHinglish: `${input.actionLabelHinglish} क्लाउड में पक्का सेव हो गया।`
  });
  return {
    ok: true,
    cloudConfirmed: res.cloudConfirmed,
    duplicateAlreadyProcessed: false,
    outcome: res.outcome === 'UPDATED' ? 'UPDATED' : 'CREATED'
  };
}
