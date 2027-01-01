interface AsteriskLogoProps {
  size?: 'sm' | 'md' | 'lg';
  badgeColor?: string;
  textColor?: string;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    text: 'text-base leading-none',
    badge: 'h-5 w-5 rounded-[6px] text-[12px]',
    gap: 'gap-1.5',
  },
  md: {
    text: 'text-[22px] leading-none',
    badge: 'h-7 w-7 rounded-[8px] text-[16px]',
    gap: 'gap-2',
  },
  lg: {
    text: 'text-3xl leading-none',
    badge: 'h-9 w-9 rounded-[10px] text-[22px]',
    gap: 'gap-2.5',
  },
} as const;

export function AsteriskLogo({
  size = 'md',
  badgeColor = '#FF6B1A',
  textColor,
  className = '',
}: AsteriskLogoProps) {
  const s = SIZE_STYLES[size];

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 select-none ${s.gap} ${className}`}
      aria-label="Asterisk 2"
    >
      <span
        className={`font-logo font-bold tracking-[-0.02em] ${s.text}`}
        style={textColor ? { color: textColor } : undefined}
      >
        Asterisk
      </span>
      <span
        className={`font-logo inline-flex items-center justify-center font-bold text-white leading-none tabular-nums shadow-sm ${s.badge}`}
        style={{ backgroundColor: badgeColor }}
      >
        2
      </span>
    </span>
  );
}
