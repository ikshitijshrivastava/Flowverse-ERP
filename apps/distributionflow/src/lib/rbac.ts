import { SaasFeatureFlag, UserProfile, UserRole } from '../types/domain';
import { AppTabId } from './helpIndex';

export type Permission =
  | 'manage_tenant'
  | 'manage_team'
  | 'manage_company_settings'
  | 'manage_branches'
  | 'manage_retailers'
  | 'manage_principals'
  | 'manage_products'
  | 'adjust_stock'
  | 'approve_stock_adjustment'
  | 'manage_purchases'
  | 'create_sales_order'
  | 'generate_gst_invoice'
  | 'cancel_gst_invoice'
  | 'record_collections'
  | 'manage_sfa_visits'
  | 'manage_deliveries'
  | 'view_principal_portal'
  | 'approve_principal_claims'
  | 'view_bi_analytics'
  | 'manage_erp_integrations'
  | 'manage_saas_admin'
  | 'view_audit_logs'
  | 'view_inventory';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  distributor_owner: [
    'manage_tenant', 'manage_team', 'manage_company_settings',
    'manage_branches', 'manage_retailers', 'manage_principals',
    'manage_products', 'adjust_stock', 'approve_stock_adjustment',
    'manage_purchases', 'create_sales_order',
    'generate_gst_invoice', 'cancel_gst_invoice', 'record_collections', 'manage_sfa_visits',
    'manage_deliveries', 'view_principal_portal', 'view_bi_analytics',
    'manage_erp_integrations', 'manage_saas_admin', 'view_audit_logs', 'view_inventory'
  ],
  owner_accountant: [
    'manage_tenant', 'manage_team', 'manage_company_settings',
    'manage_branches', 'manage_retailers', 'manage_principals',
    'manage_products', 'adjust_stock', 'approve_stock_adjustment',
    'manage_purchases', 'create_sales_order',
    'generate_gst_invoice', 'cancel_gst_invoice', 'record_collections', 'manage_sfa_visits',
    'manage_deliveries', 'view_principal_portal', 'view_bi_analytics',
    'manage_erp_integrations', 'manage_saas_admin', 'view_audit_logs', 'view_inventory'
  ],
  sales_manager: [
    'manage_retailers', 'manage_principals', 'manage_products',
    'create_sales_order', 'generate_gst_invoice', 'record_collections',
    'manage_sfa_visits', 'manage_deliveries', 'view_bi_analytics', 'view_inventory'
  ],
  accountant: [
    'manage_company_settings', 'manage_retailers', 'manage_principals', 'manage_purchases',
    'approve_stock_adjustment', 'generate_gst_invoice', 'cancel_gst_invoice',
    'record_collections', 'view_bi_analytics',
    'manage_erp_integrations', 'view_audit_logs', 'view_inventory'
  ],
  warehouse_manager: [
    'manage_branches', 'manage_products', 'adjust_stock',
    'manage_purchases', 'manage_deliveries', 'view_inventory'
  ],
  sales_rep: [
    'manage_retailers', 'create_sales_order', 'record_collections',
    'manage_sfa_visits', 'view_inventory'
  ],
  delivery_exec: ['record_collections', 'manage_deliveries', 'view_inventory'],
  retailer: ['create_sales_order', 'view_inventory'],
  principal_admin: ['view_principal_portal', 'approve_principal_claims', 'view_bi_analytics', 'view_inventory'],
  retail_owner: [
    'manage_tenant', 'manage_team', 'manage_company_settings',
    'manage_branches', 'manage_retailers', 'manage_principals',
    'manage_products', 'adjust_stock', 'approve_stock_adjustment',
    'manage_purchases', 'generate_gst_invoice', 'cancel_gst_invoice',
    'record_collections', 'view_bi_analytics', 'manage_erp_integrations',
    'manage_saas_admin', 'view_audit_logs', 'view_inventory'
  ],
  retail_manager: [
    'manage_retailers', 'manage_products', 'adjust_stock', 'manage_purchases',
    'generate_gst_invoice', 'record_collections', 'view_bi_analytics', 'view_inventory'
  ],
  retail_cashier: [
    'generate_gst_invoice', 'record_collections', 'view_inventory'
  ],
  retail_delivery_boy: [
    'manage_deliveries', 'record_collections', 'view_inventory'
  ]
};

export function hasPermission(user: UserProfile | null, permission: Permission): boolean {
  if (!user || !user.active) return false;
  return ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;
}

export function isOwnerLevelRole(role: UserRole | undefined | null): boolean {
  return role === 'distributor_owner' || role === 'owner_accountant' || role === 'retail_owner';
}

export function canAccessBranch(user: UserProfile | null, branchId: string): boolean {
  if (!user || !user.active) return false;
  if (isOwnerLevelRole(user.role)) return true;
  return user.branchIds.includes(branchId) || user.branchIds.includes('*');
}

