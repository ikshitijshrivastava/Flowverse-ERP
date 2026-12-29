import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from 'firebase/auth';
import { CustomerType, UserProfile, UserRole, VendorRole } from '../types/domain';
import { auth, isFirebaseConfigured } from '../lib/firebaseAuth';
import { VENDOR_ROLE_LABELS } from '../lib/vendorUrlGuard';
import { buildDemoPracticeUser, parseDemoUrlParams } from '../lib/demoUrlLight';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  demoMode: boolean;
  urlDemoMode: boolean;
  demoVendorMode: boolean;
  vendorOriginSession: boolean;
  vendorRole: VendorRole | null;
  firebaseReady: boolean;
  isSuperAdmin: boolean;
  authError: string | null;
  clearAuthError: () => void;
  companyName: string;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string,
    companyName: string,
    inviteCode?: string,
    customerType?: CustomerType
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  loginDemo: (role?: UserRole, demoProduct?: 'distributionflow' | 'retailflow') => void;
  loginVendorDemo: (role?: VendorRole) => void;
  switchDemoRole: (role: UserRole) => void;
  switchDemoVendorRole: (role: VendorRole) => void;
  launchCustomerDemoFromVendor: () => void;
  returnToVendorConsole: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const OFFLINE_AUTH_PROFILE_KEY = 'distflow_offline_auth_profile_v62';

interface CachedOfflineAuthProfile {
  uid: string;
  profile: UserProfile;
  companyName: string;
  isAdmin: boolean;
  vendorRole: VendorRole | null;
}

function saveOfflineAuthProfile(snap: CachedOfflineAuthProfile): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(OFFLINE_AUTH_PROFILE_KEY, JSON.stringify(snap));
    }
  } catch { /* ignore */ }
}

function loadOfflineAuthProfile(uid: string): CachedOfflineAuthProfile | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(OFFLINE_AUTH_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedOfflineAuthProfile;
        if (parsed && parsed.uid === uid && parsed.profile?.active) return parsed;
      }
    }
  } catch { /* ignore */ }
  return null;
}

function clearOfflineAuthProfile(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(OFFLINE_AUTH_PROFILE_KEY);
    }
  } catch { /* ignore */ }
}

const DEMO_SESSION_KEY = 'distflow_active_demo_session_v91';

interface PersistedDemoSession {
  user: UserProfile;
  companyName: string;
  demoVendorMode: boolean;
  demoVendorRole: VendorRole;
}

function isRealBrowserEnv(): boolean {
  return typeof window !== 'undefined' && typeof navigator !== 'undefined' && !/jsdom/i.test(navigator.userAgent || '');
}

function savePersistedDemoSession(snap: PersistedDemoSession): void {
  if (!isRealBrowserEnv()) return;
  try {
    window.sessionStorage?.setItem(DEMO_SESSION_KEY, JSON.stringify(snap));
  } catch { /* ignore */ }
}

