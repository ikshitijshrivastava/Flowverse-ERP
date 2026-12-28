import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Route,
  Target,
  Trash2,
  UserCheck,
  WifiOff
} from 'lucide-react';
import {
  AppLanguage,
  BeatDayOfWeek,
  BeatPlan,
  FieldVisit,
  FosAttendanceRecord,
  NoOrderReason,
  Retailer,
  SalesTarget,
  UserProfile,
  VisitOutcome
} from '../types/domain';
import {
  BEAT_DAYS,
  buildDayEndAttendance,
  buildDayStartAttendance,
  buildLeaveAttendance,
  buildVisitLogRecord,
  calculateMultiKpiTargetProgress,
  filterBeatsForView,
  getBeatDayLabel,
  getChannelLabel,
  getNoOrderReasonLabel,
  getTodayBeatDayOfWeek,
  getVisitOutcomeLabel,
  LEAVE_REASONS,
  NO_ORDER_REASONS,
  pickLabel,
  reorderBeatRetailers,
  VISIT_OUTCOMES
} from '../lib/fieldForceEngine';
import { calculateSalesIncentive } from '../lib/sfaDeliveryEngine';
import { formatINR } from '../lib/indianFormat';
import { generateDocumentId } from '../lib/idGenerator';
import { t } from '../lib/i18n';
import { NumericInput } from './NumericInput';
import { getIstDateIso, getIstMonthIso } from '../lib/istDate';

interface AttendanceProps {
  user: UserProfile;
  lang: AppLanguage;
  isOnline: boolean;
  attendance: FosAttendanceRecord[];
  onSaveAttendance: (record: FosAttendanceRecord) => void;
  onNotify: (msg: string) => void;
}

