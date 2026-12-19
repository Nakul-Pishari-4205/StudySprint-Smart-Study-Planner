import React, { useEffect } from 'react';
import { ArrowRight, Info, X } from 'lucide-react';
import { NavSection } from '../types/study';
import { BoxDetailContent } from '../utils/boxDetails';

interface BoxDetailModalProps {
  detail: BoxDetailContent | null;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
}

export const BoxDetailModal: React.FC<BoxDetailModalProps> = ({
  detail,
  onClose,
  onNavigate,
}) => {
  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail, onClose]);

  if (!detail) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="box-detail-title"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] dark:bg-black/75"
        onClick={onClose}
      />

      <div className="ss-glow-box relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800/80 sm:gap-4 sm:px-5">
          <div>
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
              {detail.category}
            </p>
            <h2
              id="box-detail-title"
              className="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-zinc-50"
            >
              {detail.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card details"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
            {detail.summary}
          </p>

          {/* Metrics grid */}
          {detail.metrics.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:gap-3">
              {detail.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]"
                >
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {m.label}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Detailed breakdown rows */}
          {detail.rows.length > 0 && (
            <div>
              {detail.rowsTitle && (
                <h3 className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {detail.rowsTitle}
                </h3>
              )}
              <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 dark:divide-zinc-800/70 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
                {detail.rows.map((row, idx) => (
                  <div
                    key={`${row.title}-${idx}`}
                    className="flex items-start justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">
                        {row.title}
                      </p>
                      <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                        {row.meta}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono-tabular font-semibold text-orange-600 dark:text-orange-400">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* How it is calculated */}
          <div className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800/70 dark:bg-[#0F0F13] dark:text-zinc-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-orange-400" />
            <span>{detail.calculationNote}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 px-4 py-3.5 dark:border-zinc-800/80 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:min-h-[38px] sm:w-auto"
          >
            Close
          </button>
          {detail.actionLabel && detail.actionSection && (
            <button
              type="button"
              onClick={() => {
                const target = detail.actionSection!;
                onClose();
                onNavigate(target);
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap sm:min-h-[38px] sm:w-auto"
            >
              <span>{detail.actionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
