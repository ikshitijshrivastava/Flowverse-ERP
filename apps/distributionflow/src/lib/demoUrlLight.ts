import type { AppLanguage, UserProfile, UserRole } from '../types/domain';

export const DEMO_PRACTICE_TENANT_ID = 'practice_demo_showcase';

export interface DemoUrlConfig {
  demoMode: boolean;
  recordingMode: boolean;
  lang: Extract<AppLanguage, 'en' | 'hinglish'> | null;
  role: UserRole;
  product?: 'distributionflow' | 'retailflow';
}

const VALID_DEMO_ROLES: readonly UserRole[] = [
  'distributor_owner',
  'owner_accountant',
  'sales_manager',
  'accountant',
  'warehouse_manager',
  'sales_rep',
  'delivery_exec',
  'retailer',
  'principal_admin'
];

export function parseDemoUrlParams(search?: string): DemoUrlConfig {
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(rawSearch);

  const demoRaw = (params.get('demo') ?? '').trim().toLowerCase();
  const recRaw = (params.get('rec') ?? '').trim().toLowerCase();
  const langRaw = (params.get('lang') ?? '').trim().toLowerCase();
  const roleRaw = (params.get('role') ?? '').trim() as UserRole;
  const prodRaw = (params.get('product') ?? '').trim().toLowerCase();
  const product: 'distributionflow' | 'retailflow' | undefined =
    prodRaw === 'retailflow' || prodRaw === 'retail'
      ? 'retailflow'
      : prodRaw === 'distributionflow'
        ? 'distributionflow'
        : undefined;

  const demoMode = demoRaw === '1' || demoRaw === 'true';
  const recordingMode = recRaw === '1' || recRaw === 'true';

  let lang: Extract<AppLanguage, 'en' | 'hinglish'> | null = null;
  if (langRaw === 'en' || langRaw === 'english') {
    lang = 'en';
  } else if (langRaw === 'hinglish' || langRaw === 'hi' || langRaw === 'hindi') {
    lang = 'hinglish';
  }

  const role: UserRole = VALID_DEMO_ROLES.includes(roleRaw) ? roleRaw : 'distributor_owner';

  return {
    demoMode,
    recordingMode,
    lang,
    role,
    ...(product ? { product } : {})
  };
}

export function buildDemoPracticeUser(role: UserRole = 'distributor_owner'): UserProfile {
  return {
    uid: `demo-rec-${role}`,
    email: `${role}@demo-practice.distributionflow.in`,
    displayName: role === 'retailer' ? 'Sri Lakshmi Buyer (Demo)' : 'Rajesh Sharma (Demo)',
    role,
    tenantId: DEMO_PRACTICE_TENANT_ID,
    branchIds: ['br-demo-01', 'br-demo-02'],
    territoryIds: ['BLR-East', 'BLR-South', 'BLR-North', 'BLR-West', 'Mysuru'],
    retailerId: role === 'retailer' ? 'ret-demo-01' : undefined,
    active: true
  };
}
