import type {
  RetailSeriesRegistryEntry,
  RetailTill,
  UserRole
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import { generateDocumentId } from './idGenerator';
import { getCurrentSiteId, getCurrentSiteOrigin } from './siteConfig';
import { APP_VERSION_INFO } from './appVersion';

const TILL_ADMIN_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'distributor_owner',
  'retail_owner',
  'owner_accountant',
  'retail_manager'
]);

export function canRoleRegisterTill(role: UserRole): boolean {
  return TILL_ADMIN_ROLES.has(role);
}

export function normalizeSeriesPrefix(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function suggestNextUniqueSeriesPrefix(
  existingTills: RetailTill[],
  claimedSeriesPrefixes: string[] = []
): string {
  const used = new Set<string>();
  for (const t of existingTills) used.add(normalizeSeriesPrefix(t.seriesPrefix));
  for (const s of claimedSeriesPrefixes) used.add(normalizeSeriesPrefix(s));

  let n = 1;
  while (used.has(`RF-T${n}`)) {
    n += 1;
  }
  return `RF-T${n}`;
}

export function registerNewTabletTill(input: {
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  outletId: string;
  tillName: string;
  deviceFingerprint: string;
  requestedSeriesPrefix?: string;
  existingTills: RetailTill[];
  claimedSeriesPrefixes?: string[];
  idleLockMinutes?: number;
}):
  | { ok: true; till: RetailTill; seriesRegistryEntry: RetailSeriesRegistryEntry }
  | { ok: false; error: string } {
  if (!canRoleRegisterTill(input.actorRole)) {
    return { ok: false, error: 'Only the Shop Owner or Manager can register a new device as a till.' };
  }

  const cleanName = input.tillName.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: 'Enter a Till name (at least 2 characters, e.g. Counter Till 2).' };
  }

  const cleanDevice = input.deviceFingerprint.trim();
  if (cleanDevice.length < 6) {
    return { ok: false, error: 'Invalid device identifier. Reload the app on the tablet to generate a device ID.' };
  }

  const deviceConflict = input.existingTills.find(
    (t) => t.active && t.deviceFingerprint.trim() === cleanDevice
  );
  if (deviceConflict) {
    return {
      ok: false,
      error: `This device is already registered as "${deviceConflict.name}" (${deviceConflict.seriesPrefix}).`
    };
  }

  const allClaimed = new Set<string>([
    ...input.existingTills.map((t) => normalizeSeriesPrefix(t.seriesPrefix)),
    ...(input.claimedSeriesPrefixes ?? []).map((s) => normalizeSeriesPrefix(s))
  ]);

  const seriesPrefix = input.requestedSeriesPrefix?.trim()
    ? normalizeSeriesPrefix(input.requestedSeriesPrefix)
    : suggestNextUniqueSeriesPrefix(input.existingTills, input.claimedSeriesPrefixes);

  if (seriesPrefix.length < 2 || seriesPrefix.length > 14) {
    return { ok: false, error: 'Bill series prefix must be 2 to 14 letters/digits (e.g. RF-T2).' };
  }

  if (allClaimed.has(seriesPrefix)) {
    return {
      ok: false,
      error: `Bill series "${seriesPrefix}" is already used and cannot be reused. Suggested: ${suggestNextUniqueSeriesPrefix(input.existingTills, input.claimedSeriesPrefixes)}.`
    };
  }

  const nowIst = getIstDateTimeIso();
  const tillId = generateDocumentId('till');

  const till: RetailTill = {
    id: tillId,
    outletId: input.outletId.trim() || 'shop-main-01',
    name: cleanName,
    deviceFingerprint: cleanDevice,
    seriesPrefix,
    lastBillSeq: 0,
    lastBillHash: 'GENESIS',
    idleLockMinutes: Math.max(1, Math.min(60, Math.floor(input.idleLockMinutes ?? 5))),
    active: true,
    registeredAt: nowIst,
    registeredBy: input.actorName.trim() || 'Owner',
    boundSiteId: getCurrentSiteId(),
    boundSiteOrigin: getCurrentSiteOrigin(),
    lastUsedSiteId: getCurrentSiteId(),
    lastUsedSiteOrigin: getCurrentSiteOrigin(),
    lastUsedAppVersion: APP_VERSION_INFO.version
  };

  const seriesRegistryEntry: RetailSeriesRegistryEntry = {
    seriesPrefix,
    tillId,
    outletId: till.outletId,
    deviceFingerprint: cleanDevice,
    claimedByUid: input.actorUid,
    claimedByName: till.registeredBy,
    claimedAt: nowIst
  };

  return { ok: true, till, seriesRegistryEntry };
}

