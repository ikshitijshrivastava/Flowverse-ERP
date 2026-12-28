// FlowVerse-ERP Real-Time Cross-App Sync Bus & Live Multi-Device Session Manager (v36.0.0)
// Connects Customer Console and all 7 apps (both subpath & standalone domains) in real time:
//   1. Multi-Device / Multi-User Presence (`flowverse_workspaces/{wsUid}/active_sessions/{sid}`)
//      with 90s visible-tab heartbeats (Spark Free-tier safe) + per-tab IDs so multi-tab never collides.
//   2. Real-Time Cross-App Event Stream (`flowverse_workspaces/{wsUid}/sync_events/{eid}`) + BroadcastChannel
//      so Shared Masters, Sync Settings, Cross-App Entries & Remote Sign-Out propagate instantaneously.
import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

const DEVICE_ID_KEY = "fv_device_id_v36";
const TAB_ID_KEY = "fv_tab_id_v36";
const BC_CHANNEL_NAME = "flowverse_realtime_v36";
const ACTIVE_WINDOW_MS = 4 * 60 * 1000;
const HEARTBEAT_MS = 90 * 1000;

export function getOrCreateDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "dev_" + Math.random().toString(36).slice(2, 10);
  }
}

export function getOrCreateTabId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = "tab_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return "tab_" + Math.random().toString(36).slice(2, 8);
  }
}

export function detectFriendlyDeviceLabel() {
  try {
    const ua = String(navigator.userAgent || "");
    const w = typeof window !== "undefined" ? window.innerWidth : 1280;
    if (/android/i.test(ua)) {
      if (/tablet|pad|tb-?x|tb370|p12/i.test(ua) || w >= 720) return "Android Tablet";
      return "Android Phone";
    }
    if (/ipad/i.test(ua)) return "iPad";
    if (/iphone/i.test(ua)) return "iPhone";
    if (/windows/i.test(ua)) return "Windows PC";
    if (/macintosh|mac os/i.test(ua)) return "Mac";
    if (/linux/i.test(ua)) return "Linux Desktop";
    return w < 720 ? "Mobile Browser" : "Web Browser";
  } catch {
    return "Web Browser";
  }
}

