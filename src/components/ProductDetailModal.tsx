import React, { useEffect, useState } from 'react';
import { Sprout, X } from 'lucide-react';
import { FoodProduct } from '../types';
import { formatReadableDate } from '../utils/expiry';
import { CountdownBadge } from './CountdownBadge';

interface ProductDetailModalProps {
  product: FoodProduct | null;
  onClose: () => void;
  onAddToInventory?: (product: FoodProduct) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToInventory,
}: ProductDetailModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product?._id]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#0B1A13]/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#FFFDF5] dark:bg-[#10241A] border border-[#123524]/15 dark:border-white/15 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 sm:h-64 bg-[#EAF2EA] dark:bg-[#163124] shrink-0">
          {product.image && !imgFailed ? (
            <img
              src={product.image}
              alt={product.productName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EAF5EC] to-[#D8ECD8] dark:from-[#163124] dark:to-[#0E2017]">
              <Sprout className="h-12 w-12 text-[#2E8B57] dark:text-[#98FB98]" />
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#123524]/75 text-white flex items-center justify-center hover:bg-[#123524] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C6B59] dark:text-[#9CB7A7]">
            <span>{product.category}</span>
            {product.brand && (
              <>
                <span aria-hidden="true">·</span>
                <span>{product.brand}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{product.isActive ? 'Available' : 'Inactive'}</span>
          </div>

          <h2
            id="product-detail-title"
            className="font-display text-2xl font-bold text-[#123524] dark:text-[#EEF6F0]"
          >
            {product.productName}
          </h2>

          <p className="text-sm leading-relaxed text-[#2F4F3E] dark:text-[#C8DDD0]">
            {product.description}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#123524]/10 dark:border-white/10 text-sm">
            <div>
              <dt className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">Storage Instructions</dt>
              <dd className="mt-1 font-medium text-[#123524] dark:text-[#EEF6F0]">
                {product.storageInstructions}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">Reference Quantity</dt>
              <dd className="mt-1 font-medium tabular-nums text-[#123524] dark:text-[#EEF6F0]">
                {product.quantity} {product.unit}
              </dd>
            </div>
            {product.manufacturingDate && (
              <div>
                <dt className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">Manufacturing Date</dt>
                <dd className="mt-1 font-medium tabular-nums text-[#123524] dark:text-[#EEF6F0]">
                  {formatReadableDate(product.manufacturingDate)}
                </dd>
              </div>
            )}
            {product.expiryDate && (
              <div>
                <dt className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">Expiry Date</dt>
                <dd className="mt-1 flex items-center gap-3">
                  <span className="font-medium tabular-nums text-[#123524] dark:text-[#EEF6F0]">
                    {formatReadableDate(product.expiryDate)}
                  </span>
                  <CountdownBadge
                    status={product.expiryStatus}
                    label={product.countdownLabel || ''}
                  />
                </dd>
              </div>
            )}
          </dl>

          <div className="pt-4 border-t border-[#123524]/10 dark:border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#123524]/15 dark:border-white/15 text-[#123524] dark:text-[#EEF6F0] hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors"
            >
              Close
            </button>
            {onAddToInventory && (
              <button
                type="button"
                onClick={() => {
                  onAddToInventory(product);
                  onClose();
                }}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] transition-colors"
              >
                Add to My Inventory
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
