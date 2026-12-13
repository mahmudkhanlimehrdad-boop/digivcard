import React, { useId } from 'react';

interface DigiVcardLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const ICON_SIZES: Record<'sm' | 'md' | 'lg', number> = {
  sm: 26,
  md: 36,
  lg: 42,
};

export const DigiVcardLogo: React.FC<DigiVcardLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `dv-bg-${uid}`;
  const rimGradId = `dv-rim-${uid}`;
  const vGradId = `dv-v-${uid}`;
  const sheenGradId = `dv-sheen-${uid}`;
  const glowId = `dv-glow-${uid}`;

  const px = ICON_SIZES[size];

  const wordmarkSize =
    size === 'sm'
      ? 'text-xs sm:text-sm'
      : size === 'lg'
      ? 'text-lg sm:text-xl'
      : 'text-base sm:text-xl';

  return (
    <span className={`inline-flex items-center gap-2 sm:gap-2.5 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(43,240,255,0.28)]"
      >
        <defs>
          <linearGradient id={bgGradId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#132257" />
            <stop offset="55%" stopColor="#0b1236" />
            <stop offset="100%" stopColor="#1b0f47" />
          </linearGradient>

          <linearGradient id={rimGradId} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="48%" stopColor="#2bf0ff" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>

          <linearGradient id={vGradId} x1="12" y1="14" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>

          <linearGradient id={sheenGradId} x1="6" y1="4" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Back Floating Card Layer (3D Glass Depth) */}
        <rect
          x="7"
          y="7"
          width="34"
          height="34"
          rx="10"
          transform="rotate(-7 24 24)"
          fill="#2bf0ff"
          fillOpacity="0.16"
          stroke="#67e8f9"
          strokeOpacity="0.38"
          strokeWidth="1"
        />

        {/* Primary Crystal Card Squircle */}
        <rect
          x="5"
          y="5"
          width="38"
          height="38"
          rx="11.5"
          fill={`url(#${bgGradId})`}
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.6"
        />

        {/* Optical Specular Glare Sweep */}
        <path
          d="M16.5 5.8H31.5C37.4 5.8 42.2 10.6 42.2 16.5V20C32.5 14.2 19.8 18.8 5.8 25.5V16.5C5.8 10.6 10.6 5.8 16.5 5.8Z"
          fill={`url(#${sheenGradId})`}
        />

        {/* Folded Crystal "DV" Ribbon Mark */}
        <path
          d="M13.5 16.5L21.5 33.2C22.1 34.4 23.9 34.4 24.5 33.2L30.2 21.4"
          stroke={`url(#${vGradId})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
        />

        {/* Inner Card Horizon Accent Line (Digital Card Motif) */}
        <path
          d="M13.2 29.8H18.4"
          stroke="#2bf0ff"
          strokeOpacity="0.7"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Glowing QR / NFC Matrix Corner Nodes */}
        <rect x="29.5" y="13" width="5.2" height="5.2" rx="1.4" fill="#2bf0ff" filter={`url(#${glowId})`} />
        <rect x="24.2" y="13" width="3.2" height="3.2" rx="0.9" fill="#a78bfa" fillOpacity="0.92" />
        <rect x="31.5" y="20.4" width="3.2" height="3.2" rx="0.9" fill="#67e8f9" fillOpacity="0.88" />
      </svg>

      {showWordmark && (
        <span
          dir="ltr"
          className={`font-black tracking-tight leading-none inline-flex items-baseline ${wordmarkSize}`}
        >
          <span className="text-slate-900 dark:text-white">Digi</span>
          <span className="bg-gradient-to-r from-teal-700 via-cyan-600 to-violet-700 dark:from-cyan-300 dark:via-sky-300 dark:to-violet-400 bg-clip-text text-transparent">
            Vcard
          </span>
        </span>
      )}
    </span>
  );
};
