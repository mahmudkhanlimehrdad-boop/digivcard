import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Printer,
  Scissors,
  ShieldAlert,
} from 'lucide-react';
import type { BusinessCard, PrintFormatId, QrConfig } from '../types';
import { cardRepository } from '../lib/repository';
import {
  downloadStyledQr,
  evaluateQrContrast,
  getQrTargetUrl,
  resolveQrConfig,
} from '../lib/qr';
import { decodeCardSharePayload } from '../lib/share';
import { toPersianDigits } from '../lib/slug';
import { QrCodeCanvas } from './QrCodeCanvas';

interface PrintReadyPageProps {
  slug: string;
  draftCard?: BusinessCard | null;
  onBack: () => void;
}

const PRINT_FORMATS: {
  id: PrintFormatId;
  labelFa: string;
  dimensionsFa: string;
}[] = [
  {
    id: 'business-card',
    labelFa: 'کارت ویزیت ۹×۵ سانتی‌متر',
    dimensionsFa: '۹۰ × ۵۰ میلی‌متر',
  },
  {
    id: 'stand-a6',
    labelFa: 'استند رومیزی A6',
    dimensionsFa: '۱۰۵ × ۱۴۸ میلی‌متر',
  },
  {
    id: 'sticker-square',
    labelFa: 'استیکر مربعی',
    dimensionsFa: '۸۵ × ۸۵ میلی‌متر',
  },
];

