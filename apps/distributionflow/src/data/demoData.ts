import {
  BranchWarehouse, PrincipalCompany, Retailer, ProductSKU,
  InventoryBatch, AuditLog, TradeScheme, PurchaseOrder, GSTInvoice, PaymentReceipt, FieldVisit, SalesTarget, DeliveryAssignment, DistributorSnapshot, PrincipalClaim, TenantOrganisation, SalesOrder, PurchaseInvoice, OperatingExpense
} from '../types/domain';

export const DEMO_BRANCHES: BranchWarehouse[] = [
  { id: 'br-blr-01', name: 'Bengaluru Central Warehouse', code: 'BLR-HQ', type: 'both', city: 'Bengaluru', stateCode: '29', gstin: '29AABCU9603R1ZM', active: true },
  { id: 'br-mys-02', name: 'Mysuru Regional Depot', code: 'MYS-02', type: 'warehouse', city: 'Mysuru', stateCode: '29', active: true }
];

export const DEMO_PRINCIPALS: PrincipalCompany[] = [
  { id: 'pr-01', name: 'Hindustan Consumer Goods Ltd', gstin: '27AAACH1111A1Z5', stateCode: '27', contactName: 'Rajesh Kulkarni', phone: '9820112233', paymentTermsDays: 21, active: true },
  { id: 'pr-02', name: 'Deccan Beverages Pvt Ltd', gstin: '29AABCD2222B1Z9', stateCode: '29', contactName: 'Suresh Nair', phone: '9845099887', paymentTermsDays: 14, active: true }
];

export const DEMO_RETAILERS: Retailer[] = [
  { id: 'ret-01', name: 'Sri Venkateshwara Super Mart', gstin: '29AABCS1234F1Z2', phone: '9845123456', address: '12th Main, Indiranagar', city: 'Bengaluru', stateCode: '29', territory: 'BLR-East', segment: 'A_KEY', creditLimit: 250000, outstandingBalance: 14800, active: true },
  { id: 'ret-02', name: 'Lakshmi Kirana & General Stores', phone: '9900112244', address: '4th Cross, Jayanagar', city: 'Bengaluru', stateCode: '29', territory: 'BLR-South', segment: 'B_REGULAR', creditLimit: 75000, outstandingBalance: 6200, active: true },
  { id: 'ret-03', name: 'Hosur Highway Wholesale Mart', gstin: '33AABCH5555K1Z8', phone: '9840099112', address: 'SIPCOT Phase 1', city: 'Hosur', stateCode: '33', territory: 'TN-Border', segment: 'WHOLESALE', creditLimit: 400000, outstandingBalance: 0, active: true }
];

export const DEMO_PRODUCTS: ProductSKU[] = [
  { id: 'sku-01', skuCode: 'HCG-SOAP-100', barcode: '8901030865432', name: 'FreshGlow Bath Soap 100g (Pack of 4)', brand: 'FreshGlow', category: 'Personal Care', principalId: 'pr-01', hsnCode: '34011190', gstRate: 18, cessRate: 0, uom: 'BOX', mrp: 160, purchasePrice: 118, sellingPrice: 134, reorderLevel: 50, active: true },
  { id: 'sku-02', skuCode: 'DBV-MANGO-200', barcode: '8902080112233', name: 'Deccan Mango Nectar 200ml (Case of 24)', brand: 'Deccan', category: 'Beverages', principalId: 'pr-02', hsnCode: '22029920', gstRate: 12, cessRate: 0, uom: 'CASE', mrp: 480, purchasePrice: 365, sellingPrice: 410, reorderLevel: 40, active: true }
];

export const DEMO_BATCHES: InventoryBatch[] = [
  { id: 'bat-01', skuId: 'sku-01', warehouseId: 'br-blr-01', batchNumber: 'FG26A01', mfgDate: '2026-01-15', expiryDate: '2027-01-15', qtyAvailable: 35, mrp: 160, purchasePrice: 118, sellingPrice: 134 },
  { id: 'bat-02', skuId: 'sku-01', warehouseId: 'br-blr-01', batchNumber: 'FG26B09', mfgDate: '2026-06-01', expiryDate: '2027-06-01', qtyAvailable: 120, mrp: 160, purchasePrice: 118, sellingPrice: 134 },
  { id: 'bat-03', skuId: 'sku-02', warehouseId: 'br-blr-01', batchNumber: 'DM26C04', mfgDate: '2026-07-10', expiryDate: '2027-01-10', qtyAvailable: 28, mrp: 480, purchasePrice: 365, sellingPrice: 410 }
];

export const DEMO_SCHEMES: TradeScheme[] = [
  { id: 'sch-01', name: 'Buy 10+ Boxes Get 5% Slab Off', skuId: 'sku-01', type: 'SLAB_DISCOUNT', minQty: 10, discountPercent: 5, active: true },
  { id: 'sch-02', name: 'Buy 10 Cases Get 1 Free', skuId: 'sku-02', type: 'FREE_QTY', minQty: 10, freeQty: 1, active: true }
];

