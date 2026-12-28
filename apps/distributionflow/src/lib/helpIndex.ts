import { GSTInvoice, ProductSKU, PurchaseOrder, Retailer } from '../types/domain';

export type AppTabId =
  | 'dashboard'
  | 'principal'
  | 'analytics'
  | 'erp'
  | 'ownerConsole'
  | 'saas'
  | 'sfa'
  | 'delivery'
  | 'orders'
  | 'billing'
  | 'procurement'
  | 'payables'
  | 'collections'
  | 'dayClose'
  | 'ledger'
  | 'cashbook'
  | 'accounting'
  | 'inventory'
  | 'stockAudit'
  | 'schemes'
  | 'masters'
  | 'team'
  | 'settings'
  | 'exceptions'
  | 'audit'
  | 'help'
  | 'suiteHome'
  | 'retail'
  | 'b2bTrade';

export interface HelpArticle {
  id: string;
  code: string;
  category:
    | 'Getting Started'
    | 'Inventory & FEFO'
    | 'GST Billing & Schemes'
    | 'Field Sales & Delivery'
    | 'Principal & BI'
    | 'Tally & SAP'
    | 'SaaS & Security';
  title: string;
  summary: string;
  steps: string[];
  keywords: string[];
  relatedTab: AppTabId;
  superAdminOnly?: boolean;
}

export interface GoToDestination {
  tab: AppTabId;
  label: string;
  shortcut: string;
  description: string;
  keywords: string[];
}

