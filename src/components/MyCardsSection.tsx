import React, { useState } from 'react';
import { ExternalLink, Pencil } from 'lucide-react';
import type { BusinessCard, CardStats, UserProfile } from '../types';
import { resolveTemplateConfig } from '../templates/registry';
import { canCreateAnotherCard, getPlanConfig } from '../lib/plans';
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
  variant = 'section',
  onOpenCard,
  onEditCard,
  onCreateNew,
  onOpenAuth,
  onOpenPricing,
}) => {
  const [heroDemoIdx, setHeroDemoIdx] = useState<number>(0);
  const plan = getPlanConfig(userProfile?.plan);
  const canAddMore = canCreateAnotherCard(userProfile?.plan, cards.length);
  const isHero = variant === 'hero';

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
              <div className="w-full sm:w-auto max-w-full flex sm:inline-flex flex-wrap items-center justify-center sm:justify-start gap-1 p-1 rounded-xl glass-well-sm">
                {HERO_SAMPLE_INDICES.map((seedIdx, idx) => {
                  const seed = DEMO_SHOWCASE_CARDS[seedIdx];
                  const tplName = resolveTemplateConfig(seed.templateId).nameFa;
                  const active = heroDemoIdx === idx;
                  return (
                    <button
                      key={seed.id}
                      type="button"
                      onClick={() => setHeroDemoIdx(idx)}
                      className={`flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-center leading-snug sm:whitespace-nowrap transition-all ${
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
      ) : cards.length === 1 ? (
        <div className="p-4 sm:p-5 rounded-2xl glass-well glass-stage-3d space-y-3.5">
          <div
            role="button"
            tabIndex={0}
            aria-label={`مشاهده جزئیات کارت ${cards[0].fullName}`}
            onClick={() => onOpenCard(cards[0].slug)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenCard(cards[0].slug);
              }
            }}
            className="max-w-[420px] mx-auto cursor-pointer transition-transform duration-200 hover:scale-[1.01] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <CardRenderer
              card={cards[0]}
              compact={isHero}
              interactiveLinks={false}
              staticPreview={Boolean(resolveTemplateConfig(cards[0].templateId).isFlip)}
            />
          </div>
          <div className="max-w-[420px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenCard(cards[0].slug)}
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl glass-btn-primary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>مشاهده کارت ویزیت</span>
            </button>
            <button
              type="button"
              onClick={() => onEditCard(cards[0].id)}
              className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl glass-btn text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Pencil className="w-4 h-4 shrink-0 text-teal-700 dark:text-cyan-300" />
              <span>ویرایش کارت ویزیت</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className={
            isHero
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 lg:max-h-[490px] lg:overflow-y-auto p-1'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
          }
        >
          {cards.map((card) => {
            const tpl = resolveTemplateConfig(card.templateId);
            return (
              <div
                key={card.id}
                className="p-3.5 sm:p-4 rounded-2xl glass-well space-y-3"
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`مشاهده جزئیات کارت ${card.fullName}`}
                  onClick={() => onOpenCard(card.slug)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenCard(card.slug);
                    }
                  }}
                  className="max-w-[420px] mx-auto cursor-pointer transition-transform duration-200 hover:scale-[1.01] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <CardRenderer
                    card={card}
                    compact={isHero}
                    interactiveLinks={false}
                    staticPreview={Boolean(tpl.isFlip)}
                  />
                </div>
                <div className="max-w-[420px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenCard(card.slug)}
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl glass-btn-primary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    <span>مشاهده کارت ویزیت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditCard(card.id)}
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl glass-btn text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Pencil className="w-4 h-4 shrink-0 text-teal-700 dark:text-cyan-300" />
                    <span>ویرایش کارت ویزیت</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