export const DEMO_PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-01',
    poNumber: 'PO/26-27/001',
    principalId: 'pr-02',
    warehouseId: 'br-blr-01',
    orderDate: '2026-12-05',
    status: 'ORDERED',
    lines: [{ skuId: 'sku-02', qtyOrdered: 60, purchasePrice: 365, gstRate: 12 }],
    totalAmount: 24528
  }
];

export const DEMO_INVOICES: GSTInvoice[] = [
  {
    id: 'inv-01',
    invoiceNumber: 'INV/26-27/001',
    salesOrderId: 'so-01',
    retailerId: 'ret-01',
    retailerName: 'Sri Venkateshwara Super Mart',
    retailerGstin: '29AABCS1234F1Z2',
    sellerStateCode: '29',
    buyerStateCode: '29',
    supplyType: 'INTRA_STATE',
    invoiceDate: '2026-11-02',
    dueDate: '2026-11-17',
    lines: [],
    totalTaxableValue: 12542.37,
    totalCgst: 1128.81,
    totalSgst: 1128.81,
    totalIgst: 0,
    totalCess: 0,
    roundOff: 0.01,
    grandTotal: 14800,
    amountPaid: 0,
    balanceDue: 14800,
    status: 'UNPAID'
  }
];

export const DEMO_PAYMENTS: PaymentReceipt[] = [];

export const DEMO_AUDIT_LOGS: AuditLog[] = [
  { id: 'aud-01', actorUid: 'demo-owner', actorName: 'Anand Sharma', actorRole: 'distributor_owner', action: 'SYSTEM_INIT', entityType: 'tenant', entityId: 'demo-tenant', summary: 'Initialized Phase 2: Procurement, GST Billing & Collections', createdAt: new Date().toISOString() }
];

export const DEMO_VISITS: FieldVisit[] = [
  {
    id: 'vis-01',
    retailerId: 'ret-01',
    retailerName: 'Sri Venkateshwara Super Mart',
    territory: 'BLR-East',
    salespersonUid: 'demo-sales_rep',
    date: '2026-12-08',
    status: 'PLANNED',
    gpsConsent: false
  },
  {
    id: 'vis-02',
    retailerId: 'ret-02',
    retailerName: 'Lakshmi Kirana & General Stores',
    territory: 'BLR-South',
    salespersonUid: 'demo-sales_rep',
    date: '2026-12-08',
    status: 'PLANNED',
    gpsConsent: false
  }
];

export const DEMO_TARGETS: SalesTarget[] = [
  {
    id: 'tgt-01',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Rao (BLR-East)',
    month: '2026-12',
    targetAmount: 250000,
    achievedAmount: 215000,
    baseIncentivePercent: 1.5
  },
  {
    id: 'tgt-02',
    salespersonUid: 'rep-02',
    salespersonName: 'Meena Kumari (BLR-South)',
    month: '2026-12',
    targetAmount: 180000,
    achievedAmount: 192000,
    baseIncentivePercent: 1.5
  }
];

export const DEMO_DELIVERIES: DeliveryAssignment[] = [
  {
    id: 'del-01',
    invoiceId: 'inv-01',
    invoiceNumber: 'INV/26-27/001',
    retailerId: 'ret-01',
    retailerName: 'Sri Venkateshwara Super Mart',
    routeName: 'Indiranagar Morning Van',
    assignedTo: 'Ramesh (Delivery Exec)',
    assignedUid: 'demo-delivery_exec',
    invoiceAmount: 14800,
    status: 'DISPATCHED',
    cashCollected: 0,
    updatedAt: '2026-12-08T09:00:00.000Z'
  }
];

export const DEMO_DISTRIBUTOR_SNAPSHOTS: DistributorSnapshot[] = [
  {
    tenantId: 'tenant-sharma-blr',
    distributorName: 'Sharma Distributors (Bengaluru)',
    city: 'Bengaluru',
    stateCode: '29',
    territory: 'Karnataka-South',
    authorizedPrincipalIds: ['pr-01', 'pr-02'],
    primarySalesMTD: 1250000,
    secondarySalesMTD: 1120000,
    monthlyTarget: 1200000,
    closingStockValue: 485000,
    nearExpiryStockValue: 32000,
    outstandingReceivables: 215000,
    pendingClaimsAmount: 18500
  },
  {
    tenantId: 'tenant-kaveri-mys',
    distributorName: 'Kaveri Agencies (Mysuru)',
    city: 'Mysuru',
    stateCode: '29',
    territory: 'Karnataka-West',
    authorizedPrincipalIds: ['pr-01'],
    primarySalesMTD: 780000,
    secondarySalesMTD: 690000,
    monthlyTarget: 750000,
    closingStockValue: 310000,
    nearExpiryStockValue: 14500,
    outstandingReceivables: 128000,
    pendingClaimsAmount: 9200
  },
  {
    tenantId: 'tenant-chennai-unauth',
    distributorName: 'Coromandel Traders (Chennai)',
    city: 'Chennai',
    stateCode: '33',
    territory: 'Tamil Nadu-North',
    authorizedPrincipalIds: ['pr-02'], // Not authorized for pr-01
    primarySalesMTD: 940000,
    secondarySalesMTD: 880000,
    monthlyTarget: 900000,
    closingStockValue: 295000,
    nearExpiryStockValue: 8000,
    outstandingReceivables: 164000,
    pendingClaimsAmount: 5500
  }
];

