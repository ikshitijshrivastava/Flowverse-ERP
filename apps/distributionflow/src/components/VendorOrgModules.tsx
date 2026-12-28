import React, { useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { InlineReasonModal } from './InlineReasonModal';
import { generateDocumentId } from '../lib/idGenerator';
import {
  Briefcase, Headphones, Users, Plus, MessageCircle, CheckCircle2,
  Clock, AlertTriangle, Calculator, UserCheck, UserX, ShieldCheck
} from 'lucide-react';
import {
  AppLanguage,
  SubscriptionPlan,
  SubscriptionPlanId,
  SupportTicketCategory,
  SupportTicketPriority,
  TenantOrganisation,
  VendorLead,
  VendorLeadStage,
  VendorMember,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import {
  computeSalesPipelineMetrics,
  computeSupportSlaMetrics,
  VENDOR_ROLE_LABELS
} from '../lib/vendorConsoleEngine';
import { calculatePlanPrice } from '../lib/ownerConsoleEngine';
import { formatINR, normalizeIndianPhoneForLinks } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

// ===== 1. VENDOR SALES CRM & LEAD PIPELINE =====

interface SalesCrmProps {
  lang?: AppLanguage;
  actorName: string;
  leads: VendorLead[];
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan>;
  onSaveLead: (lead: VendorLead) => Promise<void>;
  onLoadLeadIntoQuote: (lead: VendorLead) => void;
  onNotify: (msg: string) => void;
}

const LEAD_STAGES: VendorLeadStage[] = [
  'NEW',
  'DEMO_SCHEDULED',
  'TRIAL_ACTIVE',
  'NEGOTIATION',
  'WON',
  'LOST'
];

export const VendorSalesCrmView: React.FC<SalesCrmProps> = ({
  lang = 'en',
  actorName,
  leads,
  plansCatalog,
  onSaveLead,
  onLoadLeadIntoQuote,
  onNotify
}) => {
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('29');
  const [expectedPlan, setExpectedPlan] = useState<Exclude<SubscriptionPlanId, 'TRIAL'>>('GROWTH');
  const [expectedUsers, setExpectedUsers] = useState<number>(15);
  const [expectedScreens, setExpectedScreens] = useState<number>(5);
  const [notes, setNotes] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | VendorLeadStage>('ALL');

  const metrics = computeSalesPipelineMetrics(leads);

  const handleAddLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !phone.trim()) {
      onNotify('Enter Company Name, Contact Name, and Mobile Number.');
      return;
    }
    const plan = plansCatalog[expectedPlan];
    const extraUsers = Math.max(0, expectedUsers - plan.maxUsers);
    const extraScreens = Math.max(0, expectedScreens - plan.maxConcurrentScreens);
    const quote = calculatePlanPrice(plan, 365, extraUsers, extraScreens);

    const lead: VendorLead = {
      id: generateDocumentId('vlead'),
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      city: city.trim() || 'Bengaluru',
      stateCode: stateCode.trim() || '29',
      expectedPlan,
      expectedUsers: Math.max(1, expectedUsers),
      expectedScreens: Math.max(1, expectedScreens),
      stage: 'NEW',
      assignedTo: actorName,
      estimatedAnnualValueINR: quote.netBaseINR,
      nextFollowUpDate: addDaysIst(getIstDateIso(), 3),
      notes: notes.trim() || undefined,
      createdAt: getIstDateIso()
    };

    void onSaveLead(lead);
    setCompanyName('');
    setContactName('');
    setPhone('');
    setCity('');
    setNotes('');
    onNotify(`Added distributor lead ${lead.companyName} (Est. Annual Value: ${formatINR(lead.estimatedAnnualValueINR)}).`);
  };

  const handleStageUpdate = (lead: VendorLead, stage: VendorLeadStage) => {
    void onSaveLead({ ...lead, stage });
    onNotify(`Moved ${lead.companyName} to ${stage.replace('_', ' ')}.`);
  };

  const visibleLeads = stageFilter === 'ALL' ? leads : leads.filter((l) => l.stage === stageFilter);

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-slate-500">{tUi(lang, 'ui_open_prospects_3927')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{metrics.openLeads}</p>
          <p className="text-[11px] text-slate-500">Total Leads: {metrics.totalLeads}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="text-indigo-700">{tUi(lang, 'ui_weighted_annual_pipeline_0552')}</p>
          <p className="mt-1 text-xl font-bold text-indigo-900">{formatINR(metrics.weightedPipelineAnnualINR)}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
          <p className="text-emerald-700">{tUi(lang, 'ui_won_annual_arr_7a2e')}</p>
          <p className="mt-1 text-xl font-bold text-emerald-900">{formatINR(metrics.wonAnnualINR)}</p>
          <p className="text-[11px] text-emerald-700">{metrics.wonLeads} Closed Won</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="text-amber-700">{tUi(lang, 'ui_close_conversion_4437')}</p>
          <p className="mt-1 text-xl font-bold text-amber-900">{metrics.conversionRatePercent}%</p>
        </div>
      </div>

      <form onSubmit={handleAddLead} className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Briefcase className="h-4 w-4 text-indigo-600" /> {tUi(lang, 'ui_add_distributor_prospect_b2b_sales_855a')}
        </h3>
        <div className="grid gap-3 md:grid-cols-4">
          <input
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Distributor Firm Name *"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Decision Maker / Owner Name *"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp Mobile *"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2"
            />
            <input
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              placeholder="St"
              className="rounded-xl border border-slate-200 px-2 py-2 font-mono"
            />
          </div>
          <select
            value={expectedPlan}
            onChange={(e) => setExpectedPlan(e.target.value as Exclude<SubscriptionPlanId, 'TRIAL'>)}
            className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
          >
            <option value="STARTER">Target: {plansCatalog.STARTER.name}</option>
            <option value="GROWTH">Target: {plansCatalog.GROWTH.name}</option>
            <option value="ENTERPRISE">Target: {plansCatalog.ENTERPRISE.name}</option>
          </select>
          <div>
            <NumericInput
              min={1}
              value={expectedUsers}
              onChange={setExpectedUsers}
              placeholder="Users Needed"
              ariaLabel="Expected Named Users"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
            />
            <span className="mt-0.5 block text-[10px] text-slate-400">{tUi(lang, 'ui_named_users_needed_23d2')}</span>
          </div>
          <div>
            <NumericInput
              min={1}
              value={expectedScreens}
              onChange={setExpectedScreens}
              placeholder="Screens Needed"
              ariaLabel="Expected Simultaneous Screens"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
            />
            <span className="mt-0.5 block text-[10px] text-slate-400">{tUi(lang, 'ui_simultaneous_screens_966c')}</span>
          </div>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Requirements / Tally / Godown notes"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> {tUi(lang, 'ui_save_prospect_lead_d419')}
        </button>
      </form>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Active Distributor Sales Pipeline ({visibleLeads.length})</h3>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'ALL' | VendorLeadStage)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
          >
            <option value="ALL">{tUi(lang, 'ui_all_stages_b6fd')}</option>
            {LEAD_STAGES.map((st) => (
              <option key={st} value={st}>{st.replace('_', ' ')}</option>
            ))}
          </select>
        </div>

        {visibleLeads.length === 0 ? (
          <p className="text-slate-500">{tUi(lang, 'ui_no_distributor_prospects_in_this_s_9950')}</p>
        ) : (
          <div className="space-y-2.5">
            {visibleLeads.map((lead) => {
              const waPhone = normalizeIndianPhoneForLinks(lead.phone);
              const waMsg = encodeURIComponent(
                `Hello ${lead.contactName}, following up from DistributionFlow-ERP regarding ${lead.companyName}'s ${lead.expectedPlan} plan (${lead.expectedUsers} users / ${lead.expectedScreens} simultaneous screens). Ready for a quick live demo?`
              );
              return (
                <div key={lead.id} className="rounded-xl border border-slate-100 p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {lead.companyName} <span className="font-normal text-slate-500">• {lead.city} (State {lead.stateCode})</span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {tUi(lang, 'ui_contact_3ff8')} <strong>{lead.contactName}</strong> ({lead.phone}) • Owner: {lead.assignedTo}
                      </p>
                      <p className="text-[11px] text-indigo-700">
                        {tUi(lang, 'ui_target_f1a0')} <strong>{lead.expectedPlan}</strong> ({lead.expectedUsers} Users / {lead.expectedScreens} Screens) • Est. Annual: <strong>{formatINR(lead.estimatedAnnualValueINR)}</strong> • Follow-up: {lead.nextFollowUpDate}
                      </p>
                      {lead.notes && <p className="mt-0.5 text-[11px] italic text-slate-500">{lead.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={lead.stage}
                        onChange={(e) => handleStageUpdate(lead, e.target.value as VendorLeadStage)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-indigo-700"
                      >
                        {LEAD_STAGES.map((st) => (
                          <option key={st} value={st}>{st.replace('_', ' ')}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onLoadLeadIntoQuote(lead)}
                        className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Calculator className="h-3.5 w-3.5" /> {tUi(lang, 'ui_price_quote_08ec')}
                      </button>
                      <a
                        href={`https://wa.me/${waPhone}?text=${waMsg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ===== 2. VENDOR CUSTOMER SUPPORT & ONBOARDING DESK =====

interface SupportDeskProps {
  lang?: AppLanguage;
  actorName: string;
  organisations: TenantOrganisation[];
  tickets: VendorSupportTicket[];
  onSaveTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorSupportDeskView: React.FC<SupportDeskProps> = ({
  lang = 'en',
  actorName,
  organisations,
  tickets,
  onSaveTicket,
  onNotify
}) => {
  const [tenantId, setTenantId] = useState(organisations[0]?.tenantId ?? '');
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [resolveTicketTarget, setResolveTicketTarget] = useState<VendorSupportTicket | null>(null);
  const [category, setCategory] = useState<SupportTicketCategory>('ONBOARDING');
  const [priority, setPriority] = useState<SupportTicketPriority>('MEDIUM');
  const [subject, setSubject] = useState('');

  const sla = computeSupportSlaMetrics(tickets);

  const handleLogTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    const org = organisations.find((o) => o.tenantId === (tenantId || organisations[0]?.tenantId));
    const today = getIstDateIso();
    const ticket: VendorSupportTicket = {
      id: generateDocumentId('vtkt'),
      ticketNumber: `SUP/26-27/${String(tickets.length + 1).padStart(3, '0')}`,
      tenantId: org?.tenantId ?? 'general',
      companyName: org?.companyName ?? 'Prospective / General Customer',
      reporterName: reporterName.trim() || 'Distributor Contact',
      reporterPhone: reporterPhone.trim() || undefined,
      category,
      priority,
      status: 'OPEN',
      subject: subject.trim(),
      assignedTo: actorName,
      createdAt: today,
      updatedAt: today
    };
    void onSaveTicket(ticket);
    setSubject('');
    setReporterName('');
    setReporterPhone('');
    onNotify(`Logged support ticket ${ticket.ticketNumber} for ${ticket.companyName}.`);
  };

  const handleUpdateStatus = (ticket: VendorSupportTicket, status: VendorSupportTicket['status']) => {
    if (status === 'RESOLVED') {
      setResolveTicketTarget(ticket);
      return;
    }
    void onSaveTicket({
      ...ticket,
      status,
      resolutionNote: ticket.resolutionNote,
      updatedAt: getIstDateIso()
    });
    onNotify(`Ticket ${ticket.ticketNumber} marked ${status}.`);
  };

  const handleConfirmResolveTicket = (note: string) => {
    if (!resolveTicketTarget) return;
    void onSaveTicket({
      ...resolveTicketTarget,
      status: 'RESOLVED',
      resolutionNote: note,
      updatedAt: getIstDateIso()
    });
    onNotify(`Ticket ${resolveTicketTarget.ticketNumber} marked RESOLVED.`);
    setResolveTicketTarget(null);
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-slate-500">{tUi(lang, 'ui_open_tickets_1d3f')}</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{sla.openCount}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="text-indigo-700">{tUi(lang, 'ui_in_progress_c941')}</p>
          <p className="mt-1 text-xl font-bold text-indigo-900">{sla.inProgressCount}</p>
        </div>
        <div className="rounded-2xl bg-rose-50 p-4 shadow-sm">
          <p className="text-rose-700">{tUi(lang, 'ui_high_critical_open_f896')}</p>
          <p className="mt-1 text-xl font-bold text-rose-900">{sla.criticalOpenCount}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
          <p className="text-emerald-700">{tUi(lang, 'ui_resolved_tickets_1891')}</p>
          <p className="mt-1 text-xl font-bold text-emerald-900">{sla.resolvedCount}</p>
        </div>
      </div>

      <form onSubmit={handleLogTicket} className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Headphones className="h-4 w-4 text-indigo-600" /> {tUi(lang, 'ui_log_customer_support_onboarding_ti_db84')}
        </h3>
        <div className="grid gap-3 md:grid-cols-4">
          <select
            value={tenantId || organisations[0]?.tenantId || ''}
            onChange={(e) => setTenantId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2"
          >
            {organisations.map((o) => (
              <option key={o.tenantId} value={o.tenantId}>{o.companyName}</option>
            ))}
            <option value="general">{tUi(lang, 'ui_other_prospect_e5ad')}</option>
          </select>
          <input
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Caller / Staff Name"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            value={reporterPhone}
            onChange={(e) => setReporterPhone(e.target.value)}
            placeholder="Callback Phone"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
              className="rounded-xl border border-slate-200 px-2 py-2 font-medium"
            >
              <option value="ONBOARDING">{tUi(lang, 'ui_onboarding_10bf')}</option>
              <option value="GST_FILING">GST / GSTR</option>
              <option value="BILLING_SYNC">{tUi(lang, 'ui_billing_sync_26a0')}</option>
              <option value="LICENSE_QUOTA">{tUi(lang, 'ui_license_quota_4f55')}</option>
              <option value="BUG_REPORT">{tUi(lang, 'ui_bug_report_554d')}</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
              className="rounded-xl border border-slate-200 px-2 py-2 font-semibold"
            >
              <option value="LOW">{tUi(lang, 'ui_low_28d0')}</option>
              <option value="MEDIUM">{tUi(lang, 'ui_medium_87f8')}</option>
              <option value="HIGH">{tUi(lang, 'ui_high_655d')}</option>
              <option value="CRITICAL">{tUi(lang, 'ui_critical_278d')}</option>
            </select>
          </div>
          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Issue Summary / Onboarding Action Needed *"
            className="rounded-xl border border-slate-200 px-3 py-2 md:col-span-3"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> {tUi(lang, 'ui_create_ticket_dd77')}
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Support Queue ({tickets.length})</h3>
        {tickets.length === 0 ? (
          <p className="text-slate-500">{tUi(lang, 'ui_no_support_tickets_logged_09a4')}</p>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 p-3.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-slate-900">{t.ticketNumber}</span>
                  <span className="font-semibold text-slate-800">{t.companyName}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{t.category}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      t.priority === 'CRITICAL' || t.priority === 'HIGH'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {t.priority}
                  </span>
                </div>
                <p className="text-slate-700">{t.subject}</p>
                <p className="text-[11px] text-slate-500">
                  Reported by {t.reporterName} • Assigned to {t.assignedTo} • Updated {t.updatedAt}
                </p>
                {t.resolutionNote && (
                  <p className="text-[11px] font-medium text-emerald-700">Resolution: {t.resolutionNote}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {t.status !== 'IN_PROGRESS' && t.status !== 'RESOLVED' && (
                  <button
                    onClick={() => handleUpdateStatus(t, 'IN_PROGRESS')}
                    className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700"
                  >
                    <Clock className="h-3.5 w-3.5" /> {tUi(lang, 'ui_start_a612')}
                  </button>
                )}
                {t.status !== 'RESOLVED' ? (
                  <button
                    onClick={() => handleUpdateStatus(t, 'RESOLVED')}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {tUi(lang, 'ui_resolve_05d2')}
                  </button>
                ) : (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">{tUi(lang, 'ui_resolved_8745')}</span>
                )}
                {t.reporterPhone && (
                  <a
                    href={`https://wa.me/${normalizeIndianPhoneForLinks(t.reporterPhone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </div>
      <InlineReasonModal
        open={Boolean(resolveTicketTarget)}
        lang={lang}
        testId="vendor-resolve-ticket-modal"
        titleEn={`Resolve Ticket ${resolveTicketTarget?.ticketNumber ?? ''}`}
        titleHinglish={`टिकट ${resolveTicketTarget?.ticketNumber ?? ''} हल करें`}
        reasonLabelEn="Resolution Summary"
        reasonLabelHinglish="समाधान विवरण"
        defaultReason="Resolved on call / verified in live workspace"
        minLength={3}
        confirmLabelEn="Mark Resolved"
        confirmLabelHinglish="हल दर्ज करें"
        onConfirm={handleConfirmResolveTicket}
        onCancel={() => setResolveTicketTarget(null)}
      />
    </div>
  );
};

// ===== 3. VENDOR ORGANIZATION TEAM & ROLE GOVERNANCE (VENDOR SUPER-ADMIN ONLY) =====

interface VendorTeamProps {
  lang?: AppLanguage;
  vendorTeam: VendorMember[];
  onSaveMember: (member: VendorMember) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorTeamView: React.FC<VendorTeamProps> = ({
  lang = 'en',
  vendorTeam,
  onSaveMember,
  onNotify
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [uid, setUid] = useState('');
  const [role, setRole] = useState<VendorRole>('vendor_sales');
  const [dept, setDept] = useState('B2B Sales & Demos');

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const member: VendorMember = {
      id: generateDocumentId('vm'),
      uid: uid.trim() || undefined,
      displayName: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      vendorRole: role,
      department: dept.trim() || 'Operations',
      active: true,
      createdAt: getIstDateIso()
    };
    void onSaveMember(member);
    setName('');
    setEmail('');
    setPhone('');
    setUid('');
    onNotify(`Added ${member.displayName} (${VENDOR_ROLE_LABELS[member.vendorRole]}) to Vendor Organization Roster.`);
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-indigo-950">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
        <div className="space-y-1">
          <p className="font-bold">{tUi(lang, 'ui_zero_trust_live_firebase_activatio_3d8f')}</p>
          <p className="text-indigo-800">
            {tUi(lang, 'ui_for_maximum_security_firestore_blo_c020')} <code className="rounded bg-white px-1">/saas_admins/{'{uid}'}</code>{tUi(lang, 'ui_after_adding_a_staff_member_below__3183')} <code className="rounded bg-white px-1">saas_admins/{'{uid}'}</code> {tUi(lang, 'ui_with_fields_508f')} <code className="rounded bg-white px-1">{tUi(lang, 'ui_active_true_668f')}</code> {tUi(lang, 'ui_boolean_and_6848')} <code className="rounded bg-white px-1">vendorRole: &quot;vendor_sales&quot;</code> (or <code className="rounded bg-white px-1">{tUi(lang, 'ui_vendor_commercial_b9ec')}</code>, <code className="rounded bg-white px-1">{tUi(lang, 'ui_vendor_finance_4106')}</code>, <code className="rounded bg-white px-1">{tUi(lang, 'ui_vendor_support_3d12')}</code>).
          </p>
        </div>
      </div>

      <form onSubmit={handleAddStaff} className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Users className="h-4 w-4 text-indigo-600" /> {tUi(lang, 'ui_add_parent_company_staff_member_71a4')}
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name *"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Vendor Work Email *"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Mobile Number"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <select
            value={role}
            onChange={(e) => {
              const r = e.target.value as VendorRole;
              setRole(r);
              setDept(
                r === 'vendor_commercial'
                  ? 'Commercial & Pricing'
                  : r === 'vendor_sales'
                    ? 'B2B Sales & Demos'
                    : r === 'vendor_finance'
                      ? 'SaaS Billing & GST'
                      : r === 'vendor_support'
                        ? 'Customer Support'
                        : 'Executive Admin'
              );
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
          >
            {(Object.keys(VENDOR_ROLE_LABELS) as VendorRole[]).map((r) => (
              <option key={r} value={r}>{VENDOR_ROLE_LABELS[r]}</option>
            ))}
          </select>
          <input
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            placeholder="Department"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <input
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            placeholder="Firebase Auth UID (Optional)"
            className="rounded-xl border border-slate-200 px-3 py-2 font-mono"
          />
        </div>
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> {tUi(lang, 'ui_add_to_vendor_roster_de58')}
        </button>
      </form>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Parent Company Team Directory ({vendorTeam.length})</h3>
        {vendorTeam.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-slate-900">{m.displayName}</p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${m.active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {m.active ? 'ACTIVE' : 'INACTIVE'}
                </span>
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  {m.department}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {m.email} {m.phone ? `• ${m.phone}` : ''} {m.uid ? `• UID: ${m.uid}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={m.vendorRole}
                onChange={(e) => {
                  const nextRole = e.target.value as VendorRole;
                  void onSaveMember({ ...m, vendorRole: nextRole });
                  onNotify(`Updated ${m.displayName} to ${VENDOR_ROLE_LABELS[nextRole]}.`);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700"
              >
                {(Object.keys(VENDOR_ROLE_LABELS) as VendorRole[]).map((r) => (
                  <option key={r} value={r}>{VENDOR_ROLE_LABELS[r]}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  void onSaveMember({ ...m, active: !m.active });
                  onNotify(`${m.displayName} marked ${!m.active ? 'ACTIVE' : 'INACTIVE'}.`);
                }}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                  m.active ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'
                }`}
              >
                {m.active ? <><UserX className="h-3.5 w-3.5" /> {tUi(lang, 'ui_disable_bcfa')}</> : <><UserCheck className="h-3.5 w-3.5" /> {tUi(lang, 'ui_enable_2fae')}</>}
              </button>
            </div>
          </div>
        ))}
        {vendorTeam.length === 0 && (
          <div className="flex items-center gap-2 text-slate-500">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> {tUi(lang, 'ui_no_vendor_staff_records_added_yet_dc2d')}
          </div>
        )}
      </div>
    </div>
  );
};