function loadPersistedDemoSession(): PersistedDemoSession | null {
  if (!isRealBrowserEnv()) return null;
  try {
    const raw = window.sessionStorage?.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedDemoSession;
    if (!parsed?.user?.uid || !parsed?.user?.tenantId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function clearPersistedDemoSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(DEMO_SESSION_KEY);
  } catch { /* ignore */ }
}


function mapFlowVerseRoleToDistRole(rawRole: string): UserRole {
  const r = String(rawRole || 'workspace_owner').toLowerCase();
  if (r === 'workspace_owner') return 'distributor_owner';
  if (r === 'manager') return 'sales_manager';
  if (r === 'cashier') return 'retail_cashier';
  if (r === 'sales_rep') return 'sales_rep';
  if (r === 'storekeeper') return 'warehouse_manager';
  if (r === 'delivery' || r === 'delivery_exec') return 'delivery_exec';
  if (r === 'ca_auditor') return 'owner_accountant';
  return 'accountant';
}

function readInstantFlowVerseBootstrap(): { profile: UserProfile; companyName: string; isAdmin: boolean } | null {
  if (typeof window === 'undefined') return null;
  try {
    const br = (window as unknown as { FlowVerseBridge?: Record<string, unknown> }).FlowVerseBridge;
    if (br && typeof br.uid === 'string' && br.uid) {
      const wsId = String(br.workspaceUid || br.uid);
      return {
        profile: {
          uid: br.uid,
          email: String(br.email || ''),
          displayName: String(br.userName || br.email || 'Owner'),
          role: mapFlowVerseRoleToDistRole(String(br.role || 'workspace_owner')),
          tenantId: wsId,
          branchIds: [],
          territoryIds: [],
          active: true
        },
        companyName: String(br.companyName || 'FlowVerse Business'),
        isAdmin: Boolean(br.isAdmin)
      };
    }
    if (window.localStorage) {
      const activeUid = window.localStorage.getItem('fv_sso_active_uid_v12') || '';
      if (activeUid) {
        const rawEnt = window.localStorage.getItem(`fv_entitlement_cache_v36_${activeUid}`);
        if (rawEnt) {
          const ent = JSON.parse(rawEnt) as {
            uid?: string;
            isAdmin?: boolean;
            status?: string;
            cachedAtMs?: number;
            sessionInfo?: {
              uid?: string;
              workspaceUid?: string;
              email?: string;
              userName?: string;
              companyName?: string;
              role?: string;
            };
          };
          const cacheFresh = !ent?.cachedAtMs || (Date.now() - Number(ent.cachedAtMs) <= 24 * 60 * 60 * 1000);
          const statusOk = !ent?.status || ent.status === 'ACTIVE' || ent.status === 'TRIAL';
          const si = ent?.sessionInfo;
          if (ent && ent.uid === activeUid && cacheFresh && statusOk && si) {
            const wsId = String(si.workspaceUid || activeUid);
            return {
              profile: {
                uid: activeUid,
                email: String(si.email || ''),
                displayName: String(si.userName || si.email || 'Owner'),
                role: mapFlowVerseRoleToDistRole(String(si.role || 'workspace_owner')),
                tenantId: wsId,
                branchIds: [],
                territoryIds: [],
                active: true
              },
              companyName: String(si.companyName || 'FlowVerse Business'),
              isAdmin: Boolean(ent.isAdmin)
            };
          }
        }
        const off = loadOfflineAuthProfile(activeUid);
        if (off) {
          return { profile: off.profile, companyName: off.companyName, isAdmin: off.isAdmin };
        }
      }
    }
  } catch {
    // ignore bootstrap cache errors
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialUrlDemo = parseDemoUrlParams();
  const restoredDemo = initialUrlDemo.demoMode ? null : loadPersistedDemoSession();
  const instantFv = initialUrlDemo.demoMode || restoredDemo ? null : readInstantFlowVerseBootstrap();
  const [user, setUser] = useState<UserProfile | null>(() =>
    initialUrlDemo.demoMode
      ? buildDemoPracticeUser(initialUrlDemo.role)
      : (restoredDemo?.user ?? instantFv?.profile ?? null)
  );
  const [loading, setLoading] = useState<boolean>(() =>
    initialUrlDemo.demoMode || Boolean(restoredDemo) || Boolean(instantFv) ? false : isFirebaseConfigured
  );
  const [demoMode, setDemoMode] = useState<boolean>(() => initialUrlDemo.demoMode || Boolean(restoredDemo));
  const [urlDemoMode, setUrlDemoMode] = useState<boolean>(() => initialUrlDemo.demoMode);
  const [demoVendorMode, setDemoVendorMode] = useState<boolean>(() => Boolean(restoredDemo?.demoVendorMode));
  const [demoVendorRole, setDemoVendorRole] = useState<VendorRole>(() => restoredDemo?.demoVendorRole ?? 'vendor_super_admin');
  // Tracks whether the active Distributor Demo was launched FROM an authorized Vendor session
  const [vendorOriginSession, setVendorOriginSession] = useState<boolean>(false);
  const [cloudSuperAdmin, setCloudSuperAdmin] = useState<boolean>(() => Boolean(instantFv?.isAdmin));
  const [cloudVendorRole, setCloudVendorRole] = useState<VendorRole | null>(null);
  const [stashedCloudUser, setStashedCloudUser] = useState<{
    profile: UserProfile;
    companyName: string;
    vendorRole: VendorRole;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string>(() => (initialUrlDemo.demoMode ? 'Apex FMCG Distributors (Demo)' : (restoredDemo?.companyName ?? instantFv?.companyName ?? 'FlowVerse Business')));
  const isRegisteringRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialUrlDemo.demoMode) {
      setLoading(false);
      return;
    }
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (isRegisteringRef.current) {
        return;
      }
      if (fbUser) {
        setDemoMode(false);
        setDemoVendorMode(false);
        setVendorOriginSession(false);
        setStashedCloudUser(null);
        const email = fbUser.email ?? '';
        const name = fbUser.displayName ?? (email.split('@')[0] || 'Distributor User');

        void (async () => {
          const readFlowVerseBridgeProfile = () => {
            try {
              const br = (typeof window !== 'undefined'
                ? (window as unknown as { FlowVerseBridge?: Record<string, unknown> }).FlowVerseBridge
                : null) as Record<string, unknown> | null;
              if (!br || String(br.uid || '') !== fbUser.uid) return null;
              const wsId = String(br.workspaceUid || fbUser.uid);
              const rawRole = String(br.role || 'workspace_owner').toLowerCase();
              const mappedRole: UserRole = mapFlowVerseRoleToDistRole(rawRole);
              return {
                profile: {
                  uid: fbUser.uid,
                  email: String(br.email || email),
                  displayName: String(br.userName || name),
                  role: mappedRole,
                  tenantId: wsId,
                  branchIds: [],
                  territoryIds: [],
                  active: true
                } as UserProfile,
                companyName: String(br.companyName || `${name} Business`),
                isAdmin: Boolean(br.isAdmin)
              };
            } catch {
              return null;
            }
          };

          const cachedOffline = loadOfflineAuthProfile(fbUser.uid);
          const fvImmediate = readFlowVerseBridgeProfile() || readInstantFlowVerseBootstrap();
          if (fvImmediate && fvImmediate.profile.uid === fbUser.uid) {
            setAuthError(null);
            setCloudSuperAdmin(fvImmediate.isAdmin);
            setUser(fvImmediate.profile);
            setCompanyName(fvImmediate.companyName);
            setLoading(false);
            // Silent background refresh — NEVER blocks initial render!
            void import('../lib/storageService')
              .then(({ resolveUserProfileFromFirestore, resolveVendorAdminAccess }) =>
                Promise.all([
                  resolveUserProfileFromFirestore(fbUser.uid, email, name).catch(() => null),
                  resolveVendorAdminAccess(fbUser.uid).catch(() => ({ isAdmin: false, vendorRole: null }))
                ])
              )
              .then(([bgResolved, bgVendor]) => {
                if (bgResolved && bgResolved.profile.active) {
                  setUser(bgResolved.profile);
                  setCompanyName(bgResolved.companyName);
                  setCloudSuperAdmin(bgVendor.isAdmin || fvImmediate.isAdmin);
                  setCloudVendorRole(bgVendor.vendorRole);
                  saveOfflineAuthProfile({
                    uid: fbUser.uid,
                    profile: bgResolved.profile,
                    companyName: bgResolved.companyName,
                    isAdmin: bgVendor.isAdmin || fvImmediate.isAdmin,
                    vendorRole: bgVendor.vendorRole
                  });
                }
              })
              .catch(() => {});
            return;
          }

          const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
          if (browserOffline && cachedOffline) {
            setAuthError(null);
            setCloudSuperAdmin(cachedOffline.isAdmin);
            setCloudVendorRole(cachedOffline.vendorRole);
            setUser(cachedOffline.profile);
            setCompanyName(cachedOffline.companyName);
            setLoading(false);
            return;
          }
          try {
          const { resolveUserProfileFromFirestore, resolveVendorAdminAccess } = await import('../lib/storageService');
          const withTimeout = <T,>(p: Promise<T>, fallback: T, ms = 2500): Promise<T> =>
            Promise.race([
              p.catch(() => fallback),
              new Promise<T>((res) => window.setTimeout(() => res(fallback), ms))
            ]);
          const [resolvedRaw, vendorAccess] = await Promise.all([
            withTimeout(resolveUserProfileFromFirestore(fbUser.uid, email, name), null, 2500),
            withTimeout(resolveVendorAdminAccess(fbUser.uid), { isAdmin: false, vendorRole: null }, 2500)
          ]);
          const fvBridge = readFlowVerseBridgeProfile();
          const resolved = resolvedRaw || (fvBridge ? { profile: fvBridge.profile, companyName: fvBridge.companyName } : null);

          if (resolved) {
            if (!resolved.profile.active) {
              setCloudSuperAdmin(false);
              setCloudVendorRole(null);
              setUser(null);
              setAuthError('Your account has been suspended by your Distributor Administrator. Contact your owner to reactivate access.');
              if (auth) {
                try {
                  await signOut(auth);
                } catch {
                  // Ignore signOut error
                }
              }
              setLoading(false);
              return;
            }
            setAuthError(null);
            setCloudSuperAdmin(vendorAccess.isAdmin);
            setCloudVendorRole(vendorAccess.vendorRole);
            saveOfflineAuthProfile({
              uid: fbUser.uid,
              profile: resolved.profile,
              companyName: resolved.companyName,
              isAdmin: vendorAccess.isAdmin,
              vendorRole: vendorAccess.vendorRole
            });
            setUser(resolved.profile);
            setCompanyName(resolved.companyName);
            setLoading(false);
            return;
          }

          // Verified Parent Company Vendor staff member (in /saas_admins/{uid}) without a distributor workspace
          if (vendorAccess.isAdmin && vendorAccess.vendorRole) {
            setAuthError(null);
            setCloudSuperAdmin(true);
            setCloudVendorRole(vendorAccess.vendorRole);
            setCompanyName('FlowSoftwares (Parent Platform)');
            setUser({
              uid: fbUser.uid,
              email,
              displayName: name,
              role: 'distributor_owner',
              tenantId: 'vendor-parent-org',
              branchIds: [],
              territoryIds: [],
              active: true
            });
            setLoading(false);
            return;
          }

          // P0 SECURITY FIX: NEVER auto-provision an owner tenant during ordinary login!
          setCloudSuperAdmin(false);
          setCloudVendorRole(null);
          setUser(null);
          setAuthError(
            'No DistributionFlow-ERP workspace profile is linked to this login. If you are a staff member, register using a Staff Invite Code from your owner, or create a new distributor workspace explicitly.'
          );
          if (auth) {
            try {
              await signOut(auth);
            } catch {
              // Ignore
            }
          }
          setLoading(false);
          } catch {
            const fvFallback = readFlowVerseBridgeProfile();
            if (fvFallback) {
              setAuthError(null);
              setCloudSuperAdmin(fvFallback.isAdmin);
              setCloudVendorRole(null);
              setUser(fvFallback.profile);
              setCompanyName(fvFallback.companyName);
            } else if (cachedOffline) {
              setAuthError(null);
              setCloudSuperAdmin(cachedOffline.isAdmin);
              setCloudVendorRole(cachedOffline.vendorRole);
              setUser(cachedOffline.profile);
              setCompanyName(cachedOffline.companyName);
            }
            setLoading(false);
          }
        })();
      } else {
        setCloudSuperAdmin(false);
        setCloudVendorRole(null);
        setUser((prev) => (demoMode ? prev : null));
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [demoMode]);

  const loginWithEmail = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Authentication is not configured in this build.');
    setAuthError(null);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    displayName: string,
    orgName: string,
    inviteCode?: string
  ) => {
    if (!auth) throw new Error('Firebase Authentication is not configured in this build.');
    setAuthError(null);
    isRegisteringRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim() || (email.split('@')[0] || 'User');
      await updateProfile(cred.user, { displayName: cleanName });

      if (inviteCode && inviteCode.trim()) {
        try {
          const { joinTenantWithInviteCode } = await import('../lib/storageService');
          const joined = await joinTenantWithInviteCode(
            cred.user.uid,
            cred.user.email ?? email.trim(),
            cleanName,
            inviteCode.trim()
          );
          setDemoMode(false);
          setDemoVendorMode(false);
          setVendorOriginSession(false);
          setCloudSuperAdmin(false);
          setCloudVendorRole(null);
          setUser(joined.profile);
          setCompanyName(joined.companyName);
        } catch (err) {
          try {
            await cred.user.delete();
          } catch {
            await signOut(auth);
          }
          throw err;
        }
      } else {
        if (!orgName.trim()) {
          try {
            await cred.user.delete();
          } catch {
            await signOut(auth);
          }
          throw new Error('Distributor / Company Name is required for explicit owner registration (or enter a Staff Invite Code to join an existing team).');
        }
        try {
          const { provisionOwnerTenantInFirestore, resolveVendorAdminAccess } = await import('../lib/storageService');
          const provisioned = await provisionOwnerTenantInFirestore(
            cred.user.uid,
            cred.user.email ?? email.trim(),
            cleanName,
            orgName.trim()
          );
          const vendorAccess = await resolveVendorAdminAccess(cred.user.uid);
          setDemoMode(false);
          setDemoVendorMode(false);
          setVendorOriginSession(false);
          setCloudSuperAdmin(vendorAccess.isAdmin);
          setCloudVendorRole(vendorAccess.vendorRole);
          setUser(provisioned.profile);
          setCompanyName(provisioned.companyName);
        } catch (err) {
          try {
            await cred.user.delete();
          } catch {
            await signOut(auth);
          }
          throw err;
        }
      }
      setLoading(false);
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error('Firebase Authentication is not configured in this build.');
    setAuthError(null);
    await sendPasswordResetEmail(auth, email.trim());
  };

  // Standard Customer Demo: supports BOTH RetailFlow (Annapurna Kirana) & DistributionFlow (Sharma Distributors) practice datasets!
  // NEVER grants Parent Company Vendor access or Return-to-Vendor button!
  const loginDemo = (role: UserRole = 'distributor_owner', demoProduct?: 'distributionflow' | 'retailflow') => {
    setAuthError(null);
    setDemoMode(true);
    setDemoVendorMode(false);
    setVendorOriginSession(false);
    setStashedCloudUser(null);
    setCloudSuperAdmin(false);
    setCloudVendorRole(null);

    const isRetailDemo = demoProduct === 'retailflow' || role.startsWith('retail_');
    if (isRetailDemo) {
      const effectiveRetailRole: UserRole = role.startsWith('retail_') ? role : 'retail_owner';
      const retailNames: Partial<Record<UserRole, string>> = {
        retail_owner: 'Ramesh Gupta (Shop Owner)',
        retail_manager: 'Priya Menon (Shop Manager)',
        retail_cashier: 'Ravi Kumar (Cashier)',
        retail_delivery_boy: 'Suresh (Delivery Boy)'
      };
      setCompanyName('Annapurna Kirana & General Store (Demo)');
      setUser({
        uid: `demo-rf-${effectiveRetailRole}`,
        email: `${effectiveRetailRole}@annapurnakirana.in`,
        displayName: retailNames[effectiveRetailRole] || 'Ramesh Gupta (Shop Owner)',
        role: effectiveRetailRole,
        tenantId: 'demo-kirana-annapurna',
        branchIds: ['shop-kirana-hsr', 'shop-kirana-kor'],
        territoryIds: ['HSR-Layout'],
        active: true
      });
      return;
    }

    setCompanyName('Sharma Distributors (BLR)');
    setUser({
      uid: `demo-${role}`,
      email: `${role}@sharmadistributors.in`,
      displayName: role === 'retailer' ? 'Sri Venkateshwara Buyer' : 'Anand Sharma',
      role,
      tenantId: 'tenant-sharma-blr',
      branchIds: ['br-blr-01', 'br-mys-02'],
      territoryIds: ['BLR-East', 'BLR-South'],
      retailerId: role === 'retailer' ? 'ret-01' : undefined,
      active: true
    });
  };

  // Dedicated Parent Company Vendor Console Demo (accessible ONLY via ?portal=vendor URL)
  const loginVendorDemo = (role: VendorRole = 'vendor_super_admin') => {
    setAuthError(null);
    setDemoMode(true);
    setDemoVendorMode(true);
    setDemoVendorRole(role);
    setVendorOriginSession(true);
    setCloudSuperAdmin(false);
    setCompanyName('FlowSoftwares (Parent Company)');
    setUser({
      uid: `demo-${role}`,
      email: `${role.replace('vendor_', '')}@distributionflow.in`,
      displayName: VENDOR_ROLE_LABELS[role],
      role: 'distributor_owner',
      tenantId: 'tenant-sharma-blr',
      branchIds: ['br-blr-01', 'br-mys-02'],
      territoryIds: ['BLR-East', 'BLR-South'],
      active: true
    });
  };

  const switchDemoRole = (role: UserRole) => {
    if (!user || !demoMode) return;
    // Keep vendorOriginSession if a vendor launched customer demo; NEVER grant vendor access to regular distributor demo!
    setDemoVendorMode(false);
    if (role.startsWith('retail_') || user.tenantId === 'demo-kirana-annapurna') {
      const retailNames: Partial<Record<UserRole, string>> = {
        retail_owner: 'Ramesh Gupta (Shop Owner)',
        retail_manager: 'Priya Menon (Shop Manager)',
        retail_cashier: 'Ravi Kumar (Cashier)',
        retail_delivery_boy: 'Suresh (Delivery Boy)'
      };
      setCompanyName('Annapurna Kirana & General Store (Demo)');
      setUser({
        ...user,
        uid: `demo-rf-${role}`,
        email: `${role}@annapurnakirana.in`,
        displayName: retailNames[role] || 'Ramesh Gupta (Shop Owner)',
        role,
        tenantId: 'demo-kirana-annapurna',
        branchIds: ['shop-kirana-hsr', 'shop-kirana-kor']
      });
      return;
    }
    setCompanyName('Sharma Distributors (BLR)');
    setUser({
      ...user,
      uid: `demo-${role}`,
      email: `${role}@sharmadistributors.in`,
      displayName: role === 'retailer' ? 'Sri Venkateshwara Buyer' : 'Anand Sharma',
      role,
      retailerId: role === 'retailer' ? 'ret-01' : undefined
    });
  };

  const switchDemoVendorRole = (role: VendorRole) => {
    if (!demoMode || !demoVendorMode) return;
    setDemoVendorRole(role);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            uid: `demo-${role}`,
            email: `${role.replace('vendor_', '')}@distributionflow.in`,
            displayName: VENDOR_ROLE_LABELS[role]
          }
        : prev
    );
  };

  // ONE-WAY BRIDGE: Authorized Vendor (live OR vendor demo) -> Distributor Customer Demo (Sales Pitch Mode)
  const launchCustomerDemoFromVendor = () => {
    const activeVendor = demoMode ? demoVendorMode : cloudSuperAdmin;
    if (!activeVendor || !user) return;

    if (!demoMode && cloudSuperAdmin && cloudVendorRole) {
      setStashedCloudUser({
        profile: user,
        companyName,
        vendorRole: cloudVendorRole
      });
    }
    setVendorOriginSession(true);
    setDemoMode(true);
    setDemoVendorMode(false);
    setCompanyName('Sharma Distributors (BLR)');
    setUser({
      uid: 'demo-distributor_owner',
      email: 'distributor_owner@sharmadistributors.in',
      displayName: 'Anand Sharma',
      role: 'distributor_owner',
      tenantId: 'tenant-sharma-blr',
      branchIds: ['br-blr-01', 'br-mys-02'],
      territoryIds: ['BLR-East', 'BLR-South'],
      active: true
    });
  };

  // Return ONLY works if the current session originated from an authorized Vendor user!
  const returnToVendorConsole = () => {
    if (!vendorOriginSession) return;
    if (stashedCloudUser) {
      setDemoMode(false);
      setDemoVendorMode(false);
      setCloudSuperAdmin(true);
      setCloudVendorRole(stashedCloudUser.vendorRole);
      setUser(stashedCloudUser.profile);
      setCompanyName(stashedCloudUser.companyName);
      setStashedCloudUser(null);
      return;
    }
    loginVendorDemo(demoVendorRole);
  };

  useEffect(() => {
    if (demoMode && user && !urlDemoMode) {
      savePersistedDemoSession({ user, companyName, demoVendorMode, demoVendorRole });
    }
  }, [demoMode, user, urlDemoMode, companyName, demoVendorMode, demoVendorRole]);

  const logout = async () => {
    clearOfflineAuthProfile();
    clearPersistedDemoSession();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (user?.uid) window.localStorage.removeItem(`fv_entitlement_cache_v36_${user.uid}`);
        window.localStorage.removeItem('fv_sso_active_uid_v12');
        window.localStorage.setItem('fv_auth_logout_ts_v5', String(Date.now()));
      }
    } catch { /* ignore */ }
    setAuthError(null);
    setDemoMode(false);
    setUrlDemoMode(false);
    setDemoVendorMode(false);
    setVendorOriginSession(false);
    setStashedCloudUser(null);
    setCloudSuperAdmin(false);
    setCloudVendorRole(null);
    if (auth && isFirebaseConfigured) {
      await signOut(auth);
    }
    setUser(null);
  };

  // Strict Parent Company isolation: distributor_owner is NEVER treated as Super-Admin
  const isSuperAdmin = demoMode ? demoVendorMode : cloudSuperAdmin;
  const vendorRole: VendorRole | null = isSuperAdmin
    ? demoMode
      ? demoVendorRole
      : cloudVendorRole ?? 'vendor_super_admin'
    : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoMode,
        urlDemoMode,
        demoVendorMode,
        vendorOriginSession,
        vendorRole,
        firebaseReady: isFirebaseConfigured,
        isSuperAdmin,
        authError,
        clearAuthError: () => setAuthError(null),
        companyName,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        loginDemo,
        loginVendorDemo,
        switchDemoRole,
        switchDemoVendorRole,
        launchCustomerDemoFromVendor,
        returnToVendorConsole,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
