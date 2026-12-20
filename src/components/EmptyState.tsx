import React from 'react';
import { Sprout } from 'lucide-react';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#123524]/20 dark:border-white/20 bg-white/60 dark:bg-[#11261C]/60 px-6 py-12 text-center">
      <Sprout className="h-9 w-9 text-[#2E8B57] dark:text-[#98FB98] mx-auto mb-3" />
      <h3 className="font-display text-lg font-semibold text-[#123524] dark:text-[#EEF6F0]">
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-[#4C6B59] dark:text-[#A8C2B3] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
