import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Monitor,
  Smartphone,
} from 'lucide-react';
import type {
  BusinessCard,
  CardAppearance,
  GuildType,
  PlanId,
  QrConfig,
  TemplateId,
} from '../types';
import { GUILD_PRESETS, resolveTemplateConfig } from '../templates/registry';
import {
  canCreateAnotherCard,
  getPlanConfig,
  isTemplateAllowedOnPlan,
} from '../lib/plans';
import { cardRepository } from '../lib/repository';
import { resolveQrConfig } from '../lib/qr';
import { generateSlugFromName, toEnglishDigits } from '../lib/slug';
import { copyToClipboard, getPublicCardUrl } from '../lib/share';
import { CardRenderer } from './CardRenderer';
import { QrStudio } from './QrStudio';
import { WizardStep1 } from './WizardStep1';
import { WizardStep2 } from './WizardStep2';
import { WizardStep3 } from './WizardStep3';
import { WizardStep4 } from './WizardStep4';

interface WizardPageProps {
  initialGuild?: GuildType;
  initialTemplateId?: TemplateId;
  editingCard?: BusinessCard | null;
  userPlan?: PlanId;
  savedCardCount?: number;
  isAuthenticated?: boolean;
  onRequireAuth?: (reason?: string) => void;
  onOpenPricing?: () => void;
  onSaved: (saved: BusinessCard) => void;
  onOpenCard: (slug: string) => void;
  onOpenPrint: (card: BusinessCard) => void;
  onCancel: () => void;
}

const STEPS = [
  { id: 1, title: 'صنف، قالب و ظاهر' },
  { id: 2, title: 'اطلاعات تماس' },
  { id: 3, title: 'تصاویر و شبکه‌ها' },
  { id: 4, title: 'آدرس، QR و انتشار' },
];

function createEmptyDraft(
  guild: GuildType = 'shop',
  templateId: TemplateId = 'glass'
): BusinessCard {
  const tpl = resolveTemplateConfig(templateId);
  const now = new Date().toISOString();
  return {
    id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    slug: '',
    guild,
    templateId: tpl.id,
    fullName: '',
    jobTitle: '',
    companyName: '',
    bio: '',
    phone: '',
    email: '',
    website: '',
    address: '',
    bankCardNumber: '',
    workingHours: '',
    socials: {},
    maps: {},
    floatingLocation: guild === 'personal',
    appearance: { ...tpl.defaultAppearance },
    qr: resolveQrConfig(),
    createdAt: now,
    updatedAt: now,
  };
}

