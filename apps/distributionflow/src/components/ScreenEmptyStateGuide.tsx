import React from 'react';
import {
  BookOpen,
  Building,
  Building2,
  ClipboardCheck,
  Database,
  FileText,
  IndianRupee,
  Landmark,
  Lock,
  MapPin,
  Package,
  Percent,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Wallet
} from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { AppTabId } from '../lib/helpIndex';
import { EmptyStateCard } from './EmptyStateCard';

interface Props {
  activeTab: AppTabId;
  lang: AppLanguage;
  counts: {
    invoices: number;
    salesOrders: number;
    schemes: number;
    purchaseOrders: number;
    purchaseInvoices: number;
    batches: number;
    stockAdjustments: number;
    payments: number;
    dayCloses: number;
    retailers: number;
    products: number;
    expenses: number;
    journals: number;
    visits: number;
    deliveries: number;
    principals: number;
    claims: number;
    exceptions: number;
    teamMembers: number;
    invites: number;
    auditLogs: number;
  };
  onNavigateTab: (tab: AppTabId) => void;
  onQuickAddRetailer?: () => void;
  onQuickAddProduct?: () => void;
  onQuickAddPrincipal?: () => void;
  onQuickAddPO?: () => void;
  onLoadSampleData?: () => void;
}

export const ScreenEmptyStateGuide: React.FC<Props> = ({
  activeTab,
  lang,
  counts,
  onNavigateTab,
  onQuickAddRetailer,
  onQuickAddProduct,
  onQuickAddPrincipal,
  onQuickAddPO,
  onLoadSampleData
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const tx = (en: string, hi: string) => (isHi ? hi : en);

  if (activeTab === 'dashboard' && counts.invoices === 0 && counts.products === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-dashboard"
          icon={FileText}
          title={tx('Welcome! Your shop books are empty right now.', 'स्वागत है! अभी कोई bill या आइटम दर्ज नहीं है।')}
          description={tx('Make your first GST bill or load sample data to explore all features safely.', 'अपना पहला GST bill बनाएँ या सैंपल डेटा लोड करके ऐप चलाकर देखें।')}
          actionLabel={onLoadSampleData ? tx('Load Sample Data', 'सैंपल डेटा लोड करें') : tx('Make First Bill', 'पहला Bill बनाएँ')}
          onAction={() => (onLoadSampleData ? onLoadSampleData() : onNavigateTab('billing'))}
        />
      </div>
    );
  }

  if (activeTab === 'orders' && counts.salesOrders === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-orders"
          icon={ClipboardCheck}
          title={tx('No customer orders yet', 'अभी कोई Customer Order नहीं है')}
          description={tx('Book a B2B order from your shop or field rep and convert it to a GST bill in one tap.', 'नया Customer Order दर्ज करें और एक टैप में उसे GST bill में बदलें।')}
          actionLabel={tx('Make a Quick Bill Instead', 'सीधा Quick Bill बनाएँ')}
          onAction={() => onNavigateTab('billing')}
        />
      </div>
    );
  }

  if (activeTab === 'schemes' && counts.schemes === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-schemes"
          icon={Percent}
          title={tx('No active trade schemes yet', 'अभी कोई Offer या Scheme नहीं है')}
          description={tx('Add a Buy-10-Get-1-Free or slab discount scheme using the form below so billing applies it automatically.', 'नीचे फॉर्म से Free Qty या Discount Scheme जोड़ें ताकि bill बनाते समय अपने आप लागू हो।')}
          actionLabel={tx('Add Products First', 'पहले Products जोड़ें')}
          onAction={() => (onQuickAddProduct ? onQuickAddProduct() : onNavigateTab('masters'))}
        />
      </div>
    );
  }

  if (activeTab === 'procurement' && counts.purchaseOrders === 0 && counts.purchaseInvoices === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-procurement"
          icon={ShoppingCart}
          title={tx('No purchase bills or POs yet', 'अभी कोई खरीद Bill या PO नहीं है')}
          description={tx('Record your first supplier purchase bill (or scan its e-Invoice QR) to add live FEFO stock.', 'अपना पहला खरीद bill दर्ज करें (या e-Invoice QR स्कैन करें) ताकि गोदाम में stock जुड़ जाए।')}
          actionLabel={tx('Create First Purchase Order', 'पहला Purchase Order बनाएँ')}
          onAction={() => (onQuickAddPO ? onQuickAddPO() : onNavigateTab('masters'))}
        />
      </div>
    );
  }

  if (activeTab === 'inventory' && counts.batches === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-inventory"
          icon={Package}
          title={tx('No stock batches in your warehouse yet', 'गोदाम में अभी कोई Stock Batch नहीं है')}
          description={tx('Receive a purchase bill (GRN) to add items with batch number, MRP, and expiry date.', 'बैच नंबर, MRP और expiry तारीख़ के साथ stock जोड़ने के लिए खरीद bill दर्ज करें।')}
          actionLabel={tx('Record First Purchase Bill', 'पहला खरीद Bill दर्ज करें')}
          onAction={() => onNavigateTab('procurement')}
        />
      </div>
    );
  }

  if (activeTab === 'stockAudit' && counts.stockAdjustments === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-stockAudit"
          icon={Scale}
          title={tx('No physical stock counts recorded yet', 'अभी कोई Stock गिनती दर्ज नहीं हुई है')}
          description={tx('Count any rack in your godown below to catch damage or missing cartons early.', 'नुकसान या कमी तुरंत पकड़ने के लिए नीचे किसी भी rack की गिनती शुरू करें।')}
          actionLabel={tx('View Current Stock Batches', 'मौजूदा Stock देखें')}
          onAction={() => onNavigateTab('inventory')}
        />
      </div>
    );
  }

  if (activeTab === 'collections' && counts.payments === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-collections"
          icon={IndianRupee}
          title={tx('No customer payments collected yet', 'अभी कोई Customer Payment दर्ज नहीं है')}
          description={tx('Record Cash, UPI, Bank, or Post-Dated Cheques below — open bills settle automatically.', 'नीचे Cash, UPI, Bank या Cheque रसीद दर्ज करें — पुराने bills अपने आप चुकता होंगे।')}
          actionLabel={tx('Make a Bill First', 'पहले Bill बनाएँ')}
          onAction={() => onNavigateTab('billing')}
        />
      </div>
    );
  }

  if (activeTab === 'dayClose' && counts.dayCloses === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-dayClose"
          icon={Lock}
          title={tx('No Day Close locked yet', 'अभी कोई Day Close लॉक नहीं हुआ है')}
          description={tx('Count cash in your counter each evening and lock Day Close below to keep daily cash honest.', 'हर शाम गल्ले का cash गिनकर नीचे Day Close लॉक करें ताकि हिसाब बिल्कुल साफ़ रहे।')}
          actionLabel={tx('Check Today’s Collections', 'आज की वसूली देखें')}
          onAction={() => onNavigateTab('collections')}
        />
      </div>
    );
  }

  if (activeTab === 'ledger' && counts.retailers === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-ledger"
          icon={BookOpen}
          title={tx('No customer ledger accounts yet', 'अभी कोई Customer खाता नहीं है')}
          description={tx('Add your first customer to track bills, payments, credit limits, and WhatsApp statements.', 'Bills, payments और WhatsApp स्टेटमेंट देखने के लिए अपना पहला customer जोड़ें।')}
          actionLabel={tx('Add First Customer', 'पहला Customer जोड़ें')}
          onAction={() => (onQuickAddRetailer ? onQuickAddRetailer() : onNavigateTab('masters'))}
        />
      </div>
    );
  }

  if (activeTab === 'payables' && counts.purchaseInvoices === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-payables"
          icon={Wallet}
          title={tx('No supplier bills due yet', 'अभी कोई Supplier Bill बकाया नहीं है')}
          description={tx('Enter a supplier purchase bill to track payment due dates, debit notes, and GSTR-3B ITC.', 'Supplier बकाया, Debit Note और GSTR-3B ITC देखने के लिए खरीद bill दर्ज करें।')}
          actionLabel={tx('Open Buy Bills & GRN', 'खरीद Bill खोलें')}
          onAction={() => onNavigateTab('procurement')}
        />
      </div>
    );
  }

  if (activeTab === 'cashbook' && counts.expenses === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-cashbook"
          icon={Landmark}
          title={tx('No shop expenses logged yet', 'अभी कोई दुकान का खर्च दर्ज नहीं है')}
          description={tx('Add diesel, rent, loading, or salary expenses below so your Net Profit P&L stays accurate.', 'सही मुनाफ़ा (P&L) देखने के लिए नीचे भाड़ा, किराया या स्टाफ़ खर्च दर्ज करें।')}
          actionLabel={tx('View Reports & P&L', 'Reports और P&L देखें')}
          onAction={() => onNavigateTab('analytics')}
        />
      </div>
    );
  }

  if (activeTab === 'accounting' && counts.journals === 0 && counts.invoices === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-accounting"
          icon={BookOpen}
          title={tx('No accounting entries posted yet', 'अभी कोई Accounts एंट्री नहीं हुई है')}
          description={tx('Every GST bill, payment, and purchase automatically posts balanced double-entry journals here.', 'हर GST bill, payment और खरीद से यहाँ डबल-एंट्री अपने आप दर्ज होती है।')}
          actionLabel={tx('Create First GST Bill', 'पहला GST Bill बनाएँ')}
          onAction={() => onNavigateTab('billing')}
        />
      </div>
    );
  }

  if (activeTab === 'sfa' && counts.visits === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-sfa"
          icon={MapPin}
          title={tx('No field sales visits logged yet', 'अभी कोई Field Visit दर्ज नहीं हुई है')}
          description={tx('Assign a daily beat below or let your field staff check in from their phone even offline.', 'नीचे Beat प्लान बनाएँ या field staff को फ़ोन से पहली visit दर्ज करने दें।')}
          actionLabel={tx('Add Retailers for Beats', 'Beats के लिए Customers जोड़ें')}
          onAction={() => (onQuickAddRetailer ? onQuickAddRetailer() : onNavigateTab('masters'))}
        />
      </div>
    );
  }

  if (activeTab === 'delivery' && counts.deliveries === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-delivery"
          icon={Truck}
          title={tx('No delivery van trips dispatched yet', 'अभी कोई Van Delivery भेजी नहीं गई है')}
          description={tx('Create a GST bill first, then assign it to a driver for signature POD and cash collection.', 'पहले GST bill बनाएँ, फिर साइन (POD) और वसूली के लिए ड्राइवर को असाइन करें।')}
          actionLabel={tx('Open Sell & Bills', 'Sell और Bills खोलें')}
          onAction={() => onNavigateTab('billing')}
        />
      </div>
    );
  }

  if (activeTab === 'principal' && counts.principals === 0 && counts.claims === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-principal"
          icon={Building}
          title={tx('No principal companies or claims yet', 'अभी कोई Principal Company या Claim नहीं है')}
          description={tx('Add your FMCG brand/supplier to track scheme, damage, expiry, and freight claims.', 'Scheme, damage या expiry claims ट्रैक करने के लिए अपनी Principal Company जोड़ें।')}
          actionLabel={tx('Add First Principal Company', 'पहली Company जोड़ें')}
          onAction={() => (onQuickAddPrincipal ? onQuickAddPrincipal() : onNavigateTab('masters'))}
        />
      </div>
    );
  }

  if (activeTab === 'erp' && counts.invoices === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-erp"
          icon={Database}
          title={tx('No GST invoices ready to export yet', 'Export के लिए अभी कोई GST Bill नहीं है')}
          description={tx('Once you make GST bills, download GSTR-1 JSON/CSV or TallyPrime XML here in one tap.', 'GST bill बनते ही यहाँ से एक टैप में GSTR-1 या TallyPrime XML डाउनलोड करें।')}
          actionLabel={tx('Make First GST Bill', 'पहला GST Bill बनाएँ')}
          onAction={() => onNavigateTab('billing')}
        />
      </div>
    );
  }

  if (activeTab === 'masters' && counts.retailers === 0 && counts.products === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-masters"
          icon={Building2}
          title={tx('Set up your Customers & Items first', 'पहले अपने Customers और Items जोड़ें')}
          description={tx('Add your shops and products manually or import a CSV sheet in seconds.', 'अपनी दुकानें व आइटम जोड़ें या एक बार में CSV से इम्पोर्ट करें।')}
          actionLabel={tx('Add First Customer', 'पहला Customer जोड़ें')}
          onAction={() => (onQuickAddRetailer ? onQuickAddRetailer() : onNavigateTab('billing'))}
        />
      </div>
    );
  }

  if (activeTab === 'exceptions' && counts.exceptions === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-exceptions"
          icon={ShieldAlert}
          title={tx('Zero pending approvals — everything is clean!', 'कोई Approval पेंडिंग नहीं — सब कुछ साफ़ है!')}
          description={tx('Any below-cost sale, credit-limit override, or negative-stock bill will appear here for Owner review.', 'लागत से कम बिक्री या credit limit के बाहर बने bills यहाँ Owner मंजूरी के लिए दिखेंगे।')}
          actionLabel={tx('Go to Reports & Data Health', 'Reports और Data Health देखें')}
          onAction={() => onNavigateTab('analytics')}
        />
      </div>
    );
  }

  if (activeTab === 'team' && counts.teamMembers <= 1 && counts.invites === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-team"
          icon={Users}
          title={tx('Only Owner account is active right now', 'अभी सिर्फ़ Owner अकाउंट सक्रिय है')}
          description={tx('Invite your accountant, godown manager, sales reps, or drivers with role-locked access below.', 'अपने अकाउंटेंट, गोदाम मैनेजर, FOS या ड्राइवर को नीचे Invite Code से जोड़ें।')}
          actionLabel={tx('Read Staff Setup Guide', 'Staff जोड़ने की गाइड पढ़ें')}
          onAction={() => onNavigateTab('help')}
        />
      </div>
    );
  }

  if (activeTab === 'audit' && counts.auditLogs === 0) {
    return (
      <div className="mb-4">
        <EmptyStateCard
          testId="empty-state-audit"
          icon={ShieldCheck}
          title={tx('No activity logged yet', 'अभी कोई गतिविधि दर्ज नहीं हुई है')}
          description={tx('Every bill, stock change, payment, and approval is automatically stamped here with who did it and when.', 'हर bill, stock बदलाव, payment और मंजूरी का पूरा रिकॉर्ड यहाँ अपने आप सेव होता है।')}
          actionLabel={tx('Go to Home Dashboard', 'Home Dashboard खोलें')}
          onAction={() => onNavigateTab('dashboard')}
        />
      </div>
    );
  }

  return null;
};
