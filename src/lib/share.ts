import type { BusinessCard, MapLinks, SocialLinks } from '../types';
import { toEnglishDigits } from './slug';

export interface SocialPlatformMeta {
  key: keyof SocialLinks;
  labelFa: string;
  placeholder: string;
  buildUrl: (raw: string) => string;
}

function normalizeHandleOrUrl(raw: string, baseUrl: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = trimmed.replace(/^@+/, '');
  return `${baseUrl}${encodeURIComponent(handle)}`;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    key: 'instagram',
    labelFa: 'اینستاگرام',
    placeholder: 'آیدی یا لینک (مثلاً studio_pars)',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://instagram.com/'),
  },
  {
    key: 'telegram',
    labelFa: 'تلگرام',
    placeholder: 'آیدی یا لینک (مثلاً @mychannel)',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://t.me/'),
  },
  {
    key: 'whatsapp',
    labelFa: 'واتساپ',
    placeholder: 'شماره موبایل یا لینک (مثلاً 09123456789)',
    buildUrl: (raw) => {
      const trimmed = raw.trim();
      if (!trimmed) return '';
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      let digits = toEnglishDigits(trimmed).replace(/\D/g, '');
      if (digits.startsWith('00')) {
        digits = digits.slice(2);
      } else if (digits.startsWith('0')) {
        digits = `98${digits.slice(1)}`;
      }
      return `https://wa.me/${digits}`;
    },
  },
  {
    key: 'eitaa',
    labelFa: 'ایتا',
    placeholder: 'آیدی یا لینک ایتا',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://eitaa.com/'),
  },
  {
    key: 'rubika',
    labelFa: 'روبیکا',
    placeholder: 'آیدی یا لینک روبیکا',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://rubika.ir/'),
  },
  {
    key: 'bale',
    labelFa: 'بله',
    placeholder: 'آیدی یا لینک پیام‌رسان بله',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://ble.ir/'),
  },
  {
    key: 'linkedin',
    labelFa: 'لینکدین',
    placeholder: 'نام کاربری یا لینک پروفایل',
    buildUrl: (raw) => normalizeHandleOrUrl(raw, 'https://linkedin.com/in/'),
  },
];

export interface MapProviderLink {
  key: keyof MapLinks;
  labelFa: string;
  url: string;
  accentClass: string;
}

export function extractCoordsFromMapUrl(
  url: string
): { lat: number; lng: number } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Matches @lat,lng or q=lat,lng or ll=lat,lng or #zoom/lat/lng
  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|center)=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /#\d+(?:\.\d+)?\/(-?\d+\.\d+)\/(-?\d+\.\d+)/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng };
      }
    }
  }
  return null;
}

export function getAvailableMapLinks(card: BusinessCard): MapProviderLink[] {
  const result: MapProviderLink[] = [];
  const loc = card.location;
  const isFloating = Boolean(card.floatingLocation || card.guild === 'personal');

  const neshanUrl =
    !isFloating && card.maps.neshan?.trim()
      ? ensureHttpUrl(card.maps.neshan)
      : loc
      ? `https://neshan.org/maps/@${loc.lat.toFixed(6)},${loc.lng.toFixed(6)},16z`
      : card.maps.neshan?.trim()
      ? ensureHttpUrl(card.maps.neshan)
      : '';

  const baladUrl =
    !isFloating && card.maps.balad?.trim()
      ? ensureHttpUrl(card.maps.balad)
      : loc
      ? `https://balad.ir/#16/${loc.lat.toFixed(6)}/${loc.lng.toFixed(6)}`
      : card.maps.balad?.trim()
      ? ensureHttpUrl(card.maps.balad)
      : '';

  const googleUrl =
    !isFloating && card.maps.googleMaps?.trim()
      ? ensureHttpUrl(card.maps.googleMaps)
      : loc
      ? `https://www.google.com/maps/search/?api=1&query=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`
      : card.maps.googleMaps?.trim()
      ? ensureHttpUrl(card.maps.googleMaps)
      : '';

  if (neshanUrl) {
    result.push({
      key: 'neshan',
      labelFa: 'مسیریابی با نشان',
      url: neshanUrl,
      accentClass: 'bg-blue-600 text-white hover:bg-blue-700',
    });
  }
  if (baladUrl) {
    result.push({
      key: 'balad',
      labelFa: 'مسیریابی با بلد',
      url: baladUrl,
      accentClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    });
  }
  if (googleUrl) {
    result.push({
      key: 'googleMaps',
      labelFa: 'مسیریابی با گوگل‌مپ',
      url: googleUrl,
      accentClass: 'bg-slate-800 text-white hover:bg-slate-900 dark:bg-zinc-700 dark:hover:bg-zinc-600',
    });
  }
  return result;
}