export type DeviceTillAuthErrorCode =
  | 'UNREGISTERED_DEVICE'
  | 'TILL_OWNED_BY_ANOTHER_DEVICE'
  | 'TILL_INACTIVE';

export function verifyDeviceAuthorizedForTill(input: {
  tills: RetailTill[];
  requestedTillId?: string;
  currentDeviceFingerprint: string;
}):
  | { ok: true; till: RetailTill }
  | { ok: false; code: DeviceTillAuthErrorCode; errorEn: string; errorHinglish: string } {
  const fp = input.currentDeviceFingerprint.trim();
  if (!fp) {
    return {
      ok: false,
      code: 'UNREGISTERED_DEVICE',
      errorEn: 'This device is not registered as a till. Ask Owner or Manager to register this tablet before billing.',
      errorHinglish: 'यह डिवाइस Till के रूप में रजिस्टर नहीं है। बिल बनाने से पहले Owner या Manager से इसे रजिस्टर करवाएँ।'
    };
  }

  if (input.requestedTillId) {
    const target = input.tills.find((t) => t.id === input.requestedTillId);
    if (!target) {
      return {
        ok: false,
        code: 'UNREGISTERED_DEVICE',
        errorEn: 'Selected till was not found. Ask Owner or Manager to register this tablet.',
        errorHinglish: 'चुना गया Till नहीं मिला। कृपया Owner या Manager से इस टैबलेट को रजिस्टर करवाएँ।'
      };
    }
    if (!target.active) {
      return {
        ok: false,
        code: 'TILL_INACTIVE',
        errorEn: `Till "${target.name}" (${target.seriesPrefix}) is deactivated and cannot bill.`,
        errorHinglish: `Till "${target.name}" (${target.seriesPrefix}) बंद कर दिया गया है और इससे बिल नहीं बन सकता।`
      };
    }
    if (target.deviceFingerprint.trim() !== fp) {
      return {
        ok: false,
        code: 'TILL_OWNED_BY_ANOTHER_DEVICE',
        errorEn: `Till "${target.name}" (${target.seriesPrefix}) is locked to another device. Two devices cannot use the same till.`,
        errorHinglish: `Till "${target.name}" (${target.seriesPrefix}) दूसरे डिवाइस पर लॉक है। दो डिवाइस एक ही Till इस्तेमाल नहीं कर सकते।`
      };
    }
    return { ok: true, till: target };
  }

  const owned = input.tills.find((t) => t.active && t.deviceFingerprint.trim() === fp);
  if (!owned) {
    return {
      ok: false,
      code: 'UNREGISTERED_DEVICE',
      errorEn: 'This tablet is not registered as a billing till yet. Ask Owner or Manager to register it in Till Setup.',
      errorHinglish: 'यह टैबलेट अभी बिलिंग Till के रूप में रजिस्टर नहीं है। Owner या Manager से Till सेटअप में इसे रजिस्टर करवाएँ।'
    };
  }
  return { ok: true, till: owned };
}

export function deactivateTillSafely(
  tills: RetailTill[],
  tillId: string,
  actorRole: UserRole
): { ok: true; tills: RetailTill[] } | { ok: false; error: string } {
  if (!canRoleRegisterTill(actorRole)) {
    return { ok: false, error: 'Only Owner or Manager can deactivate a till.' };
  }
  return {
    ok: true,
    tills: tills.map((t) => (t.id === tillId ? { ...t, active: false } : t))
  };
}
