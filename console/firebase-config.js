// Unified Firebase Spark Configuration for FlowVerse-ERP (flowverse-erp.pages.dev)
export const FLOWVERSE_FIREBASE_CONFIG = {
  "apiKey": "AIzaSyDT86ENFi3OiEU6C1nDTcpUt9i3tCTBER8",
  "authDomain": "flowverse-erp.firebaseapp.com",
  "projectId": "flowverse-erp",
  "storageBucket": "flowverse-erp.firebasestorage.app",
  "messagingSenderId": "106814384862",
  "appId": "1:106814384862:web:a143ee7804b31701fcb04f"
};

export const FLOWVERSE_APPS = [
  {
    id: "distribution",
    name: "DistributionFlow-ERP",
    shortName: "Distribution",
    path: "/distribution/",
    repo: "DistributionFlow-ERP-",
    badge: "B2B + GST + SFA",
    color: "#4f46e5",
    icon: "🚚",
    description: "Complete Indian distribution management with GST billing, FEFO inventory, SFA, B2B marketplace, and Tally/SAP integration."
  },
  {
    id: "retail",
    name: "RetailFlow POS",
    shortName: "Retail POS",
    path: "/retail/",
    repo: "DistributionFlow-ERP-",
    badge: "Counter POS + Khata",
    color: "#059669",
    icon: "🏪",
    description: "Fast offline-first Indian retail counter POS, UPI QR billing, khata payments, purchase scan, and distributor ordering."
  },
  {
    id: "build",
    name: "BuildFlow-ERP",
    shortName: "BuildFlow",
    path: "/build/",
    repo: "BuildFlow-ERP",
    badge: "Builders & Contractors",
    color: "#d97706",
    icon: "🏗️",
    description: "End-to-end project ERP for builders and contractors covering BOQ, site progress, Gantt tracking, variations, and invoicing."
  },
  {
    id: "stock",
    name: "StockFlow-ERP",
    shortName: "StockFlow",
    path: "/stock/",
    repo: "StockFlow",
    badge: "Warehouse & Billing",
    color: "#0284c7",
    icon: "📦",
    description: "Warehouse, stock control, GST billing, purchase management, bank reconciliation, and net profit P&L reporting."
  },
  {
    id: "restaurant",
    name: "RestaurantFlow",
    shortName: "Restaurant",
    path: "/restaurant/",
    repo: "RestaurantFlow-",
    badge: "QR Ordering & POS",
    color: "#e11d48",
    icon: "🍽️",
    description: "Complete restaurant ordering flow with table QR menus, kitchen queue management, and GST billing."
  }
];