export function ensureHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return '';
  return `https://${trimmed}`;
}

const ALLOWED_GUILDS = new Set([
  'personal',
  'restaurant',
  'clinic',
  'shop',
  'salon',
  'lawyer',
  'freelancer',
  'realestate',
  'auto',
  'bakery',
  'pharmacy',
  'gold',
  'construction',
  'academy',
  'fitness',
  'electronics',
  'photography',
  'travel',
  'other',
]);

const ALLOWED_FONTS = new Set([
  'vazirmatn',
  'naskh',
  'lalezar',
  'mono',
  'plex',
  'kufi',
  'amiri',
  'markazi',
  'readex',
  'changa',
  'gulzar',
]);
const ALLOWED_RADII = new Set(['none', 'sm', 'md', 'lg', 'xl']);

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function sanitizeHttpsOnly(raw: unknown, maxLen = 350): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /^data:/i.test(trimmed)) return undefined;
  const safe = ensureHttpUrl(trimmed);
  return safe ? safe.slice(0, maxLen) : undefined;
}

function sanitizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : undefined;
}

/**
 * Encodes a compact URL-safe payload for guest/local-only cards so scanning the QR
 * works immediately across any browser or phone without requiring cloud sign-in.
 */
export function encodeCardSharePayload(card: BusinessCard): string {
  const compact: Record<string, unknown> = {
    v: 1,
    g: card.guild,
    t: card.templateId,
    n: card.fullName.trim().slice(0, 120),
    p: card.phone.trim().slice(0, 32),
  };

  if (card.jobTitle?.trim()) compact.j = card.jobTitle.trim().slice(0, 140);
  if (card.companyName?.trim()) compact.c = card.companyName.trim().slice(0, 140);
  if (card.bio?.trim()) compact.b = card.bio.trim().slice(0, 360);
  if (card.email?.trim()) compact.e = card.email.trim().slice(0, 160);
  if (card.website?.trim()) {
    const safeWeb = sanitizeHttpsOnly(card.website, 300);
    if (safeWeb) compact.w = safeWeb;
  }
  if (card.address?.trim()) compact.a = card.address.trim().slice(0, 300);
  if (card.workingHours?.trim()) compact.h = card.workingHours.trim().slice(0, 140);
  if (card.bankCardNumber?.trim()) compact.bc = card.bankCardNumber.trim().slice(0, 32);

  if (card.logoDataUrl && /^https?:\/\//i.test(card.logoDataUrl)) {
    compact.lg = card.logoDataUrl.slice(0, 500);
  }
  if (card.avatarDataUrl && /^https?:\/\//i.test(card.avatarDataUrl)) {
    compact.av = card.avatarDataUrl.slice(0, 500);
  }

  const cleanSocials: Record<string, string> = {};
  for (const [k, v] of Object.entries(card.socials || {})) {
    if (typeof v === 'string' && v.trim()) {
      cleanSocials[k] = v.trim().slice(0, 160);
    }
  }
  if (Object.keys(cleanSocials).length > 0) compact.so = cleanSocials;

  const cleanMaps: Record<string, string> = {};
  for (const [k, v] of Object.entries(card.maps || {})) {
    const safeMap = sanitizeHttpsOnly(v, 350);
    if (safeMap) cleanMaps[k] = safeMap;
  }
  if (Object.keys(cleanMaps).length > 0) compact.mp = cleanMaps;

  if (
    card.location &&
    Number.isFinite(card.location.lat) &&
    Number.isFinite(card.location.lng)
  ) {
    compact.lo = [
      Number(card.location.lat.toFixed(6)),
      Number(card.location.lng.toFixed(6)),
    ];
  }
  if (card.floatingLocation || card.guild === 'personal') {
    compact.fl = 1;
  }
  if (card.locationUpdatedAt?.trim()) {
    compact.lu = card.locationUpdatedAt.trim().slice(0, 40);
  }

  if (card.appearance) {
    compact.ap = {
      ac: sanitizeHexColor(card.appearance.accentColor) || '#0f766e',
      ...(sanitizeHexColor(card.appearance.surfaceColor)
        ? { bg: sanitizeHexColor(card.appearance.surfaceColor) }
        : {}),
      ...(sanitizeHexColor(card.appearance.textColor)
        ? { fg: sanitizeHexColor(card.appearance.textColor) }
        : {}),
      f: card.appearance.font,
      r: card.appearance.radius,
    };
  }

  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  return toBase64Url(bytes);
}

