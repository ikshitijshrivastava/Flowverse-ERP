import React, { useMemo, useState } from 'react';

interface Props<T> {
  items: readonly T[];
  itemHeightPx: number;
  containerHeightPx: number;
  overscan?: number;
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  className?: string;
  testId?: string;
}

export function VirtualList<T>({
  items,
  itemHeightPx,
  containerHeightPx,
  overscan = 5,
  getKey,
  renderItem,
  className = '',
  testId
}: Props<T>): React.ReactElement {
  const [scrollTop, setScrollTop] = useState(0);
  const safeRowHeight = Math.max(24, itemHeightPx);
  const totalHeight = items.length * safeRowHeight;

  const { startIndex, endIndex } = useMemo(() => {
    const visibleCount = Math.ceil(containerHeightPx / safeRowHeight);
    const start = Math.max(0, Math.floor(scrollTop / safeRowHeight) - overscan);
    const end = Math.min(items.length, start + visibleCount + overscan * 2);
    return { startIndex: start, endIndex: end };
  }, [scrollTop, containerHeightPx, safeRowHeight, overscan, items.length]);

  const slice = items.slice(startIndex, endIndex);

  return (
    <div
      data-testid={testId}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      style={{ height: `${containerHeightPx}px`, overflowY: 'auto', position: 'relative' }}
      className={className}
    >
      <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
        {slice.map((item, offset) => {
          const idx = startIndex + offset;
          return (
            <div
              key={getKey(item, idx)}
              style={{
                position: 'absolute',
                top: `${idx * safeRowHeight}px`,
                left: 0,
                right: 0,
                height: `${safeRowHeight}px`
              }}
            >
              {renderItem(item, idx)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
