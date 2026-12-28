import React, { useState } from 'react';
import { ArrowRight, BarChart3 } from 'lucide-react';
import { AppLanguage } from '../../types/domain';
import { formatINR } from '../../lib/indianFormat';
import {
  biText,
  ChartDatum,
  ReportChartSpec,
  SemanticTone
} from '../../lib/reports/reportTypes';

const TONE_HEX: Record<SemanticTone, { light: string; dark: string }> = {
  good: { light: '#059669', dark: '#34d399' },
  watch: { light: '#d97706', dark: '#fbbf24' },
  bad: { light: '#e11d48', dark: '#fb7185' },
  info: { light: '#4f46e5', dark: '#818cf8' },
  neutral: { light: '#64748b', dark: '#94a3b8' }
};

const THEME_PRIMARY: Record<NonNullable<ReportChartSpec['colorTheme']>, { light: string; dark: string }> = {
  INDIGO: { light: '#4f46e5', dark: '#818cf8' },
  EMERALD: { light: '#059669', dark: '#34d399' },
  AMBER: { light: '#d97706', dark: '#fbbf24' },
  SLATE: { light: '#334155', dark: '#94a3b8' },
  HIGH_CONTRAST: { light: '#0f172a', dark: '#f8fafc' }
};

function getToneColor(
  tone: SemanticTone | undefined,
  darkMode: boolean,
  colorTheme?: ReportChartSpec['colorTheme']
): string {
  // Status colours (good=green, watch=amber, bad=red) always remain semantic; neutral/info adopt user's chosen theme!
  if ((!tone || tone === 'info') && colorTheme && THEME_PRIMARY[colorTheme]) {
    const tEntry = THEME_PRIMARY[colorTheme];
    return darkMode ? tEntry.dark : tEntry.light;
  }
  const entry = TONE_HEX[tone ?? 'info'] ?? TONE_HEX.info;
  return darkMode ? entry.dark : entry.light;
}

