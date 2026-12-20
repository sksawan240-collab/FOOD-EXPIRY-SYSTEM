import React, { useState } from 'react';
import { Sprout } from 'lucide-react';
import { FoodProduct } from '../types';
import { formatReadableDate } from '../utils/expiry';
import { CountdownBadge } from './CountdownBadge';

interface ProductCardProps {
  product: FoodProduct;
  onViewDetails: (product: FoodProduct) => void;
  primaryActionLabel?: string;
  onPrimaryAction?: (product: FoodProduct) => void;
}

export function ProductCard({
  product,
  onViewDetails,
  primaryActionLabel,
  onPrimaryAction,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white/90 dark:bg-[#11261C] overflow-hidden transition-colors hover:border-[#2E8B57]/40">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAF2EA] dark:bg-[#163124]">
        {product.image && !imgFailed ? (
          <img
            src={product.image}
            alt={product.productName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EAF5EC] to-[#D8ECD8] dark:from-[#163124] dark:to-[#10251B]">
            <Sprout className="h-9 w-9 text-[#2E8B57] dark:text-[#98FB98] mb-2" />
            <span className="text-xs font-medium text-[#3D5C4B] dark:text-[#B5CEC0]">
              {product.category}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center gap-2 text-xs text-[#4C6B59] dark:text-[#9CB7A7]">
          <span>{product.category}</span>
          {product.brand && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{product.brand}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{product.isActive ? 'Available' : 'Paused'}</span>
        </div>

        <h3 className="mt-2 font-display text-lg font-semibold text-[#123524] dark:text-[#EEF6F0] line-clamp-1">
          {product.productName}
        </h3>

        <p className="mt-1.5 text-sm text-[#3D5C4B] dark:text-[#B5CEC0] line-clamp-2 leading-relaxed">
          {product.description}
        </p>

        <div className="mt-4 pt-3 border-t border-[#123524]/8 dark:border-white/8 text-xs text-[#4C6B59] dark:text-[#A4C0B0] space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate">Storage: {product.storageInstructions}</span>
          </div>
          {product.expiryDate && (
            <div className="flex items-center justify-between gap-2">
              <span className="tabular-nums">
                Expiry: {formatReadableDate(product.expiryDate)}
              </span>
              <CountdownBadge
                status={product.expiryStatus}
                label={product.countdownLabel || ''}
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 text-[#123524] dark:text-[#EEF6F0] hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 ${
              primaryActionLabel ? '' : 'w-full'
            }`}
          >
            View Details
          </button>
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={() => onPrimaryAction(product)}
              className="flex-1 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] transition-colors whitespace-nowrap shrink-0"
            >
              {primaryActionLabel}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
