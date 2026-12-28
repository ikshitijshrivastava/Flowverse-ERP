import { useEffect, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { ActiveScreenSession, UserProfile } from '../types/domain';
import {
  deleteActiveScreenSession,
  subscribeActiveScreenSessions,
  upsertActiveScreenSession
} from '../lib/storageService';
import { countFreshActiveSessions, CROSS_DEVICE_SESSION_STALE_MS } from '../lib/grnAndFieldReconciliationEngine';

const STORAGE_KEY_PREFIX = 'distflow_active_screens_';
const LOCAL_STALE_MS = 12000;
const LOCAL_HEARTBEAT_MS = 4000;
const CLOUD_HEARTBEAT_MS = 120000; // 2-minute heartbeat (<400 writes/day per 3-screen shop on Spark free tier)

interface ScreenLease {
  screenId: string;
  lastSeen: number;
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent || '';
  if (/Tablet|iPad|Tab/i.test(ua)) return 'Android/iPad Tablet';
  if (/Android|iPhone|Mobile/i.test(ua)) return 'Mobile Phone';
  return 'Desktop Browser';
}

/**
 * Tracks active simultaneous screens for a tenant:
 * - Live Cloud Mode: real cross-device Firestore heartbeats under /tenants/{tenantId}/active_sessions/{sessionId}
 * - Demo Mode: zero-cost multi-tab localStorage heartbeats
 */
export function useConcurrentScreens(
  user: UserProfile | null,
  liveCloud: boolean
): { activeScreens: number; sessions: ActiveScreenSession[] } {
  const tenantId = user?.tenantId;
  const uid = user?.uid;
  const displayName = user?.displayName ?? 'User';

  const [activeScreens, setActiveScreens] = useState<number>(1);
  const [sessions, setSessions] = useState<ActiveScreenSession[]>([]);

  useEffect(() => {
    if (!tenantId || !uid || typeof window === 'undefined') {
      setActiveScreens(1);
      setSessions([]);
      return;
    }

    const sessionId = generateDocumentId(`scr-${uid.slice(0, 6)}`);
    const deviceLabel = detectDeviceLabel();

    if (liveCloud) {
      const sendCloudBeat = () => {
        void upsertActiveScreenSession(tenantId, {
          id: sessionId,
          uid,
          displayName,
          deviceLabel,
          lastSeenMs: Date.now()
        });
      };

      const unsub = subscribeActiveScreenSessions(tenantId, (all) => {
        const { activeCount, freshSessions } = countFreshActiveSessions(
          all,
          Date.now(),
          CROSS_DEVICE_SESSION_STALE_MS
        );
        setActiveScreens(activeCount);
        setSessions(freshSessions);
      });

      sendCloudBeat();
      const timer = window.setInterval(sendCloudBeat, CLOUD_HEARTBEAT_MS);
      const onUnload = () => {
        void deleteActiveScreenSession(tenantId, sessionId);
      };
      window.addEventListener('beforeunload', onUnload);

      return () => {
        window.clearInterval(timer);
        window.removeEventListener('beforeunload', onUnload);
        unsub();
        void deleteActiveScreenSession(tenantId, sessionId);
      };
    }

    // Demo Mode: localStorage multi-tab heartbeat
    if (!window.localStorage) {
      setActiveScreens(1);
      return;
    }

    const storageKey = `${STORAGE_KEY_PREFIX}${tenantId}`;
    const readFresh = (): ScreenLease[] => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as ScreenLease[];
        const now = Date.now();
        return Array.isArray(parsed)
          ? parsed.filter((l) => l && typeof l.screenId === 'string' && now - l.lastSeen < LOCAL_STALE_MS)
          : [];
      } catch {
        return [];
      }
    };

    const beat = () => {
      try {
        const now = Date.now();
        const fresh = readFresh().filter((l) => l.screenId !== sessionId);
        const next = [...fresh, { screenId: sessionId, lastSeen: now }];
        window.localStorage.setItem(storageKey, JSON.stringify(next));
        setActiveScreens(next.length);
        setSessions(
          next.map((n) => ({
            id: n.screenId,
            uid,
            displayName,
            deviceLabel,
            lastSeenMs: n.lastSeen
          }))
        );
      } catch {
        setActiveScreens(1);
      }
    };

    const release = () => {
      try {
        const remaining = readFresh().filter((l) => l.screenId !== sessionId);
        window.localStorage.setItem(storageKey, JSON.stringify(remaining));
      } catch {
        // Ignore
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        setActiveScreens(Math.max(1, readFresh().length));
      }
    };

    beat();
    const timer = window.setInterval(beat, LOCAL_HEARTBEAT_MS);
    window.addEventListener('storage', onStorage);
    window.addEventListener('beforeunload', release);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', release);
      release();
    };
  }, [tenantId, uid, displayName, liveCloud]);

  return { activeScreens, sessions };
}
