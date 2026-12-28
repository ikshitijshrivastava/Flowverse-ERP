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
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch {
    return getFirestore(app);
  }
}

export const db: Firestore | null = firebaseApp ? resolveFirestore(firebaseApp) : null;
