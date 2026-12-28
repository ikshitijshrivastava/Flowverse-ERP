import type { OptimisticVersionConflict } from '../types/domain';

export interface VersionedEntity {
  id: string;
  version?: number;
}

export function prepareVersionedRecordUpdate<T extends VersionedEntity>(
  current: T,
  patch: Partial<T>
): { expectedVersion: number; nextVersion: number; updated: T } {
  const expectedVersion = typeof current.version === 'number' && Number.isInteger(current.version) ? current.version : 0;
  const nextVersion = expectedVersion + 1;
  return {
    expectedVersion,
    nextVersion,
    updated: { ...current, ...patch, version: nextVersion }
  };
}

export function checkOptimisticVersionConflict<T extends VersionedEntity>(input: {
  entityType: OptimisticVersionConflict<T>['entityType'];
  entityLabel: string;
  expectedVersion: number;
  serverRecord: T;
  localDraft: Partial<T>;
}): { hasConflict: false } | { hasConflict: true; conflict: OptimisticVersionConflict<T> } {
  const serverVersion =
    typeof input.serverRecord.version === 'number' && Number.isInteger(input.serverRecord.version)
      ? input.serverRecord.version
      : 0;

  if (serverVersion === input.expectedVersion) {
    return { hasConflict: false };
  }

  return {
    hasConflict: true,
    conflict: {
      entityType: input.entityType,
      entityId: input.serverRecord.id,
      entityLabel: input.entityLabel,
      expectedVersion: input.expectedVersion,
      serverVersion,
      serverRecord: input.serverRecord,
      localDraft: input.localDraft,
      messageEn: `"${input.entityLabel}" was changed by another device (v${serverVersion} vs your v${input.expectedVersion}). Review the latest record before saving.`,
      messageHinglish: `"${input.entityLabel}" को किसी दूसरे डिवाइस पर बदल दिया गया है (नया v${serverVersion}, आपका v${input.expectedVersion})। सेव करने से पहले ताज़ा रिकॉर्ड देखें।`
    }
  };
}

export function isFirestoreVersionConflictError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /permission[-_ ]denied|version|conflict/i.test(msg);
}
