import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  MessageCircle,
  PackageCheck,
  Repeat,
  Truck,
  XCircle
} from 'lucide-react';
import type {
  AppLanguage,
  B2bSharedOrder,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  cancelB2bOrder,
  confirmB2bOrderDeliveryPod,
  retailerRespondToOrderModification
} from '../../lib/b2bOrdersFulfilmentEngine';
import { formatINR } from '../../lib/indianFormat';
import { buildB2bOrderWhatsappUrl, downloadB2bDeliveryChallanPdf } from '../../lib/b2bDocumentsAndWhatsappEngine';
import { classifyB2bOrderCommercialStage, type B2bCommercialLifecycleStage } from '../../lib/b2bWorkflowEnhancementsEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  orders: readonly B2bSharedOrder[];
  onOrderUpdated: (updated: B2bSharedOrder) => boolean | void | Promise<boolean | void>;
  onRepeatOrder: (order: B2bSharedOrder) => void;
  onNotify: (msg: string) => void;
}

export const RetailerB2bOrdersPanel: React.FC<Props> = ({
  user,
  lang,
  orders,
  onOrderUpdated,
  onRepeatOrder,
  onNotify
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<B2bSharedOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [stageFilter, setStageFilter] = useState<B2bCommercialLifecycleStage | 'ALL'>('ALL');
  const filteredOrders = orders.filter((o) => stageFilter === 'ALL' || classifyB2bOrderCommercialStage(o) === stageFilter);

  const handleConfirmDelivery = async (ord: B2bSharedOrder) => {
    setErrorMsg(null);
    const res = confirmB2bOrderDeliveryPod({
      order: ord,
      actorTenantId: user.tenantId,
      actorUid: user.uid,
      actorName: user.displayName,
      receiverNote: 'Goods verified & received at shop counter'
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    const ok = await onOrderUpdated(res.updatedOrder);
    if (ok === false) return;
    onNotify(b2bText(lang, `Confirmed delivery for ${ord.retailerPoNumber} (${res.updatedOrder.deliveryPod?.podRef}).`, `${ord.retailerPoNumber} की माल प्राप्ति पुष्टि हो गई।`));
  };

  const handleRespondMod = async (ord: B2bSharedOrder, decision: 'APPROVE' | 'REJECT') => {
    setErrorMsg(null);
    const res = retailerRespondToOrderModification({
      order: ord,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      decision
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    const ok = await onOrderUpdated(res.updatedOrder);
    if (ok === false) return;
    onNotify(
      decision === 'APPROVE'
        ? b2bText(lang, `Approved updated terms on ${ord.retailerPoNumber}.`, `${ord.retailerPoNumber} के नए बदलाव मंज़ूर हुए।`)
        : b2bText(lang, `Declined distributor modification on ${ord.retailerPoNumber}.`, `${ord.retailerPoNumber} का संशोधन अस्वीकार किया गया।`)
    );
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setErrorMsg(null);
    const res = cancelB2bOrder({
      order: cancelTarget,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      reason: cancelReason
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    const ok = await onOrderUpdated(res.updatedOrder);
    if (ok === false) return;
    setCancelTarget(null);
    setCancelReason('');
    onNotify(b2bText(lang, `Cancelled order ${res.updatedOrder.retailerPoNumber}.`, `ऑर्डर ${res.updatedOrder.retailerPoNumber} रद्द हो गया।`));
  };

  return (
    <div data-testid="b2b-retailer-orders-panel" className="space-y-3 text-xs">
      {errorMsg && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {orders.length > 0 && (
        <div data-testid="b2b-ret-stage-pills" className="flex flex-wrap gap-1.5">
          {([
            ['ALL', 'All Stages', 'सभी चरण'],
            ['AWAITING_RETAILER_APPROVAL', 'Approve Qty Edit', 'मात्रा मंज़ूरी बाकी'],
            ['ACCEPTED', 'Accepted', 'स्वीकृत'],
            ['DISPATCHED', 'Dispatched', 'डिस्पैच'],
            ['DELIVERED', 'Delivered', 'डिलीवर'],
            ['PAYMENT_PENDING', 'Payment Pending', 'भुगतान बाकी'],
            ['PAYMENT_RECEIVED', 'Paid', 'भुगतान पूर्ण']
          ] as const).map(([id, en, hi]) => (
            <button
              key={id}
              type="button"
              data-testid={`b2b-ret-stage-${id}`}
              onClick={() => setStageFilter(id)}
              className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
                stageFilter === id ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {b2bText(lang, en, hi)} ({id === 'ALL' ? orders.length : orders.filter((o) => classifyB2bOrderCommercialStage(o) === id).length})
            </button>
          ))}
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center font-semibold text-slate-500">
          {b2bText(lang, 'No B2B orders placed yet. Add distributor products to your cart to place your first order.', 'अभी कोई B2B ऑर्डर नहीं किया गया है। कार्ट में प्रोडक्ट जोड़कर पहला ऑर्डर भेजें।')}
        </div>
      ) : (
        orders.map((ord) => (
          <div key={ord.id} data-testid={`b2b-ret-order-${ord.id}`} className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono text-sm font-black text-slate-900">
                  {ord.retailerPoNumber} <span className="text-[11px] font-semibold text-slate-500">({ord.transactionRef})</span>
                </p>
                <p className="font-extrabold text-indigo-900">
                  {ord.distributorBusinessName} • {ord.orderDateIso} • {ord.isCreditOrder ? `${ord.paymentTermsDays}d` : ord.paymentMode}
                </p>
              </div>
              <div className="text-right">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-950">{ord.status}</span>
                <p className="mt-1 text-base font-black text-slate-900">{formatINR(ord.grandTotalINR)}</p>
              </div>
            </div>

            {ord.modificationProposal?.status === 'PENDING_RETAILER' && (
              <div data-testid={`b2b-mod-proposal-${ord.id}`} className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 space-y-2">
                <p className="font-extrabold text-amber-950">
                  {b2bText(lang, `Distributor Proposed Modification: ${ord.modificationProposal.reason}`, `डिस्ट्रीब्यूटर संशोधन सुझाव: ${ord.modificationProposal.reason}`)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid={`b2b-mod-approve-${ord.id}`}
                    onClick={() => void handleRespondMod(ord, 'APPROVE')}
                    className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-1.5 font-extrabold text-white"
                  >
                    {b2bText(lang, 'Approve Updated Terms', 'नए बदलाव मंज़ूर करें')}
                  </button>
                  <button
                    type="button"
                    data-testid={`b2b-mod-reject-${ord.id}`}
                    onClick={() => void handleRespondMod(ord, 'REJECT')}
                    className="min-h-[44px] rounded-xl border border-rose-300 bg-white px-4 py-1.5 font-bold text-rose-800"
                  >
                    {b2bText(lang, 'Decline', 'अस्वीकार')}
                  </button>
                </div>
              </div>
            )}

            {ord.dispatch && (
              <p className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 font-bold text-indigo-950">
                <Truck className="h-4 w-4 shrink-0" />
                <span>
                  {ord.dispatch.challanNumber} {ord.dispatch.vehicleNumber ? `• ${ord.dispatch.vehicleNumber}` : ''} • ETA {ord.dispatch.expectedDeliveryIso}
                </span>
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                data-testid={`b2b-repeat-order-btn-${ord.id}`}
                onClick={() => onRepeatOrder(ord)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 font-extrabold text-indigo-950"
              >
                <Repeat className="h-4 w-4" />
                <span>{b2bText(lang, '1-Tap Repeat Order', '1-टैप रिपीट ऑर्डर')}</span>
              </button>
              <a
                href={buildB2bOrderWhatsappUrl(ord, lang)}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`b2b-po-wa-link-${ord.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-bold text-emerald-900"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{b2bText(lang, 'WhatsApp PO', 'WhatsApp ऑर्डर')}</span>
              </a>
              {['ALLOCATED', 'DISPATCHED', 'DELIVERED', 'INVOICED', 'PARTIALLY_PAID', 'PAID', 'CLOSED'].includes(ord.status) && (
                <button
                  type="button"
                  data-testid={`b2b-ret-challan-pdf-btn-${ord.id}`}
                  onClick={() => void downloadB2bDeliveryChallanPdf(ord).then((r) => onNotify(r.ok ? b2bText(lang, `Downloaded ${r.filename}`, `${r.filename} डाउनलोड हुआ`) : (r.error || 'PDF error')))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
                >
                  <FileText className="h-4 w-4" />
                  <span>{b2bText(lang, 'Challan PDF', 'चालान PDF')}</span>
                </button>
              )}
              {ord.status === 'DISPATCHED' && (
                <button
                  type="button"
                  data-testid={`b2b-ret-confirm-delivery-${ord.id}`}
                  onClick={() => void handleConfirmDelivery(ord)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
                >
                  <PackageCheck className="h-4 w-4" />
                  <span>{b2bText(lang, 'Confirm Goods Received', 'माल प्राप्ति पुष्टि करें')}</span>
                </button>
              )}
              {['DRAFT', 'SUBMITTED', 'ACCEPTED'].includes(ord.status) && (
                <button
                  type="button"
                  data-testid={`b2b-ret-cancel-btn-${ord.id}`}
                  onClick={() => { setCancelTarget(ord); setCancelReason(''); }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-800"
                >
                  <XCircle className="h-4 w-4" />
                  <span>{b2bText(lang, 'Cancel', 'रद्द करें')}</span>
                </button>
              )}
              {ord.status === 'DELIVERED' && (
                <span className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 font-extrabold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{ord.deliveryPod?.podRef}</span>
                </span>
              )}
            </div>
          </div>
        ))
      )}

      {cancelTarget && (
        <div role="dialog" aria-modal="true" data-testid="b2b-cancel-order-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={(e) => void handleConfirmCancel(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-rose-900">
              {b2bText(lang, `Cancel ${cancelTarget.retailerPoNumber}?`, `${cancelTarget.retailerPoNumber} रद्द करें?`)}
            </h4>
            <input
              type="text"
              data-testid="b2b-cancel-reason-input"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={b2bText(lang, 'Mandatory reason (min 5 chars)...', 'कारण लिखें (कम से कम 5 अक्षर)...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="min-h-[48px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Back', 'वापस')}
              </button>
              <button type="submit" data-testid="b2b-confirm-cancel-btn" className="min-h-[48px] rounded-xl bg-rose-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Confirm Cancel', 'रद्द करने की पुष्टि')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
