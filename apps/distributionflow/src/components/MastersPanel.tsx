import React, { useState } from 'react';
import { Upload, Plus, Edit3, Phone, MessageCircle, Search, Trash2, RotateCcw } from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  PrincipalCompany,
  ProductSKU,
  Retailer,
  UserProfile
} from '../types/domain';
import { hasPermission, isOwnerLevelRole } from '../lib/rbac';
import { t } from '../lib/i18n';
import { getChannelLabel } from '../lib/fieldForceEngine';
import { filterRetailersForUser } from '../lib/stakeholderIsolationEngine';
import { formatINR, normalizeIndianPhoneForLinks } from '../lib/indianFormat';
import { BulkImportKind } from './BulkImportModal';
import { VoiceSearchButton } from './VoiceSearchButton';
import { formatUndoRemainingMinutes, UndoDeletionEntry } from '../lib/undoDeletionEngine';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  branches: BranchWarehouse[];
  retailers: Retailer[];
  principals: PrincipalCompany[];
  products: ProductSKU[];
  onOpenBulkImport: (kind: BulkImportKind) => void;
  onAddBranch: () => void;
  onEditBranch: (b: BranchWarehouse) => void;
  onAddRetailer: () => void;
  onEditRetailer: (r: Retailer) => void;
  onAddPrincipal: () => void;
  onEditPrincipal: (pr: PrincipalCompany) => void;
  onAddProduct: () => void;
  onEditProduct: (p: ProductSKU) => void;
  onDeleteRetailer?: (r: Retailer) => void;
  onDeleteProduct?: (p: ProductSKU) => void;
  onDeleteBranch?: (b: BranchWarehouse) => void;
  onDeletePrincipal?: (pr: PrincipalCompany) => void;
  recentDeletions?: UndoDeletionEntry[];
  onUndoDeletion?: (undoId: string) => void;
}

