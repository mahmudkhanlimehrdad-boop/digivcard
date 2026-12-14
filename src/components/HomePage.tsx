import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Compass,
  Contact,
  Layers,
  MapPin,
  QrCode,
  Search,
  Share2,
  Sliders,
  Smartphone,
  Store,
} from 'lucide-react';
import type {
  BusinessCard,
  CardStats,
  GuildType,
  TemplateId,
  UserProfile,
} from '../types';
import { GUILD_PRESETS, resolveTemplateConfig, TEMPLATE_LIST } from '../templates/registry';
import { SAMPLE_B_NEARBY_CARDS } from '../lib/nearbySampleB';
import { formatRadiusLabelFa } from '../lib/geohash';
import { toPersianDigits } from '../lib/slug';
import { GuildIcon } from './SocialIcon';
import { TemplateGallery } from './TemplateGallery';
import { MyCardsSection } from './MyCardsSection';

interface HomePageProps {
  savedCards: BusinessCard[];
  userProfile: UserProfile | null;
  cardStatsMap: Record<string, CardStats>;
  onStartCreate: (options?: { guild?: GuildType; templateId?: TemplateId }) => void;
  onOpenCard: (slug: string) => void;
  onOpenPrint: (card: BusinessCard) => void;
  onEditCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onSyncFloatingLocation?: (card: BusinessCard) => Promise<boolean>;
  onOpenAuth: () => void;
  onOpenPricing: () => void;
  onOpenNearby: (radiusKm?: number) => void;
}

const SPOTLIGHT_RADII_KM = [0.05, 0.1, 0.5, 2, 10, 25] as const;

