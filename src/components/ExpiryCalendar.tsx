import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { InventoryItem } from '../types';
import { formatReadableDate, getExpiryMeta } from '../utils/expiry';
import { CountdownBadge } from './CountdownBadge';

export function ExpiryCalendar({
  calendarMap,
  onSelectItem,
}: {
  calendarMap: Record<string, InventoryItem[]>;
  onSelectItem?: (item: InventoryItem) => void;
}) {
  const today = new Date();
  const [cursorYear, setCursorYear] = useState(today.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(
        new Date(cursorYear, cursorMonth, 1)
      ),
    [cursorYear, cursorMonth]
  );

  const cells = useMemo(() => {
    const firstDay = new Date(cursorYear, cursorMonth, 1).getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const out: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < firstDay; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(cursorMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      out.push({ key: `${cursorYear}-${mStr}-${dStr}`, day: d });
    }
    return out;
  }, [cursorYear, cursorMonth]);

  function prevMonth() {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  }

  const selectedItems = calendarMap[selectedDateKey] || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-bold">{monthLabel}</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg border border-[#123524]/12 dark:border-white/15 flex items-center justify-center hover:bg-[#123524]/5 dark:hover:bg-white/10"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg border border-[#123524]/12 dark:border-white/15 flex items-center justify-center hover:bg-[#123524]/5 dark:hover:bg-white/10"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#5B7566] dark:text-[#9CB7A7] mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
            const items = calendarMap[cell.key] || [];
            const isSelected = cell.key === selectedDateKey;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDateKey(cell.key)}
                className={`h-14 sm:h-16 rounded-xl p-1.5 border flex flex-col items-start justify-between text-left transition-colors ${
                  isSelected
                    ? 'border-[#2E8B57] bg-[#2E8B57]/10 dark:bg-[#2E8B57]/25'
                    : 'border-[#123524]/8 dark:border-white/8 hover:border-[#2E8B57]/50'
                }`}
              >
                <span className="text-xs font-semibold tabular-nums">{cell.day}</span>
                {items.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap">
                    {items.slice(0, 3).map((it) => (
                      <span
                        key={it._id}
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getExpiryMeta(it.expiryStatus).dotColor }}
                        title={`${it.productName}: ${it.countdownLabel}`}
                      />
                    ))}
                    {items.length > 3 && (
                      <span className="text-[10px] font-mono text-[#5B7566] dark:text-[#9CB7A7]">
                        +{items.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend with text labels (never color alone) */}
        <div className="mt-5 pt-4 border-t border-[#123524]/8 dark:border-white/8 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#3D5C4B] dark:text-[#B5CEC0]">
          {[
            { label: 'Fresh', color: '#228B22' },
            { label: 'Expiring Soon (4–7d)', color: '#EAB308' },
            { label: 'Urgent (2–3d)', color: '#D97706' },
            { label: 'Tomorrow', color: '#EA580C' },
            { label: 'Today', color: '#DC2626' },
            { label: 'Expired', color: '#B91C1C' },
          ].map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
              <span>{l.label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="lg:col-span-4 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-5">
        <h3 className="font-display text-base font-bold">
          {formatReadableDate(selectedDateKey)}
        </h3>
        <p className="text-xs text-[#5B7566] dark:text-[#9CB7A7] mt-0.5 tabular-nums">
          {selectedItems.length} item(s) expiring on this date
        </p>

        <div className="mt-4 space-y-3">
          {selectedItems.length === 0 ? (
            <p className="text-sm text-[#4C6B59] dark:text-[#A4C0B0] py-6">
              Nothing expires on this selected date. Click another date with colored markers to inspect items.
            </p>
          ) : (
            selectedItems.map((item) => (
              <div
                key={item._id}
                className="p-3.5 rounded-xl border border-[#123524]/10 dark:border-white/10 bg-[#F7FAF5] dark:bg-[#0D2017] space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-sm">{item.productName}</span>
                  <CountdownBadge status={item.expiryStatus} label={item.countdownLabel} />
                </div>
                <p className="text-xs text-[#4C6B59] dark:text-[#A4C0B0] tabular-nums">
                  {item.category} · {item.quantity} {item.unit}
                </p>
                {onSelectItem && (
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="text-xs font-semibold text-[#2E8B57] dark:text-[#98FB98] hover:underline pt-1"
                  >
                    Edit item
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
