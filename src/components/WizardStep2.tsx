import React from 'react';
import type { BusinessCard } from '../types';

interface WizardStep2Props {
  draft: BusinessCard;
  onChange: (patch: Partial<BusinessCard>) => void;
  errors: Record<string, string>;
}

const inputBase =
  'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl glass-input text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-slate-400';

export const WizardStep2: React.FC<WizardStep2Props> = ({
  draft,
  onChange,
  errors,
}) => {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          اطلاعات هویتی و تماس
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
          هر تغییری که ایجاد کنید، هم‌زمان در پیش‌نمایش کارت نمایش داده می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            نام و نام خانوادگی / عنوان برند <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={draft.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            placeholder="مثلاً: دکتر مریم کاظمی یا کافه شهرزاد"
            className={inputBase}
          />
          {errors.fullName && (
            <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            سمت یا تخصص
          </label>
          <input
            type="text"
            value={draft.jobTitle}
            onChange={(e) => onChange({ jobTitle: e.target.value })}
            placeholder="مثلاً: وکیل پایه یک / طراح رابط کاربری"
            className={inputBase}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            نام شرکت یا مجموعه
          </label>
          <input
            type="text"
            value={draft.companyName}
            onChange={(e) => onChange({ companyName: e.target.value })}
            placeholder="مثلاً: کلینیک تخصصی مهرآوا"
            className={inputBase}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            شماره تماس <span className="text-rose-600">*</span>
          </label>
          <input
            type="tel"
            dir="ltr"
            value={draft.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="09123456789"
            className={`${inputBase} text-left`}
          />
          {errors.phone && (
            <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            ایمیل
          </label>
          <input
            type="email"
            dir="ltr"
            value={draft.email || ''}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="name@example.ir"
            className={`${inputBase} text-left`}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            وب‌سایت
          </label>
          <input
            type="url"
            dir="ltr"
            value={draft.website || ''}
            onChange={(e) => onChange({ website: e.target.value })}
            placeholder="https://example.ir"
            className={`${inputBase} text-left`}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            ساعات کاری
          </label>
          <input
            type="text"
            value={draft.workingHours || ''}
            onChange={(e) => onChange({ workingHours: e.target.value })}
            placeholder="مثلاً: شنبه تا چهارشنبه ۹ تا ۱۸"
            className={inputBase}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
            شماره کارت بانکی (اختیاری)
          </label>
          <input
            type="text"
            dir="ltr"
            inputMode="numeric"
            maxLength={19}
            value={draft.bankCardNumber || ''}
            onChange={(e) => onChange({ bankCardNumber: e.target.value })}
            placeholder="6037997500001234"
            className={`${inputBase} text-left tabular-nums-fa`}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
          آدرس کامل
        </label>
        <input
          type="text"
          value={draft.address || ''}
          onChange={(e) => onChange({ address: e.target.value })}
          placeholder="تهران، خیابان ولیعصر، بالاتر از پارک ساعی، پلاک ۲۱۰"
          className={inputBase}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
          توضیح کوتاه / معرفی خدمات (اختیاری)
        </label>
        <textarea
          rows={2}
          value={draft.bio || ''}
          onChange={(e) => onChange({ bio: e.target.value })}
          placeholder="جمله کوتاهی درباره خدمات یا تخصص خود بنویسید..."
          className={`${inputBase} min-h-[76px] py-2`}
        />
      </div>
    </div>
  );
};
