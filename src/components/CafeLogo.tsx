import React from 'react';

interface CafeLogoProps {
  size?: number;
  className?: string;
}

/**
 * Minimal vector emblem representing Café 1B's corporate lunch courier service:
 * a two-tier lunch carrier box paired with courier motion lines.
 */
export const CafeLogo: React.FC<CafeLogoProps> = ({
  size = 38,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Café 1B Lunch Courier Logo"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id="cafe1bBrandBg"
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>

      {/* Square 90-degree emblem frame */}
      <rect x="0" y="0" width="64" height="64" fill="url(#cafe1bBrandBg)" />

      {/* Courier speed lines */}
      <rect x="9" y="28" width="8" height="2.8" fill="#ffffff" fillOpacity="0.88" />
      <rect x="7" y="35" width="10" height="2.8" fill="#ffffff" fillOpacity="0.88" />
      <rect x="10" y="42" width="7" height="2.8" fill="#ffffff" fillOpacity="0.88" />

      {/* Two-tier lunch box / tiffin carrier */}
      <path
        d="M30 20v-3.5a7 7 0 0 1 14 0V20"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="butt"
      />
      <rect x="21" y="20" width="32" height="5.5" fill="#ffffff" />
      <rect x="23" y="27.5" width="28" height="9.5" fill="#ffffff" />
      <rect x="23" y="39" width="28" height="11" fill="#ffffff" />
    </svg>
  );
};
