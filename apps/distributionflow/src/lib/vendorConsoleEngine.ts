import { isVendorPortalUrl, VENDOR_ROLE_LABELS } from './vendorUrlGuard';
export { isVendorPortalUrl, VENDOR_ROLE_LABELS };
import {
  VendorLead,
  VendorMember,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import { round2 } from './gstEngine';

export type VendorTabId =
  | 'tenants'
  | 'sales_crm'
  | 'plans'
  | 'licenses'
  | 'revenue'
  | 'support'
  | 'vendor_team'
  | 'platform';

export type VendorPermission =
  | 'view_tenants'
  | 'manage_tenant_plans'
  | 'suspend_tenants'
  | 'extend_trial_grace'
  | 'manage_sales_crm'
  | 'view_plan_calculator'
  | 'edit_plan_catalog'
  | 'mint_license_keys'
  | 'view_license_keys'
  | 'manage_revenue'
  | 'view_revenue'
  | 'manage_support_tickets'
  | 'manage_vendor_team'
  | 'manage_platform_config'
  | 'launch_distributor_demo';


const VENDOR_ROLE_PERMISSIONS: Record<VendorRole, VendorPermission[]> = {
  vendor_super_admin: [
    'view_tenants', 'manage_tenant_plans', 'suspend_tenants', 'extend_trial_grace',
    'manage_sales_crm', 'view_plan_calculator', 'edit_plan_catalog',
    'mint_license_keys', 'view_license_keys',
    'manage_revenue', 'view_revenue',
    'manage_support_tickets', 'manage_vendor_team', 'manage_platform_config',
    'launch_distributor_demo'
  ],
  vendor_commercial: [
    'view_tenants', 'manage_tenant_plans', 'suspend_tenants', 'extend_trial_grace',
    'manage_sales_crm', 'view_plan_calculator', 'edit_plan_catalog',
    'mint_license_keys', 'view_license_keys',
    'manage_revenue', 'view_revenue',
    'launch_distributor_demo'
  ],
  vendor_sales: [
    'view_tenants', 'extend_trial_grace', 'manage_sales_crm',
    'view_plan_calculator', 'manage_support_tickets', 'launch_distributor_demo'
  ],
  vendor_finance: [
    'view_tenants', 'view_license_keys', 'manage_revenue', 'view_revenue'
  ],
  vendor_support: [
    'view_tenants', 'extend_trial_grace', 'manage_support_tickets', 'launch_distributor_demo'
  ]
};

const VENDOR_ROLE_TABS: Record<VendorRole, VendorTabId[]> = {
  vendor_super_admin: ['tenants', 'sales_crm', 'plans', 'licenses', 'revenue', 'support', 'vendor_team', 'platform'],
  vendor_commercial: ['tenants', 'sales_crm', 'plans', 'licenses', 'revenue'],
  vendor_sales: ['sales_crm', 'tenants', 'plans', 'support'],
  vendor_finance: ['revenue', 'licenses', 'tenants'],
  vendor_support: ['support', 'tenants']
};

export function hasVendorPermission(
  role: VendorRole | null | undefined,
  permission: VendorPermission
): boolean {
  if (!role) return false;
  return VENDOR_ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getAllowedVendorTabs(role: VendorRole | null | undefined): VendorTabId[] {
  if (!role) return [];
  return VENDOR_ROLE_TABS[role] ?? [];
}

/**
 * Checks whether the current URL explicitly targets the Parent Company Vendor Portal (?portal=vendor or #vendor).
 * Regular public URLs NEVER expose vendor preview buttons to distributors.
 */

export interface SalesPipelineSummary {
  totalLeads: number;
  openLeads: number;
  wonLeads: number;
  lostLeads: number;
  weightedPipelineAnnualINR: number;
  wonAnnualINR: number;
  conversionRatePercent: number;
}

const STAGE_WEIGHTS: Record<VendorLead['stage'], number> = {
  NEW: 0.15,
  DEMO_SCHEDULED: 0.35,
  TRIAL_ACTIVE: 0.55,
  NEGOTIATION: 0.8,
  WON: 1,
  LOST: 0
};

export function computeSalesPipelineMetrics(leads: VendorLead[]): SalesPipelineSummary {
  let openLeads = 0;
  let wonLeads = 0;
  let lostLeads = 0;
  let weightedPipelineAnnualINR = 0;
  let wonAnnualINR = 0;

  for (const l of leads) {
    if (l.stage === 'WON') {
      wonLeads += 1;
      wonAnnualINR = round2(wonAnnualINR + l.estimatedAnnualValueINR);
    } else if (l.stage === 'LOST') {
      lostLeads += 1;
    } else {
      openLeads += 1;
      weightedPipelineAnnualINR = round2(
        weightedPipelineAnnualINR + l.estimatedAnnualValueINR * STAGE_WEIGHTS[l.stage]
      );
    }
  }

  const closed = wonLeads + lostLeads;
  const conversionRatePercent = closed > 0 ? round2((wonLeads / closed) * 100) : 0;

  return {
    totalLeads: leads.length,
    openLeads,
    wonLeads,
    lostLeads,
    weightedPipelineAnnualINR,
    wonAnnualINR,
    conversionRatePercent
  };
}

export interface SupportSlaSummary {
  totalTickets: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  criticalOpenCount: number;
}

export function computeSupportSlaMetrics(tickets: VendorSupportTicket[]): SupportSlaSummary {
  let openCount = 0;
  let inProgressCount = 0;
  let resolvedCount = 0;
  let criticalOpenCount = 0;

  for (const t of tickets) {
    if (t.status === 'OPEN') openCount += 1;
    else if (t.status === 'IN_PROGRESS') inProgressCount += 1;
    else resolvedCount += 1;

    if (t.status !== 'RESOLVED' && (t.priority === 'CRITICAL' || t.priority === 'HIGH')) {
      criticalOpenCount += 1;
    }
  }

  return {
    totalTickets: tickets.length,
    openCount,
    inProgressCount,
    resolvedCount,
    criticalOpenCount
  };
}

export const DEMO_VENDOR_TEAM: VendorMember[] = [
  {
    id: 'vm-01',
    uid: 'demo-platform-vendor',
    displayName: 'Platform Founder',
    email: 'founder@distributionflow.in',
    phone: '9845000000',
    vendorRole: 'vendor_super_admin',
    department: 'Executive & Platform Admin',
    active: true,
    createdAt: '2026-04-01'
  },
  {
    id: 'vm-02',
    displayName: 'Priya Menon',
    email: 'commercial@distributionflow.in',
    phone: '9845000001',
    vendorRole: 'vendor_commercial',
    department: 'Commercial & Pricing',
    active: true,
    createdAt: '2026-06-15'
  },
  {
    id: 'vm-03',
    displayName: 'Rohan Kulkarni',
    email: 'sales@distributionflow.in',
    phone: '9845000002',
    vendorRole: 'vendor_sales',
    department: 'B2B Sales & Demos',
    active: true,
    createdAt: '2026-07-01'
  },
  {
    id: 'vm-04',
    displayName: 'Meenakshi Iyer',
    email: 'finance@distributionflow.in',
    phone: '9845000003',
    vendorRole: 'vendor_finance',
    department: 'SaaS Billing & GST',
    active: true,
    createdAt: '2026-07-10'
  },
  {
    id: 'vm-05',
    displayName: 'Karthik Gowda',
    email: 'support@distributionflow.in',
    phone: '9845000004',
    vendorRole: 'vendor_support',
    department: 'Customer Onboarding & Support',
    active: true,
    createdAt: '2026-08-01'
  }
];

export const DEMO_VENDOR_LEADS: VendorLead[] = [
  {
    id: 'vlead-01',
    companyName: 'Mahalakshmi FMCG Agencies',
    contactName: 'Suresh Agarwal',
    phone: '9880112233',
    city: 'Hubballi',
    stateCode: '29',
    expectedPlan: 'GROWTH',
    expectedUsers: 18,
    expectedScreens: 6,
    stage: 'NEGOTIATION',
    assignedTo: 'Rohan Kulkarni',
    estimatedAnnualValueINR: 33590,
    nextFollowUpDate: '2026-12-16',
    notes: 'Needs TallyPrime XML + 2 godowns + 6 field reps.',
    createdAt: '2026-12-01'
  },
  {
    id: 'vlead-02',
    companyName: 'Deccan Pharma & Wellness Distributors',
    contactName: 'Dr. Naveen Reddy',
    phone: '9701445566',
    city: 'Hyderabad',
    stateCode: '36',
    expectedPlan: 'ENTERPRISE',
    expectedUsers: 45,
    expectedScreens: 15,
    stage: 'DEMO_SCHEDULED',
    assignedTo: 'Rohan Kulkarni',
    estimatedAnnualValueINR: 74870,
    nextFollowUpDate: '2026-12-15',
    notes: 'High interest in FEFO batch expiry alerts & E-Way Bill JSON.',
    createdAt: '2026-12-08'
  },
  {
    id: 'vlead-03',
    companyName: 'Kaveri Agencies (Mysuru)',
    contactName: 'Prakash Rao',
    phone: '9845778899',
    city: 'Mysuru',
    stateCode: '29',
    expectedPlan: 'STARTER',
    expectedUsers: 6,
    expectedScreens: 3,
    stage: 'TRIAL_ACTIVE',
    assignedTo: 'Priya Menon',
    estimatedAnnualValueINR: 14930,
    nextFollowUpDate: '2026-12-18',
    notes: '14-day trial running smoothly; annual UPI quote shared.',
    createdAt: '2026-12-05'
  }
];

export const DEMO_VENDOR_TICKETS: VendorSupportTicket[] = [
  {
    id: 'vtkt-01',
    ticketNumber: 'SUP/26-27/001',
    tenantId: 'tenant-kaveri-mys',
    companyName: 'Kaveri Agencies (Mysuru)',
    reporterName: 'Prakash Rao',
    reporterPhone: '9845778899',
    category: 'ONBOARDING',
    priority: 'HIGH',
    status: 'OPEN',
    subject: 'Assistance needed importing 180 Retailers via CSV template',
    assignedTo: 'Karthik Gowda',
    createdAt: '2026-12-11',
    updatedAt: '2026-12-11'
  },
  {
    id: 'vtkt-02',
    ticketNumber: 'SUP/26-27/002',
    tenantId: 'tenant-sharma-blr',
    companyName: 'Sharma Distributors Pvt Ltd',
    reporterName: 'Anand Sharma',
    reporterPhone: '9845001122',
    category: 'GST_FILING',
    priority: 'MEDIUM',
    status: 'IN_PROGRESS',
    subject: 'Verify GSTR-1 CDNR credit note mapping before 11th filing',
    assignedTo: 'Karthik Gowda',
    createdAt: '2026-12-09',
    updatedAt: '2026-12-12'
  }
];


// ===== PHASE 64: 5 CLEAR VENDOR CONSOLE SECTIONS (REDUCED FROM 8 TABS WITH ROLE SCOPING) =====

export type VendorSectionId =
  | 'home'
  | 'customers'
  | 'plans_revenue'
  | 'support_tools'
  | 'settings_safety';

const VENDOR_ROLE_SECTIONS: Record<VendorRole, VendorSectionId[]> = {
  vendor_super_admin: ['home', 'customers', 'plans_revenue', 'support_tools', 'settings_safety'],
  vendor_commercial: ['home', 'customers', 'plans_revenue', 'support_tools'],
  vendor_sales: ['home', 'customers', 'plans_revenue', 'support_tools'],
  vendor_finance: ['home', 'customers', 'plans_revenue'],
  vendor_support: ['home', 'customers', 'support_tools']
};

export function getAllowedVendorSections(role: VendorRole | null | undefined): VendorSectionId[] {
  if (!role) return [];
  return VENDOR_ROLE_SECTIONS[role] ?? [];
}
