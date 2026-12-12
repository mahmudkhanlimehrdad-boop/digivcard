import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { BusinessCard, CardAppearance, PlanId, QrConfig } from '../types';
import { resolveTemplateConfig } from '../templates/registry';
import { generateSlugFromName, sanitizeSlug } from '../lib/slug';
import { QrStudio } from './QrStudio';

interface WizardStep4Props {
  draft: BusinessCard;
  userPlan?: PlanId;
  onChangeAppearance: (patch: Partial<CardAppearance>) => void;
  onChangeSlug: (slug: string) => void;
  onChangeQr: (qr: QrConfig) => void;
  onUploadLogo: (dataUrl: string) => void;
  onOpenPrint: () => void;
  onOpenPricing?: () => void;
  slugError: string | null;
}

export const WizardStep4: React.FC<WizardStep4Props> = ({
  draft,
  userPlan = 'free',
  onChangeAppearance,
  onChangeSlug,
  onChangeQr,
  onUploadLogo,
  onOpenPrint,
  onOpenPricing,
  slugError,
}) => {
  const tpl = resolveTemplateConfig(draft.templateId);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
          آدرس اختصاصی، کد QR و انتشار
        </h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          قالب فعال: «{tpl.nameFa}» · نشانی کارت و استایل کد QR را پیش از انتشار نهایی بررسی کنید.
        </p>
      </div>

      {/* Public Slug */}
      <div className="p-4 sm:p-5 rounded-2xl glass-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
            آدرس اختصاصی صفحه عمومی کارت <span className="text-rose-500">*</span>
          </label>
          <button
            type="button"
            onClick={() =>
              onChangeSlug(generateSlugFromName(draft.fullName || draft.companyName))
            }
            className="text-xs font-bold text-teal-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            ساخت خودکار از نام
          </button>
        </div>

        <div
          className="flex items-center rounded-xl glass-input overflow-hidden"
          dir="ltr"
        >
          <span className="px-3.5 py-2.5 text-xs font-mono font-bold text-slate-500 dark:text-slate-300 border-r border-slate-300/40 dark:border-cyan-200/15 select-none">
            /c/
          </span>
          <input
            type="text"
            value={draft.slug}
            onChange={(e) => onChangeSlug(sanitizeSlug(e.target.value))}
            placeholder="my-business-card"
            className="min-w-0 flex-1 px-3 py-2.5 min-h-[44px] text-sm bg-transparent text-slate-900 dark:text-white focus:outline-none"
          />
        </div>
        {slugError ? (
          <p className="text-xs text-rose-500 mt-1.5">{slugError}</p>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-1.5">
            مشتریان شما از طریق این نشانی به کارت دسترسی خواهند داشت.
          </p>
        )}
      </div>

      {/* QR Code Studio */}
      <div className="pt-2 border-t border-slate-300/40 dark:border-cyan-200/15">
        <QrStudio
          card={draft}
          userPlan={userPlan}
          onChangeQr={onChangeQr}
          onSyncAppearance={onChangeAppearance}
          onUploadLogo={onUploadLogo}
          onOpenPrint={onOpenPrint}
          onOpenPricing={onOpenPricing}
        />
      </div>
    </div>
  );
};
