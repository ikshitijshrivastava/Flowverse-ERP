import React from 'react';

interface FvLogoPrefixProps {
  size?: number;
  className?: string;
}

export const FvLogoPrefix: React.FC<FvLogoPrefixProps> = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 128 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`inline-block shrink-0 align-middle rounded-[5px] ${className}`.trim()}
  >
    <rect x="2" y="2" width="124" height="124" rx="26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
    <polygon points="20.59,23.74 33.20,23.74 27.36,60.60 14.75,60.60" fill="#1D4ED8" />
    <polygon points="13.68,67.32 26.30,67.32 20.45,104.18 7.84,104.18" fill="#F97316" />
    <polygon points="37.89,23.74 62.45,23.74 59.67,41.34 35.10,41.34" fill="#F97316" />
    <polygon points="33.11,53.90 51.70,53.90 49.04,70.66 30.45,70.66" fill="#7C3AED" />
    <polygon points="68.10,23.74 80.71,23.74 87.24,73.83 78.59,104.18" fill="#7C3AED" />
    <polygon points="106.85,23.74 120.12,23.74 109.60,60.60 96.33,60.60" fill="#F97316" />
    <polygon points="94.41,67.32 107.69,67.32 97.17,104.18 83.90,104.18" fill="#1D4ED8" />
  </svg>
);

export const FvAppIcon: React.FC<{ appId: 'distribution' | 'retail'; size?: number; className?: string }> = ({
  appId,
  size = 18,
  className = ''
}) =>
  appId === 'retail' ? (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`inline-block shrink-0 align-middle rounded-[5px] ${className}`.trim()}
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="7.5" y="7.5" width="25" height="15.5" rx="3.2" fill="#2563EB" />
      <rect x="11" y="11" width="18" height="8.5" rx="1.6" fill="#FFFFFF" />
      <path d="M10.5 27.2H29.5M14 31.6H26" stroke="#F97316" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="25.5" cy="15.2" r="2.2" fill="#7C3AED" />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`inline-block shrink-0 align-middle rounded-[5px] ${className}`.trim()}
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M14.2 18.4L25.8 12.6M14.2 21.6L25.8 27.4M29 14.5V25.5" stroke="#0B1120" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="11" cy="20" r="4.2" fill="#2563EB" />
      <circle cx="29" cy="11" r="4.2" fill="#F97316" />
      <circle cx="29" cy="29" r="4.2" fill="#7C3AED" />
    </svg>
  );

export const FvAppWordmark: React.FC<{
  appId: 'distribution' | 'retail';
  onButton?: boolean;
  dark?: boolean;
  fontSize?: number;
}> = ({ appId, onButton = false, dark = false, fontSize = 15 }) => {
  const prefix = appId === 'retail' ? 'Retail' : 'Distribution';
  const blueCol = onButton ? '#FFFFFF' : dark ? '#60A5FA' : '#1D4ED8';
  const purpleCol = onButton ? '#E9D5FF' : dark ? '#C084FC' : '#7C3AED';
  const pillFs = Math.max(10, Math.round(fontSize * 0.72));
  return (
    <span
      className="inline-flex items-center whitespace-nowrap font-black italic tracking-tight"
      style={{ fontSize: `${fontSize}px`, lineHeight: 1.15 }}
    >
      <span style={{ color: blueCol }}>{prefix}</span>
      <span style={{ color: purpleCol }}>Flow</span>
      <span
        style={{
          display: 'inline-block',
          marginLeft: '3px',
          padding: '1px 6px 1px 4px',
          borderRadius: '5px',
          background: '#F97316',
          color: '#FFFFFF',
          fontSize: `${pillFs}px`,
          fontWeight: 900,
          fontStyle: 'italic',
          transform: 'skewX(-10deg)',
          lineHeight: 1.15
        }}
      >
        -ERP
      </span>
    </span>
  );
};

export const FvAppBrandLockup: React.FC<{
  appId: 'distribution' | 'retail';
  iconSize?: number;
  fontSize?: number;
  onButton?: boolean;
  dark?: boolean;
}> = ({ appId, iconSize = 18, fontSize = 15, onButton = false, dark = false }) => (
  <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap">
    <FvLogoPrefix size={iconSize} />
    <span
      style={{
        color: onButton ? 'rgba(255,255,255,0.75)' : '#94A3B8',
        fontWeight: 900,
        fontSize: `${Math.max(11, Math.round(iconSize * 0.75))}px`,
        lineHeight: 1
      }}
    >
      ›
    </span>
    <FvAppIcon appId={appId} size={iconSize} />
    <FvAppWordmark appId={appId} onButton={onButton} dark={dark} fontSize={fontSize} />
  </span>
);
