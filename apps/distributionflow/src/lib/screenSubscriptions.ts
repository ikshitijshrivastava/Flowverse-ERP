import type { AppTabId } from './helpIndex';

export type SubscriptionGroup =
  | 'CORE'
  | 'SALES_BILLING'
  | 'PROCUREMENT'
  | 'FIELD_FORCE'
  | 'ACCOUNTING'
  | 'REPORTS'
  | 'AUDIT_EXCEPTIONS';

export function getRequiredSubscriptionGroupsForTab(tab?: AppTabId | null): Set<SubscriptionGroup> {
  if (!tab) {
    return new Set<SubscriptionGroup>([
      'CORE',
      'SALES_BILLING',
      'PROCUREMENT',
      'FIELD_FORCE',
      'ACCOUNTING',
      'REPORTS',
      'AUDIT_EXCEPTIONS'
    ]);
  }
  switch (tab) {
    case 'retail':
    case 'suiteHome':
      return new Set<SubscriptionGroup>(['CORE']);
    case 'billing':
    case 'orders':
    case 'schemes':
    case 'collections':
    case 'ledger':
      return new Set<SubscriptionGroup>(['CORE', 'SALES_BILLING']);
    case 'inventory':
    case 'masters':
    case 'procurement':
    case 'payables':
    case 'stockAudit':
      return new Set<SubscriptionGroup>(['CORE', 'PROCUREMENT']);
    case 'sfa':
    case 'delivery':
      return new Set<SubscriptionGroup>(['CORE', 'SALES_BILLING', 'FIELD_FORCE']);
    case 'accounting':
    case 'cashbook':
    case 'dayClose':
    case 'erp':
      return new Set<SubscriptionGroup>(['CORE', 'SALES_BILLING', 'PROCUREMENT', 'ACCOUNTING']);
    case 'analytics':
    case 'principal':
    case 'dashboard':
      return new Set<SubscriptionGroup>([
        'CORE',
        'SALES_BILLING',
        'PROCUREMENT',
        'FIELD_FORCE',
        'ACCOUNTING',
        'REPORTS',
        'AUDIT_EXCEPTIONS'
      ]);
    case 'audit':
    case 'exceptions':
    case 'team':
    case 'settings':
    case 'saas':
    case 'help':
    case 'ownerConsole':
      return new Set<SubscriptionGroup>(['CORE', 'AUDIT_EXCEPTIONS']);
    default:
      return new Set<SubscriptionGroup>(['CORE', 'SALES_BILLING']);
  }
}
