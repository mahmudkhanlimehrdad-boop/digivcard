import React from 'react';
import { ExternalLink, MapPin, X } from 'lucide-react';
import type { MapProviderLink } from '../lib/share';

interface MapPickerModalProps {
  isOpen: boolean;
  address?: string;
  providers: MapProviderLink[];
  onClose: () => void;
}

export const MapPickerModal: React.FC<MapPickerModalProps> = ({
  isOpen,
  address,
  providers,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="انتخاب اپلیکیشن مسیریابی"
    >
      <div
        className="glass-surface w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="glass-socket-inset w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">
              انتخاب نقشه برای مسیریابی
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="glass-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {address && (
          <p className="glass-well-sm text-xs text-slate-700 dark:text-zinc-300 leading-relaxed p-3 rounded-xl">
            {address}
          </p>
        )}

        <div className="space-y-2.5">
          {providers.map((p) => (
            <a
              key={p.key}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className={`w-full px-4 py-3 min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-between shadow-md transition-opacity hover:opacity-95 ${p.accentClass}`}
            >
              <span>{p.labelFa}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};
