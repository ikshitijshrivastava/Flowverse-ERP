const PENDING_B2B_INVITE_STORAGE_KEY = 'df_pending_b2b_invite_deeplink_v83';

export interface ParsedB2bInviteDeepLink {
  inviteCode: string;
  secureToken: string;
}

export function parseB2bInviteFromSearch(search: string): ParsedB2bInviteDeepLink | null {
  try {
    const params = new URLSearchParams(search || '');
    const rawCode = (params.get('b2bInvite') || '').trim().toUpperCase();
    const rawToken = (params.get('t') || params.get('b2bToken') || '').trim().toUpperCase();
    if (!rawCode) return null;
    return { inviteCode: rawCode, secureToken: rawToken };
  } catch {
    return null;
  }
}

export function storePendingB2bDeepLink(link: ParsedB2bInviteDeepLink): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(PENDING_B2B_INVITE_STORAGE_KEY, JSON.stringify(link));
    }
  } catch {
    // Ignore restricted webview storage errors
  }
}

export function readPendingB2bDeepLink(): ParsedB2bInviteDeepLink | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(PENDING_B2B_INVITE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ParsedB2bInviteDeepLink>;
    if (!parsed.inviteCode) return null;
    return {
      inviteCode: String(parsed.inviteCode).trim().toUpperCase(),
      secureToken: String(parsed.secureToken || '').trim().toUpperCase()
    };
  } catch {
    return null;
  }
}

export function clearPendingB2bDeepLink(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(PENDING_B2B_INVITE_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function captureB2bInviteFromWindowLocation(): ParsedB2bInviteDeepLink | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = parseB2bInviteFromSearch(window.location.search);
  if (fromUrl) {
    storePendingB2bDeepLink(fromUrl);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('b2bInvite');
      url.searchParams.delete('t');
      url.searchParams.delete('b2bToken');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore history API errors
    }
    return fromUrl;
  }
  return readPendingB2bDeepLink();
}
