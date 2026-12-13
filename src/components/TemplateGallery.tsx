import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  LayoutGrid,
  Monitor,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import type { TemplateCategory, TemplateId } from '../types';
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST } from '../templates/registry';
import { DEMO_SHOWCASE_CARDS } from '../lib/seed';
import { toPersianDigits } from '../lib/slug';
import { CardRenderer } from './CardRenderer';

interface TemplateGalleryProps {
  onSelectTemplate: (templateId: TemplateId) => void;
  onPreviewSlug: (slug: string) => void;
  openSignal?: number;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  onSelectTemplate,
  onPreviewSlug,
  openSignal = 0,
}) => {
  const [category, setCategory] = useState<TemplateCategory>('all');
  const [mobileCategoryDrawerOpen, setMobileCategoryDrawerOpen] = useState(false);
  const [templatesDrawerOpen, setTemplatesDrawerOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>(
    'desktop'
  );

  useEffect(() => {
    if (openSignal > 0) {
      setTemplatesDrawerOpen(true);
    }
  }, [openSignal]);

  useEffect(() => {
    const syncTemplatesHash = () => {
      if (window.location.hash === '#templates') {
        setTemplatesDrawerOpen(true);
      }
    };
    syncTemplatesHash();
    window.addEventListener('hashchange', syncTemplatesHash);
    return () => window.removeEventListener('hashchange', syncTemplatesHash);
  }, []);

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return TEMPLATE_LIST;
    return TEMPLATE_LIST.filter((tpl) => tpl.category === category);
  }, [category]);

  const activeCategoryLabel =
    TEMPLATE_CATEGORIES.find((cat) => cat.id === category)?.labelFa ??
    TEMPLATE_CATEGORIES[0].labelFa;

  const handleSelectCategory = (nextCategory: TemplateCategory) => {
    setCategory(nextCategory);
    setMobileCategoryDrawerOpen(false);
    setTemplatesDrawerOpen(true);
  };

  return (
    <section id="templates" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <div className="p-5 sm:p-7 rounded-3xl glass-surface space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white text-balance">
              گالری {toPersianDigits(TEMPLATE_LIST.length)} قالب کارت ویزیت
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 mt-2 max-w-2xl leading-relaxed">
              تمامی قالب‌ها با ساختار یکپارچه و متغیرهای CSS طراحی شده‌اند. روی کارت‌های چرخان کلیک و روی کارت‌های سه‌بعدی موس را حرکت دهید.
            </p>
          </div>

          {/* Mobile / Desktop Preview Switch (Glass Track) */}
          <div className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl glass-well self-start">
            <button
              type="button"
              onClick={() => setPreviewViewport('desktop')}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                previewViewport === 'desktop'
                  ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              نمای دسکتاپ
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('mobile')}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                previewViewport === 'mobile'
                  ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              نمای موبایل
            </button>
          </div>
        </div>

        <hr className="glass-divider" />

        {/* Mobile Category Drawer (< md) */}
        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setMobileCategoryDrawerOpen((prev) => !prev)}
            aria-expanded={mobileCategoryDrawerOpen}
            aria-controls="mobile-template-category-drawer"
            className={`w-full min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 transition-all ${
              mobileCategoryDrawerOpen
                ? 'glass-segment-active border-cyan-400/50'
                : 'glass-btn'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0 text-xs font-bold text-slate-800 dark:text-slate-100">
              <SlidersHorizontal className="w-4 h-4 text-teal-700 dark:text-cyan-300 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 shrink-0">دسته:</span>
              <span className="font-black text-teal-800 dark:text-cyan-300 truncate">
                {activeCategoryLabel}
              </span>
            </span>

            <span className="flex items-center gap-2 shrink-0 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span className="tabular-nums-fa">
                {toPersianDigits(filteredTemplates.length)} قالب
              </span>
              <ChevronDown
                className={`w-4 h-4 text-teal-700 dark:text-cyan-300 transition-transform duration-300 ${
                  mobileCategoryDrawerOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          <div
            id="mobile-template-category-drawer"
            aria-hidden={!mobileCategoryDrawerOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              mobileCategoryDrawerOpen
                ? 'grid-rows-[1fr] opacity-100 mt-3'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="p-3 rounded-2xl glass-well">
                <div
                  aria-hidden="true"
                  className="w-10 h-1 rounded-full bg-slate-400/45 dark:bg-cyan-200/30 mx-auto mb-3"
                />
                <div
                  role="tablist"
                  aria-label="دسته‌بندی قالب‌ها در موبایل"
                  className="grid grid-cols-2 gap-2"
                >
                  {TEMPLATE_CATEGORIES.map((cat) => {
                    const isSelected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        tabIndex={mobileCategoryDrawerOpen ? 0 : -1}
                        onClick={() => handleSelectCategory(cat.id)}
                        className={`px-3 py-2.5 min-h-[44px] text-xs font-bold rounded-xl whitespace-nowrap transition-all text-center truncate ${
                          isSelected
                            ? 'glass-tab-active'
                            : 'glass-btn text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {cat.labelFa}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tablet & Desktop Horizontal Category Filter Bar (>= md) */}
        <div
          role="tablist"
          aria-label="دسته‌بندی قالب‌ها"
          className="hidden md:flex flex-wrap items-center gap-2.5"
        >
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => handleSelectCategory(cat.id)}
              className={`px-4 py-2.5 min-h-[42px] text-xs font-bold rounded-xl whitespace-nowrap shrink-0 transition-all ${
                category === cat.id
                  ? 'glass-tab-active'
                  : 'glass-btn text-slate-800 dark:text-slate-200'
              }`}
            >
              {cat.labelFa}
            </button>
          ))}
        </div>

        <hr className="glass-divider" />

        {/* Templates Showcase Collapsible Drawer Trigger */}
        <button
          type="button"
          onClick={() => setTemplatesDrawerOpen((prev) => !prev)}
          aria-expanded={templatesDrawerOpen}
          aria-controls="templates-showcase-drawer"
          className="w-full text-right flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl glass-well hover:border-cyan-400/50 transition-all group cursor-pointer"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl glass-socket-inset flex items-center justify-center shrink-0 text-teal-700 dark:text-cyan-300 transition-transform duration-300 group-hover:scale-105">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-black text-slate-950 dark:text-white flex flex-wrap items-center gap-2">
                <span>پیش‌نمایش زنده و تعاملی طرح قالب‌ها</span>
                <span className="text-xs font-extrabold text-teal-800 dark:text-cyan-300 tabular-nums-fa">
                  ({toPersianDigits(filteredTemplates.length)} قالب · {activeCategoryLabel})
                </span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                {templatesDrawerOpen
                  ? 'در حال نمایش کارت‌های تعاملی؛ روی هر کارت موس را حرکت دهید یا آن را انتخاب کنید.'
                  : 'برای مشاهده، تست چرخش سه‌بعدی و انتخاب طرح دلخواه خود کشوی گالری را باز کنید.'}
              </p>
            </div>
          </div>

          <span
            className={`self-start sm:self-center inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-all ${
              templatesDrawerOpen
                ? 'glass-btn text-slate-900 dark:text-cyan-200'
                : 'glass-btn-primary'
            }`}
          >
            <span>
              {templatesDrawerOpen
                ? 'بستن کشوی قالب‌ها'
                : `مشاهده ${toPersianDigits(filteredTemplates.length)} قالب`}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-300 ${
                templatesDrawerOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>
      </div>

      {/* Collapsible Glass Drawer Body for Template Previews */}
      {templatesDrawerOpen && (
        <div
          id="templates-showcase-drawer"
          className="mt-8 glass-drawer-reveal"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredTemplates.map((tpl) => {
              const sampleCard =
                DEMO_SHOWCASE_CARDS.find((c) => c.templateId === tpl.id) ??
                DEMO_SHOWCASE_CARDS[0];

              return (
                <article
                  key={tpl.id}
                  className="flex flex-col justify-between p-5 sm:p-7 rounded-3xl glass-surface"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white">
                          {tpl.nameFa}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-1">
                          <span>{tpl.subtitleFa}</span>
                          {tpl.supportsInteractiveHint && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 dark:text-cyan-300 font-bold">
                                {tpl.supportsInteractiveHint}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Recessed Smoked Glass Stage around live template preview */}
                    <div className="p-4 sm:p-5 rounded-2xl glass-well flex justify-center">
                      <div
                        className={`w-full transition-all ${
                          previewViewport === 'mobile' ? 'max-w-[340px]' : 'max-w-[460px]'
                        }`}
                      >
                        <CardRenderer card={sampleCard} compact />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6">
                    <hr className="glass-divider mb-4" />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectTemplate(tpl.id)}
                        className="flex-1 sm:flex-initial justify-center px-5 py-2.5 min-h-[44px] rounded-xl glass-btn-primary text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                      >
                        انتخاب این قالب
                        <ArrowUpLeft className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onPreviewSlug(sampleCard.slug)}
                        className="flex-1 sm:flex-initial justify-center px-4 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
                        پیش‌نمایش صفحه عمومی
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Convenient Bottom Drawer Collapse Bar */}
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setTemplatesDrawerOpen(false);
                document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-6 py-3 min-h-[46px] rounded-2xl glass-btn text-slate-900 dark:text-cyan-200 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <ChevronUp className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
              بستن کشوی گالری قالب‌ها
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
