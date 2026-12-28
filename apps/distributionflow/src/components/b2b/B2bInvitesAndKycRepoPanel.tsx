import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FolderArchive,
  Layers,
  Plus,
  Trash2,
  Users
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bBusinessInvitation,
  B2bDataMode,
  B2bPartyRole,
  B2bRetailerGroup,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  categorizeB2bInvitations,
  createDistributorRetailerGroup,
  loadDistributorRetailerGroups,
  openB2bDocumentInNewTab,
  saveDistributorRetailerGroups,
  type B2bInviteCategoryBucket
} from '../../lib/b2bWorkflowEnhancementsEngine';

interface Props {
  role: B2bPartyRole;
  user: UserProfile;
  dataMode: B2bDataMode;
  invitations: readonly B2bBusinessInvitation[];
  connections: readonly B2bBusinessConnection[];
  lang: AppLanguage;
  onNotify?: (msg: string) => void;
}

export const B2bInvitesAndKycRepoPanel: React.FC<Props> = ({
  role,
  user,
  dataMode,
  invitations,
  connections,
  lang,
  onNotify
}) => {
  const [inviteTab, setInviteTab] = useState<B2bInviteCategoryBucket>('PENDING');
  const [groups, setGroups] = useState<B2bRetailerGroup[]>(() =>
    role === 'DISTRIBUTOR' ? loadDistributorRetailerGroups(dataMode, user.tenantId) : []
  );
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedRetailerIds, setSelectedRetailerIds] = useState<string[]>([]);
  const [groupErr, setGroupErr] = useState<string | null>(null);

  const buckets = useMemo(() => categorizeB2bInvitations(invitations), [invitations]);
  const activeBucketRows = buckets[inviteTab];

  const activeConnectedRetailers = useMemo(
    () => connections.filter((c) => c.distributorTenantId === user.tenantId && c.status === 'ACTIVE'),
    [connections, user.tenantId]
  );

  const kycRepoDocs = useMemo(() => {
    const out: Array<{
      id: string;
      retailerName: string;
      gstin?: string;
      docLabel: string;
      fileName: string;
      mimeType?: string;
      sizeKb: number;
      dataUrl: string;
      uploadedAtIst?: string;
    }> = [];
    for (const conn of connections) {
      if (role === 'DISTRIBUTOR' && conn.distributorTenantId !== user.tenantId) continue;
      if (role === 'RETAILER' && conn.retailerTenantId !== user.tenantId) continue;
      const kyc = conn.retailerKyc;
      if (!kyc || !Array.isArray(kyc.documents)) continue;
      for (const d of kyc.documents) {
        if (!d.dataUrl) continue;
        out.push({
          id: `${conn.id}__${d.id}`,
          retailerName: conn.retailerBusinessName,
          gstin: kyc.gstin || conn.retailerGstin,
          docLabel: d.docType || d.fileName,
          fileName: d.fileName,
          mimeType: d.mimeType,
          sizeKb: Math.max(1, Math.round((d.sizeBytes || d.dataUrl.length) / 1024)),
          dataUrl: d.dataUrl,
          uploadedAtIst: d.uploadedAtIst || kyc.submittedAtIst
        });
      }
    }
    for (const inv of invitations) {
      const kyc = inv.responderKyc;
      if (!kyc || !Array.isArray(kyc.documents)) continue;
      for (const d of kyc.documents) {
        if (!d.dataUrl) continue;
        const key = `${inv.inviteCode}__${d.id}`;
        if (out.some((x) => x.fileName === d.fileName && x.retailerName === (inv.responderBusinessName || kyc.firmLegalName))) continue;
        out.push({
          id: key,
          retailerName: inv.responderBusinessName || kyc.firmLegalName || 'Retailer',
          gstin: kyc.gstin,
          docLabel: d.docType || d.fileName,
          fileName: d.fileName,
          mimeType: d.mimeType,
          sizeKb: Math.max(1, Math.round((d.sizeBytes || d.dataUrl.length) / 1024)),
          dataUrl: d.dataUrl,
          uploadedAtIst: d.uploadedAtIst || kyc.submittedAtIst
        });
      }
    }
    return out;
  }, [connections, invitations, role, user.tenantId]);

  const handleToggleMember = (retId: string) => {
    setSelectedRetailerIds((prev) =>
      prev.includes(retId) ? prev.filter((id) => id !== retId) : [...prev, retId]
    );
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    setGroupErr(null);
    const res = createDistributorRetailerGroup({
      distributorTenantId: user.tenantId,
      name: groupName,
      description: groupDesc,
      retailerTenantIds: selectedRetailerIds,
      createdBy: user.displayName,
      dataMode,
      existingGroups: groups
    });
    if (!res.ok) {
      setGroupErr(res.error);
      return;
    }
    const next = [res.group, ...groups];
    setGroups(next);
    saveDistributorRetailerGroups(dataMode, user.tenantId, next);
    setGroupName('');
    setGroupDesc('');
    setSelectedRetailerIds([]);
    onNotify?.(
      b2bText(
        lang,
        `Created retailer group "${res.group.name}" (${res.group.retailerTenantIds.length} retailer(s)).`,
        `रिटेलर ग्रुप "${res.group.name}" बन गया (${res.group.retailerTenantIds.length} रिटेलर)।`
      )
    );
  };

  const handleDeleteGroup = (groupId: string) => {
    const next = groups.filter((g) => g.id !== groupId);
    setGroups(next);
    saveDistributorRetailerGroups(dataMode, user.tenantId, next);
    onNotify?.(b2bText(lang, 'Removed retailer group.', 'रिटेलर ग्रुप हटा दिया गया।'));
  };

  const handleToggleGroupRetailer = (groupId: string, retailerTenantId: string) => {
    const next = groups.map((g) => {
      if (g.id !== groupId) return g;
      const exists = g.retailerTenantIds.includes(retailerTenantId);
      return {
        ...g,
        retailerTenantIds: exists
          ? g.retailerTenantIds.filter((id) => id !== retailerTenantId)
          : [...g.retailerTenantIds, retailerTenantId]
      };
    });
    setGroups(next);
    saveDistributorRetailerGroups(dataMode, user.tenantId, next);
  };

  const handleDownloadKyc = (docRow: (typeof kycRepoDocs)[number]) => {
    if (typeof document === 'undefined') return;
    const a = document.createElement('a');
    a.href = docRow.dataUrl;
    a.download = docRow.fileName || `${docRow.docLabel}.bin`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const bucketTabs: Array<{ id: B2bInviteCategoryBucket; en: string; hi: string }> = [
    { id: 'PENDING', en: 'Pending', hi: 'लंबित' },
    { id: 'ACCEPTED', en: 'Accepted', hi: 'स्वीकृत' },
    { id: 'REJECTED', en: 'Rejected', hi: 'अस्वीकृत' },
    { id: 'LAPSED', en: 'Lapsed', hi: 'समय-समाप्त' }
  ];

  return (
    <div data-testid="b2b-invites-kyc-groups-panel" className="space-y-4 text-xs">
      <div data-testid="b2b-categorized-invites-card" className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Layers className="h-4 w-4 text-indigo-700" />
            <span>{b2bText(lang, 'All Invitations by Status (Pending / Accepted / Rejected / Lapsed)', 'सभी आमंत्रण स्थिति के अनुसार (लंबित / स्वीकृत / अस्वीकृत / समय-समाप्त)')}</span>
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {bucketTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`b2b-invite-bucket-${t.id}`}
                onClick={() => setInviteTab(t.id)}
                className={`min-h-[38px] rounded-xl border px-3 py-1 font-extrabold ${
                  inviteTab === t.id
                    ? 'border-indigo-700 bg-indigo-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {b2bText(lang, t.en, t.hi)} ({buckets[t.id].length})
              </button>
            ))}
          </div>
        </div>

        {activeBucketRows.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-500">
            {b2bText(lang, `No ${inviteTab.toLowerCase()} invitations.`, 'इस श्रेणी में कोई आमंत्रण नहीं है।')}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {activeBucketRows.map((inv) => (
              <div key={inv.inviteCode} data-testid={`b2b-invite-cat-row-${inv.inviteCode}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                <div>
                  <p className="font-extrabold text-slate-900">
                    {inv.initiatorBusinessName} → {inv.responderBusinessName || inv.targetEmailHint || b2bText(lang, 'Awaiting Partner', 'पार्टनर प्रतीक्षारत')}
                  </p>
                  <p className="font-mono text-[10px] text-slate-600">
                    {inv.inviteCode} • {inv.status} • {b2bText(lang, 'Expires', 'वैधता')}: {inv.expiresAtIso}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-900">
                  {inviteTab}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-testid="b2b-kyc-repository-card" className="rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm space-y-3">
        <div>
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <FolderArchive className="h-4 w-4 text-cyan-700" />
            <span>{b2bText(lang, `Digital Commercial KYC Repository (${kycRepoDocs.length})`, `डिजिटल KYC दस्तावेज़ संग्रह (${kycRepoDocs.length})`)}</span>
          </h4>
          <p className="text-[11px] text-slate-500">
            {b2bText(
              lang,
              'Extremely compressed commercial registration documents — open preview in a new browser tab/window so you can enter billing or credit details side-by-side.',
              'कम साइज वाले व्यापारिक KYC दस्तावेज़ — नए टैब/विंडो में खोलकर साथ-साथ एंट्री करें या डाउनलोड करें।'
            )}
          </p>
        </div>

        {kycRepoDocs.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-500">
            {b2bText(lang, 'No commercial KYC documents shared yet.', 'अभी कोई व्यापारिक KYC दस्तावेज़ साझा नहीं हुआ है।')}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {kycRepoDocs.map((docRow) => (
              <div key={docRow.id} data-testid={`b2b-kyc-repo-doc-${docRow.id}`} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div>
                  <p className="font-extrabold text-slate-900">{docRow.retailerName} — {docRow.docLabel}</p>
                  <p className="text-[10px] text-slate-600">
                    {docRow.fileName} ({docRow.sizeKb} KB){docRow.gstin ? ` • GSTIN ${docRow.gstin}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <button
                    type="button"
                    data-testid={`b2b-kyc-newtab-${docRow.id}`}
                    onClick={() => {
                      const r = openB2bDocumentInNewTab({
                        title: `${docRow.retailerName} — ${docRow.docLabel}`,
                        fileName: docRow.fileName,
                        mimeType: docRow.mimeType,
                        dataUrl: docRow.dataUrl
                      });
                      if (!r.ok && r.error) onNotify?.(r.error);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 font-extrabold text-indigo-900"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Preview in New Tab', 'नए टैब में देखें')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`b2b-kyc-download-${docRow.id}`}
                    onClick={() => handleDownloadKyc(docRow)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 font-bold text-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Download', 'डाउनलोड')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {role === 'DISTRIBUTOR' && (
        <div data-testid="b2b-retailer-groups-card" className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Users className="h-4 w-4 text-emerald-700" />
              <span>{b2bText(lang, `Retailer Categories & Groups (${groups.length})`, `रिटेलर ग्रुप और श्रेणियाँ (${groups.length})`)}</span>
            </h4>
            <p className="text-[11px] text-slate-500">
              {b2bText(
                lang,
                'Create named groups (e.g. VIP Supermarkets, South Route Kirana) to share targeted Catalogues, Price Lists & Schemes.',
                'नाम वाले रिटेलर ग्रुप बनाएँ (जैसे VIP सुपरमार्केट, साउथ रूट किराना) और उन्हें अलग रेट लिस्ट या कैटलॉग भेजें।'
              )}
            </p>
          </div>

          {groupErr && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-900">{groupErr}</p>
          )}

          <form onSubmit={handleCreateGroup} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                data-testid="b2b-group-name-input"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder={b2bText(lang, 'Group Name (e.g. Gold Key Accounts)', 'ग्रुप का नाम (जैसे गोल्ड रिटेलर)')}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
                required
              />
              <input
                type="text"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                placeholder={b2bText(lang, 'Short note (optional)', 'नोट (वैकल्पिक)')}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3"
              />
              <button
                type="submit"
                data-testid="b2b-group-create-btn"
                className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-emerald-700 px-4 font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>{b2bText(lang, 'Create Group', 'ग्रुप बनाएँ')}</span>
              </button>
            </div>
            {activeConnectedRetailers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeConnectedRetailers.map((c) => {
                  const checked = selectedRetailerIds.includes(c.retailerTenantId);
                  return (
                    <label
                      key={c.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        checked ? 'border-emerald-700 bg-emerald-100 text-emerald-950' : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleMember(c.retailerTenantId)}
                        className="accent-emerald-700"
                      />
                      <span>{c.retailerBusinessName}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </form>

          {groups.length > 0 && (
            <div className="space-y-2">
              {groups.map((grp) => (
                <div key={grp.id} data-testid={`b2b-group-row-${grp.id}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-slate-900">{grp.name} ({grp.retailerTenantIds.length})</p>
                      {grp.description && <p className="text-[10px] text-slate-500">{grp.description}</p>}
                    </div>
                    <button
                      type="button"
                      data-testid={`b2b-group-delete-${grp.id}`}
                      onClick={() => handleDeleteGroup(grp.id)}
                      className="rounded-lg p-2 text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {activeConnectedRetailers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeConnectedRetailers.map((c) => {
                        const inGrp = grp.retailerTenantIds.includes(c.retailerTenantId);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleToggleGroupRetailer(grp.id, c.retailerTenantId)}
                            className={`min-h-[32px] rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${
                              inGrp ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-600'
                            }`}
                          >
                            {inGrp ? '✓ ' : '+ '}{c.retailerBusinessName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