export const GOTO_DESTINATIONS: GoToDestination[] = [
  { tab: 'dashboard', label: 'Dashboard', shortcut: 'G D', description: 'KPIs, receivables, near-expiry & reorder alerts', keywords: ['home', 'kpi', 'overview', 'alerts'] },
  { tab: 'orders', label: 'B2B Sales Orders & Approvals', shortcut: 'G O', description: 'Retailer self-ordering, order approval & 1-click convert to GST Invoice', keywords: ['order', 'sales order', 'b2b', 'approve', 'retailer portal', 'convert'] },
  { tab: 'billing', label: 'GST Billing & Schemes', shortcut: 'G B', description: 'Create CGST/SGST/IGST tax invoices with auto-schemes', keywords: ['invoice', 'gst', 'tax', 'cgst', 'sgst', 'igst', 'scheme', 'bill', 'parchi', 'chalan', 'credit note', 'return', 'billing'] },
  { tab: 'procurement', label: 'Purchase & GRN', shortcut: 'G P', description: 'Principal purchase orders and Goods Receipt Notes', keywords: ['po', 'grn', 'purchase', 'kharid', 'maal aaya', 'procurement', 'inward'] },
  { tab: 'payables', label: 'Supplier Payables & GSTR-3B', shortcut: 'G Y', description: 'Principal bills (ITC), Debit Notes, supplier payouts & GSTR-3B net GST', keywords: ['payable', 'ap', 'gstr3b', 'gstr-3b', 'itc', 'input tax', 'debit note', 'purchase return', 'supplier'] },
  { tab: 'dayClose', label: 'Day Close & Cash Lock', shortcut: 'G Q', description: 'Reconcile cash in hand vs system, UPI, credit & lock the day', keywords: ['day close', 'cash', 'tally', 'lock', 'closing', 'eod'] },
  { tab: 'collections', label: 'Collections & Ageing', shortcut: 'G C', description: 'UPI/Cash/Bank receipts and 0-90+ day ageing buckets', keywords: ['payment', 'receipt', 'upi', 'cash', 'ageing', 'outstanding', 'credit', 'udhaar', 'udhari', 'baki', 'vasooli', 'collection'] },
  { tab: 'ledger', label: 'Retailer Party Ledger', shortcut: 'G K', description: 'Chronological Dr/Cr statement, running balance, PDF & WhatsApp share', keywords: ['ledger', 'statement', 'account', 'khata', 'hisab', 'debit', 'credit', 'party', 'balance', 'dukan'] },
  { tab: 'cashbook', label: 'Cashbook, Expenses & P&L', shortcut: 'G N', description: 'Daily Cash/Bank daybook, operating expenses, Net Profit P&L & Tally Payment XML', keywords: ['cashbook', 'daybook', 'expense', 'kharcha', 'bhada', 'profit', 'munafa', 'loss', 'pnl', 'p&l', 'fuel', 'rent', 'salary', 'cash'] },
  { tab: 'accounting', label: 'Double-Entry Books (TB, BS & Bank Recon)', shortcut: 'G J', description: 'Validated Trial Balance, Balance Sheet, Supplier Ledger, Reversal Journals & Bank Recon', keywords: ['accounting', 'trial balance', 'balance sheet', 'journal', 'double entry', 'bank reconciliation', 'supplier ledger', 'reversal'] },
  { tab: 'inventory', label: 'FEFO Stock & Batches', shortcut: 'G I', description: 'Batch/expiry ledger, barcode scanner & stock adjustments', keywords: ['stock', 'maal', 'godown', 'batch', 'expiry', 'fefo', 'barcode', 'warehouse'] },
  { tab: 'stockAudit', label: 'Physical Stock Audit & Valuation', shortcut: 'G V', description: 'Cycle count variance reconciliation & warehouse inventory valuation', keywords: ['audit', 'cycle count', 'physical', 'variance', 'valuation', 'shortage', 'excess', 'shrinkage'] },
  { tab: 'schemes', label: 'Trade Schemes & Stock Transfers', shortcut: 'G W', description: 'Create slab/free-qty trade schemes & inter-warehouse batch transfers', keywords: ['scheme', 'discount', 'free qty', 'slab', 'transfer', 'depot', 'branch', 'movement'] },
  { tab: 'sfa', label: 'Field Sales (SFA)', shortcut: 'G S', description: 'Attendance, beat plans, GPS check-in, offline orders & targets', keywords: ['sfa', 'beat', 'visit', 'gps', 'offline', 'target', 'incentive'] },
  { tab: 'delivery', label: 'Delivery & POD', shortcut: 'G L', description: 'Route assignments, Proof of Delivery & cash reconciliation', keywords: ['delivery', 'pod', 'route', 'dispatch', 'gaadi', 'van', 'chalan', 'logistics'] },
  { tab: 'principal', label: 'Principal Company Portal', shortcut: 'G M', description: 'Authorized distributor network, primary vs secondary & claims', keywords: ['principal', 'manufacturer', 'secondary', 'claims'] },
  { tab: 'analytics', label: 'BI & Profitability Reports', shortcut: 'G A', description: 'Margin %, fast/slow/dead stock & Excel/PDF exports', keywords: ['bi', 'analytics', 'margin', 'profit', 'excel', 'csv', 'report'] },
  { tab: 'erp', label: 'Tally / SAP / E-Invoice', shortcut: 'G E', description: 'TallyPrime XML, SAP B1/S4HANA JSON & NIC E-Invoice v1.1', keywords: ['tally', 'xml', 'sap', 'odata', 'einvoice', 'nic', 'irp', 'gstr1', 'gstr-1', 'b2b', 'cdnr', 'filing', 'eway', 'e-way', 'vehicle'] },
  { tab: 'masters', label: 'Masters (Branches & Retailers)', shortcut: 'G R', description: 'Warehouses, retailers, territories & credit limits', keywords: ['master', 'branch', 'retailer', 'customer', 'credit limit', 'csv', 'bulk import', 'upload'] },
  { tab: 'team', label: 'Team & Staff Invites', shortcut: 'G T', description: 'Generate staff invite codes & manage locked user roles', keywords: ['team', 'staff', 'invite', 'code', 'user', 'role', 'rbac'] },
  { tab: 'settings', label: 'Company & GST Settings', shortcut: 'G F', description: 'Legal name, GSTIN, invoice prefix, bank & UPI details', keywords: ['company', 'settings', 'gstin', 'bank', 'upi', 'prefix', 'profile'] },
  { tab: 'ownerConsole', label: 'Software Owner Console (Commercial)', shortcut: 'G Z', description: 'Control all customer tenants, generate license keys, quotas, feature flags & MRR', keywords: ['owner', 'console', 'license', 'key', 'commercial', 'suspend', 'quota', 'mrr', 'saas', 'super admin'] },
  { tab: 'saas', label: 'Backup, Restore & Plan', shortcut: 'G X', description: 'Export/restore your workspace JSON backup & view active license', keywords: ['backup', 'restore', 'export', 'json', 'plan', 'license', 'quota'] },
  { tab: 'audit', label: 'Immutable Audit Trail', shortcut: 'G U', description: 'Append-only transaction log for owners & accountants', keywords: ['audit', 'log', 'security', 'compliance', 'history'] },
  { tab: 'help', label: 'Indexed Help Center', shortcut: 'G H', description: 'Searchable guides, workflows & shortcuts', keywords: ['help', 'docs', 'guide', 'manual', 'support', 'faq'] }
];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'help-01',
    code: 'H-101',
    category: 'Getting Started',
    title: 'Using Global Search & Go-To (Alt+G / Ctrl+K)',
    summary: 'Jump instantly to any module, retailer, SKU, invoice, or help guide from any screen.',
    steps: [
      'Tap the "Search / Go-To" bar in the top header on any screen (or press Ctrl+K / Alt+G on a keyboard).',
      'Type a screen name (e.g., "GST Billing"), a retailer name, a SKU/barcode, an invoice number, or a help topic.',
      'Tap any result to jump straight to that screen or open the matching Help article.'
    ],
    keywords: ['goto', 'search', 'shortcut', 'navigation', 'tally', 'find', 'ctrl+k', 'alt+g'],
    relatedTab: 'dashboard'
  },
  {
    id: 'help-02',
    code: 'H-102',
    category: 'Inventory & FEFO',
    title: 'How FEFO (First-Expired, First-Out) Stock Allocation Works',
    summary: 'Automatically picks the earliest non-expired batch and blocks expired stock from billing.',
    steps: [
      'Open FEFO Stock to view all active batches sorted by expiry date.',
      'Use Scan Barcode or the search bar to locate any SKU by EAN-13 barcode, HSN, or batch number.',
      'When generating a GST Invoice, DistributionFlow-ERP automatically deducts from the earliest valid batch first.'
    ],
    keywords: ['fefo', 'fifo', 'expiry', 'batch', 'barcode', 'stock', 'warehouse'],
    relatedTab: 'inventory'
  },
  {
    id: 'help-03',
    code: 'H-201',
    category: 'GST Billing & Schemes',
    title: 'Intra-State (CGST+SGST) vs Inter-State (IGST) & Auto-Schemes',
    summary: 'Automatic Indian GST tax split based on Seller vs Buyer State Code plus slab & free-qty schemes.',
    steps: [
      'Open GST Billing & Schemes and select the Retailer.',
      'If Buyer State Code matches Seller State Code (e.g., 29 Karnataka), CGST + SGST are applied; otherwise IGST is applied.',
      'Enter quantity: qualifying slab discounts (e.g., 10+ boxes = 5% off) and free quantities (e.g., Buy 10 Get 1 Free) apply automatically.',
      'Tap Generate GST Invoice to deduct FEFO stock and update retailer receivables.'
    ],
    keywords: ['gst', 'cgst', 'sgst', 'igst', 'hsn', 'scheme', 'slab', 'free qty', 'invoice'],
    relatedTab: 'billing'
  },
  {
    id: 'help-04',
    code: 'H-202',
    category: 'GST Billing & Schemes',
    title: 'Receiving Goods (GRN) & Reconciling Collections',
    summary: 'Add inward stock from Principal POs and settle oldest open retailer invoices via UPI/Cash/Bank.',
    steps: [
      'In Purchase & GRN, tap Receive GRN into Stock on an ordered PO to create new tracked inventory batches.',
      'In Collections & Ageing, select a retailer, enter the UPI/Cash/Bank amount & reference, and tap Record & Reconcile Payment.',
      'Payments automatically settle the oldest unpaid invoices first and update the 0-30, 31-60, 61-90, and 90+ day ageing buckets.'
    ],
    keywords: ['grn', 'purchase', 'po', 'collection', 'payment', 'upi', 'ageing', 'reconcile'],
    relatedTab: 'collections'
  },
  {
    id: 'help-05',
    code: 'H-301',
    category: 'Field Sales & Delivery',
    title: 'Offline Order Capture, GPS Check-In & Delivery POD',
    summary: 'Run daily field beats even without internet and reconcile Proof of Delivery cash collections.',
    steps: [
      'Open Field Sales (SFA), mark Day-Start Attendance, and toggle GPS Visit Consent as required.',
      'Tap Check In on each retailer in Today\'s Beat Plan.',
      'If offline, enable Offline Mode to queue orders locally; tap Sync when connectivity returns.',
      'In Delivery & POD, enter Receiver Name and Cash/UPI collected, then tap Mark Delivered or Failed.'
    ],
    keywords: ['sfa', 'offline', 'sync', 'gps', 'beat', 'attendance', 'pod', 'delivery'],
    relatedTab: 'sfa'
  },
  {
    id: 'help-06',
    code: 'H-401',
    category: 'Principal & BI',
    title: 'Principal Company Portal & Excel/PDF BI Exports',
    summary: 'Monitor Primary vs Secondary sales across authorized distributors and export margin reports.',
    steps: [
      'Switch to Principal Admin or Owner role and open Principal Portal.',
      'Review MTD Primary vs Secondary sales, sell-through %, near-expiry stock, and approve/reject distributor claims.',
      'Open BI & Reports to view product gross margins and Fast/Slow/Dead stock velocity, then tap Export Excel (CSV) or Print / PDF.'
    ],
    keywords: ['principal', 'primary', 'secondary', 'claims', 'bi', 'margin', 'excel', 'csv', 'pdf'],
    relatedTab: 'principal'
  },
  {
    id: 'help-07',
    code: 'H-501',
    category: 'Tally & SAP',
    title: 'Exporting TallyPrime XML, SAP JSON & NIC E-Invoice v1.1',
    summary: 'Validate vouchers before export and download TallyPrime XML, SAP staging JSON, or NIC IRP JSON.',
    steps: [
      'Open Tally / SAP Sync (requires Owner or Accountant role).',
      'Check the Reconciliation banner to confirm zero duplicate invoice numbers, valid GSTINs, and balanced totals.',
      'Tap Export Sales Vouchers (XML) or Export Receipts (XML) for Gateway of Tally -> Import -> Vouchers.',
      'Use SAP B1 / S/4HANA staging buttons or Export NIC E-Invoice JSON for IRP upload.'
    ],
    keywords: ['tally', 'tallyprime', 'xml', 'sap', 'b1', 's4hana', 'einvoice', 'nic', 'irp'],
    relatedTab: 'erp'
  },
  {
    id: 'help-08',
    code: 'H-601',
    category: 'SaaS & Security',
    title: 'Multi-Tenant SaaS Plans, 8-Role RBAC & Full JSON Backup',
    summary: 'Onboard new distributor tenants, manage subscription quotas, and export portable backups.',
    steps: [
      'Open SaaS Admin to onboard a new distributor with 15-digit Indian GSTIN validation.',
      'Switch plans (Trial, Starter, Growth, Enterprise) and monitor User, Warehouse, and Invoice quotas.',
      'Tap Export Full Backup to download a complete schema-versioned JSON archive of your tenant data.'
    ],
    keywords: ['saas', 'tenant', 'plan', 'backup', 'rbac', 'role', 'security', 'audit'],
    relatedTab: 'saas'
  },
  {
    id: 'help-09',
    code: 'H-701',
    category: 'SaaS & Security',
    title: 'Inviting Team Members, Company GST Settings & Credit Notes',
    summary: 'Onboard staff with role-locked invite codes, customize your GST invoice letterhead, and issue sales return credit notes.',
    steps: [
      'Open Team & Staff Invites (Owner only) to generate a single-use Invite Code assigned to a specific staff role and branch.',
      'Your staff enters that Invite Code on the Create Account screen to join your shared real-time workspace with their locked permissions.',
      'Open Company & GST Settings to save your Legal Name, 15-digit GSTIN, Invoice Prefix, Bank Details, and UPI ID for all printed Tax Invoices.',
      'In GST Billing & Returns, click Issue Credit Note on any invoice to reverse CGST/SGST or IGST and automatically adjust retailer receivables.'
    ],
    keywords: ['team', 'invite', 'staff', 'company', 'settings', 'upi', 'bank', 'credit note', 'sales return'],
    relatedTab: 'team'
  },
  {
    id: 'help-10',
    code: 'H-801',
    category: 'Tally & SAP',
    title: 'GSTR-1 Filing Pack, Trade Schemes, Stock Transfers & WhatsApp/UPI Billing',
    summary: 'Manage live slab/free-qty schemes, move FEFO batches across depots, export GSTR-1 CSV/JSON, and share invoices via WhatsApp & UPI.',
    steps: [
      'Open Schemes & Transfers to create or pause Slab Discount and Buy-X-Get-Y-Free schemes that auto-apply in GST Billing.',
      'Use Inter-Warehouse Batch Transfer to move stock between warehouses with automatic TRANSFER_OUT / TRANSFER_IN audit movements.',
      'Open Tally / SAP / GSTR-1 to download GSTR-1 B2B CSV, CDNR Credit Notes CSV, HSN Summary CSV, or the complete GSTR-1 JSON return.',
      'From any GST Tax Invoice preview, switch between A4 and 80mm Thermal POS layouts, share via WhatsApp, or copy the NPCI UPI payment link.'
    ],
    keywords: ['gstr1', 'gstr-1', 'b2b', 'cdnr', 'scheme', 'transfer', 'whatsapp', 'upi', 'thermal', '80mm'],
    relatedTab: 'schemes'
  },
  {
    id: 'help-11',
    code: 'H-901',
    category: 'Getting Started',
    title: 'Bulk CSV Import, Party Ledger Statements, E-Way Bills & Van Pick Sheets',
    summary: 'Migrate masters from Excel/Tally via CSV, print/WhatsApp retailer statements, generate NIC E-Way Bill JSON, and print route pick sheets.',
    steps: [
      'In Masters or FEFO Stock, tap Bulk CSV Import to download sample CSV templates, validate Retailers/SKUs/Batches row-by-row, and import in one click.',
      'Open Party Ledger to view any retailer\'s running Debit/Credit statement across GST Invoices, Credit Notes, and Payments, then Print PDF, Export CSV, or send via WhatsApp.',
      'In Tally / SAP / GSTR-1, use the Indian GST E-Way Bill (v1.03) section to validate vehicle numbers and export NIC E-Way Bill JSON for invoices >= ₹50,000.',
      'In Delivery & POD, dispatch unassigned GST Invoices to a delivery route and print the consolidated Van Load / SKU Pick Sheet for warehouse loading.'
    ],
    keywords: ['csv', 'import', 'bulk', 'ledger', 'statement', 'khata', 'eway', 'e-way', 'pick sheet', 'van load', 'dispatch'],
    relatedTab: 'ledger'
  },
  {
    id: 'help-12',
    code: 'H-1001',
    category: 'GST Billing & Schemes',
    title: 'B2B Sales Orders, Supplier Payables (ITC), GSTR-3B & Backup Restore',
    summary: 'Approve retailer B2B orders into GST invoices, reconcile Input Tax Credit (ITC) & Debit Notes in GSTR-3B, and restore tenant backups.',
    steps: [
      'Open B2B Orders to submit retailer/field orders, review credit limits, approve pending orders, and convert directly into FEFO-deducted GST Tax Invoices.',
      'Receiving a GRN automatically records a Supplier Purchase Bill with Input CGST+SGST or IGST credit under Payables & GSTR-3B.',
      'Use Payables & GSTR-3B to view Net Cash GST Payable (Output GST minus Eligible ITC), issue GST Debit Notes for purchase returns, and record Principal payouts.',
      'In SaaS Admin, use Restore Backup (JSON) to validate and recover any previously exported DistributionFlow-ERP tenant archive.'
    ],
    keywords: ['b2b', 'sales order', 'approve', 'gstr3b', 'gstr-3b', 'itc', 'debit note', 'payable', 'restore', 'backup'],
    relatedTab: 'orders'
  },
  {
    id: 'help-13',
    code: 'H-1101',
    category: 'Principal & BI',
    title: 'Cashbook & Net Profit P&L, Physical Stock Audit & Smart Alerts Center',
    summary: 'Track daily distribution expenses & cash/bank balances, reconcile physical warehouse stock counts, and act on live exception alerts.',
    steps: [
      'Open Cashbook & P&L to record Fuel, Rent, Salary, or Loading expenses, review your live Net Profit & Loss statement, and export TallyPrime Payment Vouchers XML.',
      'Open Stock Audit to view total warehouse valuation (Purchase Cost vs Wholesale vs MRP), enter physical shelf counts per batch, and post audited variance adjustments.',
      'Tap the Alerts Bell icon in the top header on any screen to review prioritized Near-Expiry, Reorder, Credit Breach, Pending Order, and Dispatch alerts.',
      'Switch languages between English (EN), Hindi (हिन्दी), Kannada (ಕನ್ನಡ), and Tamil (தமிழ்) from the Profile menu.'
    ],
    keywords: ['cashbook', 'pnl', 'expense', 'profit', 'stock audit', 'valuation', 'alerts', 'bell', 'kannada', 'tamil'],
    relatedTab: 'cashbook'
  },
  {
    id: 'help-14',
    code: 'H-1201',
    category: 'SaaS & Security',
    title: 'Software Owner Console: Commercial Licensing, Access Control & Usage Quotas',
    summary: 'Monetize DistributionFlow-ERP with single-use License Keys, per-tenant feature flags, usage caps, suspension controls, and SaaS revenue tracking.',
    steps: [
      'Register your Owner UID under /saas_admins/{uid} in Firebase Console to unlock the live Software Owner Console across all customer tenants.',
      'In Owner Console -> License Keys, generate single-use Starter, Growth, or Enterprise keys (30 to 365 days) and send them to buyers via WhatsApp after UPI/NEFT payment.',
      'Customers enter their License Key under Company & GST -> License & Plan (or on the expiry gate) to upgrade their plan and extend validity automatically.',
      'Use Owner Console -> Tenants to monitor live User, Warehouse, and Monthly Invoice usage, apply custom quota overrides, toggle modules, or suspend/reactivate any account.'
    ],
    keywords: ['owner console', 'license key', 'commercial', 'subscription', 'suspend', 'quota', 'feature flag', 'mrr', 'upi'],
    relatedTab: 'ownerConsole',
    superAdminOnly: true
  },
  {
    id: 'help-15',
    code: 'H-1301',
    category: 'Tally & SAP',
    title: 'Double-Entry Trial Balance, Balance Sheet, Reversal Journals & Approval Workflows',
    summary: 'Inspect balanced Dr/Cr accounts, post manual & reversal journals, approve stock adjustments, and manage Principal authorization requests.',
    steps: [
      'Open Double-Entry Books (Owner or Accountant role) to review the auto-derived Trial Balance (Dr = Cr) and Balance Sheet (Assets = Liabilities + Equity).',
      'Use Manual Journal Entry to post capital infusions or accruals, and click Reverse on any posted journal to create an auditable reversal entry without deleting history.',
      'In Stock Audit, Warehouse Managers submit physical count variances for approval; Owners or Accountants review and approve them before inventory balances update.',
      'In Principal Portal, Distributor Owners submit Authorization Requests and Scheme Claims; Principal Admins verify, approve, reject, or settle with permanent approval history.'
    ],
    keywords: ['trial balance', 'balance sheet', 'double entry', 'bank reconciliation', 'supplier ledger', 'journal', 'reversal', 'approval'],
    relatedTab: 'accounting'
  }
];