export const MastersPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  branches,
  retailers,
  principals,
  products,
  onOpenBulkImport,
  onAddBranch,
  onEditBranch,
  onAddRetailer,
  onEditRetailer,
  onAddPrincipal,
  onEditPrincipal,
  onAddProduct,
  onEditProduct,
  onDeleteRetailer,
  onDeleteProduct,
  onDeleteBranch,
  onDeletePrincipal,
  recentDeletions = [],
  onUndoDeletion
}) => {
  const [masterSearch, setMasterSearch] = useState('');
  const isOwner = isOwnerLevelRole(user.role);
  const isSalesRep = user.role === 'sales_rep';
  const canViewPrincipals = !isSalesRep && (
    isOwnerLevelRole(user.role) ||
    user.role === 'accountant' ||
    user.role === 'sales_manager' ||
    user.role === 'warehouse_manager'
  );
  const canViewBranches = !isSalesRep;
  const canBulkImport = !isSalesRep && (hasPermission(user, 'manage_retailers') || hasPermission(user, 'manage_products'));

  // Sales Reps see only their assigned territory retailers (zero cross-territory / supplier leaks!)
  const scopedRetailers = filterRetailersForUser(retailers, user, isSalesRep);
  const q = masterSearch.trim().toLowerCase();
  const visibleRetailers = q
    ? scopedRetailers.filter((r) => r.name.toLowerCase().includes(q) || r.phone.toLowerCase().includes(q) || (r.city ?? '').toLowerCase().includes(q))
    : scopedRetailers;
  const visiblePrincipals = q
    ? principals.filter((p) => p.name.toLowerCase().includes(q) || p.gstin.toLowerCase().includes(q) || p.phone.toLowerCase().includes(q))
    : principals;
  const visibleProducts = q
    ? products.filter((p) => p.name.toLowerCase().includes(q) || p.skuCode.toLowerCase().includes(q) || p.hsnCode.toLowerCase().includes(q))
    : products;

  return (
    <div className="space-y-5">
      {/* Unified Party & Item Search with Free Hindi/English Voice Input */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3.5 shadow-sm">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            aria-label="Search parties and items"
            value={masterSearch}
            onChange={(e) => setMasterSearch(e.target.value)}
            placeholder="Search retailers, suppliers, or items (type or speak Hindi/English)..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-xs"
          />
        </div>
        <VoiceSearchButton
          lang={lang}
          testId="masters-voice-search-btn"
          ariaLabel="Voice search parties and items"
          onResult={setMasterSearch}
        />
      </div>

      {recentDeletions.length > 0 && onUndoDeletion && (
        <div
          data-testid="masters-recent-deletions-card"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs space-y-2"
        >
          <p className="font-bold text-amber-950">{t(lang, 'recentlyDeletedTitle')}</p>
          <div className="space-y-1.5">
            {recentDeletions.slice(0, 5).map((entry) => (
              <div
                key={entry.undoId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {entry.label} <span className="text-[10px] font-normal uppercase text-slate-500">({entry.entityKind})</span>
                  </p>
                  <p className="text-[10px] text-amber-800">{formatUndoRemainingMinutes(entry.expiresAtMs)}</p>
                </div>
                <button
                  type="button"
                  data-testid={`masters-undo-${entry.undoId}`}
                  onClick={() => onUndoDeletion(entry.undoId)}
                  className="flex min-h-[38px] items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> {t(lang, 'undoDeleteBtn')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {canBulkImport && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
          <div>
            <p className="font-bold text-indigo-900">Migrating from Tally or Excel?</p>
            <p className="text-indigo-700">Bulk import Retailers, Product SKUs, or Opening FEFO Stock Batches using validated CSV templates.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onOpenBulkImport('retailers')}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
            >
              <Upload className="h-3.5 w-3.5" /> Bulk Import Retailers CSV
            </button>
            <button
              onClick={() => onOpenBulkImport('products')}
              className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
            >
              <Upload className="h-3.5 w-3.5" /> Bulk Import SKUs CSV
            </button>
          </div>
        </div>
      )}

      <div className={`grid gap-6 ${canViewBranches ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
        {canViewBranches && (
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{t(lang, 'mastersBranches')} ({branches.length})</h2>
              {hasPermission(user, 'manage_branches') && (
                <button
                  onClick={onAddBranch}
                  className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Branch
                </button>
              )}
            </div>
            {branches.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm">
                <div>
                  <p className="font-medium">{b.name} ({b.code})</p>
                  <p className="text-xs text-slate-500">{b.city} • State {b.stateCode} {b.gstin ? `• ${b.gstin}` : ''}</p>
                </div>
                <div className="flex items-center gap-1">
                  {hasPermission(user, 'manage_branches') && (
                    <button onClick={() => onEditBranch(b)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit Branch">
                      <Edit3 className="h-4 w-4" />
                    </button>
                  )}
                  {isOwner && onDeleteBranch && branches.length > 1 && (
                    <button
                      type="button"
                      data-testid={`delete-branch-${b.id}`}
                      onClick={() => onDeleteBranch(b)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete Branch (10-min Undo)"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">
              {isSalesRep ? `My Territory Retailers (${visibleRetailers.length})` : `Retailers & Credit (${visibleRetailers.length})`}
            </h2>
            {hasPermission(user, 'manage_retailers') && (
              <button
                onClick={onAddRetailer}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Retailer
              </button>
            )}
          </div>
          {visibleRetailers.length === 0 ? (
            <p className="text-xs text-slate-500">No retailers found in your scope.</p>
          ) : (
            visibleRetailers.map((r) => {
              const waPhone = normalizeIndianPhoneForLinks(r.phone);
              return (
                <div key={r.id} className="rounded-xl border border-slate-100 p-3 text-sm space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900">{r.name}</p>
                      <p className="text-xs text-slate-500">{r.territory} • {r.city} (State {r.stateCode}) • {r.phone}</p>
                      {(r.outletClass || r.channel || r.lastVisitDate || r.lastOrderDate) && (
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                          {r.outletClass && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-bold text-indigo-800">
                              Class {r.outletClass}
                            </span>
                          )}
                          {r.channel && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              {getChannelLabel(r.channel, lang)}
                            </span>
                          )}
                          {r.lastVisitDate && <span>Visit: {r.lastVisitDate}</span>}
                          {r.lastOrderDate && <span>• Order: {r.lastOrderDate}</span>}
                        </p>
                      )}
                      {!isSalesRep && (
                        <p className="text-xs font-medium text-slate-700">
                          Due: {formatINR(r.outstandingBalance)} / Limit: {formatINR(r.creditLimit)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <a href={`tel:+${waPhone}`} className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200" title="Call Retailer">
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                      <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100" title="WhatsApp Retailer">
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                      {hasPermission(user, 'manage_retailers') && (
                        <button onClick={() => onEditRetailer(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit Retailer">
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {isOwner && onDeleteRetailer && (
                        <button
                          type="button"
                          data-testid={`delete-retailer-${r.id}`}
                          onClick={() => onDeleteRetailer(r)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete Retailer (10-min Undo)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Principal Suppliers STRICTLY hidden from Sales Reps */}
      {canViewPrincipals && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">{t(lang, 'mastersPrincipals')} ({principals.length})</h2>
            {hasPermission(user, 'manage_principals') && (
              <button
                onClick={onAddPrincipal}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Principal
              </button>
            )}
          </div>
          {principals.length === 0 ? (
            <p className="text-xs text-slate-500">No principal suppliers added yet.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {visiblePrincipals.map((pr) => (
                <div key={pr.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{pr.name}</p>
                    <p className="text-slate-500">
                      GSTIN: <span className="font-mono">{pr.gstin}</span> • {pr.contactName} ({pr.phone}) • {pr.paymentTermsDays}d Terms
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {hasPermission(user, 'manage_principals') && (
                      <button onClick={() => onEditPrincipal(pr)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit Principal">
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                    {isOwner && onDeletePrincipal && (
                      <button
                        type="button"
                        data-testid={`delete-principal-${pr.id}`}
                        onClick={() => onDeletePrincipal(pr)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete Principal (10-min Undo)"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Product SKU Master */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{t(lang, 'mastersProducts')} ({products.length})</h2>
          {hasPermission(user, 'manage_products') && (
            <button
              onClick={onAddProduct}
              className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add SKU
            </button>
          )}
        </div>
        {products.length === 0 ? (
          <p className="text-xs text-slate-500">No product SKUs added yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{p.name}</p>
                  <p className="text-slate-500">
                    {p.skuCode} • HSN {p.hsnCode} • {p.gstRate}% GST • Sell: {formatINR(p.sellingPrice)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {hasPermission(user, 'manage_products') && (
                    <button onClick={() => onEditProduct(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit SKU">
                      <Edit3 className="h-4 w-4" />
                    </button>
                  )}
                  {isOwner && onDeleteProduct && (
                    <button
                      type="button"
                      data-testid={`delete-product-${p.id}`}
                      onClick={() => onDeleteProduct(p)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete SKU (10-min Undo)"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
