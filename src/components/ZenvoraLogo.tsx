interface ZenvoraLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export function ZenvoraLogo({
  variant = 'light',
  size = 'md',
  label = 'ZENVORA',
}: ZenvoraLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize =
    size === 'sm'
      ? 'text-[15px] tracking-[0.16em]'
      : size === 'lg'
      ? 'text-[22px] tracking-[0.18em]'
      : 'text-[18px] tracking-[0.17em]';

  const isDark = variant === 'dark';

  const sealFill = isDark ? '#FFF3D5' : '#4D694E';
  const sealBorder = isDark ? '#D6C79E' : '#263627';
  const innerStroke = isDark ? '#4D694E' : '#FFF3D5';
  const monogramFill = isDark ? '#263627' : '#FFF3D5';
  const accentTone = isDark ? '#4D694E' : '#D6C79E';

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 select-none group">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSize} shrink-0 transition-transform duration-200 group-hover:scale-[1.03]`}
      >
        {/* Sculpted Squircle Seal */}
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="18"
          fill={sealFill}
          stroke={sealBorder}
          strokeWidth="1.75"
        />

        {/* Delicate Hairline Inner Frame */}
        <rect
          x="9.5"
          y="9.5"
          width="45"
          height="45"
          rx="13.5"
          stroke={innerStroke}
          strokeOpacity={isDark ? '0.25' : '0.32'}
          strokeWidth="1.2"
        />

        {/* Minimalist Botanical Crescent */}
        <path
          d="M17.5 40.5C15.5 34.5 16.5 27.5 20.5 22"
          stroke={accentTone}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Sculpted Ribbon-Cut Architectural Z Monogram */}
        <path
          d="M20.5 21H43.5L29.5 39H43.5V44H20L34 26H20.5V21Z"
          fill={monogramFill}
        />

        {/* Organic Olive Leaf Sprout Accent */}
        <path
          d="M44.5 19.5C44.5 15.5 47.5 13 50.5 13C50.5 16.5 48 19.5 44.5 19.5Z"
          fill={isDark ? '#4D694E' : '#FFF3D5'}
        />
      </svg>

      <span
        className={`font-semibold leading-none ${textSize} ${
          isDark ? 'text-[#FFF3D5]' : 'text-[#1E291F]'
        }`}
        style={{ fontFamily: 'var(--logo-font, var(--font-display))' }}
      >
        {label}
      </span>
    </span>
  );
}
