import React, { useEffect, useState } from 'react';

interface TapRipple {
  id: number;
  x: number;
  y: number;
}

interface Props {
  active: boolean;
}

export const RecordingModeOverlay: React.FC<Props> = ({ active }) => {
  const [taps, setTaps] = useState<TapRipple[]>([]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    if (!active) {
      delete document.documentElement.dataset.recordingMode;
      return;
    }

    document.documentElement.dataset.recordingMode = '1';

    // Suppress Chrome / Android PWA install prompts during demo recordings
    const suppressInstallPrompt = (ev: Event) => {
      ev.preventDefault();
    };
    window.addEventListener('beforeinstallprompt', suppressInstallPrompt);

    let seq = 0;
    const timers: number[] = [];

    const recordTap = (x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      seq += 1;
      const id = seq;
      setTaps((prev) => [...prev.slice(-4), { id, x, y }]);
      const timer = window.setTimeout(() => {
        setTaps((prev) => prev.filter((item) => item.id !== id));
      }, 740);
      timers.push(timer);
    };

    const handlePointerDown = (ev: PointerEvent) => {
      recordTap(ev.clientX, ev.clientY);
    };
    const handleClick = (ev: MouseEvent) => {
      // Fallback for synthetic .click() in automated Playwright / unit tests where pointerdown isn't emitted
      if (ev.detail === 0 || (ev.clientX === 0 && ev.clientY === 0)) {
        const target = ev.target instanceof HTMLElement ? ev.target : null;
        if (target && typeof target.getBoundingClientRect === 'function') {
          const rect = target.getBoundingClientRect();
          recordTap(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return;
        }
      }
      if (typeof window.PointerEvent === 'undefined') {
        recordTap(ev.clientX, ev.clientY);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('click', handleClick, true);

    return () => {
      delete document.documentElement.dataset.recordingMode;
      window.removeEventListener('beforeinstallprompt', suppressInstallPrompt);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('click', handleClick, true);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [active]);

  if (!active || taps.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="recording-tap-overlay"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden print:hidden"
    >
      {taps.map((tap) => (
        <span
          key={tap.id}
          data-testid="recording-tap-indicator"
          style={{ left: `${tap.x}px`, top: `${tap.y}px` }}
          className="recording-tap-circle fixed block h-16 w-16 rounded-full border-[3px] border-indigo-500/50 bg-indigo-500/15 shadow-sm"
        />
      ))}
    </div>
  );
};
