import React, { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

interface Position {
  x: number;
  y: number;
}

interface Props {
  storageId: string;
  defaultCorner: 'bottom-left' | 'bottom-right';
  defaultBottomOffsetPx?: number;
  defaultSideOffsetPx?: number;
  testId?: string;
  className?: string;
  children: React.ReactNode;
}

const STORAGE_PREFIX = 'distflow_floating_pos_v94_';
const DRAG_THRESHOLD_PX = 6;

function clampPosition(pos: Position, elWidth: number, elHeight: number): Position {
  if (typeof window === 'undefined') return pos;
  const pad = 8;
  const maxX = Math.max(pad, window.innerWidth - Math.max(elWidth, 48) - pad);
  const maxY = Math.max(pad, window.innerHeight - Math.max(elHeight, 44) - pad);
  return {
    x: Math.min(Math.max(pad, Math.round(pos.x)), maxX),
    y: Math.min(Math.max(pad, Math.round(pos.y)), maxY)
  };
}

function loadSavedPosition(storageId: string): Position | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${storageId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Position>;
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function savePosition(storageId: string, pos: Position): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${storageId}`, JSON.stringify(pos));
  } catch {
    // ignore storage errors
  }
}

export const DraggableFloatingButton: React.FC<Props> = ({
  storageId,
  defaultCorner,
  defaultBottomOffsetPx = 76,
  defaultSideOffsetPx = 12,
  testId,
  className = '',
  children
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<Position | null>(() => loadSavedPosition(storageId));
  const [dragging, setDragging] = useState(false);

  const dragMetaRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    width: 120,
    height: 44
  });

  // Clamp saved position on mount & viewport resize/orientation changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setPos((prev) => {
        if (!prev) return prev;
        const rect = hostRef.current?.getBoundingClientRect();
        return clampPosition(prev, rect?.width ?? 120, rect?.height ?? 44);
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = hostRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragMetaRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;
    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;
    if (!meta.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      meta.moved = true;
      setDragging(true);
      try {
        hostRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture issues
      }
    }
    if (meta.moved) {
      e.preventDefault();
      const next = clampPosition(
        { x: meta.originX + dx, y: meta.originY + dy },
        meta.width,
        meta.height
      );
      setPos(next);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;
    meta.active = false;
    if (meta.moved) {
      setDragging(false);
      const dx = e.clientX - meta.startClientX;
      const dy = e.clientY - meta.startClientY;
      const finalPos = clampPosition(
        { x: meta.originX + dx, y: meta.originY + dy },
        meta.width,
        meta.height
      );
      setPos(finalPos);
      savePosition(storageId, finalPos);
      try {
        hostRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMetaRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragMetaRef.current.moved = false;
    }
  };

  const usesSafeBottomCss = className.includes('fab-safe-bottom');
  const style: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, touchAction: 'none' }
    : defaultCorner === 'bottom-right'
      ? {
          right: `${defaultSideOffsetPx}px`,
          ...(usesSafeBottomCss ? {} : { bottom: `${defaultBottomOffsetPx}px` }),
          touchAction: 'none'
        }
      : {
          left: `${defaultSideOffsetPx}px`,
          ...(usesSafeBottomCss ? {} : { bottom: `${defaultBottomOffsetPx}px` }),
          touchAction: 'none'
        };

  return (
    <div
      ref={hostRef}
      data-testid={testId}
      data-draggable-floating="true"
      data-dragging={dragging ? 'true' : 'false'}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClickCapture={handleClickCapture}
      className={`fixed z-30 flex items-center select-none print:hidden ${dragging ? 'cursor-grabbing opacity-95 scale-[1.03]' : 'cursor-grab'} ${className}`}
    >
      <span
        aria-hidden="true"
        title="Drag to move anywhere on screen"
        className="mr-0.5 flex h-6 w-4 items-center justify-center rounded-l-lg text-slate-400/90"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </span>
      {children}
    </div>
  );
};