export function startRealtimeWorkspaceSync({
  db,
  workspaceUid,
  uid,
  email = "",
  userName = "",
  role = "workspace_owner",
  appId = "console",
  isReadOnly = false,
  onSessionsUpdate = null,
  onSyncEvent = null,
  onRemoteRevoke = null
}) {
  if (!db || !workspaceUid || !uid) {
    return {
      sessionId: "",
      deviceId: getOrCreateDeviceId(),
      tabId: getOrCreateTabId(),
      deviceLabel: detectFriendlyDeviceLabel(),
      emitSyncEvent: async () => false,
      revokeOtherDevices: async () => false,
      getActiveSessions: () => [],
      getRecentEvents: () => [],
      subscribe: () => () => {},
      stop: () => {}
    };
  }

  const deviceId = getOrCreateDeviceId();
  const tabId = getOrCreateTabId();
  const sessionStartedMs = Date.now();
  const safeUid = String(uid).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  const safeDev = String(deviceId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  const sessionId = `${safeUid}_${safeDev}`;
  const deviceLabel = detectFriendlyDeviceLabel();
  const hostLabel = typeof window !== "undefined" ? window.location.hostname : "";

  let stopped = false;
  let activeSessions = [];
  let recentEvents = [];
  const listeners = new Set();
  const seenEventIds = new Set();
  const unsubs = [];

  function notifyListeners(ev) {
    for (const fn of listeners) {
      try { fn(ev); } catch {}
    }
  }

  function handleIncomingEvent(ev) {
    if (!ev || !ev.id) return;
    if (seenEventIds.has(ev.id)) return;
    seenEventIds.add(ev.id);
    if (seenEventIds.size > 100) {
      const first = seenEventIds.values().next().value;
      seenEventIds.delete(first);
    }

    if (
      ev.type === "REVOKE_OTHER_DEVICES" &&
      ev.sourceDeviceId &&
      ev.sourceDeviceId !== deviceId &&
      Number(ev.createdAtMs || 0) >= sessionStartedMs - 5000
    ) {
      try { onRemoteRevoke?.(ev); } catch {}
    }

    if (ev.sourceTabId !== tabId) {
      try { onSyncEvent?.(ev); } catch {}
      notifyListeners(ev);
    }
  }

  let bc = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel(BC_CHANNEL_NAME);
      bc.onmessage = (msg) => {
        const data = msg?.data;
        if (!data || data.workspaceUid !== workspaceUid) return;
        handleIncomingEvent(data);
      };
    }
  } catch {}

  async function writeHeartbeat(status = "ONLINE") {
    if (stopped || isReadOnly || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    try {
      await setDoc(
        doc(db, "flowverse_workspaces", workspaceUid, "active_sessions", sessionId),
        {
          sessionId,
          workspaceUid,
          uid,
          email: String(email || "").slice(0, 120),
          userName: String(userName || email || "User").slice(0, 80),
          role: String(role || "workspace_owner").slice(0, 40),
          appId: String(appId || "console").slice(0, 32),
          deviceId,
          tabId,
          deviceLabel,
          host: String(hostLabel || "").slice(0, 80),
          status,
          lastSeenMs: Date.now(),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch {
      // Never interrupt user work on offline/transient heartbeat drop
    }
  }

  try {
    const sessQ = query(
      collection(db, "flowverse_workspaces", workspaceUid, "active_sessions"),
      orderBy("lastSeenMs", "desc"),
      limit(30)
    );
    unsubs.push(
      onSnapshot(
        sessQ,
        (snap) => {
          const now = Date.now();
          activeSessions = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((s) => s.status !== "SIGNED_OUT" && now - Number(s.lastSeenMs || 0) <= ACTIVE_WINDOW_MS * 3);
          try { onSessionsUpdate?.(activeSessions); } catch {}
        },
        () => {}
      )
    );
  } catch {}

  let firstEventsSnap = true;
  try {
    const evQ = query(
      collection(db, "flowverse_workspaces", workspaceUid, "sync_events"),
      orderBy("createdAtMs", "desc"),
      limit(12)
    );
    unsubs.push(
      onSnapshot(
        evQ,
        (snap) => {
          recentEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (firstEventsSnap) {
            firstEventsSnap = false;
            for (const ev of recentEvents) {
              if (ev.id) seenEventIds.add(ev.id);
            }
            return;
          }
          for (const ev of recentEvents) {
            handleIncomingEvent(ev);
          }
        },
        () => {}
      )
    );
  } catch {}

  async function emitSyncEvent(type, payload = {}) {
    const eventId = `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const evObj = {
      id: eventId,
      workspaceUid,
      uid,
      email: String(email || "").slice(0, 120),
      appId: String(appId || "console").slice(0, 32),
      type: String(type || "SYNC").slice(0, 64),
      summary: String(payload.summary || type || "Sync update").slice(0, 180),
      sourceDeviceId: deviceId,
      sourceTabId: tabId,
      createdAtMs: Date.now()
    };
    seenEventIds.add(eventId);
    try { bc?.postMessage(evObj); } catch {}
    if (isReadOnly || (typeof navigator !== "undefined" && navigator.onLine === false)) return false;
    try {
      await setDoc(
        doc(db, "flowverse_workspaces", workspaceUid, "sync_events", eventId),
        { ...evObj, createdAt: serverTimestamp() }
      );
      return true;
    } catch {
      return false;
    }
  }

  async function revokeOtherDevices() {
    if (isReadOnly) return false;
    const ok = await emitSyncEvent("REVOKE_OTHER_DEVICES", {
      summary: `Remote sign-out triggered from ${deviceLabel} (${appId})`
    });
    for (const s of activeSessions) {
      if (s.deviceId && s.deviceId !== deviceId && s.id) {
        deleteDoc(doc(db, "flowverse_workspaces", workspaceUid, "active_sessions", s.id)).catch(() => {});
      }
    }
    return ok;
  }

  writeHeartbeat("ONLINE");
  const hbTimer = setInterval(() => {
    if (typeof document === "undefined" || document.visibilityState === "visible") {
      writeHeartbeat("ONLINE");
    }
  }, HEARTBEAT_MS);

  const onVis = () => {
    if (document.visibilityState === "visible") writeHeartbeat("ONLINE");
  };
  const onOnline = () => writeHeartbeat("ONLINE");
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
  if (typeof window !== "undefined") window.addEventListener("online", onOnline);

  const api = {
    sessionId,
    deviceId,
    tabId,
    deviceLabel,
    emitSyncEvent,
    revokeOtherDevices,
    getActiveSessions: () => activeSessions.slice(),
    getRecentEvents: () => recentEvents.slice(),
    subscribe: (fn) => {
      if (typeof fn === "function") listeners.add(fn);
      return () => listeners.delete(fn);
    },
    stop: () => {
      stopped = true;
      clearInterval(hbTimer);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
      if (typeof window !== "undefined") window.removeEventListener("online", onOnline);
      for (const u of unsubs) { try { u(); } catch {} }
      try { bc?.close(); } catch {}
    }
  };

  if (typeof window !== "undefined") {
    window.FlowVerseRealtime = api;
  }
  return api;
}
