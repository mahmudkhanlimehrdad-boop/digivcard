import QRCodeStyling, { type Options } from 'qr-code-styling';
import { getColor, getPalette } from 'colorthief';
import type { BusinessCard, QrConfig } from '../types';
import { getPublicCardUrl } from './share';
import { sanitizeSlug } from './slug';

export const DEFAULT_QR_CONFIG: QrConfig = {
  includeLogo: true,
  logoSize: 0.24,
  logoMargin: 6,
  dotType: 'rounded',
  cornerSquareType: 'extra-rounded',
  cornerDotType: 'dot',
  colorMode: 'solid',
  fgColor: '#0f172a',
  fgGradientEnd: '#0f766e',
  bgColor: '#ffffff',
  gradientRotation: 45,
};

export function resolveQrConfig(qr?: Partial<QrConfig>): QrConfig {
  const merged = {
    ...DEFAULT_QR_CONFIG,
    ...qr,
  };
  return {
    ...merged,
    logoSize: Math.min(0.30, Math.max(0.16, merged.logoSize || 0.24)),
  };
}

/**
 * QR code encodes the public card route (/c/{slug}), and includes compact payload fallback
 * for guest-created local cards so anyone scanning can view the card immediately.
 */
export function getQrTargetUrl(target: string | BusinessCard): string {
  if (typeof target === 'string') {
    const cleanSlug = sanitizeSlug(target || '') || 'preview';
    return getPublicCardUrl(cleanSlug);
  }
  const cleanSlug = sanitizeSlug(target.slug || '') || 'card';
  return getPublicCardUrl({ ...target, slug: cleanSlug });
}

export function buildQrStylingOptions(
  url: string,
  qr: QrConfig,
  logoDataUrl?: string,
  size = 240
): Partial<Options> {
  const hasLogo = Boolean(qr.includeLogo && logoDataUrl);
  const rotationRad = ((qr.gradientRotation || 0) * Math.PI) / 180;
  const quietZone = Math.max(12, Math.round(size * 0.06));

  const gradientConfig =
    qr.colorMode === 'gradient'
      ? {
          type: 'linear' as const,
          rotation: rotationRad,
          colorStops: [
            { offset: 0, color: qr.fgColor || '#0f172a' },
            { offset: 1, color: qr.fgGradientEnd || '#0f766e' },
          ],
        }
      : undefined;

  return {
    width: size,
    height: size,
    type: 'svg',
    data: url,
    margin: quietZone,
    qrOptions: {
      typeNumber: 0,
      mode: 'Byte',
      errorCorrectionLevel: 'H',
    },
    image: hasLogo ? logoDataUrl : undefined,
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: Math.min(0.30, Math.max(0.16, qr.logoSize || 0.24)),
      margin: Math.min(14, Math.max(2, qr.logoMargin ?? 6)),
      ...(logoDataUrl && /^https?:\/\//i.test(logoDataUrl)
        ? { crossOrigin: 'anonymous' }
        : {}),
    },
    dotsOptions: {
      type: qr.dotType,
      ...(gradientConfig ? { gradient: gradientConfig } : { color: qr.fgColor || '#0f172a' }),
    },
    cornersSquareOptions: {
      type: qr.cornerSquareType,
      ...(gradientConfig ? { gradient: gradientConfig } : { color: qr.fgColor || '#0f172a' }),
    },
    cornersDotOptions: {
      type: qr.cornerDotType,
      ...(gradientConfig ? { gradient: gradientConfig } : { color: qr.fgColor || '#0f172a' }),
    },
    backgroundOptions: {
      color: qr.bgColor || '#ffffff',
    },
  };
}

export async function downloadStyledQr(
  url: string,
  qr: QrConfig,
  logoDataUrl: string | undefined,
  extension: 'png' | 'svg',
  filenameSlug: string
): Promise<void> {
  const exportSize = extension === 'png' ? 1024 : 512;
  const cleanName = sanitizeSlug(filenameSlug) || 'card';
  try {
    const instance = new QRCodeStyling(
      buildQrStylingOptions(url, qr, logoDataUrl, exportSize)
    );
    await instance.download({
      name: `qr-${cleanName}`,
      extension,
    });
  } catch {
    // Retry without external logo if CORS prevents raster PNG canvas export
    const fallbackInstance = new QRCodeStyling(
      buildQrStylingOptions(url, { ...qr, includeLogo: false }, undefined, exportSize)
    );
    await fallbackInstance.download({
      name: `qr-${cleanName}`,
      extension,
    });
  }
}

function parseHexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '').trim();
  if (normalized.length === 3) {
    const r = parseInt(normalized[0] + normalized[0], 16);
    const g = parseInt(normalized[1] + normalized[1], 16);
    const b = parseInt(normalized[2] + normalized[2], 16);
    return [r, g, b];
  }
  if (normalized.length >= 6) {
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  return [15, 23, 42];
}

function getRelativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getHexContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(parseHexToRgb(hexA));
  const lumB = getRelativeLuminance(parseHexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface QrContrastEvaluation {
  minRatio: number;
  isInverted: boolean;
  status: 'good' | 'warn' | 'danger';
  messageFa: string;
}

export function evaluateQrContrast(qr: QrConfig): QrContrastEvaluation {
  const bgLum = getRelativeLuminance(parseHexToRgb(qr.bgColor));
  const fgLum1 = getRelativeLuminance(parseHexToRgb(qr.fgColor));
  const ratio1 = getHexContrastRatio(qr.fgColor, qr.bgColor);

  let minRatio = ratio1;
  let isInverted = fgLum1 > bgLum;

  if (qr.colorMode === 'gradient') {
    const fgLum2 = getRelativeLuminance(parseHexToRgb(qr.fgGradientEnd));
    const ratio2 = getHexContrastRatio(qr.fgGradientEnd, qr.bgColor);
    minRatio = Math.min(ratio1, ratio2);
    isInverted = isInverted || fgLum2 > bgLum;
  }

  const roundedRatio = minRatio.toFixed(1);

  if (minRatio < 3.0) {
    return {
      minRatio,
      isInverted,
      status: 'danger',
      messageFa: `هشدار اسکن: کنتراست QR بسیار پایین است (نسبت ${roundedRatio}:1). احتمالاً دوربین موبایل قادر به اسکن نخواهد بود؛ رنگ نقطه‌ها را تیره‌تر یا پس‌زمینه را روشن‌تر کنید.`,
    };
  }

  if (minRatio < 4.5) {
    return {
      minRatio,
      isInverted,
      status: 'warn',
      messageFa: `کنتراست QR پایین است (نسبت ${roundedRatio}:1). برای اسکن سریع در نور ضعیف و نسخه چاپی، حداقل نسبت 4.5:1 پیشنهاد می‌شود.`,
    };
  }

  if (isInverted) {
    return {
      minRatio,
      isInverted,
      status: 'warn',
      messageFa: `کد QR معکوس است (نقطه‌های روشن روی پس‌زمینه تیره با نسبت ${roundedRatio}:1). برخی اسکنرها با کدهای تیره روی پس‌زمینه سفید مطمئن‌تر عمل می‌کنند.`,
    };
  }

  return {
    minRatio,
    isInverted: false,
    status: 'good',
    messageFa: `کنتراست استاندارد و مناسب برای اسکن سریع (نسبت ${roundedRatio}:1)`,
  };
}

export interface ExtractedLogoPalette {
  dominantHex: string;
  secondaryHex: string;
  paletteHexes: string[];
  accentHex: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('امکان خواندن تصویر لوگو وجود ندارد.'));
    img.src = src;
  });
}

export async function extractColorsFromLogo(
  logoDataUrl: string
): Promise<ExtractedLogoPalette> {
  const img = await loadImageElement(logoDataUrl);

  const [dominant, palette] = await Promise.all([
    getColor(img, { colorSpace: 'rgb', quality: 5, ignoreWhite: true }),
    getPalette(img, { colorCount: 5, colorSpace: 'rgb', quality: 5, ignoreWhite: true }),
  ]);

  const paletteHexes = Array.from(
    new Set(
      [dominant?.hex(), ...(palette ?? []).map((c) => c.hex())].filter(
        (hex): hex is string => Boolean(hex)
      )
    )
  );

  const dominantHex = paletteHexes[0] || '#0f766e';
  const secondaryHex = paletteHexes[1] || dominantHex;

  // Pick a vibrant or well-saturated accent if available, otherwise dominant
  const accentHex = dominantHex;

  return {
    dominantHex,
    secondaryHex,
    paletteHexes,
    accentHex,
  };
}
