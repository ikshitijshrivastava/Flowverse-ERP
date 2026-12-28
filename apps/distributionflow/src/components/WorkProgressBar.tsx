import React from 'react';

interface Props {
  percent: number;
  label: string;
  visible?: boolean;
}

export const WorkProgressBar: React.FC<Props> = ({ percent, label, visible = true }) => {
  if (!visible) return null;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      data-testid="work-progress-bar"
      className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs space-y-1.5"
    >
      <div className="flex items-center justify-between font-bold text-indigo-950">
        <span>{label}</span>
        <span>{clamped}%</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-200">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all duration-150"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