const SPOTLIGHT_SAMPLE_CARDS = [
  {
    seed: SAMPLE_B_NEARBY_CARDS[0],
    distanceFa: '۸۰ متر',
  },
  {
    seed: SAMPLE_B_NEARBY_CARDS[1],
    distanceFa: '۳۵۰ متر',
  },
  {
    seed: SAMPLE_B_NEARBY_CARDS[7],
    distanceFa: '۱٫۲ کیلومتر',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '۰۱',
    title: 'انتخاب صنف و قالب سه‌بعدی',
    desc: 'از میان ۲۸ قالب نئومورفیک، سه‌بعدی و چرخان، استایل متناسب با کسب‌وکار خود را برگزینید.',
    icon: Layers,
  },
  {
    num: '۰۲',
    title: 'تنظیم رنگ، فونت و نقشه',
    desc: 'فونت فارسی، لوگو، شبکه‌های اجتماعی و پین دقیق نقشه نشان و بلد را با پیش‌نمایش زنده بچینید.',
    icon: Sliders,
  },
  {
    num: '۰۳',
    title: 'دریافت لینک، QR و خروجی چاپ',
    desc: 'لینک کوتاه اختصاصی، کد QR با لوگوی وسط، فایل مخاطب vCard و نسخه چاپی آماده تحویل بگیرید.',
    icon: QrCode,
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  savedCards,
  userProfile,
  cardStatsMap,
  onStartCreate,
  onOpenCard,
  onOpenPrint,
  onEditCard,
  onDeleteCard,
  onSyncFloatingLocation,
  onOpenAuth,
  onOpenPricing,
  onOpenNearby,
}) => {
  const [spotlightRadiusKm, setSpotlightRadiusKm] = useState<number>(0.5);
  const [guildsDrawerOpen, setGuildsDrawerOpen] = useState<boolean>(false);
  const [templatesOpenSignal, setTemplatesOpenSignal] = useState<number>(0);

  useEffect(() => {
    const syncGuildsHash = () => {
      if (window.location.hash === '#guilds') {
        setGuildsDrawerOpen(true);
      }
    };
    syncGuildsHash();
    window.addEventListener('hashchange', syncGuildsHash);
    return () => window.removeEventListener('hashchange', syncGuildsHash);
  }, []);

  return (
    <main>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
          {/* Copy Column (Frosted Optical Glass Panel for effortless contrast over 3D tunnel) */}
          <div className="lg:col-span-6 min-w-0 p-5 sm:p-8 lg:p-9 rounded-3xl glass-surface flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <p className="text-xs sm:text-sm font-extrabold text-teal-900 dark:text-cyan-300 leading-relaxed">
                کارت ویزیت الکترونیکی ویژه اصناف و کسب‌وکارهای فارسی
              </p>

              <h1 className="text-2xl sm:text-4xl lg:text-[2.65rem] font-black text-slate-950 dark:text-white leading-[1.35] text-balance">
                کارت ویزیت حرفه‌ای، همیشه در دسترس مشتریان شما
              </h1>

              <p className="text-sm sm:text-base lg:text-[17px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed max-w-xl">
                اطلاعات تماس، شبکه‌های اجتماعی ایرانی و خارجی، لینک مسیریابی نشان و بلد، ساعات کاری و فایل ذخیره مخاطب (vCard) را در یک صفحه سبک و سریع برای موبایل بسازید.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onStartCreate()}
                  className="w-full sm:w-auto justify-center px-5 sm:px-6 py-3.5 min-h-[48px] rounded-2xl glass-btn-primary text-sm sm:text-base font-extrabold inline-flex items-center gap-2 text-center leading-snug"
                >
                  <span>ساخت کارت رایگان</span>
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenNearby()}
                  className="w-full sm:w-auto justify-center px-4 sm:px-5 py-3.5 min-h-[48px] rounded-2xl glass-btn text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 text-center leading-snug"
                >
                  <MapPin className="w-4 h-4 text-teal-700 dark:text-cyan-300 shrink-0" />
                  <span>جستجوی کارت‌های نزدیک من</span>
                </button>

                <a
                  href="#templates"
                  onClick={(e) => {
                    e.preventDefault();
                    setTemplatesOpenSignal((c) => c + 1);
                    document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full sm:w-auto justify-center px-4 sm:px-5 py-3.5 min-h-[48px] rounded-2xl glass-btn text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center text-center leading-snug"
                >
                  مشاهده {TEMPLATE_LIST.length} قالب آماده
                </a>
              </div>
            </div>

            {/* Proof Strip separated cleanly by hairline glass divider */}
            <div className="space-y-4">
              <hr className="glass-divider" />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span className="w-7 h-7 rounded-lg glass-socket-inset flex items-center justify-center shrink-0">
                    <Smartphone className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
                  </span>
                  سازگار با موبایل
                </span>
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span className="w-7 h-7 rounded-lg glass-socket-inset flex items-center justify-center shrink-0">
                    <Contact className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
                  </span>
                  ذخیره مستقیم در مخاطبین (vCard)
                </span>
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span className="w-7 h-7 rounded-lg glass-socket-inset flex items-center justify-center shrink-0">
                    <Share2 className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
                  </span>
                  لینک اختصاصی رایگان
                </span>
              </div>
            </div>
          </div>

          {/* User Created Cards / 3D Showcase Column */}
          <div className="lg:col-span-6 min-w-0">
            <MyCardsSection
              variant="hero"
              cards={savedCards}
              userProfile={userProfile}
              cardStatsMap={cardStatsMap}
              onOpenCard={onOpenCard}
              onOpenPrint={onOpenPrint}
              onEditCard={onEditCard}
              onDeleteCard={onDeleteCard}
              onSyncFloatingLocation={onSyncFloatingLocation}
              onCreateNew={() => onStartCreate()}
              onOpenAuth={onOpenAuth}
              onOpenPricing={onOpenPricing}
            />
          </div>
        </div>
      </section>

      {/* 3-Step Glass Premium Workflow Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {WORKFLOW_STEPS.map((stepItem) => {
            const Icon = stepItem.icon;
            return (
              <div
                key={stepItem.num}
                className="p-5 sm:p-6 rounded-3xl glass-card glass-card-interactive flex items-start gap-4"
              >
                <div className="w-12 h-12 rounded-2xl glass-socket-inset flex flex-col items-center justify-center shrink-0 text-teal-700 dark:text-cyan-300">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-teal-700 dark:text-cyan-300 tabular-nums-fa">
                      {stepItem.num}.
                    </span>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {stepItem.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {stepItem.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prominent Nearby Search Spotlight Section (Cosmic Glass Radar) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="relative overflow-hidden rounded-3xl glass-radar-panel text-white p-5 sm:p-8 lg:p-10">
          {/* Concentric Architectural Radar Rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 600"
            className="pointer-events-none absolute -left-24 -top-24 w-[420px] sm:w-[540px] h-[420px] sm:h-[540px] text-cyan-300/15"
            fill="none"
          >
            <circle cx="300" cy="300" r="85" stroke="currentColor" strokeWidth="1.25" strokeDasharray="6 6" />
            <circle cx="300" cy="300" r="160" stroke="currentColor" strokeWidth="1.25" />
            <circle cx="300" cy="300" r="235" stroke="currentColor" strokeWidth="1.25" strokeDasharray="10 6" />
            <circle cx="300" cy="300" r="295" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            {/* Right Column: Feature Spotlight Copy + Quick Radius Selector */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-cyan-300">
                <Compass className="w-4 h-4 shrink-0" />
                رادار محلی اصناف و کسب‌وکارهای همسایه
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight text-balance">
                جستجوی کارت‌های نزدیک من
              </h2>

              <p className="text-sm sm:text-base text-cyan-100/90 leading-relaxed max-w-2xl">
                با تایپ دستی آدرس یا انتخاب مستقیم روی نقشه، نزدیک‌ترین کسب‌وکارهای معتبر را از شعاع <strong className="text-white">۵۰ متر</strong> تا <strong className="text-white">۲۵ کیلومتر</strong> پیدا کنید.
              </p>

              {/* Recessed Capabilities Wells */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-cyan-50">
                <div className="rounded-2xl glass-radar-well px-4 py-3 flex items-center gap-2.5">
                  <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>تایپ دستی محله و خیابان</span>
                </div>
                <div className="rounded-2xl glass-radar-well px-4 py-3 flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>انتخاب دقیق روی نقشه</span>
                </div>
              </div>

              {/* Interactive Radius Quick-Pick */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2 text-xs text-cyan-200">
                  <span>شعاع جستجوی فوری (تنظیم ولومی کامل در صفحه رادار):</span>
                  <span className="font-extrabold text-white tabular-nums-fa">
                    {formatRadiusLabelFa(spotlightRadiusKm)}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {SPOTLIGHT_RADII_KM.map((radius) => {
                    const active = spotlightRadiusKm === radius;
                    return (
                      <button
                        key={radius}
                        type="button"
                        onClick={() => setSpotlightRadiusKm(radius)}
                        className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold tabular-nums-fa transition-all ${
                          active
                            ? 'bg-cyan-300 text-slate-950 shadow-[0_0_18px_rgba(43,240,255,0.5)]'
                            : 'glass-radar-btn text-cyan-100'
                        }`}
                      >
                        {formatRadiusLabelFa(radius)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenNearby(spotlightRadiusKm)}
                  className="w-full sm:w-auto justify-center px-5 sm:px-6 py-3.5 min-h-[48px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-base font-black inline-flex items-center gap-2 text-center leading-snug transition-all shadow-[0_10px_28px_-6px_rgba(251,191,36,0.55),inset_0_1px_0_rgba(255,255,255,0.7)]"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>جستجوی کارت‌های نزدیک من ({formatRadiusLabelFa(spotlightRadiusKm)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenNearby()}
                  className="w-full sm:w-auto justify-center px-4 sm:px-5 py-3.5 min-h-[48px] rounded-2xl glass-radar-btn text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 text-center leading-snug"
                >
                  <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>تایپ مکان یا انتخاب روی نقشه</span>
                </button>
              </div>
            </div>

            {/* Left Column: Live Nearby Sample Radar List */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl glass-radar-well p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-cyan-300/15">
                  <span className="text-xs sm:text-sm font-bold text-cyan-200 inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                    نمونه کارت‌های نزدیک اطراف
                  </span>
                  <span className="text-[11px] text-cyan-300/90 tabular-nums-fa">
                    فاصله از ۵۰ متر
                  </span>
                </div>

                <div className="space-y-2.5">
                  {SPOTLIGHT_SAMPLE_CARDS.map(({ seed, distanceFa }) => (
                    <button
                      key={seed.id}
                      type="button"
                      onClick={() => onOpenCard(seed.slug)}
                      className="w-full text-right p-3.5 rounded-2xl glass-radar-btn flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate">
                          {seed.fullName}
                        </p>
                        <p className="text-[11px] text-cyan-100/80 truncate mt-0.5">
                          {seed.jobTitle} · {seed.address}
                        </p>
                      </div>
                      <span className="shrink-0 text-cyan-300 text-xs font-extrabold tabular-nums-fa">
                        {distanceFa}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenNearby(spotlightRadiusKm)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl glass-radar-btn text-cyan-200 hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  باز کردن نقشه و تنظیم ولومی فاصله
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All Templates Gallery */}
      <TemplateGallery
        onSelectTemplate={(templateId) => onStartCreate({ templateId })}
        onPreviewSlug={onOpenCard}
        openSignal={templatesOpenSignal}
      />

      {/* Guilds Quick-Start Collapsible Glass Drawer (Mobile, Tablet & Desktop) */}
      <section id="guilds" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="p-5 sm:p-7 lg:p-9 rounded-3xl glass-surface">
          <button
            type="button"
            onClick={() => setGuildsDrawerOpen((prev) => !prev)}
            aria-expanded={guildsDrawerOpen}
            aria-controls="guilds-drawer-panel"
            className="w-full text-right flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 group cursor-pointer rounded-2xl focus-visible:outline-none"
          >
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl glass-socket-inset flex items-center justify-center shrink-0 text-teal-700 dark:text-cyan-300 transition-transform duration-300 group-hover:scale-105">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-950 dark:text-white text-balance leading-snug">
                  طراحی‌شده برای تمام اصناف و مشاغل ایران
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                  انتخاب سریع صنف و ورود مستقیم به ویزارد با قالب پیشنهادی و فیلدهای آماده
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-bold text-teal-800 dark:text-cyan-300 tabular-nums-fa">
                    {toPersianDigits(GUILD_PRESETS.length)} صنف تخصصی
                  </span>
                </p>
              </div>
            </div>

            <span
              className={`self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-2xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-all ${
                guildsDrawerOpen
                  ? 'glass-tab-active'
                  : 'glass-btn text-slate-900 dark:text-cyan-200 group-hover:border-cyan-400/60'
              }`}
            >
              <span>
                {guildsDrawerOpen ? 'بستن کشوی اصناف' : 'مشاهده اصناف و مشاغل'}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-300 ${
                  guildsDrawerOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          <div
            id="guilds-drawer-panel"
            aria-hidden={!guildsDrawerOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              guildsDrawerOpen
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="pt-6">
                <hr className="glass-divider mb-6" />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {GUILD_PRESETS.map((guild) => (
                    <button
                      key={guild.id}
                      type="button"
                      tabIndex={guildsDrawerOpen ? 0 : -1}
                      onClick={() =>
                        onStartCreate({
                          guild: guild.id,
                          templateId: guild.recommendedTemplate,
                        })
                      }
                      className="group text-right p-4 sm:p-5 rounded-2xl glass-card glass-card-interactive flex items-start gap-3.5 sm:gap-4 min-h-[44px]"
                    >
                      <div className="w-11 h-11 rounded-xl glass-socket-inset text-teal-800 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <GuildIcon guild={guild.id} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-sm sm:text-base text-slate-950 dark:text-white group-hover:text-teal-800 dark:group-hover:text-cyan-300 transition-colors truncate">
                            {guild.nameFa}
                          </h3>
                          <CheckCircle2 className="w-4 h-4 text-teal-800 dark:text-cyan-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                          {guild.shortDescFa}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-2">
                          قالب پیشنهادی: {resolveTemplateConfig(guild.recommendedTemplate).nameFa}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