export const PrintReadyPage: React.FC<PrintReadyPageProps> = ({
  slug,
  draftCard,
  onBack,
}) => {
  const [loadedCard, setLoadedCard] = useState<BusinessCard | null>(
    draftCard ?? null
  );
  const [loading, setLoading] = useState(!draftCard);
  const [format, setFormat] = useState<PrintFormatId>('business-card');
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [forceBwQr, setForceBwQr] = useState(false);

  useEffect(() => {
    if (draftCard && draftCard.slug === slug) {
      setLoadedCard(draftCard);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    const dParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('d') || ''
        : '';

    cardRepository
      .getCardBySlug(slug)
      .then((found) => {
        if (!active) return;
        const resolved =
          found ?? draftCard ?? (dParam ? decodeCardSharePayload(dParam, slug) : null);
        setLoadedCard(resolved);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Print page card load error:', err);
        if (!active) return;
        const fallback =
          draftCard ?? (dParam ? decodeCardSharePayload(dParam, slug) : null);
        setLoadedCard(fallback);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, draftCard]);

  const effectiveQr: QrConfig = useMemo(() => {
    const base = resolveQrConfig(loadedCard?.qr);
    if (!forceBwQr) return base;
    return {
      ...base,
      colorMode: 'solid',
      fgColor: '#000000',
      fgGradientEnd: '#000000',
      bgColor: '#ffffff',
    };
  }, [loadedCard?.qr, forceBwQr]);

  const targetUrl = useMemo(
    () => getQrTargetUrl(loadedCard ?? slug),
    [loadedCard, slug]
  );

  const contrast = useMemo(
    () => evaluateQrContrast(effectiveQr),
    [effectiveQr]
  );

  if (loading) {
    return (
      <main className="glass-canvas min-h-screen flex items-center justify-center p-6">
        <p className="glass-surface px-6 py-4 rounded-2xl text-sm text-slate-600 dark:text-zinc-300">
          در حال آماده‌سازی فایل چاپ...
        </p>
      </main>
    );
  }

  if (!loadedCard) {
    return (
      <main className="glass-canvas min-h-screen flex items-center justify-center p-6">
        <div className="glass-surface max-w-md w-full p-7 rounded-3xl text-center space-y-4">
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-zinc-100">
            اطلاعات کارت برای چاپ پیدا نشد
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="glass-btn-primary px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold"
          >
            بازگشت
          </button>
        </div>
      </main>
    );
  }

  const accent = loadedCard.appearance.accentColor || '#0f766e';
  const activeFormatMeta =
    PRINT_FORMATS.find((f) => f.id === format) ?? PRINT_FORMATS[0];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="glass-canvas min-h-screen text-slate-900 dark:text-zinc-100">
      {/* Top Toolbar (Hidden when printing) */}
      <header className="no-print glass-header sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="glass-btn px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
              بازگشت
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold truncate">
                نسخه آماده چاپ · {loadedCard.fullName || 'کارت ویزیت'}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                {activeFormatMeta.labelFa} ({activeFormatMeta.dimensionsFa})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                downloadStyledQr(
                  targetUrl,
                  effectiveQr,
                  loadedCard.logoDataUrl,
                  'png',
                  loadedCard.slug
                )
              }
              className="glass-btn hidden sm:inline-flex px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() =>
                downloadStyledQr(
                  targetUrl,
                  effectiveQr,
                  loadedCard.logoDataUrl,
                  'svg',
                  loadedCard.slug
                )
              }
              className="glass-btn hidden sm:inline-flex px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="glass-btn-primary px-3 sm:px-4 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">چاپ یا ذخیره PDF</span>
              <span className="sm:hidden">چاپ PDF</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Format Controls (Hidden when printing) */}
        <section className="no-print glass-surface p-4 sm:p-5 rounded-3xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="انتخاب قالب چاپ"
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1"
            >
              {PRINT_FORMATS.map((item) => {
                const active = format === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFormat(item.id)}
                    className={`px-4 py-3 rounded-2xl text-right ${
                      active
                        ? 'glass-tab-active'
                        : 'glass-btn text-slate-800 dark:text-zinc-200'
                    }`}
                  >
                    <span className="block text-xs font-bold">{item.labelFa}</span>
                    <span
                      className={`block text-[11px] mt-0.5 ${
                        active ? 'text-cyan-100' : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      ابعاد واقعی: {item.dimensionsFa}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowCropMarks((v) => !v)}
                className={`px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  showCropMarks
                    ? 'glass-tab-active'
                    : 'glass-btn text-slate-700 dark:text-zinc-300'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                خطوط برش
              </button>

              <button
                type="button"
                onClick={() => setForceBwQr((v) => !v)}
                className={`px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap ${
                  forceBwQr
                    ? 'glass-tab-active'
                    : 'glass-btn text-slate-700 dark:text-zinc-300'
                }`}
              >
                {forceBwQr ? 'کنتراست چاپی سیاه‌وسفید فعال' : 'حالت چاپی پُرکنتراست'}
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadStyledQr(
                    targetUrl,
                    effectiveQr,
                    loadedCard.logoDataUrl,
                    'png',
                    loadedCard.slug
                  )
                }
                className="glass-btn sm:hidden px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadStyledQr(
                    targetUrl,
                    effectiveQr,
                    loadedCard.logoDataUrl,
                    'svg',
                    loadedCard.slug
                  )
                }
                className="glass-btn sm:hidden px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                SVG
              </button>
            </div>
          </div>

          {contrast.status !== 'good' && (
            <div
              role="status"
              className="glass-well-sm p-3 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-3 text-amber-900 dark:text-amber-200"
            >
              <div className="flex items-start gap-2">
                {contrast.status === 'danger' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                )}
                <span>{contrast.messageFa}</span>
              </div>
              {!forceBwQr && (
                <button
                  type="button"
                  onClick={() => setForceBwQr(true)}
                  className="glass-btn-primary px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap"
                >
                  تبدیل موقت به سیاه‌وسفید برای چاپ
                </button>
              )}
            </div>
          )}
        </section>

        {/* Physical Print Sheet Preview */}
        <section className="print-stage glass-well p-3 sm:p-12 rounded-3xl flex items-center justify-center overflow-x-auto max-w-full">
          <div className="relative p-3 sm:p-4 max-w-full">
            {/* Crop marks */}
            {showCropMarks && (
              <>
                <span className="pointer-events-none absolute top-0 right-4 w-px h-3 bg-slate-500" />
                <span className="pointer-events-none absolute top-4 right-0 w-3 h-px bg-slate-500" />
                <span className="pointer-events-none absolute top-0 left-4 w-px h-3 bg-slate-500" />
                <span className="pointer-events-none absolute top-4 left-0 w-3 h-px bg-slate-500" />
                <span className="pointer-events-none absolute bottom-0 right-4 w-px h-3 bg-slate-500" />
                <span className="pointer-events-none absolute bottom-4 right-0 w-3 h-px bg-slate-500" />
                <span className="pointer-events-none absolute bottom-0 left-4 w-px h-3 bg-slate-500" />
                <span className="pointer-events-none absolute bottom-4 left-0 w-3 h-px bg-slate-500" />
              </>
            )}

            {/* Mode 1: 9x5 cm Business Card (90mm x 50mm) */}
            {format === 'business-card' && (
              <div
                className="print-sheet bg-white text-slate-900 border border-stone-300 shadow-lg overflow-hidden flex flex-col justify-between relative"
                style={{ width: '90mm', height: '50mm' }}
              >
                <div
                  className="h-1.5 w-full shrink-0"
                  style={{ backgroundColor: accent }}
                />

                <div className="flex-1 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 flex flex-col justify-between h-full">
                    <div className="flex items-center gap-2 min-w-0">
                      {loadedCard.logoDataUrl && (
                        <img
                          src={loadedCard.logoDataUrl}
                          alt={loadedCard.companyName || loadedCard.fullName}
                          className="w-7 h-7 object-contain rounded-md border border-stone-200 p-0.5 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <h2 className="text-[13px] font-black text-slate-900 truncate leading-tight">
                          {loadedCard.fullName || 'نام و نام خانوادگی'}
                        </h2>
                        <p
                          className="text-[9.5px] font-bold truncate mt-0.5"
                          style={{ color: accent }}
                        >
                          {loadedCard.jobTitle || 'عنوان شغلی'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-0.5 text-[8.5px] text-slate-600 pt-1">
                      {loadedCard.companyName && (
                        <p className="font-semibold text-slate-800 truncate">
                          {loadedCard.companyName}
                        </p>
                      )}
                      {loadedCard.phone && (
                        <p dir="ltr" className="text-right font-mono tabular-nums-fa">
                          {toPersianDigits(loadedCard.phone)}
                        </p>
                      )}
                      <p dir="ltr" className="text-right font-mono text-[7.5px] text-slate-500 truncate">
                        /c/{loadedCard.slug}
                      </p>
                    </div>
                  </div>

                  <div
                    className="shrink-0 p-1 rounded-lg border border-stone-200 flex flex-col items-center"
                    style={{ backgroundColor: effectiveQr.bgColor || '#ffffff' }}
                  >
                    <QrCodeCanvas
                      url={targetUrl}
                      config={effectiveQr}
                      logoDataUrl={loadedCard.logoDataUrl}
                      size={104}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Mode 2: Desktop Table Stand A6 (105mm x 148mm) */}
            {format === 'stand-a6' && (
              <div
                className="print-sheet bg-white text-slate-900 border border-stone-300 shadow-lg overflow-hidden flex flex-col justify-between text-center"
                style={{ width: '105mm', height: '148mm' }}
              >
                <div
                  className="px-5 py-4 text-white flex items-center justify-center gap-3"
                  style={{ backgroundColor: accent }}
                >
                  {loadedCard.logoDataUrl && (
                    <img
                      src={loadedCard.logoDataUrl}
                      alt={loadedCard.companyName || loadedCard.fullName}
                      className="w-10 h-10 object-contain rounded-xl bg-white p-1 shrink-0"
                    />
                  )}
                  <div className="text-right min-w-0">
                    <h2 className="text-base font-black leading-tight truncate">
                      {loadedCard.fullName || 'نام کسب‌وکار'}
                    </h2>
                    <p className="text-[11px] opacity-95 truncate">
                      {loadedCard.companyName || loadedCard.jobTitle}
                    </p>
                  </div>
                </div>

                <div className="flex-1 px-6 py-4 flex flex-col items-center justify-center gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-slate-900">
                      با دوربین موبایل اسکن کنید
                    </p>
                    <p className="text-[11px] text-slate-500">
                      مشاهده اطلاعات تماس، مسیریابی، شبکه‌های اجتماعی و ذخیره مستقیم مخاطب
                    </p>
                  </div>

                  <div
                    className="p-3 rounded-2xl border-2 shadow-sm inline-flex items-center justify-center"
                    style={{
                      borderColor: accent,
                      backgroundColor: effectiveQr.bgColor || '#ffffff',
                    }}
                  >
                    <QrCodeCanvas
                      url={targetUrl}
                      config={effectiveQr}
                      logoDataUrl={loadedCard.logoDataUrl}
                      size={196}
                    />
                  </div>
                </div>

                <div className="px-5 py-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2 text-[10px] text-slate-700">
                  <span dir="ltr" className="font-mono font-bold truncate">
                    /c/{loadedCard.slug}
                  </span>
                  {loadedCard.phone && (
                    <span dir="ltr" className="font-mono tabular-nums-fa font-bold shrink-0">
                      {toPersianDigits(loadedCard.phone)}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Mode 3: Square Sticker (85mm x 85mm) */}
            {format === 'sticker-square' && (
              <div
                className="print-sheet bg-white text-slate-900 border border-stone-300 rounded-2xl shadow-lg overflow-hidden flex flex-col items-center justify-between p-4 text-center"
                style={{ width: '85mm', height: '85mm' }}
              >
                <div className="flex items-center justify-center gap-2 max-w-full">
                  {loadedCard.logoDataUrl && (
                    <img
                      src={loadedCard.logoDataUrl}
                      alt={loadedCard.fullName}
                      className="w-6 h-6 object-contain rounded shrink-0"
                    />
                  )}
                  <span className="text-xs font-black text-slate-900 truncate">
                    {loadedCard.fullName || loadedCard.companyName}
                  </span>
                </div>

                <div
                  className="p-2 rounded-xl border border-stone-200 inline-flex items-center justify-center"
                  style={{ backgroundColor: effectiveQr.bgColor || '#ffffff' }}
                >
                  <QrCodeCanvas
                    url={targetUrl}
                    config={effectiveQr}
                    logoDataUrl={loadedCard.logoDataUrl}
                    size={164}
                  />
                </div>

                <div
                  className="w-full py-1.5 px-3 rounded-lg text-white text-[10px] font-bold flex items-center justify-between gap-2"
                  style={{ backgroundColor: accent }}
                >
                  <span>اسکن کنید</span>
                  <span dir="ltr" className="font-mono text-[9px] opacity-95 truncate">
                    /c/{loadedCard.slug}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        <p className="no-print glass-well px-4 py-3 rounded-2xl max-w-2xl mx-auto text-center text-xs text-slate-700 dark:text-slate-200">
          در پنجره چاپ مرورگر، گزینه «Background graphics» را فعال نگه دارید تا رنگ‌ها و نوارهای طراحی‌شده دقیق چاپ شوند.
        </p>
      </main>
    </div>
  );
};
