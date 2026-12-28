import type { VendorRole } from '../types/domain';

export const VENDOR_ROLE_LABELS: Record<VendorRole, string> = {
  vendor_super_admin: 'Vendor Super-Admin (Founder)',
  vendor_commercial: 'Commercial & Pricing Head',
  vendor_sales: 'Vendor Sales & BD',
  vendor_finance: 'Vendor Finance & GST',
  vendor_support: 'Customer Success & Support'
};

/**
 * Strictly detects whether the current URL targets the dedicated Parent Company Vendor Portal
 * (`?portal=vendor` or `#vendor`). Kept in a standalone tiny module so the customer bundle
 * never pulls in Vendor Console code.
 */
export function isVendorPortalUrl(search: string = '', hash: string = ''): boolean {
  try {
    const params = new URLSearchParams(search || '');
    if (params.get('portal')?.toLowerCase() === 'vendor') return true;
  } catch {
    // ignore malformed query strings
  }
  const cleanHash = (hash || '').toLowerCase().trim();
  return cleanHash === '#vendor' || cleanHash === '#vendor-portal';
}
