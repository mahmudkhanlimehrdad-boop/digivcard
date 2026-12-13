import React, { useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Printer,
  Radio,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { BusinessCard, CardStats, UserProfile } from '../types';
import { resolveTemplateConfig } from '../templates/registry';
import { canCreateAnotherCard, getPlanConfig } from '../lib/plans';
import { copyToClipboard, getPublicCardUrl } from '../lib/share';
import { toPersianDigits } from '../lib/slug';
import { DEMO_SHOWCASE_CARDS } from '../lib/seed';
import { CardRenderer } from './CardRenderer';

interface MyCardsSectionProps {
  cards: BusinessCard[];
  userProfile: UserProfile | null;
  cardStatsMap: Record<string, CardStats>;
  variant?: 'section' | 'hero';
  onOpenCard: (slug: string) => void;
  onOpenPrint: (card: BusinessCard) => void;
  onEditCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onSyncFloatingLocation?: (card: BusinessCard) => Promise<boolean>;
  onCreateNew: () => void;
  onOpenAuth: () => void;
  onOpenPricing: () => void;
}

const HERO_SAMPLE_INDICES = [1, 2, 0] as const;

export const MyCardsSection: React.FC<MyCardsSectionProps> = ({
  cards,
  userProfile,
  cardStatsMap,
  variant = 'section',
  onOpenCard,
  onOpenPrint,
  onEditCard,
  onDeleteCard,
  onSyncFloatingLocation,
  onCreateNew,
  onOpenAuth,
  onOpenPricing,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncingLocId, setSyncingLocId] = useState<string | null>(null);
  const [syncedLocId, setSyncedLocId] = useState<string | null>(null);
  const [heroDemoIdx, setHeroDemoIdx] = useState<number>(0);
  const plan = getPlanConfig(userProfile?.plan);
  const canAddMore = canCreateAnotherCard(userProfile?.plan, cards.length);
  const isHero = variant === 'hero';

  const handleCopy = async (card: BusinessCard) => {
    const ok = await copyToClipboard(getPublicCardUrl(card));
    if (ok) {
      setCopiedId(card.id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleSyncFloating = async (card: BusinessCard) => {
    if (!onSyncFloatingLocation) return;
    setSyncingLocId(card.id);
    const ok = await onSyncFloatingLocation(card);
    setSyncingLocId(null);
    if (ok) {
      setSyncedLocId(card.id);
      setTimeout(() => setSyncedLocId(null), 2000);
    }
  };

  const activeHeroSample =
    DEMO_SHOWCASE_CARDS[HERO_SAMPLE_INDICES[heroDemoIdx]] ?? DEMO_SHOWCASE_CARDS[1];

  return (
    <section
      id="my-cards"
      className={
        isHero
          ? 'scroll-mt-20 p-4 sm:p-6 rounded-3xl glass-surface space-y-4'
          : 'scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-12'
      }
    >
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isHero
            ? 'pb-3 border-b border-slate-300/40 dark:border-cyan-200/15'
            : 'p-5 sm:p-6 rounded-3xl glass-surface mb-6 gap-4'
        }`}
      >
        <div className="min-w-0">
          <h2
            className={
              isHero
                ? 'text-lg sm:text-xl font-black text-slate-950 dark:text-white'
                : 'text-xl sm:text-2xl font-black text-slate-950 dark:text-white'
            }
          >
            {cards.length === 0 && isHero ? 'پیش‌نمایش زنده و کارت‌های شما' : 'کارت‌های ساخته‌شده شما'}
          </h2>
          {userProfile ? (
            <div className="text-xs sm:text-sm mt-1 flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-200">
              <span>پلن فعلی: {plan.nameFa}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums-fa">
                {toPersianDigits(cards.length)} از{' '}
                {plan.maxCards === null ? 'نامحدود' : toPersianDigits(plan.maxCards)} کارت
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenPricing}
                className="text-teal-700 dark:text-cyan-300 font-semibold hover:underline"
              >
                مدیریت و ارتقای پلن
              </button>
            </div>
          ) : (
            <p className="text-xs sm:text-sm mt-1 text-slate-700 dark:text-slate-200">
              برای ذخیره ابری کارت‌ها، آپلود لوگو و آمار بازدید،{' '}
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-teal-700 dark:text-cyan-300 font-semibold hover:underline"
              >
                وارد حساب کاربری شوید
              </button>
              .
            </p>
          )}
        </div>

        {canAddMore ? (
          <button
            type="button"
            onClick={onCreateNew}
            className="px-4 py-2.5 min-h-[42px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            ساخت کارت جدید
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenPricing}
            className="px-4 py-2.5 min-h-[42px] rounded-xl glass-btn-primary text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            ارتقای پلن برای ساخت کارت بیشتر
          </button>
        )}
      </div>

      {cards.length === 0 ? (
        isHero ? (
          <div className="space-y-4">
            {/* Switcher for interactive 3D hero showcase */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-well-sm">
                {HERO_SAMPLE_INDICES.map((seedIdx, idx) => {
                  const seed = DEMO_SHOWCASE_CARDS[seedIdx];
                  const tplName = resolveTemplateConfig(seed.templateId).nameFa;
                  const active = heroDemoIdx === idx;
                  return (
                    <button
                      key={seed.id}
                      type="button"
                      onClick={() => setHeroDemoIdx(idx)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                        active
                          ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tplName}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onOpenCard(activeHeroSample.slug)}
                className="text-xs font-bold text-teal-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                مشاهده خروجی واقعی
              </button>
            </div>

            {/* Smoked Glass 3D Display Well */}
            <div className="p-4 sm:p-5 rounded-2xl glass-well glass-stage-3d">
              <div className="glass-tilt-showcase max-w-[420px] mx-auto">
                <CardRenderer card={activeHeroSample} compact />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                هنوز کارتی نساخته‌اید؟ در ۲ دقیقه نسخه اختصاصی خودتان را بسازید.
              </p>
              <button
                type="button"
                onClick={onCreateNew}
                className="px-4 py-2.5 min-h-[42px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                ساخت اولین کارت رایگان
              </button>
            </div>
          </div>
        ) : (
          <div className="p-8 rounded-2xl glass-surface text-center space-y-3">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              هنوز کارت ویزیتی نساخته‌اید.
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              با انتخاب یکی از قالب‌های آماده یا زدن دکمه زیر، در چند دقیقه اولین کارت خود را بسازید تا همین‌جا نمایش داده شود.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="px-5 py-2.5 min-h-[44px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              ساخت اولین کارت رایگان
            </button>
          </div>
        )
      ) : (
        <div
          className={
            isHero
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 lg:max-h-[470px] lg:overflow-y-auto p-1.5'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
          }
        >
          {cards.map((card) => {
            const tplName = resolveTemplateConfig(card.templateId).nameFa;
            const stats = cardStatsMap[card.id];

            return (
              <div
                key={card.id}
                className={`${
                  isHero ? 'p-4 rounded-2xl glass-card' : 'p-5 rounded-2xl glass-card glass-card-interactive'
                } flex flex-col justify-between gap-3.5`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">
                        {card.fullName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {card.jobTitle}
                        {card.companyName ? ` · ${card.companyName}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span>قالب {tplName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate" dir="ltr">
                      /c/{card.slug}
                    </span>
                  </div>

                  {(card.floatingLocation || card.guild === 'personal') && (
                    <div className="p-2.5 rounded-xl glass-well-sm flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-teal-800 dark:text-cyan-300 min-w-0 truncate">
                        <Radio className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                        <span className="truncate">موقعیت شناور فعال</span>
                      </span>
                      {onSyncFloatingLocation && (
                        <button
                          type="button"
                          disabled={syncingLocId === card.id}
                          onClick={() => handleSyncFloating(card)}
                          className="px-2.5 py-1 rounded-lg glass-btn text-[10px] font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          {syncedLocId === card.id ? (
                            <>
                              <Check className="w-3 h-3 text-teal-600 dark:text-cyan-300" />
                              ثبت شد
                            </>
                          ) : (
                            <>
                              <RefreshCw
                                className={`w-3 h-3 ${
                                  syncingLocId === card.id ? 'animate-spin' : ''
                                }`}
                              />
                              همگام‌سازی مکان
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {userProfile && stats && (
                    <div className="pt-2.5 border-t border-slate-300/40 dark:border-cyan-200/15 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <BarChart3 className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
                          آمار کارت
                        </span>
                        <span className="tabular-nums-fa font-bold text-slate-900 dark:text-white">
                          {toPersianDigits(stats.totalViews)} بازدید
                        </span>
                      </div>

                      {plan.allowDetailedStats ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-center text-slate-600 dark:text-slate-300 pt-1">
                          <div className="p-2 rounded-xl glass-well-sm">
                            <span className="block font-bold text-slate-900 dark:text-white tabular-nums-fa">
                              {toPersianDigits(stats.totalCalls)}
                            </span>
                            <span>تماس</span>
                          </div>
                          <div className="p-2 rounded-xl glass-well-sm">
                            <span className="block font-bold text-slate-900 dark:text-white tabular-nums-fa">
                              {toPersianDigits(stats.totalVCardDownloads)}
                            </span>
                            <span>مخاطب</span>
                          </div>
                          <div className="p-2 rounded-xl glass-well-sm">
                            <span className="block font-bold text-slate-900 dark:text-white tabular-nums-fa">
                              {toPersianDigits(stats.totalMapClicks)}
                            </span>
                            <span>مسیر</span>
                          </div>
                          <div className="p-2 rounded-xl glass-well-sm">
                            <span className="block font-bold text-slate-900 dark:text-white tabular-nums-fa">
                              {toPersianDigits(stats.totalShares)}
                            </span>
                            <span>اشتراک</span>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenPricing}
                          className="text-[11px] text-teal-700 dark:text-cyan-300 hover:underline"
                        >
                          آمار کامل کلیک‌ها با ارتقای پلن
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-300/40 dark:border-cyan-200/15 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCard(card.slug)}
                    className="px-3.5 py-2 min-h-[40px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    مشاهده کارت
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPrint(card)}
                      title="نسخه چاپ و QR"
                      aria-label="نسخه چاپ و QR"
                      className="w-9 h-9 rounded-xl glass-btn text-slate-600 dark:text-slate-200 flex items-center justify-center"
                    >
                      <Printer className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(card)}
                      title="کپی لینک"
                      aria-label="کپی لینک کارت"
                      className="w-9 h-9 rounded-xl glass-btn text-slate-600 dark:text-slate-200 flex items-center justify-center"
                    >
                      {copiedId === card.id ? (
                        <Check className="w-4 h-4 text-teal-600 dark:text-cyan-300" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditCard(card.id)}
                      title="ویرایش کارت"
                      aria-label="ویرایش کارت"
                      className="w-9 h-9 rounded-xl glass-btn text-slate-600 dark:text-slate-200 flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteCard(card.id)}
                      title="حذف کارت"
                      aria-label="حذف کارت"
                      className="w-9 h-9 rounded-xl glass-btn text-rose-600 dark:text-rose-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
