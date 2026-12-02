import React from 'react';

interface ApexBrandLogoProps {
  variant?: 'title' | 'loading' | 'badge';
  className?: string;
}

export const ApexBrandLogo: React.FC<ApexBrandLogoProps> = ({
  variant = 'title',
  className = '',
}) => {
  if (variant === 'badge') {
    return (
      <svg
        viewBox="0 0 120 120"
        className={className || 'w-14 h-14'}
        role="img"
        aria-label="Apex Formula GP Crest"
      >
        <defs>
          <linearGradient id="crestBgBadge" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#171D2B" />
            <stop offset="100%" stopColor="#090B10" />
          </linearGradient>
          <linearGradient id="crimsonWingBadge" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C80500" />
            <stop offset="100%" stopColor="#FF3B2F" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" rx="26" fill="url(#crestBgBadge)" stroke="#283247" strokeWidth="2" />
        <path d="M 18 56 L 42 32 L 102 32 L 90 44 L 48 44 L 34 56 Z" fill="url(#crimsonWingBadge)" />
        <path d="M 44 50 L 88 50 L 80 59 L 36 59 Z" fill="#E10600" />
        <path d="M 22 80 L 52 59 L 76 59 L 61 80 L 47 80 L 55 68 L 36 80 Z" fill="#F8FAFC" />
        <polygon points="82,59 102,59 93,72 74,72" fill="#CBD5E1" />
        <polygon points="73,74 91,74 87,80 69,80" fill="#FACC15" />
        <rect x="22" y="88" width="52" height="4" rx="2" fill="#FACC15" />
        <rect x="78" y="88" width="20" height="4" rx="2" fill="#E10600" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 600 124"
      className={className || 'w-full max-w-[460px] h-auto'}
      role="img"
      aria-label="Apex Formula GP"
    >
      <defs>
        <linearGradient id="apexCrimson" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#C80500" />
          <stop offset="60%" stopColor="#E10600" />
          <stop offset="100%" stopColor="#FF3B2F" />
        </linearGradient>
        <linearGradient id="apexSilver" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>

      {/* Left Motorsport Aero Crest Mark */}
      <g transform="translate(0, 8)">
        <rect width="104" height="104" rx="22" fill="#121722" stroke="#283247" strokeWidth="2" />
        <path d="M 14 48 L 36 26 L 90 26 L 80 37 L 42 37 L 28 48 Z" fill="url(#apexCrimson)" />
        <path d="M 38 43 L 78 43 L 71 51 L 31 51 Z" fill="url(#apexCrimson)" opacity="0.92" />
        <path d="M 18 71 L 46 52 L 67 52 L 54 71 L 41 71 L 49 60 L 31 71 Z" fill="url(#apexSilver)" />
        <polygon points="72,52 90,52 82,63 65,63" fill="#CBD5E1" />
        <polygon points="64,65 80,65 76,71 60,71" fill="#FACC15" />
        <rect x="18" y="80" width="46" height="4.5" rx="2" fill="#FACC15" />
        <rect x="68" y="80" width="18" height="4.5" rx="2" fill="#E10600" />
      </g>

      {/* Championship Kicker + Wordmark */}
      <g transform="translate(122, 0)">
        <polygon points="0,18 28,18 20,32 0,32" fill="#E10600" />
        <polygon points="33,18 44,18 36,32 25,32" fill="#FACC15" />
        <text
          x="56"
          y="30"
          fill="#94A3B8"
          fontFamily="Rajdhani, Bahnschrift, sans-serif"
          fontWeight="700"
          fontSize="15"
          letterSpacing="5"
        >
          2026 WORLD CHAMPIONSHIP
        </text>
        <text
          x="0"
          y="78"
          fill="#F8FAFC"
          fontFamily="Rajdhani, Bahnschrift, sans-serif"
          fontWeight="700"
          fontStyle="italic"
          fontSize="43"
          letterSpacing="1"
        >
          APEX FORMULA <tspan fill="#E10600">GP</tspan>
        </text>
        <rect x="0" y="96" width="290" height="4" rx="2" fill="url(#apexCrimson)" />
        <rect x="298" y="96" width="88" height="4" rx="2" fill="#FACC15" />
        <rect x="394" y="96" width="54" height="4" rx="2" fill="#334155" />
      </g>
    </svg>
  );
};
