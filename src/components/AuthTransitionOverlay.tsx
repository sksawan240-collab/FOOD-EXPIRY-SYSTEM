import React from 'react';
import { motion } from 'framer-motion';

interface AuthTransitionOverlayProps {
  variant: 'registered' | 'access_granted';
  title: string;
  subtitle: string;
  durationMs: number;
}

/**
 * Full-card animated confirmation shown during post-registration and post-login redirects.
 * Uses compositor-only transforms, opacity, and SVG pathLength for smooth 60fps feedback.
 */
export function AuthTransitionOverlay({
  variant,
  title,
  subtitle,
  durationMs,
}: AuthTransitionOverlayProps) {
  const durationSec = durationMs / 1000;
  const isAccess = variant === 'access_granted';

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col items-center justify-center text-center py-8 sm:py-10 px-4"
    >
      <div className="relative flex items-center justify-center w-24 h-24 mb-6">
        {/* Expanding translucent ripple rings */}
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0.65, opacity: 0.55 }}
          animate={{ scale: 1.55, opacity: 0 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full bg-[#2E8B57]/30 dark:bg-[#98FB98]/25"
        />
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0.65, opacity: 0.45 }}
          animate={{ scale: 1.32, opacity: 0 }}
          transition={{ duration: 1.4, delay: 0.3, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full bg-[#228B22]/25 dark:bg-[#98FB98]/20"
        />

        {/* Solid core emblem */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 20 }}
          className={`relative w-20 h-20 rounded-full flex items-center justify-center shadow-lg ${
            isAccess
              ? 'bg-[#123524] dark:bg-[#2E8B57] text-[#98FB98] dark:text-white'
              : 'bg-[#2E8B57] text-white'
          }`}
        >
          {isAccess ? (
            <svg viewBox="0 0 48 48" className="w-11 h-11" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
              <motion.path
                d="M24 6 L38 12 V24 C38 33 32 39 24 42 C16 39 10 33 10 24 V12 Z"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.path
                d="M17 24 L22 29 L32 19"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.4, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          ) : (
            <svg viewBox="0 0 48 48" className="w-11 h-11" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <motion.circle
                cx="24"
                cy="24"
                r="18"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.path
                d="M15.5 24.5 L21.5 30.5 L33 18.5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.42, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          )}
        </motion.div>
      </div>

      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="font-display text-2xl sm:text-3xl font-bold text-[#123524] dark:text-[#FFFDF5]"
      >
        {title}
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.32 }}
        className="mt-2 text-sm text-[#3D5C4B] dark:text-[#B5CEC0] max-w-xs leading-relaxed"
      >
        {subtitle}
      </motion.p>

      {/* Redirect progress bar */}
      <div className="mt-7 w-full max-w-[240px] h-1.5 rounded-full bg-[#123524]/10 dark:bg-white/15 overflow-hidden">
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: durationSec, ease: 'linear' }}
          style={{ transformOrigin: 'left center' }}
          className="h-full w-full bg-[#2E8B57] dark:bg-[#98FB98]"
        />
      </div>
    </motion.div>
  );
}
