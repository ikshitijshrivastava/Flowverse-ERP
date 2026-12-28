import React from 'react';
import { Inbox } from 'lucide-react';

interface Props {
  testId?: string;
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyStateCard: React.FC<Props> = ({
  testId = 'empty-state-card',
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction
}) => {
  return (
    <div
      data-testid={testId}
      className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center space-y-3"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
        <Icon className="h-6 w-6" />
      </div>
      <div className="max-w-md space-y-1">
        <p className="text-sm font-extrabold text-slate-900">{title}</p>
        <p className="text-xs leading-relaxed text-slate-600">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          data-testid={`${testId}-action`}
          onClick={onAction}
          className="min-h-[48px] rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