export const WizardPage: React.FC<WizardPageProps> = ({
  initialGuild,
  initialTemplateId,
  editingCard,
  userPlan = 'free',
  savedCardCount = 0,
  isAuthenticated = false,
  onRequireAuth,
  onOpenPricing,
  onSaved,
  onOpenCard,
  onOpenPrint,
  onCancel,
}) => {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<BusinessCard>(() => {
    if (editingCard) return editingCard;
    return createEmptyDraft(
      initialGuild ?? 'shop',
      initialTemplateId ?? 'glass'
    );
  });

  const [step2Errors, setStep2Errors] = useState<Record<string, string>>({});
  const [slugError, setSlugError] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [publishedCard, setPublishedCard] = useState<BusinessCard | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>(
    'desktop'
  );

  const planConfig = getPlanConfig(userPlan);
  const quotaReached = !editingCard && !canCreateAnotherCard(userPlan, savedCardCount);
  const templateBlocked = !isTemplateAllowedOnPlan(userPlan, draft.templateId);

  useEffect(() => {
    if (editingCard) {
      setDraft(editingCard);
    }
  }, [editingCard]);

  const updateDraft = (patch: Partial<BusinessCard>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectGuild = (guild: GuildType) => {
    updateDraft({
      guild,
      floatingLocation: guild === 'personal',
    });
  };

  const handleSelectTemplate = (templateId: TemplateId) => {
    const tpl = resolveTemplateConfig(templateId);
    setDraft((prev) => ({
      ...prev,
      templateId: tpl.id,
      appearance: { ...tpl.defaultAppearance },
    }));
  };

  const handleFillGuildSample = (guildId: GuildType) => {
    const preset = GUILD_PRESETS.find((g) => g.id === guildId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      ...preset.sampleData,
      slug: prev.slug || generateSlugFromName(preset.sampleData.fullName),
    }));
  };

  const handleChangeAppearance = (patch: Partial<CardAppearance>) => {
    setDraft((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, ...patch },
    }));
  };

  const handleResetAppearance = () => {
    const tpl = resolveTemplateConfig(draft.templateId);
    setDraft((prev) => ({
      ...prev,
      appearance: { ...tpl.defaultAppearance },
    }));
  };

  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!draft.fullName.trim()) {
      errs.fullName = 'لطفاً نام یا عنوان کسب‌وکار را وارد کنید.';
    }
    const digits = toEnglishDigits(draft.phone || '').replace(/\D/g, '');
    if (digits.length < 7) {
      errs.phone = 'لطفاً شماره تماس معتبر وارد کنید.';
    }
    setStep2Errors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = async () => {
    if (step === 2 && !validateStep2()) {
      return;
    }

    if (step === 3 && !draft.slug) {
      updateDraft({
        slug: generateSlugFromName(draft.fullName || draft.companyName || 'kart'),
      });
    }

    if (step < 4) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onCancel();
    }
  };

  const handlePublish = async () => {
    setPublishError(null);

    if (!validateStep2()) {
      setStep(2);
      return;
    }

    if (quotaReached) {
      setPublishError(
        `ظرفیت پلن ${planConfig.nameFa} شما (${planConfig.maxCards} کارت) تکمیل شده است. برای ساخت کارت جدید، پلن خود را ارتقا دهید.`
      );
      return;
    }

    if (templateBlocked) {
      setPublishError(
        `قالب «${resolveTemplateConfig(draft.templateId).nameFa}» ویژه پلن حرفه‌ای و سازمانی است. می‌توانید به گام ۱ برگردید و قالب رایگان انتخاب کنید یا پلن خود را ارتقا دهید.`
      );
      return;
    }

    const finalSlug =
      draft.slug.trim() ||
      generateSlugFromName(draft.fullName || draft.companyName);

    if (finalSlug.length < 3) {
      setSlugError('نامک آدرس باید حداقل ۳ کاراکتر انگلیسی داشته باشد.');
      return;
    }

    setIsSaving(true);
    setSlugError(null);

    try {
      const available = await cardRepository.isSlugAvailable(finalSlug, draft.id);
      if (!available) {
        setSlugError('این نامک قبلاً استفاده شده است؛ لطفاً عبارت دیگری انتخاب کنید.');
        setIsSaving(false);
        return;
      }

      const saved = await cardRepository.saveCard({
        ...draft,
        slug: finalSlug,
      });
      setPublishedCard(saved);
      onSaved(saved);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      let friendlyMessage = 'ذخیره کارت با خطا مواجه شد. لطفاً دوباره تلاش کنید.';
      if (err instanceof Error && err.message) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed?.error) {
            friendlyMessage = parsed.error.includes('permission')
              ? 'دسترسی ذخیره کارت تایید نشد. لطفاً دوباره وارد حساب شوید و تلاش کنید.'
              : parsed.error.includes('offline')
              ? 'ارتباط با سرور برقرار نشد. وضعیت اینترنت یا فیلترشکن خود را بررسی کرده و دوباره تلاش کنید.'
              : parsed.error;
          } else {
            friendlyMessage = err.message;
          }
        } catch {
          friendlyMessage = err.message;
        }
      }
      setPublishError(friendlyMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const activeTemplate = resolveTemplateConfig(draft.templateId);

  if (publishedCard) {
    const publicUrl = getPublicCardUrl(publishedCard);
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="p-5 sm:p-10 rounded-3xl glass-surface space-y-7">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl glass-socket text-teal-700 dark:text-cyan-300 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white">
              کارت ویزیت شما با موفقیت منتشر شد
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md leading-relaxed">
              {publishedCard.ownerId
                ? 'صفحه عمومی کارت روی سرور ثبت شد و با اسکن کد QR برای تمام کاربران و مهمانان قابل مشاهده است.'
                : 'لینک و کد QR اختصاصی شما بلافاصله برای اسکن توسط همه کاربران و مهمانان آماده است. کد QR را می‌توانید زیر همین بخش تنظیم و دانلود کنید.'}
            </p>
          </div>

          <div className="max-w-md mx-auto p-4 sm:p-5 rounded-3xl glass-well">
            <CardRenderer card={publishedCard} />
          </div>

          <div className="max-w-lg mx-auto space-y-3">
            <div
              dir="ltr"
              className="px-4 py-3 rounded-2xl glass-well-sm text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 overflow-hidden"
            >
              <span className="truncate font-mono">{publicUrl}</span>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(publicUrl);
                  if (ok) {
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  }
                }}
                className="px-3.5 py-2 rounded-xl glass-btn text-slate-900 dark:text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'کپی شد' : 'کپی لینک'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenCard(publishedCard.slug)}
                className="flex-1 px-5 py-3 min-h-[46px] rounded-xl glass-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                مشاهده صفحه عمومی کارت
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-3 min-h-[46px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-sm font-bold"
              >
                بازگشت به خانه
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8 rounded-3xl glass-surface">
          <QrStudio
            card={publishedCard}
            userPlan={userPlan}
            onChangeQr={async (nextQr: QrConfig) => {
              const nextCard = { ...publishedCard, qr: nextQr };
              setPublishedCard(nextCard);
              try {
                await cardRepository.saveCard(nextCard);
                onSaved(nextCard);
              } catch (err) {
                console.warn('QR update sync skipped:', err);
              }
            }}
            onSyncAppearance={async (patch: Partial<CardAppearance>) => {
              const nextCard = {
                ...publishedCard,
                appearance: { ...publishedCard.appearance, ...patch },
              };
              setPublishedCard(nextCard);
              try {
                await cardRepository.saveCard(nextCard);
                onSaved(nextCard);
              } catch (err) {
                console.warn('Appearance update sync skipped:', err);
              }
            }}
            onUploadLogo={async (logoDataUrl: string) => {
              const nextCard = { ...publishedCard, logoDataUrl };
              setPublishedCard(nextCard);
              try {
                await cardRepository.saveCard(nextCard);
                onSaved(nextCard);
              } catch (err) {
                console.warn('Logo upload sync skipped:', err);
              }
            }}
            onOpenPrint={() => onOpenPrint(publishedCard)}
            onOpenPricing={onOpenPricing}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Stepper Header */}
      <div className="mb-8 p-4 sm:p-6 rounded-3xl glass-surface">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
              {editingCard ? 'ویرایش کارت ویزیت' : 'ساخت کارت ویزیت الکترونیکی'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-0.5">
              گام {step} از ۴ · {STEPS[step - 1].title}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowMobilePreview((v) => !v)}
            className="lg:hidden px-3.5 py-2 min-h-[42px] rounded-xl glass-btn text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            {showMobilePreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showMobilePreview ? 'بستن پیش‌نمایش' : 'پیش‌نمایش زنده کارت'}
          </button>
        </div>

        {/* 4-Step Progress Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((item) => {
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id <= step || (item.id > 2 && validateStep2())) {
                    setStep(item.id);
                  }
                }}
                className={`px-3.5 py-3 rounded-2xl text-right flex items-center gap-2.5 transition-all ${
                  isActive
                    ? 'glass-tab-active'
                    : isCompleted
                    ? 'glass-card text-teal-800 dark:text-cyan-300'
                    : 'glass-btn text-slate-700 dark:text-slate-300'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : isCompleted
                      ? 'bg-teal-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'glass-well-sm text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.id}
                </span>
                <span className="text-xs font-bold truncate">{item.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Collapsible Live Preview */}
      {showMobilePreview && (
        <div className="lg:hidden mb-6 p-4 rounded-3xl glass-surface">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-3">
            پیش‌نمایش زنده ({activeTemplate.nameFa})
          </p>
          <div className="p-3 rounded-2xl glass-well">
            <CardRenderer card={draft} interactiveLinks={false} />
          </div>
        </div>
      )}

      {/* Main Split: Form + Sticky Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Area */}
        <section className="lg:col-span-7 p-4 sm:p-6 md:p-8 rounded-3xl glass-surface">
          {!isAuthenticated && (
            <div className="mb-6 p-4 rounded-2xl glass-well-sm flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                برای ذخیره ابری کارت در حساب شخصی و آمار بازدید، وارد حساب کاربری شوید.
              </span>
              {onRequireAuth && (
                <button
                  type="button"
                  onClick={() =>
                    onRequireAuth('برای ذخیره ابری و همگام‌سازی کارت‌ها وارد شوید.')
                  }
                  className="px-3.5 py-2 rounded-xl glass-btn-primary text-xs font-bold whitespace-nowrap shrink-0"
                >
                  ورود / ثبت‌نام
                </button>
              )}
            </div>
          )}

          {step === 1 && (
            <WizardStep1
              draft={draft}
              userPlan={userPlan}
              onSelectGuild={handleSelectGuild}
              onSelectTemplate={handleSelectTemplate}
              onFillGuildSample={handleFillGuildSample}
              onChangeAppearance={handleChangeAppearance}
              onResetAppearance={handleResetAppearance}
            />
          )}

          {step === 2 && (
            <WizardStep2
              draft={draft}
              onChange={updateDraft}
              errors={step2Errors}
            />
          )}

          {step === 3 && <WizardStep3 draft={draft} onChange={updateDraft} />}

          {step === 4 && (
            <WizardStep4
              draft={draft}
              userPlan={userPlan}
              onChangeAppearance={handleChangeAppearance}
              onChangeSlug={(slug) => {
                setSlugError(null);
                updateDraft({ slug });
              }}
              onChangeQr={(qr) => updateDraft({ qr })}
              onUploadLogo={(logoDataUrl) => updateDraft({ logoDataUrl })}
              onOpenPrint={() => {
                const effectiveSlug =
                  draft.slug.trim() ||
                  generateSlugFromName(draft.fullName || draft.companyName || 'preview');
                onOpenPrint({ ...draft, slug: effectiveSlug });
              }}
              onOpenPricing={onOpenPricing}
              slugError={slugError}
            />
          )}

          {(quotaReached || templateBlocked || publishError) && (
            <div
              role="alert"
              className="mt-6 p-4 rounded-2xl glass-well-sm bg-amber-500/10 border border-amber-500/35 text-amber-900 dark:text-amber-200 text-xs space-y-2.5"
            >
              <div className="flex items-start gap-2">
                {templateBlocked ? (
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <p className="leading-relaxed font-medium">
                  {publishError ||
                    (quotaReached
                      ? `در پلن ${planConfig.nameFa} امکان ساخت بیش از ${planConfig.maxCards} کارت فعال وجود ندارد.`
                      : `قالب «${activeTemplate.nameFa}» مخصوص پلن حرفه‌ای و سازمانی است. پیش‌نمایش آن را می‌توانید ببینید و برای انتشار، پلن را ارتقا دهید یا قالب رایگان برگزینید.`)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {onOpenPricing && (
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="px-3.5 py-2 rounded-xl glass-btn-primary text-xs font-bold whitespace-nowrap"
                  >
                    مشاهده پلن‌ها و ارتقا
                  </button>
                )}
                {templateBlocked && step !== 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPublishError(null);
                      setStep(1);
                    }}
                    className="px-3.5 py-2 rounded-xl glass-btn font-semibold whitespace-nowrap"
                  >
                    بازگشت و انتخاب قالب رایگان
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="mt-8 pt-5 border-t border-slate-300/40 dark:border-cyan-200/15 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handlePrev}
              className="px-4 py-2.5 min-h-[46px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowRight className="w-4 h-4" />
              {step === 1 ? 'انصراف' : 'مرحله قبل'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 sm:flex-initial justify-center px-5 sm:px-6 py-2.5 min-h-[46px] rounded-xl glass-btn-primary text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                مرحله بعد
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={handlePublish}
                className="flex-1 sm:flex-initial justify-center px-5 sm:px-6 py-2.5 min-h-[46px] rounded-xl glass-btn-primary disabled:opacity-60 text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isSaving ? 'در حال انتشار...' : 'انتشار و ساخت کارت'}
              </button>
            )}
          </div>
        </section>

        {/* Desktop Live Preview Panel with Mobile/Desktop Toggle */}
        <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
          <div className="p-6 rounded-3xl glass-surface space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold text-slate-800 dark:text-white block">
                  پیش‌نمایش زنده کارت
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-300">
                  قالب {activeTemplate.nameFa}
                </span>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-well-sm">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  title="نمای دسکتاپ"
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all ${
                    previewViewport === 'desktop'
                      ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  دسکتاپ
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  title="نمای موبایل"
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all ${
                    previewViewport === 'mobile'
                      ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  موبایل
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl glass-well flex justify-center">
              <div
                className={`w-full transition-all ${
                  previewViewport === 'mobile' ? 'max-w-[330px]' : 'max-w-full'
                }`}
              >
                <CardRenderer card={draft} interactiveLinks={false} />
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-300 text-center">
              {activeTemplate.supportsInteractiveHint ||
                'نمایش دقیق خروجی نهایی در صفحه عمومی موبایل و دسکتاپ'}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
