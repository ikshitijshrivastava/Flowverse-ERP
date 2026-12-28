import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  HardDriveDownload,
  RotateCcw
} from 'lucide-react';
import type { AppLanguage } from '../types/domain';
import {
  evaluatePilotBackupReminder,
  loadPilotChecklistDoneMap,
  markPilotBackupCompleted,
  PILOT_ROLLBACK_PLAN,
  pText,
  THREE_SHOP_PILOT_CHECKLIST,
  togglePilotChecklistItem
} from '../lib/pilotTelemetryEngine';

interface Props {
  lang: AppLanguage;
  defaultAudience?: 'SHOPKEEPER' | 'VENDOR';
  onOpenBackup?: () => void;
}

export const PilotChecklistAndBackupPanel: React.FC<Props> = ({
  lang,
  defaultAudience = 'SHOPKEEPER',
  onOpenBackup
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [audience, setAudience] = useState<'SHOPKEEPER' | 'VENDOR'>(defaultAudience);
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>(() => loadPilotChecklistDoneMap());
  const [backupReminder, setBackupReminder] = useState(() => evaluatePilotBackupReminder());

  const handleToggle = (key: string) => {
    setDoneMap(togglePilotChecklistItem(key));
  };

  const handleMarkBackupDone = () => {
    markPilotBackupCompleted();
    setBackupReminder(evaluatePilotBackupReminder());
  };

  return (
    <div data-testid="pilot-checklist-panel" className="space-y-4 text-xs">
      {/* Daily Backup Reminder Card */}
      <div
        data-testid="pilot-backup-reminder-card"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 p-4 ${
          backupReminder.dueNow
            ? 'border-amber-300 bg-amber-50 text-amber-950'
            : 'border-emerald-300 bg-emerald-50 text-emerald-950'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <HardDriveDownload className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-extrabold">
              {pText(lang, 'Daily Pilot Backup Reminder', 'दैनिक पायलट बैकअप रिमाइंडर')}
            </p>
            <p className="text-[11px] font-semibold">
              {isHi ? backupReminder.messageHinglish : backupReminder.messageEn}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenBackup && (
            <button
              type="button"
              onClick={onOpenBackup}
              className="min-h-[44px] rounded-xl bg-slate-900 px-3.5 py-2 font-extrabold text-white"
            >
              {pText(lang, 'Open Backup', 'बैकअप खोलें')}
            </button>
          )}
          <button
            type="button"
            data-testid="pilot-mark-backup-done-btn"
            onClick={handleMarkBackupDone}
            className="min-h-[44px] rounded-xl border border-emerald-400 bg-white px-3.5 py-2 font-extrabold text-emerald-900"
          >
            {pText(lang, 'Mark Today Done', 'आज का बैकअप हो गया')}
          </button>
        </div>
      </div>

      {/* Day-by-Day Pilot Checklist (Shopkeeper vs Vendor) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <ClipboardList className="h-5 w-5 text-indigo-700" />
            <span>{pText(lang, '3-Shop Pilot Day-by-Day Checklist', '3-दुकान पायलट दिन-वार चेकलिस्ट')}</span>
          </h3>
          <div className="flex gap-1.5">
            <button
              type="button"
              data-testid="pilot-audience-shopkeeper-btn"
              onClick={() => setAudience('SHOPKEEPER')}
              className={`min-h-[44px] rounded-xl px-3.5 py-1.5 font-extrabold ${
                audience === 'SHOPKEEPER'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {pText(lang, 'For Shopkeeper', 'दुकानदार के लिए')}
            </button>
            <button
              type="button"
              data-testid="pilot-audience-vendor-btn"
              onClick={() => setAudience('VENDOR')}
              className={`min-h-[44px] rounded-xl px-3.5 py-1.5 font-extrabold ${
                audience === 'VENDOR'
                  ? 'bg-indigo-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {pText(lang, 'For Me (Vendor)', 'मेरे लिए (Vendor)')}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {THREE_SHOP_PILOT_CHECKLIST.map((dayItem) => {
            const tasks =
              audience === 'SHOPKEEPER'
                ? isHi ? dayItem.shopkeeperTasksHinglish : dayItem.shopkeeperTasksEn
                : isHi ? dayItem.vendorTasksHinglish : dayItem.vendorTasksEn;
            return (
              <div
                key={dayItem.day}
                data-testid={`pilot-day-card-${dayItem.day}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
              >
                <p className="font-extrabold text-slate-900">
                  {isHi ? dayItem.titleHinglish : dayItem.titleEn}
                </p>
                <div className="space-y-1.5">
                  {tasks.map((task, idx) => {
                    const key = `${audience}_d${dayItem.day}_${idx}`;
                    const checked = Boolean(doneMap[key]);
                    return (
                      <label
                        key={key}
                        className="flex min-h-[40px] cursor-pointer items-start gap-2 rounded-lg bg-white px-2.5 py-2 border border-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggle(key)}
                          className="mt-0.5"
                        />
                        <span className={checked ? 'line-through text-slate-400 font-medium' : 'font-semibold text-slate-800'}>
                          {task}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clear 4-Step Rollback Plan */}
      <div data-testid="pilot-rollback-plan-card" className="rounded-2xl border-2 border-rose-200 bg-white p-4 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-rose-950">
          <RotateCcw className="h-5 w-5 text-rose-700" />
          <span>{pText(lang, 'Safe Rollback Plan (Zero Data Loss)', 'सुरक्षित रोलबैक योजना (बिना डेटा खोए)')}</span>
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PILOT_ROLLBACK_PLAN.map((rb) => (
            <div key={rb.step} className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 space-y-1">
              <p className="flex items-center gap-1.5 font-extrabold text-rose-950">
                {rb.step === 1 ? <AlertTriangle className="h-4 w-4 text-amber-700" /> : <CheckCircle2 className="h-4 w-4 text-rose-700" />}
                <span>{rb.step}. {isHi ? rb.titleHinglish : rb.titleEn}</span>
              </p>
              <p className="text-[11px] font-medium text-slate-700">
                {isHi ? rb.detailHinglish : rb.detailEn}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
