import React, { useState } from 'react';
import { Eye, EyeOff, ImagePlus, MapPin, Trash2 } from 'lucide-react';
import type { BusinessCard, CardLocation, MapLinks, SocialLinks } from '../types';
import { auth } from '../lib/firebase';
import { uploadCardAssetDataUrl } from '../lib/firebaseStorage';
import { compressImageToDataUrl } from '../lib/image';
import { extractCoordsFromMapUrl, SOCIAL_PLATFORMS } from '../lib/share';
import { SocialGlyph } from './SocialIcon';
import { LeafletMap } from './LeafletMap';

interface WizardStep3Props {
  draft: BusinessCard;
  onChange: (patch: Partial<BusinessCard>) => void;
}

const inputBase =
  'w-full px-3.5 py-2.5 min-h-[44px] rounded-xl glass-input text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-slate-400';

export const WizardStep3: React.FC<WizardStep3Props> = ({ draft, onChange }) => {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<'avatarDataUrl' | 'logoDataUrl' | null>(null);

  const handleImageUpload = async (
    file: File | undefined,
    field: 'avatarDataUrl' | 'logoDataUrl'
  ) => {
    if (!file) return;
    setUploadError(null);
    setUploadingField(field);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.88);
      const uid = auth.currentUser?.uid;
      if (uid) {
        try {
          const storageUrl = await uploadCardAssetDataUrl(
            uid,
            draft.id,
            field === 'avatarDataUrl' ? 'avatar' : 'logo',
            dataUrl
          );
          onChange({ [field]: storageUrl });
          return;
        } catch {
          // Fallback to local compressed dataUrl until user signs in or Storage is enabled
        }
      }
      onChange({ [field]: dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'خطا در بارگذاری تصویر');
    } finally {
      setUploadingField(null);
    }
  };

  const updateSocial = (key: keyof SocialLinks, value: string) => {
    onChange({
      socials: {
        ...draft.socials,
        [key]: value,
      },
    });
  };

  const updateMap = (key: keyof MapLinks, value: string) => {
    const extracted = extractCoordsFromMapUrl(value);
    onChange({
      maps: {
        ...draft.maps,
        [key]: value,
      },
      ...(extracted ? { location: extracted } : {}),
    });
  };

  const updateLocation = (location: CardLocation | undefined) => {
    onChange({ location });
  };

  return (
    <div className="space-y-8">
      {/* Media Uploads */}
      <div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-zinc-100">
          تصویر پروفایل و لوگوی کسب‌وکار
        </h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-4">
          تصاویر به‌صورت خودکار بهینه‌سازی می‌شوند تا کارت ویزیت روی موبایل سریع باز شود.
        </p>

        {uploadError && (
          <p className="text-xs text-rose-600 mb-3">{uploadError}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Avatar Upload */}
          <div className="p-4 rounded-2xl glass-card flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {draft.avatarDataUrl ? (
                <img
                  src={draft.avatarDataUrl}
                  alt="پیش‌نمایش عکس"
                  className="w-12 h-12 rounded-xl object-cover shadow-sm shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl glass-socket-inset flex items-center justify-center text-slate-400 shrink-0">
                  <ImagePlus className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  عکس پرسنلی / نمایه
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                  {uploadingField === 'avatarDataUrl'
                    ? 'در حال بهینه‌سازی...'
                    : draft.avatarDataUrl
                    ? 'بارگذاری شده'
                    : 'PNG یا JPG'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <label className="px-3.5 py-2.5 min-h-[44px] inline-flex items-center rounded-xl glass-btn text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                انتخاب
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleImageUpload(e.target.files?.[0], 'avatarDataUrl')}
                />
              </label>
              {draft.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ avatarDataUrl: undefined })}
                  aria-label="حذف عکس"
                  className="w-11 h-11 rounded-xl glass-btn text-rose-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Logo Upload */}
          <div className="p-4 rounded-2xl glass-card flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {draft.logoDataUrl ? (
                <img
                  src={draft.logoDataUrl}
                  alt="پیش‌نمایش لوگو"
                  className="w-12 h-12 rounded-xl object-contain glass-well-sm p-1 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl glass-socket-inset flex items-center justify-center text-slate-400 shrink-0">
                  <ImagePlus className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  لوگوی مجموعه
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                  {uploadingField === 'logoDataUrl'
                    ? 'در حال بهینه‌سازی...'
                    : draft.logoDataUrl
                    ? 'بارگذاری شده'
                    : 'ترجیحاً پس‌زمینه شفاف'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <label className="px-3.5 py-2.5 min-h-[44px] inline-flex items-center rounded-xl glass-btn text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                انتخاب
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleImageUpload(e.target.files?.[0], 'logoDataUrl')}
                />
              </label>
              {draft.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ logoDataUrl: undefined })}
                  aria-label="حذف لوگو"
                  className="w-11 h-11 rounded-xl glass-btn text-rose-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Social Networks */}
      <div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
          شبکه‌های اجتماعی و پیام‌رسان‌ها
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">
          آیدی کاربری یا لینک کامل هر پیام‌رسان را وارد کنید. موارد خالی در کارت نمایش داده نمی‌شوند.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {SOCIAL_PLATFORMS.map((platform) => (
            <div key={platform.key}>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                <SocialGlyph platform={platform.key} className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
                <span>{platform.labelFa}</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.socials[platform.key] || ''}
                onChange={(e) => updateSocial(platform.key, e.target.value)}
                placeholder={platform.placeholder}
                className={`${inputBase} text-left`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Map Picker + Map Links */}
      <div className="space-y-4">
        <div>
          <h3 className="flex items-center gap-1.5 text-base font-extrabold text-slate-900 dark:text-white mb-1">
            <MapPin className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
            انتخاب موقعیت مکانی روی نقشه و لینک مسیریابی
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            موقعیت کسب‌وکار را روی نقشه مشخص کنید تا در صفحه عمومی نمایش داده شود و مسیریابی خودکار به نشان، بلد و گوگل‌مپ فعال گردد.
          </p>
        </div>

        <LeafletMap
          location={draft.location}
          editable={true}
          onChange={updateLocation}
          heightClass="h-64"
        />

        <div className="p-4 rounded-2xl glass-well flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800 dark:text-white">
              نمایش این کارت در صفحه «جستجوی کارت‌های نزدیک من»
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              تنظیم حریم خصوصی: فقط در صورت داشتن موقعیت مکانی و فعال بودن این گزینه، کارت شما روی نقشه جستجوی اطراف دیده می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                nearbyVisible: draft.nearbyVisible === false ? true : false,
              })
            }
            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              draft.nearbyVisible !== false
                ? 'glass-btn-primary'
                : 'glass-btn text-slate-700 dark:text-slate-200'
            }`}
          >
            {draft.nearbyVisible !== false ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                فعال
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                مخفی
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              لینک اختصاصی نشان (اختیاری)
            </label>
            <input
              type="url"
              dir="ltr"
              value={draft.maps.neshan || ''}
              onChange={(e) => updateMap('neshan', e.target.value)}
              placeholder="https://nshn.ir/..."
              className={`${inputBase} text-left`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              لینک اختصاصی بلد (اختیاری)
            </label>
            <input
              type="url"
              dir="ltr"
              value={draft.maps.balad || ''}
              onChange={(e) => updateMap('balad', e.target.value)}
              placeholder="https://balad.ir/p/..."
              className={`${inputBase} text-left`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              لینک اختصاصی گوگل‌مپ (اختیاری)
            </label>
            <input
              type="url"
              dir="ltr"
              value={draft.maps.googleMaps || ''}
              onChange={(e) => updateMap('googleMaps', e.target.value)}
              placeholder="https://maps.app.goo.gl/..."
              className={`${inputBase} text-left`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