export const ROLE_LABELS: Record<UserRole, string> = {
  distributor_owner: 'Owner / Admin',
  owner_accountant: 'Owner-Accountant (Direct)',
  sales_manager: 'Sales Manager',
  accountant: 'Accountant',
  warehouse_manager: 'Warehouse Mgr',
  sales_rep: 'Sales Rep',
  delivery_exec: 'Delivery Exec',
  retailer: 'Retailer',
  principal_admin: 'Principal Admin',
  retail_owner: 'Retail Shop Owner',
  retail_manager: 'Retail Shop Manager',
  retail_cashier: 'Retail Cashier',
  retail_delivery_boy: 'Retail Delivery Boy'
};

export const ROLE_HOME_TAB: Record<UserRole, AppTabId> = {
  distributor_owner: 'dashboard',
  owner_accountant: 'dashboard',
  sales_manager: 'dashboard',
  accountant: 'dashboard',
  warehouse_manager: 'inventory',
  sales_rep: 'sfa',
  delivery_exec: 'delivery',
  retailer: 'orders',
  principal_admin: 'principal',
  retail_owner: 'retail',
  retail_manager: 'retail',
  retail_cashier: 'retail',
  retail_delivery_boy: 'retail'
};

const ROLE_ALLOWED_TABS: Record<UserRole, AppTabId[]> = {
  distributor_owner: [
    'dashboard', 'b2bTrade', 'orders', 'billing', 'procurement', 'payables', 'collections',
    'dayClose', 'ledger', 'cashbook', 'accounting', 'inventory', 'stockAudit', 'schemes',
    'sfa', 'delivery', 'principal', 'analytics', 'erp',
    'suiteHome', 'retail', 'masters', 'team', 'settings', 'saas', 'exceptions', 'audit', 'help'
  ],
  owner_accountant: [
    'dashboard', 'b2bTrade', 'orders', 'billing', 'procurement', 'payables', 'collections',
    'dayClose', 'ledger', 'cashbook', 'accounting', 'inventory', 'stockAudit', 'schemes',
    'sfa', 'delivery', 'principal', 'analytics', 'erp',
    'suiteHome', 'retail', 'masters', 'team', 'settings', 'saas', 'exceptions', 'audit', 'help'
  ],
  sales_manager: [
    'dashboard', 'b2bTrade', 'orders', 'billing', 'collections', 'ledger', 'inventory',
    'schemes', 'sfa', 'delivery', 'analytics', 'masters', 'exceptions', 'help'
  ],
  accountant: [
    'dashboard', 'b2bTrade', 'orders', 'billing', 'procurement', 'payables', 'collections',
    'dayClose', 'ledger', 'cashbook', 'accounting', 'inventory', 'stockAudit', 'analytics', 'erp',
    'masters', 'settings', 'exceptions', 'audit', 'help'
  ],
  warehouse_manager: [
    'dashboard', 'procurement', 'inventory', 'stockAudit', 'schemes',
    'delivery', 'masters', 'exceptions', 'help'
  ],
  sales_rep: [
    'dashboard', 'b2bTrade', 'sfa', 'orders', 'collections', 'ledger', 'inventory', 'masters', 'exceptions', 'help'
  ],
  delivery_exec: [
    'delivery', 'collections', 'inventory', 'help'
  ],
  retailer: [
    'b2bTrade', 'orders', 'ledger', 'inventory', 'help'
  ],
  principal_admin: [
    'principal', 'analytics', 'inventory', 'help'
  ],
  retail_owner: [
    'suiteHome', 'retail', 'b2bTrade', 'dashboard', 'inventory', 'procurement', 'collections', 'dayClose',
    'ledger', 'analytics', 'masters', 'team', 'settings', 'saas', 'audit', 'help'
  ],
  retail_manager: [
    'suiteHome', 'retail', 'b2bTrade', 'inventory', 'procurement', 'collections', 'dayClose',
    'ledger', 'analytics', 'masters', 'help'
  ],
  retail_cashier: [
    'retail', 'collections', 'inventory', 'help'
  ],
  retail_delivery_boy: [
    'retail', 'delivery', 'collections', 'help'
  ]
};

export const TAB_FEATURE_REQUIREMENT: Partial<Record<AppTabId, SaasFeatureFlag>> = {
  orders: 'B2B_ORDERS',
  billing: 'GST_BILLING',
  inventory: 'FEFO_INVENTORY',
  stockAudit: 'STOCK_AUDIT',
  sfa: 'SFA_MOBILE',
  delivery: 'DELIVERY_POD',
  principal: 'PRINCIPAL_PORTAL',
  analytics: 'REPORTS_HUB',
  erp: 'TALLY_XML_EXPORT',
  cashbook: 'CASHBOOK_PNL',
  accounting: 'CASHBOOK_PNL',
  dayClose: 'CASHBOOK_PNL',
  retail: 'RETAIL_CORE_BILLING'
};

export function canAccessTab(
  user: UserProfile | null,
  tab: AppTabId,
  isSuperAdmin: boolean = false
): boolean {
  if (!user || !user.active) return false;
  if (tab === 'ownerConsole') return isSuperAdmin;
  return ROLE_ALLOWED_TABS[user.role]?.includes(tab) ?? false;
}
