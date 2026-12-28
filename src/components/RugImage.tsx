import { useState } from 'react';
import { Layers } from 'lucide-react';

interface RugImageProps {
  src?: string;
  svgPreset?: string;
  alt: string;
  className?: string;
  colors?: string[];
}

export function PatternSvgArtwork({ preset, colors = ['#5BA4E6', '#222B35', '#DAE3F2'] }: { preset: string; colors?: string[] }) {
  const c1 = colors[0] || '#5BA4E6';
  const c2 = colors[1] || '#17202B';
  const c3 = colors[2] || '#E6E1D8';

  if (preset === 'checker_wave') {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="120" height="120" fill={c2} />
        <path d="M0 30 Q 30 10, 60 30 T 120 30 L120 60 Q 90 40, 60 60 T 0 60 Z" fill={c1} opacity="0.88" />
        <path d="M0 60 Q 30 40, 60 60 T 120 60 L120 90 Q 90 70, 60 90 T 0 90 Z" fill={c3} opacity="0.82" />
        <path d="M0 90 Q 30 70, 60 90 T 120 90 L120 120 L0 120 Z" fill={c1} opacity="0.5" />
      </svg>
    );
  }

  if (preset === 'spiral_arch') {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="120" height="120" fill={c2} />
        <path d="M22 120 V56 A38 38 0 0 1 98 56 V120 Z" fill={c1} />
        <path d="M38 120 V58 A22 22 0 0 1 82 58 V120 Z" fill={c3} />
        <circle cx="60" cy="58" r="10" fill={c2} />
      </svg>
    );
  }

  if (preset === 'cloud_contour') {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="120" height="120" fill={c2} />
        <path
          d="M28 84 H92 A18 18 0 0 0 92 48 A22 22 0 0 0 54 34 A19 19 0 0 0 24 52 A16 16 0 0 0 28 84 Z"
          fill={c1}
        />
        <path
          d="M36 76 H84 A12 12 0 0 0 84 53 A15 15 0 0 0 56 44 A12 12 0 0 0 34 55 A11 11 0 0 0 36 76 Z"
          fill={c3}
          opacity="0.88"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="120" height="120" fill={c2} />
      <circle cx="60" cy="60" r="38" fill="none" stroke={c1} strokeWidth="6" />
      <circle cx="60" cy="60" r="20" fill={c3} />
    </svg>
  );
}

export function RugImage({ src, svgPreset, alt, className = '', colors }: RugImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  if (svgPreset) {
    return (
      <div className={`overflow-hidden ${className}`} role="img" aria-label={alt}>
        <PatternSvgArtwork preset={svgPreset} colors={colors} />
      </div>
    );
  }

  return (
    <div
      className={`bg-gradient-to-br from-accent-sky-soft to-surface-high flex items-center justify-center text-accent-sky ${className}`}
      role="img"
      aria-label={alt}
    >
      <Layers className="w-5 h-5 opacity-75" />
    </div>
  );
}
