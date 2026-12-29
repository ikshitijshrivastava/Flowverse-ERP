import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore
} from 'firebase/firestore';
import { auth, firebaseApp, isFirebaseConfigured } from './firebaseAuth';

export { auth, isFirebaseConfigured };

function resolveFirestore(app: NonNullable<typeof firebaseApp>): Firestore {
  // On flowverse-erp.pages.dev, FlowVerse Guard runs Firebase SDK v11 alongside this Vite bundle (v13).
  // Using clean memory cache avoids cross-SDK IndexedDB lock deadlocks while keeping full live Firestore sync.
  const isFlowVerseHost =
    typeof window !== 'undefined' &&
    /(?:^|\.)flowverse-erp\.pages\.dev$/i.test(window.location.hostname || '');
  if (isFlowVerseHost) {
    return getFirestore(app);
  }
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch {
    return getFirestore(app);
  }
}

export const db: Firestore | null = firebaseApp ? resolveFirestore(firebaseApp) : null;
