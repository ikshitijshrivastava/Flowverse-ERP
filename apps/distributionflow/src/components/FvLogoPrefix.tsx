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
    className={`inline-block shrink-0 align-middle rounded-[4px] ${className}`.trim()}
  >
    <rect x="6" y="6" width="116" height="116" rx="26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="4" />
    <polygon points="28.45,37.88 38.79,37.88 34.00,61.82 23.66,61.82" fill="#1D4ED8" />
    <polygon points="22.79,66.18 33.13,66.18 28.34,90.12 18.00,90.12" fill="#F97316" />
    <polygon points="42.60,37.88 62.73,37.88 60.45,49.31 40.31,49.31" fill="#F97316" />
    <polygon points="38.68,57.47 53.92,57.47 51.74,68.35 36.50,68.35" fill="#7C3AED" />
    <polygon points="67.36,37.88 77.70,37.88 83.05,70.41 75.96,90.12" fill="#7C3AED" />
    <polygon points="99.12,37.88 110.00,37.88 101.38,61.82 90.50,61.82" fill="#F97316" />
    <polygon points="88.93,66.18 99.81,66.18 91.19,90.12 80.31,90.12" fill="#1D4ED8" />
  </svg>
);
