import React from 'react';
import {
  BookmarkPlus,
  Camera,
  Lock,
  PauseCircle,
  Percent,
  RotateCcw,
  Scale,
  Sparkles,
  User
} from 'lucide-react';
import type { AppLanguage, ProductSKU, RetailShopConfig } from '../../types/domain';
import type { RetailLocalState } from '../../lib/retailOfflineStore';
import type { RetailCartInputLine } from '../../lib/retailFlowEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { compressImageFileForTile, saveRetailTilePhoto, type StoredTilePhoto } from '../../lib/retailItemPhotoStore';
import { toFriendlyOneSentenceError } from '../../lib/friendlyErrorEngine';

interface MoreDrawerProps {
  counterMoreOpen: boolean;
  setCounterMoreOpen: (v: boolean) => void;
  effectiveLang: AppLanguage;
  setSubView: (v: 'POS' | 'BILLS' | 'MISSED' | 'TILLS') => void;
  setShowDiscountTierFields: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCustomerFields: React.Dispatch<React.SetStateAction<boolean>>;
  cart: RetailCartInputLine[];
  handleHoldBill: () => void;
  setShowHeldListSection: (v: boolean) => void;
  localState: RetailLocalState;
  onOpenOffers?: () => void;
  onNotify: (msg: string) => void;
  photoEditMode: boolean;
  setPhotoEditMode: React.Dispatch<React.SetStateAction<boolean>>;
}