export const FosAttendanceCard: React.FC<AttendanceProps> = ({
  user,
  lang,
  isOnline,
  attendance,
  onSaveAttendance,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const todayIso = getIstDateIso();
  const myToday = attendance.find((a) => a.salespersonUid === user.uid && a.date === todayIso) ?? null;

  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveReason, setLeaveReason] = useState(pickLabel(lang, LEAVE_REASONS[0]));
  const [skipGps, setSkipGps] = useState(false);

  const handleDayStart = () => {
    const finish = (lat?: number, lng?: number, skipped = false) => {
      const rec = buildDayStartAttendance({
        existing: myToday,
        salespersonUid: user.uid,
        salespersonName: user.displayName,
        date: todayIso,
        gpsSkipped: skipped,
        lat,
        lng,
        isOnline
      });
      onSaveAttendance(rec);
      onNotify(
        isHi
          ? `Day Start दर्ज हुआ (${rec.dayStartTime})${!isOnline ? ' — Offline सेव, बाद में Sync होगा' : ''}`
          : `Day started at ${rec.dayStartTime}${!isOnline ? ' (saved offline — will sync)' : ''}`
      );
    };

    if (!skipGps && typeof navigator !== 'undefined' && typeof navigator.geolocation?.getCurrentPosition === 'function') {
      navigator.geolocation.getCurrentPosition(
        (pos) => finish(pos.coords.latitude, pos.coords.longitude, false),
        () => finish(undefined, undefined, true),
        { timeout: 3500 }
      );
    } else {
      finish(undefined, undefined, true);
    }
  };

  const handleDayEnd = () => {
    const base =
      myToday && myToday.status === 'PRESENT'
        ? myToday
        : buildDayStartAttendance({
            salespersonUid: user.uid,
            salespersonName: user.displayName,
            date: todayIso,
            gpsSkipped: true,
            isOnline
          });
    const rec = buildDayEndAttendance(base, isOnline);
    onSaveAttendance(rec);
    onNotify(
      isHi
        ? `Day End दर्ज हुआ (${rec.dayEndTime})`
        : `Day ended cleanly at ${rec.dayEndTime}.`
    );
  };

  const handleMarkLeave = () => {
    const rec = buildLeaveAttendance({
      salespersonUid: user.uid,
      salespersonName: user.displayName,
      date: todayIso,
      leaveReason,
      isOnline
    });
    onSaveAttendance(rec);
    setShowLeaveForm(false);
    onNotify(isHi ? `छुट्टी (Leave) दर्ज हुई: ${leaveReason || 'आज'}` : `Leave marked for ${todayIso}.`);
  };

  const recentLogs = attendance.slice(0, 6);

  return (
    <div data-testid="fos-attendance-card" className="rounded-2xl bg-white p-4 shadow-sm space-y-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(lang, 'ffAttendanceTitle')}</h2>
            <p className="text-xs text-slate-500">
              {todayIso} • {myToday ? (myToday.status === 'LEAVE' ? (isHi ? 'आज छुट्टी पर (Leave)' : 'On Leave Today') : `${isHi ? 'शुरू' : 'Start'}: ${myToday.dayStartTime ?? '—'}${myToday.dayEndTime ? ` • ${isHi ? 'समाप्त' : 'End'}: ${myToday.dayEndTime}` : ''}`) : (isHi ? 'आज अभी शुरू नहीं किया' : 'Not started yet today')}
            </p>
          </div>
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            data-testid="attendance-skip-gps"
            checked={skipGps}
            onChange={(e) => setSkipGps(e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          {t(lang, 'ffSkipGpsLabel')}
        </label>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          data-testid="fos-day-start-btn"
          onClick={handleDayStart}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99]"
        >
          <Clock className="h-4 w-4" /> {t(lang, 'ffDayStartBtn')}
        </button>
        <button
          type="button"
          data-testid="fos-day-end-btn"
          onClick={handleDayEnd}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 active:scale-[0.99]"
        >
          <CheckCircle2 className="h-4 w-4" /> {t(lang, 'ffDayEndBtn')}
        </button>
        <button
          type="button"
          data-testid="fos-mark-leave-toggle-btn"
          onClick={() => setShowLeaveForm((v) => !v)}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900 hover:bg-amber-100"
        >
          <Calendar className="h-4 w-4" /> {t(lang, 'ffMarkLeaveBtn')}
        </button>
      </div>

      {showLeaveForm && (
        <div data-testid="fos-leave-form" className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
          <p className="text-xs font-bold text-amber-950">
            {isHi ? 'छुट्टी का कारण चुनें (Optional)' : 'Optional Leave Reason'}
          </p>
          <div className="flex flex-wrap gap-2">
            {LEAVE_REASONS.map((lr) => {
              const lbl = pickLabel(lang, lr);
              return (
                <button
                  key={lr.en}
                  type="button"
                  onClick={() => setLeaveReason(lbl)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                    leaveReason === lbl
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-amber-200 bg-white text-amber-950'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            data-testid="fos-leave-reason-input"
            aria-label="Leave Reason"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            placeholder={isHi ? 'अन्य कारण लिखें (Optional)...' : 'Type optional reason...'}
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-base"
          />
          <button
            type="button"
            data-testid="fos-confirm-leave-btn"
            onClick={handleMarkLeave}
            className="min-h-[46px] w-full rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
          >
            {isHi ? 'आज की छुट्टी (Leave) सेव करें' : 'Confirm Leave for Today'}
          </button>
        </div>
      )}

      {recentLogs.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {recentLogs.map((rec) => (
            <div
              key={rec.id}
              data-testid={`attendance-row-${rec.id}`}
              className={`rounded-xl border p-2.5 text-xs ${
                rec.status === 'LEAVE'
                  ? 'border-amber-200 bg-amber-50/50'
                  : 'border-emerald-200 bg-emerald-50/40'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span className="truncate">{rec.salespersonName}</span>
                <span className="shrink-0 text-[11px]">{rec.date}</span>
              </div>
              <p className="mt-0.5 text-slate-700">
                {rec.status === 'LEAVE'
                  ? `${isHi ? 'छुट्टी (Leave)' : 'Leave'}${rec.leaveReason ? ` • ${rec.leaveReason}` : ''}`
                  : `Start: ${rec.dayStartTime ?? '—'}${rec.dayEndTime ? ` → End: ${rec.dayEndTime}` : ` (${isHi ? 'चालू' : 'Active'})`}`}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface BeatRouteProps {
  user: UserProfile;
  lang: AppLanguage;
  beats: BeatPlan[];
  retailers: Retailer[];
  teamMembers: UserProfile[];
  canManageBeats: boolean;
  onSaveBeat: (beat: BeatPlan) => void;
  onDeleteBeat?: (beat: BeatPlan) => void;
  onSelectRetailerForVisit: (retailerId: string, beat?: BeatPlan) => void;
  onNotify: (msg: string) => void;
}

export const BeatRoutePlanCard: React.FC<BeatRouteProps> = ({
  user,
  lang,
  beats,
  retailers,
  teamMembers,
  canManageBeats,
  onSaveBeat,
  onDeleteBeat,
  onSelectRetailerForVisit,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [selectedDay, setSelectedDay] = useState<BeatDayOfWeek | 'ALL'>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const fosCandidates = useMemo(() => {
    const reps = teamMembers.filter(
      (m) => m.active && (m.role === 'sales_rep' || m.role === 'sales_manager' || m.role === 'distributor_owner' || m.role === 'owner_accountant')
    );
    return reps.length > 0 ? reps : [user];
  }, [teamMembers, user]);

  const [beatName, setBeatName] = useState('');
  const [beatDay, setBeatDay] = useState<BeatDayOfWeek>(getTodayBeatDayOfWeek());
  const [assignedFosUid, setAssignedFosUid] = useState(fosCandidates[0]?.uid ?? user.uid);
  const [orderedRetailerIds, setOrderedRetailerIds] = useState<string[]>(
    retailers.slice(0, 3).map((r) => r.id)
  );
  const [addRetailerId, setAddRetailerId] = useState(retailers[0]?.id ?? '');

  const visibleBeats = filterBeatsForView(beats, {
    fosUid: user.uid,
    dayOfWeek: selectedDay,
    onlyAssigned: user.role === 'sales_rep'
  });

  const handleAddStop = () => {
    if (!addRetailerId || orderedRetailerIds.includes(addRetailerId)) return;
    setOrderedRetailerIds((prev) => [...prev, addRetailerId]);
  };

  const handleCreateBeat = (e: React.FormEvent) => {
    e.preventDefault();
    if (beatName.trim().length < 2 || orderedRetailerIds.length === 0) {
      onNotify(isHi ? 'कृपया Beat का नाम और कम से कम 1 customer चुनें।' : 'Enter a Beat name and at least 1 retailer.');
      return;
    }
    const fos = fosCandidates.find((f) => f.uid === assignedFosUid) ?? user;
    const nowIso = new Date().toISOString();
    const beat: BeatPlan = {
      id: generateDocumentId('beat'),
      name: beatName.trim(),
      dayOfWeek: beatDay,
      retailerIds: [...orderedRetailerIds],
      assignedFosUid: fos.uid,
      assignedFosName: fos.displayName,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    onSaveBeat(beat);
    setBeatName('');
    setShowCreateForm(false);
    onNotify(isHi ? `Beat "${beat.name}" सेव हो गया (${beat.retailerIds.length} दुकानें)।` : `Saved Beat "${beat.name}" with ${beat.retailerIds.length} stops.`);
  };

  return (
    <div data-testid="beat-route-plan-card" className="rounded-2xl bg-white p-4 shadow-sm space-y-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Route className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(lang, 'ffBeatsTitle')} ({visibleBeats.length})</h2>
            <p className="text-xs text-slate-500">
              {isHi ? 'दिन के हिसाब से तय दुकानें और visit का क्रम' : 'Weekday routes with ordered retailer stops per FOS'}
            </p>
          </div>
        </div>
        {canManageBeats && (
          <button
            type="button"
            data-testid="toggle-new-beat-btn"
            onClick={() => setShowCreateForm((v) => !v)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> {t(lang, 'ffAddBeatBtn')}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="beat-day-filter-ALL"
          onClick={() => setSelectedDay('ALL')}
          className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
            selectedDay === 'ALL'
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          {isHi ? 'सभी दिन' : 'All Days'}
        </button>
        {BEAT_DAYS.map((d) => (
          <button
            key={d.code}
            type="button"
            data-testid={`beat-day-filter-${d.code}`}
            onClick={() => setSelectedDay(d.code)}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
              selectedDay === d.code
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {d.code}
          </button>
        ))}
      </div>

      {showCreateForm && canManageBeats && (
        <form
          onSubmit={handleCreateBeat}
          data-testid="new-beat-form"
          className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isHi ? 'Beat का नाम *' : 'Beat Name *'}
              </label>
              <input
                type="text"
                required
                data-testid="beat-name-input"
                aria-label="Beat Name"
                value={beatName}
                onChange={(e) => setBeatName(e.target.value)}
                placeholder={isHi ? 'जैसे: HSR Market सोमवार' : 'e.g. HSR Market Monday'}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isHi ? 'सप्ताह का दिन *' : 'Day of Week *'}
              </label>
              <select
                data-testid="beat-day-select"
                aria-label="Beat Day of Week"
                value={beatDay}
                onChange={(e) => setBeatDay(e.target.value as BeatDayOfWeek)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {BEAT_DAYS.map((d) => (
                  <option key={d.code} value={d.code}>{pickLabel(lang, d)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isHi ? 'Assigned FOS *' : 'Assigned FOS *'}
              </label>
              <select
                data-testid="beat-fos-select"
                aria-label="Assigned FOS"
                value={assignedFosUid}
                onChange={(e) => setAssignedFosUid(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {fosCandidates.map((f) => (
                  <option key={f.uid} value={f.uid}>{f.displayName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              {isHi ? 'दुकानों का Visit Order (ऊपर/नीचे क्रम बदलें)' : 'Retailers in Visit Order (Reorder Up/Down)'}
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                value={addRetailerId}
                onChange={(e) => setAddRetailerId(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {retailers.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({r.territory})</option>
                ))}
              </select>
              <button
                type="button"
                data-testid="beat-add-retailer-btn"
                onClick={handleAddStop}
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                + {isHi ? 'जोड़ें' : 'Add Stop'}
              </button>
            </div>
            <div className="space-y-1.5">
              {orderedRetailerIds.map((rid, idx) => {
                const ret = retailers.find((r) => r.id === rid);
                return (
                  <div key={rid} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                    <span className="font-bold text-slate-800">
                      {idx + 1}. {ret?.name ?? rid}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Move stop up"
                        disabled={idx === 0}
                        onClick={() => setOrderedRetailerIds((prev) => reorderBeatRetailers(prev, idx, 'UP'))}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move stop down"
                        disabled={idx === orderedRetailerIds.length - 1}
                        onClick={() => setOrderedRetailerIds((prev) => reorderBeatRetailers(prev, idx, 'DOWN'))}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove stop"
                        onClick={() => setOrderedRetailerIds((prev) => prev.filter((id) => id !== rid))}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            data-testid="save-beat-submit-btn"
            className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {isHi ? 'Beat Plan सेव करें' : 'Save Beat Plan'}
          </button>
        </form>
      )}

      {visibleBeats.length === 0 ? (
        <p className="text-xs text-slate-500">
          {isHi ? 'इस दिन के लिए कोई Beat Plan नहीं है।' : 'No beat plans scheduled for this day.'}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleBeats.map((beat) => (
            <div key={beat.id} data-testid={`beat-card-${beat.id}`} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{beat.name}</p>
                  <p className="text-xs text-slate-600">
                    {getBeatDayLabel(beat.dayOfWeek, lang)} • FOS: <strong>{beat.assignedFosName}</strong> ({beat.retailerIds.length} {isHi ? 'दुकानें' : 'stops'})
                  </p>
                </div>
                {canManageBeats && onDeleteBeat && (
                  <button
                    type="button"
                    aria-label={`Delete beat ${beat.name}`}
                    onClick={() => onDeleteBeat(beat)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                {beat.retailerIds.map((rid, idx) => {
                  const ret = retailers.find((r) => r.id === rid);
                  if (!ret) return null;
                  return (
                    <div key={rid} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                          {idx + 1}. {ret.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {ret.outletClass ? `Class ${ret.outletClass}` : ret.segment}
                          {ret.channel ? ` • ${getChannelLabel(ret.channel, lang)}` : ''}
                          {ret.lastVisitDate ? ` • Last Visit: ${ret.lastVisitDate}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid={`beat-checkin-${beat.id}-${rid}`}
                        onClick={() => onSelectRetailerForVisit(rid, beat)}
                        className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        {isHi ? 'Check-in' : 'Check In'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface VisitLogProps {
  user: UserProfile;
  lang: AppLanguage;
  isOnline: boolean;
  retailers: Retailer[];
  selectedRetailerId: string;
  setSelectedRetailerId: (id: string) => void;
  activeBeat?: BeatPlan | null;
  visits: FieldVisit[];
  offlineVisitsCount: number;
  onLogVisit: (visit: FieldVisit) => void;
  onSyncOfflineVisits: () => void;
  onNotify: (msg: string) => void;
}

export const EnhancedVisitLogCard: React.FC<VisitLogProps> = ({
  user,
  lang,
  isOnline,
  retailers,
  selectedRetailerId,
  setSelectedRetailerId,
  activeBeat,
  visits,
  offlineVisitsCount,
  onLogVisit,
  onSyncOfflineVisits,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [outcome, setOutcome] = useState<VisitOutcome>('ORDER_TAKEN');
  const [noOrderReason, setNoOrderReason] = useState<NoOrderReason>('STOCK_AVAILABLE');
  const [orderAmount, setOrderAmount] = useState<number>(4500);
  const [linesCount, setLinesCount] = useState<number>(4);
  const [collectionAmount, setCollectionAmount] = useState<number>(5000);
  const [complaintNote, setComplaintNote] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [skipGps, setSkipGps] = useState<boolean>(false);

  const activeRetailer = retailers.find((r) => r.id === (selectedRetailerId || retailers[0]?.id));

  const handleSubmitVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRetailer) return;

    const finalize = (lat?: number, lng?: number, gpsWasSkipped = false) => {
      const visit = buildVisitLogRecord({
        retailer: activeRetailer,
        salespersonUid: user.uid,
        salespersonName: user.displayName,
        outcome,
        noOrderReason: outcome === 'NO_ORDER' ? noOrderReason : undefined,
        orderAmount: outcome === 'ORDER_TAKEN' ? orderAmount : undefined,
        linesCount: outcome === 'ORDER_TAKEN' ? linesCount : undefined,
        collectionAmount: outcome === 'PAYMENT_COLLECTED' ? collectionAmount : undefined,
        complaintNote: outcome === 'COMPLAINT' ? complaintNote : undefined,
        notes,
        beatId: activeBeat?.id,
        beatName: activeBeat?.name,
        gpsSkipped: gpsWasSkipped,
        lat,
        lng,
        isOnline
      });
      onLogVisit(visit);
      setComplaintNote('');
      setNotes('');
      onNotify(
        isHi
          ? `${activeRetailer.name} — ${getVisitOutcomeLabel(outcome, lang)} दर्ज हुआ${!isOnline ? ' (Offline सेव, बाद में Sync होगा)' : ''}`
          : `Visit logged for ${activeRetailer.name}: ${getVisitOutcomeLabel(outcome, lang)}${!isOnline ? ' (saved offline)' : ''}`
      );
    };

    if (!skipGps && outcome !== 'NOT_VISITED' && typeof navigator !== 'undefined' && typeof navigator.geolocation?.getCurrentPosition === 'function') {
      navigator.geolocation.getCurrentPosition(
        (pos) => finalize(pos.coords.latitude, pos.coords.longitude, false),
        () => finalize(undefined, undefined, true),
        { timeout: 3500 }
      );
    } else {
      finalize(undefined, undefined, true);
    }
  };

  return (
    <div data-testid="enhanced-visit-log-card" className="rounded-2xl bg-white p-4 shadow-sm space-y-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(lang, 'ffVisitLogTitle')}</h2>
            <p className="text-xs text-slate-500">
              {activeBeat
                ? `Beat: ${activeBeat.name}`
                : isHi
                  ? 'दुकान पर Check-in करें और Outcome चुनें (Offline भी चलता है)'
                  : 'Check in at a shop and record outcome — works offline & auto-syncs'}
            </p>
          </div>
        </div>
        {offlineVisitsCount > 0 && (
          <button
            type="button"
            data-testid="sync-offline-visits-btn"
            onClick={onSyncOfflineVisits}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            <RefreshCw className="h-4 w-4" /> {t(lang, 'ffSyncVisitsBtn')} ({offlineVisitsCount})
          </button>
        )}
      </div>

      <form onSubmit={handleSubmitVisit} className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {isHi ? 'Customer / दुकान चुनें' : 'Select Retailer'}
            </label>
            <select
              data-testid="visit-retailer-select"
              aria-label="Visit Retailer"
              value={selectedRetailerId || retailers[0]?.id || ''}
              onChange={(e) => setSelectedRetailerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-medium"
            >
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.outletClass ? `[Class ${r.outletClass}]` : ''} — {r.territory}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex min-h-[46px] w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                data-testid="visit-skip-gps-checkbox"
                checked={skipGps}
                onChange={(e) => setSkipGps(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              {t(lang, 'ffSkipGpsLabel')}
            </label>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold text-slate-700">
            {isHi ? 'Visit का Outcome चुनें' : 'Select Visit Outcome'}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {VISIT_OUTCOMES.map((o) => {
              const active = outcome === o.code;
              return (
                <button
                  key={o.code}
                  type="button"
                  data-testid={`visit-outcome-${o.code}`}
                  onClick={() => setOutcome(o.code)}
                  className={`min-h-[48px] rounded-xl border-2 px-3 py-2.5 text-xs font-bold transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300'
                  }`}
                >
                  {pickLabel(lang, o)}
                </button>
              );
            })}
          </div>
        </div>

        {outcome === 'ORDER_TAKEN' && (
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-900">
                {isHi ? 'Order रकम (₹)' : 'Order Value (₹)'}
              </label>
              <NumericInput
                min={0}
                value={orderAmount}
                onChange={setOrderAmount}
                className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-900">
                {isHi ? 'कुल Items (Lines)' : 'Items / Lines Count'}
              </label>
              <NumericInput
                min={1}
                value={linesCount}
                onChange={setLinesCount}
                className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base font-bold"
              />
            </div>
          </div>
        )}

        {outcome === 'NO_ORDER' && (
          <div data-testid="visit-no-order-reasons" className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
            <p className="text-xs font-bold text-amber-950">
              {isHi ? 'Order न मिलने का कारण चुनें' : 'Pick No-Order Reason'}
            </p>
            <div className="flex flex-wrap gap-2">
              {NO_ORDER_REASONS.map((r) => (
                <button
                  key={r.code}
                  type="button"
                  data-testid={`no-order-reason-${r.code}`}
                  onClick={() => setNoOrderReason(r.code)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                    noOrderReason === r.code
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-amber-200 bg-white text-amber-950'
                  }`}
                >
                  {pickLabel(lang, r)}
                </button>
              ))}
            </div>
          </div>
        )}

        {outcome === 'PAYMENT_COLLECTED' && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
            <label className="mb-1 block text-xs font-bold text-indigo-900">
              {isHi ? 'वसूली रकम (₹)' : 'Collected Amount (₹)'}
            </label>
            <NumericInput
              min={0}
              value={collectionAmount}
              onChange={setCollectionAmount}
              className="w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-base font-bold"
            />
          </div>
        )}

        {outcome === 'COMPLAINT' && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
            <label className="mb-1 block text-xs font-bold text-rose-900">
              {isHi ? 'ग्राहक की शिकायत लिखें' : 'Complaint Details'}
            </label>
            <input
              type="text"
              data-testid="visit-complaint-input"
              aria-label="Complaint Details"
              value={complaintNote}
              onChange={(e) => setComplaintNote(e.target.value)}
              placeholder={isHi ? 'जैसे: टूटा माल या लेट डिलीवरी...' : 'e.g. Damaged pack or late van...'}
              className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2.5 text-base"
            />
          </div>
        )}

        <input
          type="text"
          data-testid="visit-notes-input"
          aria-label="Visit Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isHi ? 'अतिरिक्त Note (Optional)...' : 'Optional note...'}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
        />

        <button
          type="submit"
          data-testid="save-visit-log-btn"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
        >
          {!isOnline && <WifiOff className="h-4 w-4" />}
          {t(lang, 'ffLogVisitBtn')} {!isOnline ? (isHi ? '(Offline सेव)' : '(Save Offline)') : ''}
        </button>
      </form>

      {visits.length > 0 && (
        <div className="space-y-2 pt-2">
          {visits.slice(0, 8).map((v) => (
            <div key={v.id} data-testid={`visit-log-row-${v.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-900">
                  {v.retailerName}
                  {v.beatName ? <span className="ml-1.5 font-normal text-slate-500">• {v.beatName}</span> : null}
                </p>
                <p className="text-[11px] text-slate-600">
                  {v.date} {v.checkInTime ? `at ${v.checkInTime}` : ''} • {v.gpsSkipped ? (isHi ? 'GPS छोड़ा गया' : 'GPS Skipped') : (isHi ? 'GPS सेव' : 'GPS Logged')}
                  {v.noOrderReason ? ` • ${getNoOrderReasonLabel(v.noOrderReason, lang)}` : ''}
                  {v.orderAmount ? ` • ${formatINR(v.orderAmount)}${v.linesCount ? ` (${v.linesCount} lines)` : ''}` : ''}
                  {v.collectionAmount ? ` • ${formatINR(v.collectionAmount)}` : ''}
                  {v.complaintNote ? ` • ${v.complaintNote}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {v.offlineQueued && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    Offline
                  </span>
                )}
                <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-800">
                  {getVisitOutcomeLabel(v.outcome, lang)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface MultiKpiTargetsProps {
  lang: AppLanguage;
  targets: SalesTarget[];
  teamMembers: UserProfile[];
  canManageTargets: boolean;
  onSaveTarget?: (target: SalesTarget) => void;
  onNotify: (msg: string) => void;
}

export const MonthlyFosTargetsCard: React.FC<MultiKpiTargetsProps> = ({
  lang,
  targets,
  teamMembers,
  canManageTargets,
  onSaveTarget,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const defaultMonth = getIstMonthIso();
  const fosList = teamMembers.filter(
    (m) => m.active && (m.role === 'sales_rep' || m.role === 'sales_manager' || m.role === 'distributor_owner')
  );

  const [month, setMonth] = useState(defaultMonth);
  const [fosUid, setFosUid] = useState(fosList[0]?.uid ?? '');
  const [repName, setRepName] = useState(fosList[0]?.displayName ?? '');
  const [salesTgt, setSalesTgt] = useState(300000);
  const [collTgt, setCollTgt] = useState(250000);
  const [newRetTgt, setNewRetTgt] = useState(8);
  const [lpcTgt, setLpcTgt] = useState(4.5);
  const [incPct, setIncPct] = useState(2);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveTarget) return;
    const chosen = fosList.find((f) => f.uid === fosUid);
    const cleanName = repName.trim() || chosen?.displayName || 'Field Sales Officer';
    const tgt: SalesTarget = {
      id: generateDocumentId('tgt'),
      salespersonUid: chosen?.uid || `fos-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      salespersonName: cleanName,
      month,
      targetAmount: Math.max(1000, salesTgt),
      achievedAmount: 0,
      baseIncentivePercent: Math.max(0.5, incPct),
      collectionTargetAmount: Math.max(0, collTgt),
      collectionAchievedAmount: 0,
      newRetailersTarget: Math.max(0, Math.round(newRetTgt)),
      newRetailersAchieved: 0,
      linesPerCallTarget: Math.max(0, lpcTgt),
      linesPerCallAchieved: 0,
      updatedAt: new Date().toISOString()
    };
    onSaveTarget(tgt);
    onNotify(isHi ? `${cleanName} का ${month} Target सेव हो गया।` : `Saved monthly KPI targets for ${cleanName} (${month}).`);
  };

  return (
    <div data-testid="monthly-fos-targets-card" className="rounded-2xl bg-white p-4 shadow-sm space-y-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Target className="h-5 w-5 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">{t(lang, 'ffTargetsTitle')}</h2>
      </div>

      {canManageTargets && onSaveTarget && (
        <form onSubmit={handleSave} data-testid="fos-target-form" className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'FOS चुनें / नाम' : 'FOS / Salesperson'}</label>
              <input
                type="text"
                required
                data-testid="target-fos-name-input"
                aria-label="FOS Name"
                value={repName}
                onChange={(e) => {
                  setRepName(e.target.value);
                  const matched = fosList.find((f) => f.displayName === e.target.value);
                  if (matched) setFosUid(matched.uid);
                }}
                placeholder={isHi ? 'FOS का नाम *' : 'Salesperson Name *'}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'महीना (Month)' : 'Month'}</label>
              <input
                type="month"
                data-testid="target-month-input"
                aria-label="Target Month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Incentive %' : 'Base Incentive %'}</label>
              <NumericInput min={0.5} max={20} allowDecimal value={incPct} onChange={setIncPct} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Sales Target (₹)' : 'Monthly Sales (₹)'}</label>
              <NumericInput min={1000} value={salesTgt} onChange={setSalesTgt} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Collection Target (₹)' : 'Collection (₹)'}</label>
              <NumericInput min={0} value={collTgt} onChange={setCollTgt} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'नए Retailers' : 'New Retailers'}</label>
              <NumericInput min={0} value={newRetTgt} onChange={setNewRetTgt} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Lines / Call' : 'Lines per Call'}</label>
              <NumericInput min={0} max={50} allowDecimal value={lpcTgt} onChange={setLpcTgt} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
          </div>

          <button
            type="submit"
            data-testid="save-fos-target-btn"
            className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {t(lang, 'ffSaveTargetBtn')}
          </button>
        </form>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {targets.map((tgt) => {
          const inc = calculateSalesIncentive(tgt);
          const kpi = calculateMultiKpiTargetProgress(tgt);
          return (
            <div key={tgt.id} data-testid={`fos-target-card-${tgt.id}`} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>{tgt.salespersonName} ({tgt.month})</span>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-800">
                  {kpi.overallScorePct}% {isHi ? 'स्कोर' : 'Score'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-white p-2 border border-slate-100">
                  <p className="text-[11px] text-slate-500">Sales ({kpi.salesPct}%)</p>
                  <p className="font-bold text-slate-900">{formatINR(tgt.achievedAmount)} / {formatINR(tgt.targetAmount)}</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-slate-100">
                  <p className="text-[11px] text-slate-500">Collection ({kpi.collectionPct}%)</p>
                  <p className="font-bold text-slate-900">{formatINR(tgt.collectionAchievedAmount ?? 0)} / {formatINR(tgt.collectionTargetAmount ?? 0)}</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-slate-100">
                  <p className="text-[11px] text-slate-500">{isHi ? 'नए Retailers' : 'New Retailers'} ({kpi.newRetailersPct}%)</p>
                  <p className="font-bold text-slate-900">{tgt.newRetailersAchieved ?? 0} / {tgt.newRetailersTarget ?? 0}</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-slate-100">
                  <p className="text-[11px] text-slate-500">{isHi ? 'Lines/Call' : 'Lines / Call'} ({kpi.linesPerCallPct}%)</p>
                  <p className="font-bold text-slate-900">{tgt.linesPerCallAchieved ?? 0} / {tgt.linesPerCallTarget ?? 0}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-emerald-700 font-semibold">
                <span>{isHi ? 'Incentive Tier' : 'Incentive'}: {inc.tier}</span>
                <span>{formatINR(inc.incentiveAmount)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