function formatShortVal(val: number, unit: ReportChartSpec['unit']): string {
  if (unit === 'INR') {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
    return `${sign}₹${Math.round(abs)}`;
  }
  if (unit === 'PCT') return `${val}%`;
  if (unit === 'DAYS') return `${val}d`;
  if (unit === 'HOURS') return `${val}h`;
  return String(val);
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

/**
 * Tiny inline sparkline for Owner Morning Brief KPI cards.
 */
export const MiniSparkline: React.FC<{ values: number[]; darkMode?: boolean }> = ({
  values,
  darkMode = false
}) => {
  if (!values || values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, idx) => {
      const x = 4 + (idx / (values.length - 1)) * 92;
      const y = 24 - ((v - min) / span) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      data-testid="kpi-mini-sparkline"
      viewBox="0 0 100 28"
      className="mt-1.5 h-7 w-full"
      role="img"
      aria-label="Trend sparkline"
    >
      <polyline
        fill="none"
        stroke={darkMode ? '#818cf8' : '#4f46e5'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

interface ChartProps {
  spec: ReportChartSpec;
  lang: AppLanguage;
  darkMode: boolean;
  compact?: boolean;
  activeDrillKey: string | null;
  onSelectDrill: (drillKey: string | null, label?: string) => void;
  emptyStateMessage: string;
  emptyStateActionLabel: string;
  onEmptyAction: () => void;
  svgRef?: React.RefObject<SVGSVGElement>;
}

/**
 * Accessible, zero-dependency SVG chart renderer supporting strictly 5 simple types:
 * 1. bar (simple, grouped, stacked + optional red threshold reference line)
 * 2. horizontal_bar (ideal for 375px phones & long names)
 * 3. line (single or dual series with value labels & tap points)
 * 4. donut (clean ring with center total & side/stacked breakdown — no tiny legend)
 * 5. progress_gauge (horizontal progress bars or semicircular gauge)
 */
export const ReportChartRenderer: React.FC<ChartProps> = ({
  spec,
  lang,
  darkMode,
  compact = false,
  activeDrillKey,
  onSelectDrill,
  emptyStateMessage,
  emptyStateActionLabel,
  onEmptyAction,
  svgRef
}) => {
  const [selectedDatum, setSelectedDatum] = useState<ChartDatum | null>(null);

  const surfaceCls = darkMode
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';
  const mutedText = darkMode ? '#94a3b8' : '#475569';
  const axisStroke = darkMode ? '#334155' : '#e2e8f0';
  const labelFill = darkMode ? '#f1f5f9' : '#0f172a';
  const fontFamily = "'Noto Sans Devanagari', 'Noto Sans', system-ui, sans-serif";

  const showValues = spec.showValues !== false;
  const hasRenderableData =
    spec.data.length > 0 &&
    (spec.data.some((d) => d.value !== 0 || (d.secondaryValue ?? 0) !== 0) ||
      spec.type === 'line');

  const handleTap = (datum: ChartDatum) => {
    const key = datum.drillKey ?? datum.id;
    const isSame = activeDrillKey === key;
    setSelectedDatum(isSame ? null : datum);
    onSelectDrill(isSame ? null : key, datum.label);
  };

  if (!hasRenderableData) {
    return (
      <div
        data-testid={`chart-empty-${spec.id}`}
        className={`rounded-2xl border p-5 text-center space-y-3 ${surfaceCls}`}
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold">{spec.title}</p>
          <p className={`text-xs ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            {emptyStateMessage}
          </p>
        </div>
        <button
          type="button"
          data-testid={`chart-empty-cta-${spec.id}`}
          onClick={onEmptyAction}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <span>{emptyStateActionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  const renderSvgDefs = () => (
    <defs>
      <pattern id={`pat-0-${spec.id}`} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="transparent" />
      </pattern>
      <pattern id={`pat-1-${spec.id}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="2.5" />
      </pattern>
      <pattern id={`pat-2-${spec.id}`} width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1.6" fill="#ffffff" fillOpacity="0.36" />
      </pattern>
      <pattern id={`pat-3-${spec.id}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="2.5" />
      </pattern>
    </defs>
  );

  // ===== 1. PROGRESS BAR / GAUGE =====
  if (spec.type === 'progress_gauge') {
    if (spec.gaugeMode && spec.data[0]) {
      const item = spec.data[0];
      const pct = Math.max(0, Math.min(100, item.maxValue ? (item.value / item.maxValue) * 100 : item.value));
      const radius = 82;
      const circumference = Math.PI * radius;
      const dash = (pct / 100) * circumference;
      const color = getToneColor(item.tone, darkMode, spec.colorTheme);

      return (
        <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-2 ${surfaceCls}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">{spec.title}</h3>
            {item.statusTag && (
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-900">
                {item.statusTag}
              </span>
            )}
          </div>
          <svg
            ref={svgRef}
            data-testid={`chart-svg-${spec.id}`}
            viewBox="0 0 240 140"
            className="mx-auto w-full max-w-[280px]"
            role="img"
            aria-label={spec.title}
          >
            <path
              d="M 38 118 A 82 82 0 0 1 202 118"
              fill="none"
              stroke={axisStroke}
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              d="M 38 118 A 82 82 0 0 1 202 118"
              fill="none"
              stroke={color}
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              className="cursor-pointer"
              onClick={() => handleTap(item)}
            />
            <text x="120" y="96" textAnchor="middle" fill={labelFill} fontSize="26" fontWeight="800" fontFamily={fontFamily}>
              {item.valueLabel ?? `${Math.round(pct)}%`}
            </text>
            <text x="120" y="122" textAnchor="middle" fill={mutedText} fontSize="12" fontWeight="600" fontFamily={fontFamily}>
              {item.label}
            </text>
          </svg>
        </div>
      );
    }

    // Horizontal progress bars (for Targets & Credit Limit Utilisation)
    const rowH = 44;
    const svgH = Math.max(120, spec.data.length * rowH + 16);
    return (
      <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-2 ${surfaceCls}`}>
        <h3 className="text-sm font-bold">{spec.title}</h3>
        <svg
          ref={svgRef}
          data-testid={`chart-svg-${spec.id}`}
          viewBox={`0 0 600 ${svgH}`}
          className="w-full h-auto"
          role="img"
          aria-label={spec.title}
        >
          {renderSvgDefs()}
          {spec.data.map((d, idx) => {
            const y = 10 + idx * rowH;
            const maxV = Math.max(1, d.maxValue ?? 100);
            const pct = Math.max(0, Math.min(100, (d.value / maxV) * 100));
            const barW = Math.max(pct > 0 ? 12 : 0, (pct / 100) * 576);
            const fill = getToneColor(d.tone, darkMode, spec.colorTheme);
            const isSelected = activeDrillKey === (d.drillKey ?? d.id);
            return (
              <g
                key={d.id}
                data-testid={`chart-bar-${spec.id}-${d.id}`}
                onClick={() => handleTap(d)}
                className="cursor-pointer"
              >
                <text x="12" y={y + 13} fill={labelFill} fontSize="13" fontWeight="700" fontFamily={fontFamily}>
                  {truncateLabel(d.label, 32)}
                </text>
                <text x="588" y={y + 13} textAnchor="end" fill={fill} fontSize="12.5" fontWeight="800" fontFamily={fontFamily}>
                  {d.valueLabel ?? formatShortVal(d.value, spec.unit)} {d.statusTag ? `• ${d.statusTag}` : ''}
                </text>
                <rect x="12" y={y + 20} width="576" height="14" rx="7" fill={axisStroke} />
                <rect
                  x="12"
                  y={y + 20}
                  width={barW}
                  height="14"
                  rx="7"
                  fill={fill}
                  stroke={isSelected ? labelFill : 'none'}
                  strokeWidth={isSelected ? 2 : 0}
                />
                {d.tone === 'bad' && (
                  <rect x="12" y={y + 20} width={barW} height="14" rx="7" fill={`url(#pat-1-${spec.id})`} />
                )}
              </g>
            );
          })}
        </svg>
        {selectedDatum && (
          <p data-testid="chart-tap-detail" className={`rounded-xl px-3 py-2 text-xs font-semibold ${darkMode ? 'bg-slate-800 text-indigo-200' : 'bg-indigo-50 text-indigo-900'}`}>
            {selectedDatum.detailText || `${selectedDatum.label}: ${selectedDatum.valueLabel ?? selectedDatum.value}`}
          </p>
        )}
      </div>
    );
  }

  // ===== 2. DONUT CHART =====
  if (spec.type === 'donut') {
    const total = spec.data.reduce((s, d) => s + Math.max(0, d.value), 0);
    const radius = 64;
    const circ = 2 * Math.PI * radius;
    let offset = 0;

    return (
      <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-3 ${surfaceCls}`}>
        <h3 className="text-sm font-bold">{spec.title}</h3>
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <svg
            ref={svgRef}
            data-testid={`chart-svg-${spec.id}`}
            viewBox="0 0 180 180"
            className="h-44 w-44 shrink-0"
            role="img"
            aria-label={spec.title}
          >
            {spec.data.map((d, idx) => {
              const frac = total > 0 ? Math.max(0, d.value) / total : 0;
              const segLen = frac * circ;
              const color = getToneColor(d.tone ?? (idx === 0 ? 'good' : idx === 1 ? 'watch' : idx === 2 ? 'info' : 'bad'), darkMode);
              const curOffset = offset;
              offset += segLen;
              return (
                <circle
                  key={d.id}
                  data-testid={`chart-slice-${spec.id}-${d.id}`}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth={activeDrillKey === (d.drillKey ?? d.id) ? 26 : 22}
                  strokeDasharray={`${segLen} ${circ - segLen}`}
                  strokeDashoffset={-curOffset}
                  transform="rotate(-90 90 90)"
                  className="cursor-pointer transition-all"
                  onClick={() => handleTap(d)}
                />
              );
            })}
            <text x="90" y="86" textAnchor="middle" fill={labelFill} fontSize="20" fontWeight="800" fontFamily={fontFamily}>
              {spec.unit === 'INR' ? formatShortVal(total, 'INR') : total}
            </text>
            <text x="90" y="104" textAnchor="middle" fill={mutedText} fontSize="11" fontWeight="600" fontFamily={fontFamily}>
              {biText(lang, 'Total', 'कुल')}
            </text>
          </svg>

          {/* Accessible big-label breakdown (no tiny unreadable legends!) */}
          <div className="w-full space-y-1.5">
            {spec.data.map((d, idx) => {
              const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
              const color = getToneColor(d.tone ?? (idx === 0 ? 'good' : idx === 1 ? 'watch' : idx === 2 ? 'info' : 'bad'), darkMode);
              const active = activeDrillKey === (d.drillKey ?? d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleTap(d)}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-bold transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                      : darkMode
                        ? 'border-slate-700 bg-slate-800/70 text-slate-100'
                        : 'border-slate-100 bg-slate-50 text-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <span className="truncate">{d.label}</span>
                  </span>
                  <span className="shrink-0">
                    {d.valueLabel ?? (spec.unit === 'INR' ? formatINR(d.value) : d.value)} ({pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ===== 3. HORIZONTAL BAR CHART =====
  if (spec.type === 'horizontal_bar') {
    const maxVal = Math.max(1, ...spec.data.map((d) => Math.max(Math.abs(d.value), Math.abs(d.secondaryValue ?? 0))));
    const rowH = 38;
    const svgH = Math.max(130, spec.data.length * rowH + 20);
    return (
      <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-2 ${surfaceCls}`}>
        <h3 className="text-sm font-bold">{spec.title}</h3>
        <svg
          ref={svgRef}
          data-testid={`chart-svg-${spec.id}`}
          viewBox={`0 0 620 ${svgH}`}
          className="w-full h-auto"
          role="img"
          aria-label={spec.title}
        >
          {renderSvgDefs()}
          {spec.data.map((d, idx) => {
            const y = 12 + idx * rowH;
            const barMaxW = 330;
            const w = Math.max(d.value > 0 ? 8 : 0, (Math.abs(d.value) / maxVal) * barMaxW);
            const fill = getToneColor(d.tone, darkMode, spec.colorTheme);
            const isSelected = activeDrillKey === (d.drillKey ?? d.id);
            return (
              <g
                key={d.id}
                data-testid={`chart-bar-${spec.id}-${d.id}`}
                onClick={() => handleTap(d)}
                className="cursor-pointer"
              >
                <text x="10" y={y + 18} fill={labelFill} fontSize="13" fontWeight="700" fontFamily={fontFamily}>
                  {truncateLabel(d.label, 22)}
                </text>
                <rect x="195" y={y + 4} width={barMaxW} height="22" rx="6" fill={axisStroke} />
                {typeof d.secondaryValue === 'number' && d.secondaryValue > 0 && (
                  <rect
                    x="195"
                    y={y + 4}
                    width={Math.min(barMaxW, (d.secondaryValue / maxVal) * barMaxW)}
                    height="22"
                    rx="6"
                    fill={darkMode ? '#475569' : '#cbd5e1'}
                  />
                )}
                <rect
                  x="195"
                  y={y + 4}
                  width={w}
                  height="22"
                  rx="6"
                  fill={fill}
                  stroke={isSelected ? labelFill : 'none'}
                  strokeWidth={isSelected ? 2 : 0}
                />
                {d.tone === 'bad' && (
                  <rect x="195" y={y + 4} width={w} height="22" rx="6" fill={`url(#pat-1-${spec.id})`} />
                )}
                {showValues && (
                  <text x="534" y={y + 19} fill={labelFill} fontSize="12.5" fontWeight="800" fontFamily={fontFamily}>
                    {d.valueLabel ?? formatShortVal(d.value, spec.unit)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {selectedDatum && (
          <p data-testid="chart-tap-detail" className={`rounded-xl px-3 py-2 text-xs font-semibold ${darkMode ? 'bg-slate-800 text-indigo-200' : 'bg-indigo-50 text-indigo-900'}`}>
            {selectedDatum.detailText || `${selectedDatum.label}: ${selectedDatum.valueLabel ?? selectedDatum.value}`}
          </p>
        )}
      </div>
    );
  }

  // ===== 4. LINE CHART (SINGLE OR DUAL SERIES) =====
  if (spec.type === 'line') {
    const svgW = 620;
    const svgH = compact ? 190 : 230;
    const padL = 56;
    const padR = 24;
    const padT = 26;
    const padB = 38;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const allVals = [
      ...spec.data.map((d) => d.value),
      ...spec.data.map((d) => d.secondaryValue).filter((v): v is number => typeof v === 'number'),
      ...(typeof spec.referenceLineValue === 'number' ? [spec.referenceLineValue] : [])
    ];
    const minV = Math.min(0, ...allVals);
    const maxV = Math.max(1, ...allVals);
    const span = Math.max(1, maxV - minV);

    const xOf = (idx: number) =>
      spec.data.length <= 1 ? padL + plotW / 2 : padL + (idx / (spec.data.length - 1)) * plotW;
    const yOf = (val: number) => padT + plotH - ((val - minV) / span) * plotH;

    const pts1 = spec.data.map((d, i) => `${xOf(i).toFixed(1)},${yOf(d.value).toFixed(1)}`).join(' ');
    const hasSecond = spec.data.some((d) => typeof d.secondaryValue === 'number');
    const pts2 = hasSecond
      ? spec.data.map((d, i) => `${xOf(i).toFixed(1)},${yOf(d.secondaryValue ?? 0).toFixed(1)}`).join(' ')
      : '';

    return (
      <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-2 ${surfaceCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{spec.title}</h3>
          {spec.seriesLabels && (
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-4 rounded bg-indigo-600" /> {spec.seriesLabels[0]}
              </span>
              {hasSecond && (
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-4 rounded border border-dashed border-emerald-600 bg-emerald-500/30" /> {spec.seriesLabels[1]}
                </span>
              )}
            </div>
          )}
        </div>
        <svg
          ref={svgRef}
          data-testid={`chart-svg-${spec.id}`}
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto"
          role="img"
          aria-label={spec.title}
        >
          {/* Baseline */}
          <line x1={padL} y1={yOf(0)} x2={svgW - padR} y2={yOf(0)} stroke={axisStroke} strokeWidth="1.5" />

          {typeof spec.referenceLineValue === 'number' && (
            <g>
              <line
                x1={padL}
                y1={yOf(spec.referenceLineValue)}
                x2={svgW - padR}
                y2={yOf(spec.referenceLineValue)}
                stroke="#e11d48"
                strokeDasharray="6 4"
                strokeWidth="2"
              />
              {spec.referenceLineLabel && (
                <text x={svgW - padR} y={yOf(spec.referenceLineValue) - 5} textAnchor="end" fill="#e11d48" fontSize="11" fontWeight="700" fontFamily={fontFamily}>
                  {spec.referenceLineLabel}
                </text>
              )}
            </g>
          )}

          {hasSecond && (
            <polyline
              fill="none"
              stroke={darkMode ? '#34d399' : '#059669'}
              strokeWidth="2.5"
              strokeDasharray="6 4"
              points={pts2}
            />
          )}

          <polyline
            fill="none"
            stroke={darkMode ? '#818cf8' : '#4f46e5'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={pts1}
          />

          {spec.data.map((d, i) => {
            const cx = xOf(i);
            const cy = yOf(d.value);
            return (
              <g
                key={d.id}
                data-testid={`chart-point-${spec.id}-${d.id}`}
                onClick={() => handleTap(d)}
                className="cursor-pointer"
              >
                <circle cx={cx} cy={cy} r="6.5" fill={getToneColor(d.tone, darkMode, spec.colorTheme)} stroke="#ffffff" strokeWidth="2" />
                {showValues && (
                  <text x={cx} y={Math.max(14, cy - 10)} textAnchor="middle" fill={labelFill} fontSize="11.5" fontWeight="800" fontFamily={fontFamily}>
                    {d.valueLabel ?? formatShortVal(d.value, spec.unit)}
                  </text>
                )}
                <text x={cx} y={svgH - 12} textAnchor="middle" fill={mutedText} fontSize="11.5" fontWeight="700" fontFamily={fontFamily}>
                  {truncateLabel(d.label, 12)}
                </text>
              </g>
            );
          })}
        </svg>
        {selectedDatum && (
          <p data-testid="chart-tap-detail" className={`rounded-xl px-3 py-2 text-xs font-semibold ${darkMode ? 'bg-slate-800 text-indigo-200' : 'bg-indigo-50 text-indigo-900'}`}>
            {selectedDatum.detailText || `${selectedDatum.label}: ${selectedDatum.valueLabel ?? selectedDatum.value}`}
          </p>
        )}
      </div>
    );
  }

  // ===== 5. VERTICAL BAR CHART (SIMPLE, STACKED OR GROUPED + OPTIONAL RED THRESHOLD LINE) =====
  const svgW = 620;
  const svgH = compact ? 200 : 240;
  const padL = 20;
  const padR = 20;
  const padT = 28;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxBarVal = Math.max(
    1,
    spec.referenceLineValue ?? 0,
    ...spec.data.map((d) => {
      if (spec.stacked && d.segments) {
        return d.segments.reduce((s, seg) => s + Math.max(0, seg.value), 0);
      }
      if (spec.grouped && d.segments) {
        return Math.max(d.value, ...d.segments.map((seg) => Math.max(0, seg.value)));
      }
      return Math.max(Math.abs(d.value), Math.abs(d.secondaryValue ?? 0));
    })
  );

  const slotW = plotW / Math.max(1, spec.data.length);
  const yScale = (val: number) => padT + plotH - (Math.max(0, val) / maxBarVal) * plotH;
  const firstSegments = spec.data.find((d) => d.segments && d.segments.length > 0)?.segments;

  return (
    <div data-testid={`chart-container-${spec.id}`} className={`rounded-2xl border p-4 space-y-2 ${surfaceCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{spec.title}</h3>
        {firstSegments && (
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-bold">
            {firstSegments.map((seg) => (
              <span key={seg.key} className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded" style={{ backgroundColor: getToneColor(seg.tone, darkMode, spec.colorTheme) }} />
                {seg.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <svg
        ref={svgRef}
        data-testid={`chart-svg-${spec.id}`}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto"
        role="img"
        aria-label={spec.title}
      >
        {renderSvgDefs()}
        <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={axisStroke} strokeWidth="1.5" />

        {typeof spec.referenceLineValue === 'number' && (
          <g>
            <line
              x1={padL}
              y1={yScale(spec.referenceLineValue)}
              x2={svgW - padR}
              y2={yScale(spec.referenceLineValue)}
              stroke="#e11d48"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            {spec.referenceLineLabel && (
              <text x={svgW - padR} y={yScale(spec.referenceLineValue) - 5} textAnchor="end" fill="#e11d48" fontSize="11.5" fontWeight="800" fontFamily={fontFamily}>
                {spec.referenceLineLabel}
              </text>
            )}
          </g>
        )}

        {spec.data.map((d, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const barW = Math.min(54, Math.max(16, slotW * 0.62));
          const isSelected = activeDrillKey === (d.drillKey ?? d.id);

          if (spec.stacked && d.segments && d.segments.length > 0) {
            let curY = padT + plotH;
            const totalSegVal = d.segments.reduce((s, sg) => s + Math.max(0, sg.value), 0);
            return (
              <g key={d.id} data-testid={`chart-bar-${spec.id}-${d.id}`} onClick={() => handleTap(d)} className="cursor-pointer">
                {d.segments.map((seg, sIdx) => {
                  const h = (Math.max(0, seg.value) / maxBarVal) * plotH;
                  curY -= h;
                  const fill = getToneColor(seg.tone, darkMode, spec.colorTheme);
                  return (
                    <g key={seg.key}>
                      <rect x={cx - barW / 2} y={curY} width={barW} height={Math.max(0, h)} rx="3" fill={fill} />
                      {sIdx > 0 && (
                        <rect x={cx - barW / 2} y={curY} width={barW} height={Math.max(0, h)} rx="3" fill={`url(#pat-${(seg.patternIndex ?? sIdx) % 4}-${spec.id})`} />
                      )}
                    </g>
                  );
                })}
                <text x={cx} y={Math.max(14, yScale(totalSegVal) - 6)} textAnchor="middle" fill={labelFill} fontSize="11.5" fontWeight="800" fontFamily={fontFamily}>
                  {d.valueLabel ?? formatShortVal(totalSegVal, spec.unit)}
                </text>
                <text x={cx} y={svgH - 16} textAnchor="middle" fill={mutedText} fontSize="11.5" fontWeight="700" fontFamily={fontFamily}>
                  {truncateLabel(d.label, 12)}
                </text>
              </g>
            );
          }

          if (spec.grouped && d.segments && d.segments.length > 0) {
            const subW = Math.max(8, (barW - (d.segments.length - 1) * 3) / d.segments.length);
            const startX = cx - barW / 2;
            const maxSeg = Math.max(...d.segments.map((sg) => sg.value));
            return (
              <g key={d.id} data-testid={`chart-bar-${spec.id}-${d.id}`} onClick={() => handleTap(d)} className="cursor-pointer">
                {d.segments.map((seg, sIdx) => {
                  const h = Math.max(seg.value > 0 ? 4 : 0, (Math.max(0, seg.value) / maxBarVal) * plotH);
                  const x = startX + sIdx * (subW + 3);
                  const y = padT + plotH - h;
                  return (
                    <g key={seg.key}>
                      <rect x={x} y={y} width={subW} height={h} rx="4" fill={getToneColor(seg.tone, darkMode, spec.colorTheme)} />
                      {sIdx > 0 && <rect x={x} y={y} width={subW} height={h} rx="4" fill={`url(#pat-${sIdx % 4}-${spec.id})`} />}
                    </g>
                  );
                })}
                <text x={cx} y={Math.max(14, yScale(maxSeg) - 6)} textAnchor="middle" fill={labelFill} fontSize="11.5" fontWeight="800" fontFamily={fontFamily}>
                  {d.valueLabel ?? formatShortVal(maxSeg, spec.unit)}
                </text>
                <text x={cx} y={svgH - 16} textAnchor="middle" fill={mutedText} fontSize="11.5" fontWeight="700" fontFamily={fontFamily}>
                  {truncateLabel(d.label, 12)}
                </text>
              </g>
            );
          }

          const h = Math.max(d.value > 0 ? 5 : 0, (Math.abs(d.value) / maxBarVal) * plotH);
          const y = padT + plotH - h;
          const fill = getToneColor(d.tone, darkMode, spec.colorTheme);
          return (
            <g key={d.id} data-testid={`chart-bar-${spec.id}-${d.id}`} onClick={() => handleTap(d)} className="cursor-pointer">
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx="6"
                fill={fill}
                stroke={isSelected ? labelFill : 'none'}
                strokeWidth={isSelected ? 2 : 0}
              />
              {d.tone === 'bad' && (
                <rect x={cx - barW / 2} y={y} width={barW} height={h} rx="6" fill={`url(#pat-1-${spec.id})`} />
              )}
              {showValues && (
                <text x={cx} y={Math.max(14, y - 6)} textAnchor="middle" fill={labelFill} fontSize="11.5" fontWeight="800" fontFamily={fontFamily}>
                  {d.valueLabel ?? formatShortVal(d.value, spec.unit)}
                </text>
              )}
              <text x={cx} y={svgH - 16} textAnchor="middle" fill={mutedText} fontSize="11.5" fontWeight="700" fontFamily={fontFamily}>
                {truncateLabel(d.label, 12)}
              </text>
            </g>
          );
        })}
      </svg>

      {selectedDatum && (
        <p data-testid="chart-tap-detail" className={`rounded-xl px-3 py-2 text-xs font-semibold ${darkMode ? 'bg-slate-800 text-indigo-200' : 'bg-indigo-50 text-indigo-900'}`}>
          {selectedDatum.detailText || `${selectedDatum.label}: ${selectedDatum.valueLabel ?? selectedDatum.value}`}
        </p>
      )}
    </div>
  );
};