export const RetailPosMoreDrawer: React.FC<MoreDrawerProps> = ({
  counterMoreOpen,
  setCounterMoreOpen,
  effectiveLang,
  setSubView,
  setShowDiscountTierFields,
  setShowCustomerFields,
  cart,
  handleHoldBill,
  setShowHeldListSection,
  localState,
  onOpenOffers,
  onNotify,
  photoEditMode,
  setPhotoEditMode
}) => (
  <>
      {counterMoreOpen && (
        <div
          data-testid="retail-counter-more-drawer"
          className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 p-3 text-xs sm:grid-cols-4"
        >
          <button
            type="button"
            data-testid="retail-more-discount-btn"
            onClick={() => { setSubView('POS'); setShowDiscountTierFields((v) => !v); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-indigo-50"
          >
            <Percent className="h-4 w-4 text-indigo-700 shrink-0" />
            <span>{rText(effectiveLang, 'Discount / Rate', 'छूट / रेट टियर')}</span>
          </button>

          <button
            type="button"
            data-testid="retail-more-customer-btn"
            onClick={() => { setSubView('POS'); setShowCustomerFields((v) => !v); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-indigo-50"
          >
            <User className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{rText(effectiveLang, 'Customer', 'ग्राहक जोड़ें')}</span>
          </button>

          <button
            type="button"
            data-testid="retail-more-hold-btn"
            onClick={() => {
              setSubView('POS');
              if (cart.length > 0) handleHoldBill();
              setShowHeldListSection(true);
              setCounterMoreOpen(false);
            }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-amber-50"
          >
            <PauseCircle className="h-4 w-4 text-amber-700 shrink-0" />
            <span>{rText(effectiveLang, `Hold (${localState.heldBills.length})`, `Hold / रुके बिल (${localState.heldBills.length})`)}</span>
          </button>

          <button
            type="button"
            data-testid="retail-more-offers-btn"
            onClick={() => {
              setCounterMoreOpen(false);
              if (onOpenOffers) onOpenOffers();
              else onNotify(rText(effectiveLang, 'Open Offers & Loyalty from top bar.', 'ऊपर से ऑफ़र व लॉयल्टी खोलें।'));
            }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-emerald-50"
          >
            <Sparkles className="h-4 w-4 text-purple-700 shrink-0" />
            <span>{rText(effectiveLang, 'Offers', 'ऑफ़र व कॉम्बो')}</span>
          </button>

          <button
            type="button"
            data-testid="retail-more-returns-btn"
            onClick={() => { setSubView('BILLS'); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-amber-50"
          >
            <RotateCcw className="h-4 w-4 text-rose-700 shrink-0" />
            <span>{rText(effectiveLang, `Returns (${localState.bills.length})`, `वापसी / बिल्स (${localState.bills.length})`)}</span>
          </button>

          <button
            type="button"
            data-testid="retail-more-photos-btn"
            onClick={() => { setSubView('POS'); setPhotoEditMode((v) => !v); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-sky-50"
          >
            <Camera className="h-4 w-4 text-sky-700 shrink-0" />
            <span>{rText(effectiveLang, photoEditMode ? 'Done Tile Photos' : 'Add Tile Photos', photoEditMode ? 'फोटो सेव हो गई' : 'आइटम फोटो जोड़ें')}</span>
          </button>

          <button
            type="button"
            data-testid="retail-subview-MISSED"
            onClick={() => { setSubView('MISSED'); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-slate-50"
          >
            <BookmarkPlus className="h-4 w-4 text-slate-700 shrink-0" />
            <span>{rText(effectiveLang, `Not Available (${localState.missedSales.length})`, `न मिला (${localState.missedSales.length})`)}</span>
          </button>

          <button
            type="button"
            data-testid="retail-subview-TILLS"
            onClick={() => { setSubView('TILLS'); setCounterMoreOpen(false); }}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-900 hover:bg-slate-50"
          >
            <Lock className="h-4 w-4 text-slate-700 shrink-0" />
            <span>{rText(effectiveLang, 'Tills & Shifts', 'Tills व Shifts')}</span>
          </button>
        </div>
      )}
  </>
);

interface PictureTilesProps {
  config: RetailShopConfig;
  scanQuery: string;
  effectiveLang: AppLanguage;
  quickKeys: ProductSKU[];
  tilePhotos: Record<string, StoredTilePhoto>;
  setTilePhotos: (p: Record<string, StoredTilePhoto>) => void;
  photoEditMode: boolean;
  setPhotoEditMode: (v: boolean) => void;
  handleTapSku: (sku: ProductSKU) => void;
  tenantId: string;
  onNotify: (msg: string) => void;
}

export const RetailPosPictureTiles: React.FC<PictureTilesProps> = ({
  config,
  scanQuery,
  effectiveLang,
  quickKeys,
  tilePhotos,
  setTilePhotos,
  photoEditMode,
  setPhotoEditMode,
  handleTapSku,
  tenantId,
  onNotify
}) => {
  const user = { tenantId };
  return (
    <>
              {config.enabledScreens.includes('quick_keys') && !scanQuery.trim() && (
                <div data-testid="retail-quick-keys-grid" className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                      {rText(effectiveLang, `Top ${quickKeys.length} Picture Tiles (1-Tap Add)`, `मुख्य ${quickKeys.length} फोटो टाइल्स (1-टैप जोड़ें)`)}
                    </p>
                    {photoEditMode && (
                      <button
                        type="button"
                        onClick={() => setPhotoEditMode(false)}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[10px] font-extrabold text-white"
                      >
                        {rText(effectiveLang, 'Done Photos', 'फोटो पूर्ण')}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 max-h-[340px] overflow-y-auto pr-0.5">
                    {quickKeys.map((sku) => {
                      const savedPhoto = tilePhotos[sku.id];
                      return (
                        <div key={sku.id} className="relative">
                          <button
                            type="button"
                            data-testid={`retail-quick-key-${sku.id}`}
                            onClick={() => handleTapSku(sku)}
                            className="flex min-h-[76px] w-full flex-col justify-between rounded-xl border-2 border-slate-200 bg-slate-50/80 p-2 text-left hover:border-emerald-500 hover:bg-emerald-50/60 active:scale-[0.98]"
                          >
                            <div className="flex items-start gap-2">
                              {savedPhoto ? (
                                <img
                                  src={savedPhoto.dataUrl}
                                  alt={sku.name}
                                  data-testid={`retail-tile-img-${sku.id}`}
                                  className="h-10 w-10 shrink-0 rounded-lg object-cover border border-slate-200"
                                />
                              ) : (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-xs font-black text-emerald-800">
                                  {sku.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <span className="line-clamp-2 text-xs font-extrabold text-slate-900 leading-tight">{sku.name}</span>
                            </div>
                            <span className="mt-1 flex items-center justify-between text-[11px] font-bold text-emerald-800">
                              <span>{formatINR(sku.sellingPrice > 0 ? Math.min(sku.mrp, sku.sellingPrice) : sku.mrp)}</span>
                              {sku.isLooseItem && <Scale className="h-3.5 w-3.5 text-amber-600" />}
                            </span>
                          </button>
                          {photoEditMode && (
                            <label
                              data-testid={`retail-tile-photo-upload-${sku.id}`}
                              className="absolute right-1 top-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-slate-900/85 text-white shadow"
                              title="Pick camera or gallery photo"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  void compressImageFileForTile(f)
                                    .then((dataUrl) => {
                                      const res = saveRetailTilePhoto(user.tenantId, sku.id, dataUrl);
                                      if (res.ok) {
                                        setTilePhotos(res.photos);
                                        onNotify(rText(effectiveLang, `Saved photo for ${sku.name}.`, `${sku.name} की फोटो सेव हो गई।`));
                                      } else {
                                        onNotify(toFriendlyOneSentenceError(res.error, effectiveLang).text);
                                      }
                                    })
                                    .catch((err) => onNotify(toFriendlyOneSentenceError(err, effectiveLang).text));
                                }}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
    </>
  );
};
