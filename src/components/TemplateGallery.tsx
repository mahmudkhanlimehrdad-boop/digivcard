import React, { useMemo, useState } from 'react';
import { ArrowUpLeft, Eye, Monitor, Smartphone } from 'lucide-react';
import type { TemplateCategory, TemplateId } from '../types';
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST } from '../templates/registry';
import { DEMO_SHOWCASE_CARDS } from '../lib/seed';
import { CardRenderer } from './CardRenderer';

interface TemplateGalleryProps {
  onSelectTemplate: (templateId: TemplateId) => void;
  onPreviewSlug: (slug: string) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  onSelectTemplate,
  onPreviewSlug,
}) => {
  const [category, setCategory] = useState<TemplateCategory>('all');
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>(
    'desktop'
  );

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return TEMPLATE_LIST;
    return TEMPLATE_LIST.filter((tpl) => tpl.category === category);
  }, [category]);

  return (
    <section id="templates" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <div className="p-5 sm:p-7 rounded-3xl glass-surface space-y-5 mb-9">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white text-balance">
              گالری {TEMPLATE_LIST.length} قالب کارت ویزیت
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

        {/* Category Filter Bar */}
        <div
          role="tablist"
          aria-label="دسته‌بندی قالب‌ها"
          className="flex flex-wrap items-center gap-2.5"
        >
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => setCategory(cat.id)}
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
      </div>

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
    </section>
  );
};
