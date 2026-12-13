import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Lock, RotateCcw, Sparkles } from 'lucide-react';
import type {
  BusinessCard,
  CardAppearance,
  CardFontId,
  CardRadiusId,
  GuildType,
  PlanId,
  TemplateCategory,
  TemplateId,
} from '../types';
import {
  ACCENT_PRESETS,
  FONT_OPTIONS,
  GUILD_PRESETS,
  RADIUS_OPTIONS,
  resolveTemplateConfig,
  TEMPLATE_CATEGORIES,
  TEMPLATE_LIST,
} from '../templates/registry';
import { isTemplateAllowedOnPlan } from '../lib/plans';
import { DEMO_SHOWCASE_CARDS } from '../lib/seed';
import { toPersianDigits } from '../lib/slug';
import { CardRenderer } from './CardRenderer';
import { GuildIcon } from './SocialIcon';

interface WizardStep1Props {
  draft: BusinessCard;
  userPlan?: PlanId;
  onSelectGuild: (guild: GuildType) => void;
  onSelectTemplate: (templateId: TemplateId) => void;
  onFillGuildSample: (guild: GuildType) => void;
  onChangeAppearance: (patch: Partial<CardAppearance>) => void;
  onResetAppearance: () => void;
}

export const WizardStep1: React.FC<WizardStep1Props> = ({
  draft,
  userPlan = 'free',
  onSelectGuild,
  onSelectTemplate,
  onFillGuildSample,
  onChangeAppearance,
  onResetAppearance,
}) => {
  const [category, setCategory] = useState<TemplateCategory>('all');
  const [guildDrawerOpen, setGuildDrawerOpen] = useState(false);
  const [fontDrawerOpen, setFontDrawerOpen] = useState(false);

  const activeGuild = useMemo(
    () => GUILD_PRESETS.find((g) => g.id === draft.guild) ?? GUILD_PRESETS[0],
    [draft.guild]
  );

  const activeFont = useMemo(
    () => FONT_OPTIONS.find((f) => f.id === draft.appearance.font) ?? FONT_OPTIONS[0],
    [draft.appearance.font]
  );

  const activeTemplate = useMemo(
    () => resolveTemplateConfig(draft.templateId),
    [draft.templateId]
  );

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return TEMPLATE_LIST;
    return TEMPLATE_LIST.filter((t) => t.category === category);
  }, [category]);

  return (
    <div className="space-y-8">
      {/* 1. Collapsible Guild Selection Drawer */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              ۱. صنف یا حوزه فعالیت خود را انتخاب کنید
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              بر اساس صنف، می‌توانید قالب پیشنهادی و اطلاعات نمونه را نیز دریافت کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFillGuildSample(draft.guild)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl glass-btn text-teal-700 dark:text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            پر کردن با نمونه این صنف
          </button>
        </div>

        {/* Drawer Trigger */}
        <button
          type="button"
          aria-expanded={guildDrawerOpen}
          onClick={() => setGuildDrawerOpen((v) => !v)}
          className={`w-full p-3.5 min-h-[58px] rounded-2xl text-right flex items-center justify-between gap-3 transition-all ${
            guildDrawerOpen
              ? 'glass-well border border-cyan-400/50'
              : 'glass-btn'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl glass-btn-primary flex items-center justify-center shrink-0">
              <GuildIcon guild={activeGuild.id} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeGuild.nameFa}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-300 truncate mt-0.5">
                {activeGuild.shortDescFa}
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-cyan-300 whitespace-nowrap shrink-0">
            <span>{guildDrawerOpen ? 'بستن فهرست' : 'تغییر صنف'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                guildDrawerOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {/* Collapsible Guild Grid */}
        {guildDrawerOpen && (
          <div className="p-3.5 rounded-2xl glass-well">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {GUILD_PRESETS.map((guild) => {
                const active = draft.guild === guild.id;
                return (
                  <button
                    key={guild.id}
                    type="button"
                    onClick={() => {
                      onSelectGuild(guild.id);
                      setGuildDrawerOpen(false);
                    }}
                    className={`p-2.5 rounded-xl text-right transition-all flex items-center gap-2 min-h-[48px] ${
                      active
                        ? 'glass-tab-active'
                        : 'glass-btn text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'glass-socket-inset text-slate-600 dark:text-cyan-300'
                      }`}
                    >
                      <GuildIcon guild={guild.id} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-semibold truncate">
                      {guild.nameFa}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Template Selection */}
      <div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
          ۲. قالب کارت ویزیت را انتخاب کنید ({toPersianDigits(TEMPLATE_LIST.length)} قالب)
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
          دسته‌بندی دلخواه را فیلتر کنید و طرح واقعی هر قالب را قبل از انتخاب ببینید.
        </p>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2 mb-4">
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all ${
                category === cat.id
                  ? 'glass-tab-active'
                  : 'glass-btn text-slate-700 dark:text-slate-200'
              }`}
            >
              {cat.labelFa}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[580px] overflow-y-auto p-1.5">
          {filteredTemplates.map((tpl) => {
            const active = draft.templateId === tpl.id;
            const isRecommended =
              GUILD_PRESETS.find((g) => g.id === draft.guild)?.recommendedTemplate ===
              tpl.id;
            const sampleCard =
              DEMO_SHOWCASE_CARDS.find((c) => c.templateId === tpl.id) ?? {
                ...DEMO_SHOWCASE_CARDS[0],
                templateId: tpl.id,
                appearance: { ...tpl.defaultAppearance },
              };

            return (
              <div
                key={tpl.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                onClick={() => onSelectTemplate(tpl.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTemplate(tpl.id);
                  }
                }}
                className={`p-3.5 rounded-2xl text-right transition-all flex flex-col gap-3 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  active
                    ? 'glass-well border-2 border-teal-600 dark:border-cyan-400 shadow-[0_0_24px_-6px_rgba(43,240,255,0.42)]'
                    : 'glass-card glass-card-interactive'
                }`}
              >
                {/* Header: Name + Status + Checkmark */}
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                        {tpl.nameFa}
                      </span>
                      {isRecommended && (
                        <span className="text-[11px] font-semibold text-teal-700 dark:text-cyan-300">
                          · پیشنهادی
                        </span>
                      )}
                      {!isTemplateAllowedOnPlan(userPlan, tpl.id) && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-0.5">
                          <Lock className="w-3 h-3" />
                          حرفه‌ای
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-teal-700 dark:bg-cyan-400 text-white dark:text-slate-950 shadow-sm'
                        : 'glass-socket-inset'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                </div>

                {/* Clean Miniature Live Design Preview */}
                <div
                  aria-hidden="true"
                  className="relative w-full h-[184px] sm:h-[192px] rounded-xl glass-well-sm overflow-hidden flex items-start justify-center pt-3 px-2 pointer-events-none"
                >
                  <div className="w-[390px] shrink-0 origin-top scale-[0.52] sm:scale-[0.55]">
                    <CardRenderer
                      card={sampleCard}
                      compact
                      interactiveLinks={false}
                      staticPreview
                    />
                  </div>
                </div>

                {/* Concise Single-Line Template Style Caption */}
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {tpl.subtitleFa}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Post-Template Customization */}
      <div className="pt-6 border-t border-slate-300/40 dark:border-cyan-200/15 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              ۳. رنگ، فونت و گوشه‌های قالب ({activeTemplate.nameFa})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              پس از انتخاب قالب، رنگ تاکیدی، فونت و انحنای گوشه‌ها را دلخواه تنظیم کنید.
            </p>
          </div>

          <button
            type="button"
            onClick={onResetAppearance}
            className="px-3.5 py-2 min-h-[38px] rounded-xl glass-btn text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            پیش‌فرض قالب
          </button>
        </div>

        {/* Accent & Classic/Neu Surface Colors */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
              رنگ تاکیدی (دکمه‌ها و خطوط اصلی)
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected =
                  draft.appearance.accentColor.toLowerCase() === preset.value.toLowerCase();
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onChangeAppearance({ accentColor: preset.value })}
                    title={preset.labelFa}
                    aria-label={preset.labelFa}
                    className={`w-9 h-9 rounded-xl transition-transform ${
                      selected
                        ? 'ring-2 ring-slate-900 dark:ring-cyan-300 ring-offset-2 ring-offset-transparent scale-110 shadow-md'
                        : 'shadow-sm hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.value }}
                  />
                );
              })}

              <label className="inline-flex items-center gap-2 px-3.5 py-1.5 min-h-[40px] rounded-xl glass-btn text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                <span>رنگ دلخواه</span>
                <input
                  type="color"
                  value={draft.appearance.accentColor || '#0f766e'}
                  onChange={(e) => onChangeAppearance({ accentColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>
          </div>

          {(activeTemplate.category === 'classic' ||
            activeTemplate.category === 'neumorphic') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  رنگ پس‌زمینه کارت
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={
                      draft.appearance.surfaceColor?.startsWith('#')
                        ? draft.appearance.surfaceColor
                        : '#ffffff'
                    }
                    onChange={(e) => onChangeAppearance({ surfaceColor: e.target.value })}
                    className="w-10 h-10 rounded-xl glass-btn p-1 cursor-pointer"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-300" dir="ltr">
                    {draft.appearance.surfaceColor || 'پیش‌فرض'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  رنگ متن اصلی
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={
                      draft.appearance.textColor?.startsWith('#')
                        ? draft.appearance.textColor
                        : '#0f172a'
                    }
                    onChange={(e) => onChangeAppearance({ textColor: e.target.value })}
                    className="w-10 h-10 rounded-xl glass-btn p-1 cursor-pointer"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-300" dir="ltr">
                    {draft.appearance.textColor || 'پیش‌فرض'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Font Selection Drawer */}
        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            فونت کارت ویزیت
          </label>

          <button
            type="button"
            aria-expanded={fontDrawerOpen}
            onClick={() => setFontDrawerOpen((v) => !v)}
            className={`w-full p-3.5 min-h-[54px] rounded-2xl text-right flex items-center justify-between gap-3 transition-all ${
              fontDrawerOpen
                ? 'glass-well border border-cyan-400/50'
                : 'glass-btn'
            }`}
          >
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white">
                {activeFont.labelFa}
              </span>
              <span
                className="block text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5"
                style={{ fontFamily: activeFont.cssValue }}
              >
                {activeFont.sampleFa}
              </span>
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-cyan-300 whitespace-nowrap shrink-0">
              <span>{fontDrawerOpen ? 'بستن فونت‌ها' : 'انتخاب فونت'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  fontDrawerOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {fontDrawerOpen && (
            <div className="p-3.5 rounded-2xl glass-well max-h-[320px] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FONT_OPTIONS.map((font) => {
                  const active = draft.appearance.font === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => {
                        onChangeAppearance({ font: font.id as CardFontId });
                        setFontDrawerOpen(false);
                      }}
                      className={`p-3 rounded-xl text-right transition-all min-h-[56px] ${
                        active
                          ? 'glass-tab-active'
                          : 'glass-btn'
                      }`}
                    >
                      <div className={`text-xs font-bold ${active ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                        {font.labelFa}
                      </div>
                      <div
                        className={`text-sm mt-1 ${active ? 'text-cyan-100' : 'text-slate-600 dark:text-slate-300'}`}
                        style={{ fontFamily: font.cssValue }}
                      >
                        {font.sampleFa}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Corner Radius Selection */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
            انحنای گوشه‌های کارت
          </label>
          <div className="flex flex-wrap gap-2.5">
            {RADIUS_OPTIONS.map((rad) => {
              const active = draft.appearance.radius === rad.id;
              return (
                <button
                  key={rad.id}
                  type="button"
                  onClick={() => onChangeAppearance({ radius: rad.id as CardRadiusId })}
                  className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'glass-tab-active'
                      : 'glass-btn text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {rad.labelFa}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
