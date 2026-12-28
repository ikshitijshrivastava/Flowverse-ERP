import type { RetailPinCredential, RetailTill } from '../types/domain';
import { getIstDateTimeIso } from './istDate';

export const PIN_MAX_FAILED_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_IDLE_LOCK_MINUTES = 5;

const DEVICE_FP_KEY = 'distflow_retail_device_fp_v52';

/** Deterministic synchronous hash (FNV-1a 64-bit hex) so PINs are NEVER stored in plaintext and work offline/sync everywhere. */
export function hashPinSalted(pin: string, salt: string): string {
  const input = `${salt}::rf_pin_v52::${pin.trim()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getOrCreateLocalDeviceFingerprint(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEVICE_FP_KEY);
      if (existing && existing.length >= 8) return existing;
      const fresh = `DEV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      window.localStorage.setItem(DEVICE_FP_KEY, fresh);
      return fresh;
    }
  } catch {
    // fallback
  }
  return 'DEV-LOCAL-DEFAULT';
}

export function createRetailPinCredential(input: {
  uid: string;
  displayName: string;
  role: RetailPinCredential['role'];
  pin: string;
  allowedTillIds?: string[];
}): { ok: true; credential: RetailPinCredential } | { ok: false; error: string } {
  const cleanPin = input.pin.trim();
  if (!/^\d{4,6}$/.test(cleanPin)) {
    return { ok: false, error: 'PIN must be 4 to 6 digits.' };
  }
  const salt = `${input.uid}_s52`;
  return {
    ok: true,
    credential: {
      uid: input.uid,
      displayName: input.displayName.trim() || input.uid,
      role: input.role,
      pinSalt: salt,
      pinHash: hashPinSalted(cleanPin, salt),
      allowedTillIds: input.allowedTillIds ?? ['*'],
      failedAttempts: 0,
      active: true
    }
  };
}

export function registerRetailTill(input: {
  id: string;
  outletId: string;
  name: string;
  deviceFingerprint: string;
  seriesPrefix: string;
  registeredBy: string;
  idleLockMinutes?: number;
}): RetailTill {
  return {
    id: input.id,
    outletId: input.outletId,
    name: input.name.trim() || 'Counter Till 1',
    deviceFingerprint: input.deviceFingerprint.trim(),
    seriesPrefix: input.seriesPrefix.trim().toUpperCase() || 'RF-T1',
    lastBillSeq: 0,
    lastBillHash: 'GENESIS',
    idleLockMinutes: Math.max(1, Math.min(60, Math.floor(input.idleLockMinutes ?? DEFAULT_IDLE_LOCK_MINUTES))),
    active: true,
    registeredAt: getIstDateTimeIso(),
    registeredBy: input.registeredBy
  };
}

export function verifyCashierPinOnRegisteredDevice(input: {
  pin: string;
  till: RetailTill | null | undefined;
  currentDeviceFingerprint: string;
  credentials: RetailPinCredential[];
  targetUid?: string;
  nowMs?: number;
}):
  | { ok: true; matched: RetailPinCredential; updatedCredentials: RetailPinCredential[] }
  | { ok: false; error: string; lockedOut: boolean; remainingLockSeconds?: number; updatedCredentials: RetailPinCredential[] } {
  const now = input.nowMs ?? Date.now();

  if (!input.till || !input.till.active) {
    return { ok: false, error: 'This till is not active or registered.', lockedOut: false, updatedCredentials: input.credentials };
  }
  if (input.till.deviceFingerprint !== input.currentDeviceFingerprint) {
    return {
      ok: false,
      error: 'Unregistered device — cashier PIN login is allowed only on a registered till device.',
      lockedOut: false,
      updatedCredentials: input.credentials
    };
  }

  const cleanPin = input.pin.trim();
  const candidates = input.targetUid
    ? input.credentials.filter((c) => c.uid === input.targetUid && c.active)
    : input.credentials.filter((c) => c.active);

  if (candidates.length === 0) {
    return { ok: false, error: 'No active cashier PIN configured on this till.', lockedOut: false, updatedCredentials: input.credentials };
  }

  // Check if target user is currently locked out
  if (input.targetUid) {
    const target = candidates[0];
    if (target.lockedUntilMs && target.lockedUntilMs > now) {
      const rem = Math.ceil((target.lockedUntilMs - now) / 1000);
      return {
        ok: false,
        error: `PIN locked after ${PIN_MAX_FAILED_ATTEMPTS} failed attempts. Try again in ${rem}s.`,
        lockedOut: true,
        remainingLockSeconds: rem,
        updatedCredentials: input.credentials
      };
    }
  }

  for (const cred of candidates) {
    if (cred.lockedUntilMs && cred.lockedUntilMs > now) continue;
    const tillOk =
      cred.allowedTillIds.length === 0 ||
      cred.allowedTillIds.includes('*') ||
      cred.allowedTillIds.includes(input.till.id);
    if (!tillOk) continue;

    if (hashPinSalted(cleanPin, cred.pinSalt) === cred.pinHash) {
      const resetCred: RetailPinCredential = { ...cred, failedAttempts: 0, lockedUntilMs: undefined };
      const updated = input.credentials.map((c) => (c.uid === cred.uid ? resetCred : c));
      return { ok: true, matched: resetCred, updatedCredentials: updated };
    }
  }

  // Failed attempt: increment on targetUid (or first unlocked candidate)
  const victimUid = input.targetUid ?? candidates[0].uid;
  let lockedNow = false;
  let remainingSec: number | undefined;
  const updated = input.credentials.map((c) => {
    if (c.uid !== victimUid) return c;
    const nextFails = (c.failedAttempts ?? 0) + 1;
    if (nextFails >= PIN_MAX_FAILED_ATTEMPTS) {
      lockedNow = true;
      remainingSec = Math.ceil(PIN_LOCKOUT_MS / 1000);
      return { ...c, failedAttempts: nextFails, lockedUntilMs: now + PIN_LOCKOUT_MS };
    }
    return { ...c, failedAttempts: nextFails };
  });

  return {
    ok: false,
    error: lockedNow
      ? `Too many wrong PINs (${PIN_MAX_FAILED_ATTEMPTS}). Till locked for 5 minutes.`
      : 'Incorrect PIN. Please try again.',
    lockedOut: lockedNow,
    remainingLockSeconds: remainingSec,
    updatedCredentials: updated
  };
}

export function verifyManagerPinOverride(input: {
  pin: string;
  credentials: RetailPinCredential[];
  nowMs?: number;
}): { ok: true; manager: RetailPinCredential } | { ok: false; error: string } {
  const now = input.nowMs ?? Date.now();
  const cleanPin = input.pin.trim();
  for (const cred of input.credentials) {
    if (!cred.active) continue;
    if (cred.role !== 'retail_owner' && cred.role !== 'retail_manager') continue;
    if (cred.lockedUntilMs && cred.lockedUntilMs > now) continue;
    if (hashPinSalted(cleanPin, cred.pinSalt) === cred.pinHash) {
      return { ok: true, manager: cred };
    }
  }
  return { ok: false, error: 'Invalid Owner/Manager PIN. Returns, exchanges, and voids require Manager PIN.' };
}

export function isTillIdleLocked(lastActivityMs: number, idleLockMinutes: number, nowMs: number = Date.now()): boolean {
  const limitMs = Math.max(1, idleLockMinutes) * 60 * 1000;
  return nowMs - lastActivityMs >= limitMs;
}
