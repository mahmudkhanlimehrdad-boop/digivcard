import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  ImagePlus,
  Palette,
  Printer,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type {
  BusinessCard,
  CardAppearance,
  PlanId,
  QrColorMode,
  QrConfig,
  QrCornerDotType,
  QrCornerSquareType,
  QrDotType,
} from '../types';
import { getPlanConfig } from '../lib/plans';
import {
  DEFAULT_QR_CONFIG,
  downloadStyledQr,
  evaluateQrContrast,
  extractColorsFromLogo,
  getQrTargetUrl,
  resolveQrConfig,
} from '../lib/qr';
import { compressImageToDataUrl } from '../lib/image';
import { QrCodeCanvas } from './QrCodeCanvas';

interface QrStudioProps {
  card: BusinessCard;
  userPlan?: PlanId;
  onChangeQr: (nextQr: QrConfig) => void;
  onSyncAppearance?: (patch: Partial<CardAppearance>) => void;
  onUploadLogo?: (dataUrl: string) => void;
  onOpenPrint: () => void;
  onOpenPricing?: () => void;
}

const DOT_TYPE_OPTIONS: { id: QrDotType; labelFa: string }[] = [
  { id: 'square', labelFa: 'مربعی' },
  { id: 'rounded', labelFa: 'گرد' },
  { id: 'dots', labelFa: 'نقطه‌ای' },
];

const CORNER_SQUARE_OPTIONS: { id: QrCornerSquareType; labelFa: string }[] = [
  { id: 'square', labelFa: 'مربعی' },
  { id: 'extra-rounded', labelFa: 'گرد' },
  { id: 'dot', labelFa: 'دایره‌ای' },
];

const CORNER_DOT_OPTIONS: { id: QrCornerDotType; labelFa: string }[] = [
  { id: 'square', labelFa: 'مربعی' },
  { id: 'dot', labelFa: 'دایره‌ای' },
];