export const DEMO_PRINCIPAL_CLAIMS: PrincipalClaim[] = [
  {
    id: 'clm-01',
    claimNumber: 'CLM/26-27/014',
    principalId: 'pr-01',
    tenantId: 'tenant-sharma-blr',
    distributorName: 'Sharma Distributors (Bengaluru)',
    type: 'SCHEME_REIMBURSEMENT',
    amount: 18500,
    date: '2026-12-04',
    status: 'SUBMITTED'
  },
  {
    id: 'clm-02',
    claimNumber: 'CLM/26-27/015',
    principalId: 'pr-01',
    tenantId: 'tenant-kaveri-mys',
    distributorName: 'Kaveri Agencies (Mysuru)',
    type: 'EXPIRY_RETURN',
    amount: 9200,
    date: '2026-12-06',
    status: 'SUBMITTED'
  }
];

export const DEMO_ORGANISATIONS: TenantOrganisation[] = [
  {
    tenantId: 'tenant-sharma-blr',
    companyName: 'Sharma Distributors Pvt Ltd',
    gstin: '29AABCU9603R1ZM',
    stateCode: '29',
    ownerEmail: 'owner@sharmadistributors.in',
    planId: 'GROWTH',
    status: 'ACTIVE',
    activeUsersCount: 12,
    warehousesCount: 2,
    monthlyInvoicesCount: 640,
    createdAt: '2026-04-01'
  },
  {
    tenantId: 'tenant-kaveri-mys',
    companyName: 'Kaveri Agencies (Mysuru)',
    gstin: '29AABCK4411M1Z3',
    stateCode: '29',
    ownerEmail: 'admin@kaveriagencies.in',
    planId: 'STARTER',
    status: 'TRIAL',
    trialEndsAt: '2026-12-22',
    activeUsersCount: 4,
    warehousesCount: 1,
    monthlyInvoicesCount: 112,
    createdAt: '2026-12-01'
  }
];

export const DEMO_SALES_ORDERS: SalesOrder[] = [
  {
    id: 'so-demo-01',
    orderNumber: 'SO/26-27/001',
    retailerId: 'ret-01',
    retailerName: 'Sri Venkateshwara Super Mart',
    warehouseId: 'br-blr-01',
    orderDate: '2026-12-08',
    status: 'DRAFT',
    source: 'B2B_PORTAL',
    createdBy: 'Retailer Self-Order',
    notes: 'Urgent weekend replenishment',
    lines: [
      { skuId: 'sku-01', qty: 10, unitPrice: 134, discountPercent: 5 },
      { skuId: 'sku-02', qty: 5, unitPrice: 410, discountPercent: 0 }
    ],
    estimatedTotal: 3800
  }
];

export const DEMO_PURCHASE_INVOICES: PurchaseInvoice[] = [
  {
    id: 'pinv-01',
    supplierInvoiceNo: 'HCG/26-27/8841',
    poId: 'po-init',
    poNumber: 'PO/26-27/000',
    principalId: 'pr-01',
    principalName: 'Hindustan Consumer Goods Ltd',
    principalGstin: '27AAACH1111A1Z5',
    supplyType: 'INTER_STATE',
    invoiceDate: '2026-11-28',
    dueDate: '2026-12-19',
    taxableValue: 18000,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 3240,
    grandTotal: 21240,
    amountPaid: 10000,
    balanceDue: 11240,
    status: 'PARTIAL'
  }
];

export const DEMO_EXPENSES: OperatingExpense[] = [
  {
    id: 'exp-01',
    voucherNumber: 'EXP/26-27/001',
    category: 'FUEL_FREIGHT',
    description: 'Indiranagar & Mysuru delivery van diesel refill',
    payeeName: 'IndianOil Fuel Station',
    amount: 3200,
    mode: 'UPI',
    referenceNo: 'UPI-88210041',
    date: '2026-12-03',
    recordedBy: 'Anand Sharma'
  },
  {
    id: 'exp-02',
    voucherNumber: 'EXP/26-27/002',
    category: 'LOADING_HANDLING',
    description: 'Warehouse unloading & carton stacking charges',
    payeeName: 'Peenya Hamali Team',
    amount: 950,
    mode: 'CASH',
    referenceNo: 'CASH-VCH-02',
    date: '2026-12-06',
    recordedBy: 'Anand Sharma'
  }
];