export function decodeCardSharePayload(
  encoded: string,
  slug: string
): BusinessCard | null {
  if (!encoded || encoded.length > 6000) return null;
  const bytes = fromBase64Url(encoded.trim());
  if (!bytes) return null;

  try {
    const jsonText = new TextDecoder().decode(bytes);
    const d = JSON.parse(jsonText) as Record<string, unknown>;
    if (!d || typeof d !== 'object' || d.v !== 1) return null;
    if (typeof d.n !== 'string' || !d.n.trim() || typeof d.p !== 'string' || !d.p.trim()) {
      return null;
    }

    const ap = (d.ap as Record<string, unknown>) || {};
    const guild = ALLOWED_GUILDS.has(String(d.g))
      ? (d.g as BusinessCard['guild'])
      : 'other';
    const font = ALLOWED_FONTS.has(String(ap.f))
      ? (ap.f as BusinessCard['appearance']['font'])
      : 'vazirmatn';
    const radius = ALLOWED_RADII.has(String(ap.r))
      ? (ap.r as BusinessCard['appearance']['radius'])
      : 'lg';

    const locArr = Array.isArray(d.lo) ? d.lo : null;
    const lat = locArr ? Number(locArr[0]) : NaN;
    const lng = locArr ? Number(locArr[1]) : NaN;
    const location =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
        ? { lat, lng }
        : undefined;

    const rawSocials = (d.so as Record<string, unknown>) || {};
    const socials: SocialLinks = {};
    for (const p of SOCIAL_PLATFORMS) {
      const val = rawSocials[p.key];
      if (typeof val === 'string' && val.trim() && !/^(javascript|data|vbscript):/i.test(val.trim())) {
        socials[p.key] = val.trim().slice(0, 160);
      }
    }

    const rawMaps = (d.mp as Record<string, unknown>) || {};
    const maps: MapLinks = {};
    for (const key of ['neshan', 'balad', 'googleMaps'] as const) {
      const safe = sanitizeHttpsOnly(rawMaps[key], 350);
      if (safe) maps[key] = safe;
    }

    const nowIso = new Date().toISOString();
    return {
      id: `shared_${slug}`,
      slug,
      guild,
      templateId: (typeof d.t === 'string' && /^[a-z0-9-]+$/.test(d.t)
        ? d.t
        : 'classic') as BusinessCard['templateId'],
      fullName: d.n.trim().slice(0, 120),
      jobTitle: typeof d.j === 'string' ? d.j.trim().slice(0, 140) : '',
      companyName: typeof d.c === 'string' ? d.c.trim().slice(0, 140) : '',
      bio: typeof d.b === 'string' ? d.b.trim().slice(0, 400) : undefined,
      phone: d.p.trim().slice(0, 32),
      email: typeof d.e === 'string' ? d.e.trim().slice(0, 160) : undefined,
      website: sanitizeHttpsOnly(d.w, 300),
      address: typeof d.a === 'string' ? d.a.trim().slice(0, 300) : undefined,
      workingHours: typeof d.h === 'string' ? d.h.trim().slice(0, 140) : undefined,
      bankCardNumber: typeof d.bc === 'string' ? d.bc.trim().slice(0, 32) : undefined,
      logoDataUrl: sanitizeHttpsOnly(d.lg, 500),
      avatarDataUrl: sanitizeHttpsOnly(d.av, 500),
      socials,
      maps,
      location,
      floatingLocation: d.fl === 1 || guild === 'personal',
      locationUpdatedAt: typeof d.lu === 'string' ? d.lu.slice(0, 40) : undefined,
      appearance: {
        accentColor: sanitizeHexColor(ap.ac) || '#0f766e',
        surfaceColor: sanitizeHexColor(ap.bg),
        textColor: sanitizeHexColor(ap.fg),
        font,
        radius,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    };
  } catch {
    return null;
  }
}

export function getPublicCardUrl(slugOrCard: string | BusinessCard): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  if (typeof slugOrCard === 'string') {
    return `${origin}/c/${encodeURIComponent(slugOrCard)}`;
  }

  const base = `${origin}/c/${encodeURIComponent(slugOrCard.slug || 'card')}`;
  // Cloud-saved or built-in showcase cards keep clean short URLs (/c/slug).
  // Local-only guest cards include a compact ?d= fallback so any user or guest can scan & view them across devices.
  if (!slugOrCard.ownerId && !slugOrCard.isDemo) {
    try {
      const encoded = encodeCardSharePayload(slugOrCard);
      if (encoded && encoded.length <= 2400) {
        return `${base}?d=${encoded}`;
      }
    } catch {
      // Fallback to short URL
    }
  }
  return base;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function shareCard(card: BusinessCard): Promise<'shared' | 'copied' | 'failed'> {
  const url = getPublicCardUrl(card);
  const title = `${card.fullName}${card.companyName ? ` | ${card.companyName}` : ''}`;
  const text = `کارت ویزیت دیجیتال ${card.fullName} — ${card.jobTitle}`;

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  const copied = await copyToClipboard(url);
  return copied ? 'copied' : 'failed';
}
