import type {
  HostedSiteId,
  SiteTillActivityEntry,
  SiteUserActivityEntry,
  TenantOrganisation,
  TenantSiteActivitySummary,
  UserRole
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import { APP_VERSION_INFO } from './appVersion';
import { DEFAULT_DISTRIBUTIONFLOW_SITE_URL, DEFAULT_RETAILFLOW_SITE_URL } from './siteConfig';

export function recordSiteActivityInSummary(input: {
  existing?: TenantSiteActivitySummary | null;
  siteId: HostedSiteId;
  siteOrigin: string;
  appVersion?: string;
  user?: { uid: string; displayName: string; role: UserRole };
  till?: { tillId: string; tillName: string; seriesPrefix: string; boundSiteId?: HostedSiteId; boundSiteOrigin?: string };
}): TenantSiteActivitySummary {
  const nowIst = getIstDateTimeIso();
  const ver = input.appVersion || APP_VERSION_INFO.version;
  const cur: TenantSiteActivitySummary = input.existing ?? {
    appVersionBySite: {},
    lastSeenAtBySite: {},
    users: [],
    tills: [],
    updatedAt: nowIst
  };

  const nextUsers: SiteUserActivityEntry[] = [...(cur.users ?? [])];
  if (input.user) {
    const idx = nextUsers.findIndex((u) => u.uid === input.user!.uid);
    const entry: SiteUserActivityEntry = {
      uid: input.user.uid,
      displayName: input.user.displayName,
      role: input.user.role,
      lastSiteId: input.siteId,
      lastSiteOrigin: input.siteOrigin,
      lastAppVersion: ver,
      lastSeenAt: nowIst
    };
    if (idx >= 0) nextUsers[idx] = entry;
    else nextUsers.unshift(entry);
  }

  const nextTills: SiteTillActivityEntry[] = [...(cur.tills ?? [])];
  if (input.till) {
    const idx = nextTills.findIndex((t) => t.tillId === input.till!.tillId);
    const prev = idx >= 0 ? nextTills[idx] : null;
    const boundId = prev?.boundSiteId ?? input.till.boundSiteId ?? input.siteId;
    const boundOrigin = prev?.boundSiteOrigin ?? input.till.boundSiteOrigin ?? input.siteOrigin;
    const crossSiteConflict = boundId !== input.siteId || (Boolean(boundOrigin) && boundOrigin !== input.siteOrigin);
    const entry: SiteTillActivityEntry = {
      tillId: input.till.tillId,
      tillName: input.till.tillName,
      seriesPrefix: input.till.seriesPrefix,
      boundSiteId: boundId,
      boundSiteOrigin: boundOrigin,
      lastSiteId: input.siteId,
      lastSiteOrigin: input.siteOrigin,
      lastAppVersion: ver,
      lastSeenAt: nowIst,
      crossSiteConflict
    };
    if (idx >= 0) nextTills[idx] = entry;
    else nextTills.unshift(entry);
  }

  return {
    appVersionBySite: {
      ...(cur.appVersionBySite ?? {}),
      [input.siteId]: ver
    },
    lastSeenAtBySite: {
      ...(cur.lastSeenAtBySite ?? {}),
      [input.siteId]: nowIst
    },
    users: nextUsers.slice(0, 50),
    tills: nextTills.slice(0, 30),
    updatedAt: nowIst
  };
}

export interface VendorTenantSiteTelemetryRow {
  tenantId: string;
  companyName: string;
  distributionFlowVersion: string;
  retailFlowVersion: string;
  distributionFlowLastSeen: string;
  retailFlowLastSeen: string;
  users: SiteUserActivityEntry[];
  tills: SiteTillActivityEntry[];
  crossSiteTillConflictsCount: number;
}

export function buildVendorSiteTelemetryRows(
  organisations: TenantOrganisation[]
): VendorTenantSiteTelemetryRow[] {
  return organisations.map((org) => {
    const sa = org.siteActivity;
    const dfVer = sa?.appVersionBySite?.distributionflow || org.appVersion || 'Not seen yet';
    const rfVer = sa?.appVersionBySite?.retailflow || 'Not seen yet';
    const users: SiteUserActivityEntry[] =
      sa?.users && sa.users.length > 0
        ? sa.users
        : [
            {
              uid: org.ownerUid || `owner-${org.tenantId}`,
              displayName: org.ownerEmail || 'Owner',
              role: org.customerType === 'RETAILER' ? 'retail_owner' : 'distributor_owner',
              lastSiteId: org.customerType === 'RETAILER' ? 'retailflow' : 'distributionflow',
              lastSiteOrigin:
                org.customerType === 'RETAILER' ? DEFAULT_RETAILFLOW_SITE_URL : DEFAULT_DISTRIBUTIONFLOW_SITE_URL,
              lastAppVersion: org.appVersion || APP_VERSION_INFO.version,
              lastSeenAt: org.lastActiveAt || org.createdAt
            }
          ];
    const tills: SiteTillActivityEntry[] = sa?.tills ?? [];
    const crossSiteTillConflictsCount = tills.filter((t) => t.crossSiteConflict).length;

    return {
      tenantId: org.tenantId,
      companyName: org.companyName,
      distributionFlowVersion: dfVer,
      retailFlowVersion: rfVer,
      distributionFlowLastSeen: sa?.lastSeenAtBySite?.distributionflow || (org.customerType !== 'RETAILER' ? org.lastActiveAt || '—' : '—'),
      retailFlowLastSeen: sa?.lastSeenAtBySite?.retailflow || (org.customerType === 'RETAILER' ? org.lastActiveAt || '—' : '—'),
      users,
      tills,
      crossSiteTillConflictsCount
    };
  });
}
