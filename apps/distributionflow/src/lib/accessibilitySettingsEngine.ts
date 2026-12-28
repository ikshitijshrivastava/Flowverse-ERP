import type { AppLanguage, UserRole } from '../types/domain';

export const A11Y_PREFS_STORAGE_KEY = 'distflow_a11y_prefs_v60';
export const PER_USER_PREFS_PREFIX = 'distflow_user_prefs_v63_';

export type UserTextSize = 'normal' | 'large' | 'extra_large';

export interface AccessibilityPreferences {
  easyMode: boolean;
  largeText: boolean;
  textSize?: UserTextSize;
  language?: 'en' | 'hinglish';
  highContrast: boolean;
  voiceHintsEnabled: boolean;
}

const EASY_MODE_DEFAULT_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'retail_cashier',
  'retail_delivery_boy',
  'delivery_exec'
]);

export function isEasyModeDefaultForRole(role: UserRole): boolean {
  return EASY_MODE_DEFAULT_ROLES.has(role);
}

export function getDefaultAccessibilityPreferences(role: UserRole): AccessibilityPreferences {
  return {
    easyMode: isEasyModeDefaultForRole(role),
    largeText: false,
    textSize: 'normal',
    language: 'hinglish',
    highContrast: false,
    voiceHintsEnabled: false
  };
}

function prefsStorageKey(uid?: string): string {
  return uid && uid.trim() ? `${PER_USER_PREFS_PREFIX}${uid.trim()}` : A11Y_PREFS_STORAGE_KEY;
}

export function loadAccessibilityPreferences(role: UserRole, uid?: string): AccessibilityPreferences {
  const defaults = getDefaultAccessibilityPreferences(role);
  const key = prefsStorageKey(uid);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key) ?? (uid ? null : window.localStorage.getItem(A11Y_PREFS_STORAGE_KEY));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
        const resolvedSize: UserTextSize =
          parsed.textSize === 'extra_large' || parsed.textSize === 'large' || parsed.textSize === 'normal'
            ? parsed.textSize
            : parsed.largeText
              ? 'large'
              : 'normal';
        return {
          easyMode: typeof parsed.easyMode === 'boolean' ? parsed.easyMode : defaults.easyMode,
          largeText: resolvedSize !== 'normal' || Boolean(parsed.largeText),
          textSize: resolvedSize,
          language: parsed.language === 'en' ? 'en' : parsed.language === 'hinglish' ? 'hinglish' : defaults.language,
          highContrast: Boolean(parsed.highContrast),
          voiceHintsEnabled: Boolean(parsed.voiceHintsEnabled)
        };
      }
    }
  } catch { /* fallback */ }
  return defaults;
}

export function saveAccessibilityPreferences(prefs: AccessibilityPreferences, uid?: string): void {
  const resolvedSize: UserTextSize = !prefs.largeText
    ? 'normal'
    : prefs.textSize === 'extra_large'
      ? 'extra_large'
      : 'large';
  const normalized: AccessibilityPreferences = {
    ...prefs,
    textSize: resolvedSize,
    largeText: resolvedSize !== 'normal'
  };
  const key = prefsStorageKey(uid);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(normalized));
    }
  } catch { /* ignore */ }
  applyAccessibilityAttributes(normalized);
}

export function loadPerUserLanguageAndTextSize(
  uid: string,
  role: UserRole
): { language: 'en' | 'hinglish'; textSize: UserTextSize; prefs: AccessibilityPreferences } {
  const prefs = loadAccessibilityPreferences(role, uid);
  return {
    language: prefs.language === 'en' ? 'en' : 'hinglish',
    textSize: prefs.textSize ?? (prefs.largeText ? 'large' : 'normal'),
    prefs
  };
}

export function savePerUserLanguageAndTextSize(
  uid: string,
  role: UserRole,
  update: { language?: 'en' | 'hinglish'; textSize?: UserTextSize }
): AccessibilityPreferences {
  const cur = loadAccessibilityPreferences(role, uid);
  const nextSize = update.textSize ?? cur.textSize ?? (cur.largeText ? 'large' : 'normal');
  const next: AccessibilityPreferences = {
    ...cur,
    language: update.language ?? cur.language ?? 'hinglish',
    textSize: nextSize,
    largeText: nextSize !== 'normal'
  };
  saveAccessibilityPreferences(next, uid);
  return next;
}

export function applyAccessibilityAttributes(prefs: AccessibilityPreferences): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const root = document.documentElement;
  const size: UserTextSize = !prefs.largeText ? 'normal' : prefs.textSize === 'extra_large' ? 'extra_large' : 'large';
  if (prefs.easyMode) root.setAttribute('data-easy-mode', '1');
  else root.removeAttribute('data-easy-mode');
  if (size !== 'normal' || prefs.largeText) root.setAttribute('data-large-text', '1');
  else root.removeAttribute('data-large-text');
  root.setAttribute('data-text-size', size);
  if (prefs.highContrast) root.setAttribute('data-high-contrast', '1');
  else root.removeAttribute('data-high-contrast');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channelLuminance(c8: number): number {
  const s = c8 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function computeWcagContrastRatio(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const l1 = 0.2126 * channelLuminance(r1) + 0.7152 * channelLuminance(g1) + 0.0722 * channelLuminance(b1);
  const l2 = 0.2126 * channelLuminance(r2) + 0.7152 * channelLuminance(g2) + 0.0722 * channelLuminance(b2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function meetsWcagAA(fgHex: string, bgHex: string, isLargeText: boolean = false): boolean {
  const ratio = computeWcagContrastRatio(fgHex, bgHex);
  return ratio >= (isLargeText ? 3.0 : 4.5);
}

export const PHASE60_WCAG_COLOR_PAIRS = [
  { name: 'Primary Text on White', fg: '#0f172a', bg: '#ffffff', large: false },
  { name: 'Secondary Text on White', fg: '#334155', bg: '#ffffff', large: false },
  { name: 'Primary Button (White on Indigo-700)', fg: '#ffffff', bg: '#4338ca', large: false },
  { name: 'Success Button (White on Emerald-700)', fg: '#ffffff', bg: '#047857', large: false },
  { name: 'Danger Button (White on Rose-700)', fg: '#ffffff', bg: '#be123c', large: false },
  { name: 'High-Contrast Text (Black on White)', fg: '#000000', bg: '#ffffff', large: false },
  { name: 'High-Contrast Amber Warning', fg: '#78350f', bg: '#fef3c7', large: false }
] as const;

export function speakVoiceHint(text: string, lang: AppLanguage, enabled: boolean = true): boolean {
  if (!enabled || !text.trim()) return false;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'hinglish' || lang === 'hi' ? 'hi-IN' : 'en-IN';
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
      return true;
    }
  } catch { /* ignore unsupported browsers */ }
  return false;
}
