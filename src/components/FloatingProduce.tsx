import React from 'react';

interface FloatingProduceProps {
  variant?: 'hero' | 'auth';
}

/**
 * Lightweight, compositor-only floating botanical and produce vector accents.
 * Strictly decorative (aria-hidden, pointer-events-none) so accessibility and clicks stay clean.
 */
export function FloatingProduce({ variant = 'hero' }: FloatingProduceProps) {
  const opacityClass = variant === 'auth' ? 'opacity-[0.22] dark:opacity-[0.16]' : 'opacity-[0.16] dark:opacity-[0.14]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none hidden sm:block ${opacityClass}`}
    >
      {/* Crisp Apple silhouette */}
      <svg
        viewBox="0 0 64 64"
        className="animate-float-slow absolute top-[10%] left-[4%] w-16 h-16 md:w-20 md:h-20 text-[#2E8B57]"
        fill="currentColor"
      >
        <path d="M33 14c1-6 6-9 11-9-1 6-5 10-11 9zm-1 4c-8-4-20 2-20 17 0 13 10 24 16 24 3 0 4-2 6-2s3 2 6 2c6 0 16-11 16-24 0-15-12-21-20-17z" />
      </svg>

      {/* Organic Carrot */}
      <svg
        viewBox="0 0 64 64"
        className="animate-float-reverse absolute bottom-[16%] left-[8%] w-14 h-14 md:w-20 md:h-20 text-[#FFA94D]"
        fill="currentColor"
      >
        <path d="M46 18c-4 1-8 0-10-4 4-1 7-4 10-8 2 4 4 8 0 12z" opacity="0.7" />
        <path d="M39 20c5 5 5 12-1 18L16 54c-3 2-7-2-5-5l16-22c4-6 9-9 12-7z" />
      </svg>

      {/* Citrus slice */}
      <svg
        viewBox="0 0 64 64"
        className="animate-float-slow absolute top-[20%] right-[6%] w-16 h-16 md:w-24 md:h-24 text-[#FFD166]"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      >
        <circle cx="32" cy="32" r="24" />
        <circle cx="32" cy="32" r="18" opacity="0.6" />
        <line x1="32" y1="14" x2="32" y2="50" opacity="0.6" />
        <line x1="14" y1="32" x2="50" y2="32" opacity="0.6" />
        <line x1="19" y1="19" x2="45" y2="45" opacity="0.6" />
        <line x1="45" y1="19" x2="19" y2="45" opacity="0.6" />
      </svg>

      {/* Botanical Leaf sprig */}
      <svg
        viewBox="0 0 64 64"
        className="animate-float-reverse absolute bottom-[12%] right-[10%] w-16 h-16 md:w-20 md:h-20 text-[#228B22]"
        fill="currentColor"
      >
        <path d="M12 52C12 24 30 12 52 12c0 22-12 40-40 40zm8-8c10-6 18-14 24-24" />
      </svg>

      {/* Soft Tomato / Berry circle */}
      {variant === 'auth' && (
        <svg
          viewBox="0 0 64 64"
          className="animate-float-slow absolute top-[58%] right-[22%] w-14 h-14 text-[#E06D53]"
          fill="currentColor"
        >
          <path d="M32 16c-12 0-22 9-22 20s10 20 22 20 22-9 22-20-10-20-22-20z" />
          <path d="M32 8l3 7h7l-5 4 2 7-7-4-7 4 2-7-5-4h7l3-7z" opacity="0.7" />
        </svg>
      )}
    </div>
  );
}