export interface GlobalSearchResult {
  id: string;
  kind: 'GOTO' | 'HELP' | 'RETAILER' | 'PRODUCT' | 'INVOICE' | 'PO';
  title: string;
  subtitle: string;
  targetTab: AppTabId;
  helpArticleId?: string;
  badge: string;
}

export interface SearchableData {
  retailers: Retailer[];
  products: ProductSKU[];
  invoices: GSTInvoice[];
  purchaseOrders: PurchaseOrder[];
}

export function runGlobalSearch(
  rawQuery: string,
  data: SearchableData,
  limit: number = 18
): GlobalSearchResult[] {
  const q = rawQuery.trim().toLowerCase();
  const results: GlobalSearchResult[] = [];

  if (!q) {
    // Default Go-To quick list when query is empty
    return GOTO_DESTINATIONS.slice(0, limit).map((d) => ({
      id: `goto-${d.tab}`,
      kind: 'GOTO',
      title: d.label,
      subtitle: d.description,
      targetTab: d.tab,
      badge: d.shortcut
    }));
  }

  // 1. Go-To Screens
  for (const d of GOTO_DESTINATIONS) {
    const hay = `${d.label} ${d.description} ${d.keywords.join(' ')}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `goto-${d.tab}`,
        kind: 'GOTO',
        title: d.label,
        subtitle: d.description,
        targetTab: d.tab,
        badge: `Go-To • ${d.shortcut}`
      });
    }
  }

  // 2. Indexed Help Articles
  for (const h of HELP_ARTICLES) {
    const hay = `${h.code} ${h.category} ${h.title} ${h.summary} ${h.keywords.join(' ')}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `help-${h.id}`,
        kind: 'HELP',
        title: `${h.code}: ${h.title}`,
        subtitle: h.summary,
        targetTab: 'help',
        helpArticleId: h.id,
        badge: 'Help'
      });
    }
  }

  // 3. Retailers
  for (const r of data.retailers) {
    const hay = `${r.name} ${r.city} ${r.territory} ${r.gstin ?? ''} ${r.phone}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `ret-${r.id}`,
        kind: 'RETAILER',
        title: r.name,
        subtitle: `${r.territory} • ${r.city} • ${r.phone}`,
        targetTab: 'masters',
        badge: 'Retailer'
      });
    }
  }

  // 4. Products / SKUs
  for (const p of data.products) {
    const hay = `${p.name} ${p.skuCode} ${p.barcode} ${p.brand} ${p.hsnCode} ${p.category}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `sku-${p.id}`,
        kind: 'PRODUCT',
        title: p.name,
        subtitle: `SKU: ${p.skuCode} • HSN: ${p.hsnCode} • Barcode: ${p.barcode}`,
        targetTab: 'inventory',
        badge: 'SKU'
      });
    }
  }

  // 5. GST Invoices
  for (const inv of data.invoices) {
    const hay = `${inv.invoiceNumber} ${inv.retailerName} ${inv.status} ${inv.supplyType}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `inv-${inv.id}`,
        kind: 'INVOICE',
        title: `${inv.invoiceNumber} — ${inv.retailerName}`,
        subtitle: `${inv.invoiceDate} • ${inv.status} • ₹${inv.grandTotal}`,
        targetTab: 'billing',
        badge: 'Invoice'
      });
    }
  }

  // 6. Purchase Orders
  for (const po of data.purchaseOrders) {
    const hay = `${po.poNumber} ${po.status} ${po.orderDate}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `po-${po.id}`,
        kind: 'PO',
        title: po.poNumber,
        subtitle: `Date: ${po.orderDate} • Status: ${po.status} • ₹${po.totalAmount}`,
        targetTab: 'procurement',
        badge: 'PO'
      });
    }
  }

  return results.slice(0, limit);
}

export function filterHelpArticles(
  rawQuery: string,
  category: string = 'ALL',
  options?: { isSuperAdmin?: boolean; allowedTabs?: Set<AppTabId> }
): HelpArticle[] {
  const q = rawQuery.trim().toLowerCase();
  return HELP_ARTICLES.filter((h) => {
    if (options && h.superAdminOnly && !options.isSuperAdmin) return false;
    if (options?.allowedTabs && !options.allowedTabs.has(h.relatedTab) && h.relatedTab !== 'dashboard') return false;
    if (category !== 'ALL' && h.category !== category) return false;
    if (!q) return true;
    const hay = `${h.code} ${h.category} ${h.title} ${h.summary} ${h.steps.join(' ')} ${h.keywords.join(' ')}`.toLowerCase();
    return hay.includes(q);
  });
}