export const QrStudio: React.FC<QrStudioProps> = ({
  card,
  userPlan = 'free',
  onChangeQr,
  onSyncAppearance,
  onUploadLogo,
  onOpenPrint,
  onOpenPricing,
}) => {
  const plan = getPlanConfig(userPlan);
  const qr = useMemo(() => resolveQrConfig(card.qr), [card.qr]);
  const targetUrl = useMemo(() => getQrTargetUrl(card), [card]);
  const contrast = useMemo(() => evaluateQrContrast(qr), [qr]);

  const [extracting, setExtracting] = useState(false);
  const [extractedSwatches, setExtractedSwatches] = useState<string[]>([]);
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<'png' | 'svg' | null>(null);

  const patchQr = (patch: Partial<QrConfig>) => {
    onChangeQr({ ...qr, ...patch });
  };

  const handleExtractFromLogo = async () => {
    if (!card.logoDataUrl) return;
    setExtracting(true);
    setLogoStatus(null);
    try {
      const result = await extractColorsFromLogo(card.logoDataUrl);
      setExtractedSwatches(result.paletteHexes);
      patchQr({
        fgColor: result.dominantHex,
        fgGradientEnd: result.secondaryHex,
        bgColor: '#ffffff',
      });
      if (onSyncAppearance) {
        onSyncAppearance({
          accentColor: result.accentHex,
        });
      }
      setLogoStatus('رنگ غالب لوگو روی QR و تم کارت اعمال شد.');
    } catch {
      setLogoStatus('استخراج رنگ از این تصویر با خطا مواجه شد.');
    } finally {
      setExtracting(false);
    }
  };

  const handleQuickLogoUpload = async (file: File | undefined) => {
    if (!file || !onUploadLogo) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 0.88);
      onUploadLogo(dataUrl);
      patchQr({ includeLogo: true });
      setLogoStatus('لوگو اضافه شد. می‌توانید دکمه «رنگ از لوگو» را بزنید.');
    } catch {
      setLogoStatus('بارگذاری لوگو ناموفق بود.');
    }
  };

  const handleDownload = async (ext: 'png' | 'svg') => {
    setDownloading(ext);
    try {
      await downloadStyledQr(targetUrl, qr, card.logoDataUrl, ext, card.slug);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            ساخت و شخصی‌سازی کد QR اختصاصی
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            کد QR همواره به لینک کوتاه کارت اشاره می‌کند تا با ویرایش اطلاعات، نیازی به چاپ مجدد نباشد.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChangeQr({ ...DEFAULT_QR_CONFIG })}
          className="px-3.5 py-2 min-h-[38px] rounded-xl glass-btn text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          پیش‌فرض QR
        </button>
      </div>

      {/* Live Preview + Contrast Status + Export Actions */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        <div className="md:col-span-5 p-4 sm:p-5 rounded-3xl glass-well flex flex-col items-center text-center space-y-4">
          <div
            className="p-3 max-w-full overflow-hidden rounded-2xl shadow-md border border-white/60 dark:border-cyan-200/20 inline-flex items-center justify-center"
            style={{ backgroundColor: qr.bgColor || '#ffffff' }}
          >
            <QrCodeCanvas
              url={targetUrl}
              config={qr}
              logoDataUrl={card.logoDataUrl}
              size={200}
            />
          </div>

          <div className="w-full px-3.5 py-2.5 rounded-2xl glass-card space-y-1.5">
            <span className="block text-[10px] text-slate-500 dark:text-slate-300">
              مقصد اسکن QR (برای کاربران و غیرکاربران):
            </span>
            <span
              dir="ltr"
              className="block text-xs font-mono text-slate-800 dark:text-white truncate"
            >
              {targetUrl}
            </span>
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-cyan-300 hover:underline pt-0.5"
            >
              <ExternalLink className="w-3 h-3" />
              آزمایش اسکن و مشاهده خروجی کارت
            </a>
          </div>

          {/* Contrast Warning / Check */}
          <div
            role="status"
            className={`w-full p-3 rounded-2xl border text-right text-xs flex items-start gap-2.5 ${
              contrast.status === 'danger'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-200'
                : contrast.status === 'warn'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {contrast.status === 'danger' ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            ) : contrast.status === 'warn' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1.5 flex-1">
              <p className="leading-relaxed font-medium">{contrast.messageFa}</p>
              {contrast.status !== 'good' && (
                <button
                  type="button"
                  onClick={() =>
                    patchQr({
                      fgColor: '#0f172a',
                      fgGradientEnd: '#0f766e',
                      bgColor: '#ffffff',
                    })
                  }
                  className="text-[11px] font-bold underline hover:opacity-80"
                >
                  اصلاح خودکار کنتراست (تیره روی سفید)
                </button>
              )}
            </div>
          </div>

          {/* Download & Print Buttons */}
          <div className="w-full space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => handleDownload('png')}
                className="px-3 py-2.5 min-h-[42px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {downloading === 'png' ? 'در حال ساخت...' : 'دانلود PNG'}
              </button>
              <button
                type="button"
                disabled={downloading !== null || !plan.allowQrLogoAndSvg}
                onClick={() => handleDownload('svg')}
                title={!plan.allowQrLogoAndSvg ? 'خروجی SVG ویژه پلن حرفه‌ای و سازمانی است' : undefined}
                className="px-3 py-2.5 min-h-[42px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {downloading === 'svg' ? 'در حال ساخت...' : plan.allowQrLogoAndSvg ? 'دانلود SVG' : 'SVG (حرفه‌ای)'}
              </button>
            </div>

            {plan.allowPrintReady ? (
              <button
                type="button"
                onClick={onOpenPrint}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2 text-center leading-snug"
              >
                <Printer className="w-4 h-4 text-teal-700 dark:text-cyan-300 shrink-0" />
                <span>صفحه آماده چاپ (کارت ۹×۵، استند A6، استیکر)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenPricing ?? onOpenPrint}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl glass-btn text-teal-800 dark:text-cyan-300 text-xs font-bold inline-flex items-center justify-center gap-2 text-center leading-snug"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>صفحه آماده چاپ و خروجی SVG (ارتقا به حرفه‌ای)</span>
              </button>
            )}
          </div>
        </div>

        {/* Customization Controls */}
        <div className="md:col-span-7 space-y-5">
          {/* Color Thief: Match from Logo */}
          <div className="p-4 rounded-2xl glass-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  هماهنگی خودکار با لوگوی شما
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5">
                  استخراج رنگ غالب لوگو برای هماهنگی QR و رنگ تاکیدی کارت
                </p>
              </div>

              {card.logoDataUrl ? (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleExtractFromLogo}
                  className="px-3.5 py-2 min-h-[40px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <Palette className="w-4 h-4" />
                  {extracting ? 'در حال تحلیل...' : 'رنگ از لوگو'}
                </button>
              ) : onUploadLogo ? (
                <label className="px-3.5 py-2 min-h-[40px] rounded-xl glass-btn text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
                  <ImagePlus className="w-4 h-4" />
                  آپلود لوگو
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleQuickLogoUpload(e.target.files?.[0])}
                  />
                </label>
              ) : null}
            </div>

            {logoStatus && (
              <p className="text-[11px] text-teal-700 dark:text-cyan-300 font-medium">
                {logoStatus}
              </p>
            )}

            {extractedSwatches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-300">
                  پالت استخراج‌شده:
                </span>
                {extractedSwatches.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      patchQr({ fgColor: hex });
                      onSyncAppearance?.({ accentColor: hex });
                    }}
                    title={`اعمال رنگ ${hex}`}
                    className="w-7 h-7 rounded-lg shadow-sm border border-white/40 transition-transform hover:scale-110"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Center Logo Size & Margin */}
          <div className="p-4 rounded-2xl glass-card space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-800 dark:text-white">
                لوگوی وسط QR
              </span>

              <button
                type="button"
                disabled={!card.logoDataUrl}
                onClick={() => patchQr({ includeLogo: !qr.includeLogo })}
                className={`px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                  qr.includeLogo && card.logoDataUrl
                    ? 'glass-btn-primary'
                    : 'glass-btn text-slate-600 dark:text-slate-200'
                }`}
              >
                {!card.logoDataUrl
                  ? 'لوگو آپلود نشده'
                  : qr.includeLogo
                  ? 'نمایش داده شود'
                  : 'مخفی'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  <span>اندازه لوگو</span>
                  <span className="tabular-nums-fa font-semibold" dir="ltr">
                    {Math.round(qr.logoSize * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={30}
                  value={Math.min(30, Math.round(qr.logoSize * 100))}
                  disabled={!card.logoDataUrl || !qr.includeLogo}
                  onChange={(e) => patchQr({ logoSize: Number(e.target.value) / 100 })}
                  className="w-full accent-teal-700 dark:accent-cyan-400 disabled:opacity-40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  <span>حاشیه اطراف لوگو</span>
                  <span className="tabular-nums-fa font-semibold" dir="ltr">
                    {qr.logoMargin}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={qr.logoMargin}
                  disabled={!card.logoDataUrl || !qr.includeLogo}
                  onChange={(e) => patchQr({ logoMargin: Number(e.target.value) })}
                  className="w-full accent-teal-700 dark:accent-cyan-400 disabled:opacity-40"
                />
              </div>
            </div>
          </div>

          {/* Dot & Corner Shapes */}
          <div className="p-4 rounded-2xl glass-card space-y-4">
            <div>
              <span className="block text-xs font-bold text-slate-800 dark:text-white mb-2">
                شکل نقطه‌ها
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {DOT_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchQr({ dotType: opt.id })}
                    className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      qr.dotType === opt.id
                        ? 'glass-tab-active'
                        : 'glass-btn text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {opt.labelFa}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold text-slate-800 dark:text-white mb-2">
                  شکل قاب گوشه‌ها
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {CORNER_SQUARE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patchQr({ cornerSquareType: opt.id })}
                      className={`px-2 py-2 min-h-[38px] rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        qr.cornerSquareType === opt.id
                          ? 'glass-tab-active'
                          : 'glass-btn text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt.labelFa}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-800 dark:text-white mb-2">
                  نقطه مرکزی گوشه‌ها
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {CORNER_DOT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patchQr({ cornerDotType: opt.id })}
                      className={`px-2 py-2 min-h-[38px] rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        qr.cornerDotType === opt.id
                          ? 'glass-tab-active'
                          : 'glass-btn text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt.labelFa}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Solid vs Gradient Colors */}
          <div className="p-4 rounded-2xl glass-card space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-800 dark:text-white">
                رنگ‌بندی QR
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-well-sm">
                {(['solid', 'gradient'] as QrColorMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => patchQr({ colorMode: mode })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                      qr.colorMode === mode
                        ? 'glass-segment-active text-teal-700 dark:text-cyan-300'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {mode === 'solid' ? 'رنگ ساده' : 'گرادیان'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl glass-well-sm cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {qr.colorMode === 'gradient' ? 'رنگ شروع' : 'رنگ نقاط'}
                </span>
                <input
                  type="color"
                  value={qr.fgColor}
                  onChange={(e) => patchQr({ fgColor: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                />
              </label>

              {qr.colorMode === 'gradient' && (
                <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl glass-well-sm cursor-pointer">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    رنگ دوم
                  </span>
                  <input
                    type="color"
                    value={qr.fgGradientEnd}
                    onChange={(e) => patchQr({ fgGradientEnd: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                  />
                </label>
              )}

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl glass-well-sm cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  پس‌زمینه QR
                </span>
                <input
                  type="color"
                  value={qr.bgColor}
                  onChange={(e) => patchQr({ bgColor: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>

            {qr.colorMode === 'gradient' && (
              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
                  <span>زاویه گرادیان</span>
                  <span className="tabular-nums-fa font-semibold" dir="ltr">
                    {qr.gradientRotation}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={qr.gradientRotation}
                  onChange={(e) => patchQr({ gradientRotation: Number(e.target.value) })}
                  className="w-full accent-teal-700 dark:accent-cyan-400"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
