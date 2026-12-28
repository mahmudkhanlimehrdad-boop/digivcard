import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  Globe,
  Mail,
  MapPin,
  Phone,
  RotateCw,
} from 'lucide-react';
import type { BusinessCard, SocialLinks, TemplateId } from '../types';
import {
  resolveCardCssVariables,
  resolveTemplateConfig,
} from '../templates/registry';
import {
  copyToClipboard,
  ensureHttpUrl,
  getAvailableMapLinks,
  SOCIAL_PLATFORMS,
} from '../lib/share';
import { formatBankCard, toEnglishDigits, toPersianDigits } from '../lib/slug';
import { DefaultLogoMark, SocialGlyph } from './SocialIcon';

export interface FlatCardInput {
  name?: string;
  role?: string;
  company?: string;
  phone?: string;
  website?: string;
  instagram?: string;
  telegram?: string;
  cardNumber?: string;
  address?: string;
  mapQuery?: string;
  logo?: string;
  photo?: string;
  templateId?: TemplateId;
}

interface CardRendererProps extends FlatCardInput {
  card?: BusinessCard;
  compact?: boolean;
  interactiveLinks?: boolean;
  staticPreview?: boolean;
  onAddressClick?: () => void;
}

/**
 * Downscales an image (or initial) to 18x18 on canvas for authentic GameBoy LCD pixelation.
 */
const PixelatedPhoto: React.FC<{ src?: string; initial: string }> = ({
  src,
  initial,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 18;
    canvas.height = 18;
    ctx.imageSmoothingEnabled = false;

    if (!src) {
      ctx.fillStyle = '#8bac0f';
      ctx.fillRect(0, 0, 18, 18);
      ctx.fillStyle = '#0f380f';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initial, 9, 10);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, 18, 18);
      ctx.drawImage(img, 0, 0, 18, 18);
    };
    img.src = src;
  }, [src, initial]);

  return (
    <canvas
      ref={canvasRef}
      width={18}
      height={18}
      style={{ imageRendering: 'pixelated' }}
      aria-label="تصویر پیکسلی"
    />
  );
};

export const CardRenderer: React.FC<CardRendererProps> = ({
  card: cardProp,
  name,
  role,
  company,
  phone: flatPhone,
  website: flatWebsite,
  instagram,
  telegram,
  cardNumber,
  address: flatAddress,
  mapQuery,
  logo,
  photo,
  templateId: flatTemplateId,
  compact = false,
  interactiveLinks = true,
  staticPreview = false,
  onAddressClick,
}) => {
  // Normalize either BusinessCard or flat props
  const normalizedCard: BusinessCard = useMemo(() => {
    if (cardProp) return cardProp;
    const tplId = flatTemplateId ?? 'glass';
    const tpl = resolveTemplateConfig(tplId);
    return {
      id: 'flat-card',
      slug: 'card',
      guild: 'other',
      templateId: tpl.id,
      fullName: name || 'نام و نام خانوادگی',
      jobTitle: role || '',
      companyName: company || '',
      phone: flatPhone || '',
      website: flatWebsite || '',
      bankCardNumber: cardNumber || '',
      address: flatAddress || '',
      mapQuery,
      logoDataUrl: logo,
      avatarDataUrl: photo,
      socials: {
        instagram,
        telegram,
      },
      maps: {},
      appearance: { ...tpl.defaultAppearance },
      createdAt: '',
      updatedAt: '',
    };
  }, [
    cardProp,
    flatTemplateId,
    name,
    role,
    company,
    flatPhone,
    flatWebsite,
    instagram,
    telegram,
    cardNumber,
    flatAddress,
    mapQuery,
    logo,
    photo,
  ]);

  const template = resolveTemplateConfig(normalizedCard.templateId);
  const cssVars = resolveCardCssVariables(
    normalizedCard.templateId,
    normalizedCard.appearance
  );

  const cardRef = useRef<HTMLDivElement>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  const isFlip = Boolean(template.isFlip);
  const isTilt = Boolean(template.isTilt);
  const useGlassButtons = Boolean(template.usesGlassButtons);

  const cleanPhone = toEnglishDigits(normalizedCard.phone || '').replace(
    /[^\d+]/g,
    ''
  );

  const mapLinks = getAvailableMapLinks(normalizedCard);
  const googleMapsUrl = useMemo(() => {
    const gMap = mapLinks.find((m) => m.key === 'googleMaps');
    if (gMap) return gMap.url;
    const q = normalizedCard.mapQuery || normalizedCard.address;
    if (q) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    }
    if (mapLinks[0]) return mapLinks[0].url;
    return '';
  }, [mapLinks, normalizedCard.mapQuery, normalizedCard.address]);

  const activeSocials = SOCIAL_PLATFORMS.filter((item) =>
    Boolean(normalizedCard.socials?.[item.key]?.trim())
  );

  const initialLetter = (normalizedCard.fullName || 'ک').trim().charAt(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isTilt || !cardRef.current) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 22;
    const rotateX = (0.5 - y) * 18;
    cardRef.current.style.transform = `rotateY(${rotateY.toFixed(2)}deg) rotateX(${rotateX.toFixed(2)}deg)`;
    cardRef.current.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    cardRef.current.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };

  const handleMouseLeave = () => {
    if (!isTilt || !cardRef.current) return;
    cardRef.current.style.transform = 'rotateY(0deg) rotateX(0deg)';
    cardRef.current.style.setProperty('--mx', '50%');
    cardRef.current.style.setProperty('--my', '50%');
  };

  const bankCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (bankCopyTimerRef.current !== null) {
        clearTimeout(bankCopyTimerRef.current);
      }
    };
  }, []);

  const handleCopyBankCard = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!normalizedCard.bankCardNumber) return;
    const digitsOnly = normalizedCard.bankCardNumber.replace(/\D/g, '');
    const ok = await copyToClipboard(digitsOnly);
    if (ok) {
      setCopiedBank(true);
      if (bankCopyTimerRef.current !== null) {
        clearTimeout(bankCopyTimerRef.current);
      }
      bankCopyTimerRef.current = setTimeout(() => {
        setCopiedBank(false);
        bankCopyTimerRef.current = null;
      }, 1800);
    }
  };

  const renderPhoto = () => (
    <div className="ph">
      {template.isPixelatedPhoto ? (
        <PixelatedPhoto
          src={normalizedCard.avatarDataUrl}
          initial={initialLetter}
        />
      ) : normalizedCard.avatarDataUrl ? (
        <img
          src={normalizedCard.avatarDataUrl}
          alt={normalizedCard.fullName || 'تصویر پروفایل'}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span aria-hidden="true">{initialLetter}</span>
      )}
    </div>
  );

  const renderLogo = () => (
    <div className="lg">
      {normalizedCard.logoDataUrl ? (
        <img
          src={normalizedCard.logoDataUrl}
          alt={normalizedCard.companyName || 'لوگو'}
          referrerPolicy="no-referrer"
        />
      ) : (
        <DefaultLogoMark />
      )}
    </div>
  );

  const renderFace = (showFlipHint = false) => (
    <div className="face">
      <div className="face-top">
        <div className="face-id">
          {renderPhoto()}
          <div className="id-text">
            <h3 className="nm">
              {normalizedCard.fullName || 'نام و نام خانوادگی'}
            </h3>
            {normalizedCard.jobTitle && (
              <p className="rl">{normalizedCard.jobTitle}</p>
            )}
            {normalizedCard.companyName && (
              <p className="co">{normalizedCard.companyName}</p>
            )}
          </div>
        </div>
        {renderLogo()}
      </div>

      {normalizedCard.bio && !compact && (
        <p className="bio">{normalizedCard.bio}</p>
      )}

      {showFlipHint && (
        <div className="flex items-center justify-between pt-2 text-xs">
          <span className="flip-hint">
            <RotateCw className="w-3.5 h-3.5" />
            برای مشاهده جزئیات و نقشه کلیک کنید
          </span>
          {normalizedCard.phone && (
            <span className="ltr tabular-nums-fa font-semibold">
              {toPersianDigits(normalizedCard.phone)}
            </span>
          )}
        </div>
      )}
    </div>
  );

  const renderMore = () => (
    <div className="more">
      <div className="rows">
        {normalizedCard.phone &&
          (interactiveLinks && cleanPhone ? (
            <a
              href={`tel:${cleanPhone}`}
              onClick={(e) => e.stopPropagation()}
              className="row"
              title="تماس تلفنی"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
              <span className="ltr truncate tabular-nums-fa font-medium">
                {toPersianDigits(normalizedCard.phone)}
              </span>
            </a>
          ) : (
            <div className="row">
              <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
              <span className="ltr truncate tabular-nums-fa">
                {toPersianDigits(normalizedCard.phone)}
              </span>
            </div>
          ))}

        {normalizedCard.workingHours && (
          <div className="row">
            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
            <span className="truncate">{normalizedCard.workingHours}</span>
          </div>
        )}

        {normalizedCard.email &&
          !compact &&
          (interactiveLinks ? (
            <a
              href={`mailto:${normalizedCard.email.trim()}`}
              onClick={(e) => e.stopPropagation()}
              className="row"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
              <span className="ltr truncate">{normalizedCard.email}</span>
            </a>
          ) : (
            <div className="row">
              <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
              <span className="ltr truncate">{normalizedCard.email}</span>
            </div>
          ))}

        {normalizedCard.website && !compact && (
          <div className="row">
            <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
            {interactiveLinks ? (
              <a
                href={ensureHttpUrl(normalizedCard.website)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="ltr truncate underline decoration-dotted"
              >
                {normalizedCard.website.replace(/^https?:\/\//i, '')}
              </a>
            ) : (
              <span className="ltr truncate">
                {normalizedCard.website.replace(/^https?:\/\//i, '')}
              </span>
            )}
          </div>
        )}

        {normalizedCard.bankCardNumber && !compact && (
          <button
            type="button"
            onClick={handleCopyBankCard}
            className="row full justify-between text-right"
            title="کپی شماره کارت"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <CreditCard className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ac)' }} />
              <span className="ltr truncate tabular-nums-fa font-semibold">
                {toPersianDigits(formatBankCard(normalizedCard.bankCardNumber))}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] shrink-0" style={{ color: 'var(--ac)' }}>
              {copiedBank ? (
                <>
                  <Check className="w-3 h-3" />
                  کپی شد
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  کپی
                </>
              )}
            </span>
          </button>
        )}
      </div>

      {/* Address & Map Block (.map) */}
      {(normalizedCard.address ||
        googleMapsUrl ||
        normalizedCard.floatingLocation ||
        normalizedCard.guild === 'personal') && (
        <div className="map">
          {staticPreview ? (
            <div className="flex items-start gap-1.5 text-right min-w-0 flex-1">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--ac)' }} />
              <span className={compact ? 'truncate' : 'leading-relaxed'}>
                {normalizedCard.address ||
                  (normalizedCard.floatingLocation || normalizedCard.guild === 'personal'
                    ? 'موقعیت مکانی شناور (لحظه‌ای)'
                    : 'مشاهده موقعیت روی نقشه')}
              </span>
            </div>
          ) : onAddressClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddressClick();
              }}
              className="flex items-start gap-1.5 text-right min-w-0 flex-1"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--ac)' }} />
              <span className={compact ? 'truncate' : 'leading-relaxed'}>
                {normalizedCard.address ||
                  (normalizedCard.floatingLocation || normalizedCard.guild === 'personal'
                    ? 'موقعیت مکانی شناور (لحظه‌ای)'
                    : 'مشاهده موقعیت روی نقشه')}
              </span>
            </button>
          ) : googleMapsUrl ? (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-start gap-1.5 text-right min-w-0 flex-1"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--ac)' }} />
              <span className={compact ? 'truncate' : 'leading-relaxed'}>
                {normalizedCard.address ||
                  (normalizedCard.floatingLocation || normalizedCard.guild === 'personal'
                    ? 'موقعیت مکانی شناور (لحظه‌ای)'
                    : 'مشاهده موقعیت روی نقشه')}
              </span>
            </a>
          ) : (
            <div className="flex items-start gap-1.5 text-right min-w-0 flex-1">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--ac)' }} />
              <span className={compact ? 'truncate' : 'leading-relaxed'}>
                {normalizedCard.address ||
                  (normalizedCard.floatingLocation || normalizedCard.guild === 'personal'
                    ? 'موقعیت مکانی شناور (لحظه‌ای)'
                    : 'مشاهده موقعیت روی نقشه')}
              </span>
            </div>
          )}

          {googleMapsUrl && interactiveLinks && !staticPreview && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              گوگل‌مپ
            </a>
          )}
        </div>
      )}

      {/* Social Links (.soc) */}
      {activeSocials.length > 0 && (
        <div className="soc">
          {activeSocials.map((platform) => {
            const rawVal = normalizedCard.socials[platform.key as keyof SocialLinks] || '';
            const href = platform.buildUrl(rawVal);
            const btnClass = useGlassButtons ? 'gb' : '';

            if (!interactiveLinks) {
              return (
                <span key={platform.key} className={`soc-item ${btnClass}`}>
                  <SocialGlyph platform={platform.key} className="w-3.5 h-3.5" />
                  <span>{platform.labelFa}</span>
                </span>
              );
            }

            return (
              <a
                key={platform.key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={btnClass}
              >
                <SocialGlyph platform={platform.key} className="w-3.5 h-3.5" />
                <span>{platform.labelFa}</span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );

  // Two-sided Flippable Card (.card.flip > .fl > (.fr + .bk))
  if (isFlip) {
    return (
      <div
        className="card-wrapper"
        style={cssVars as React.CSSProperties}
      >
        <div
          className={`card ${template.layoutClass} ${isFlipped ? 'on' : ''}`}
          role={staticPreview ? undefined : 'button'}
          tabIndex={staticPreview ? undefined : 0}
          aria-label={staticPreview ? undefined : 'چرخش کارت ویزیت'}
          onClick={staticPreview ? undefined : () => setIsFlipped((prev) => !prev)}
          onKeyDown={
            staticPreview
              ? undefined
              : (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }
          }
        >
          <div className="fl">
            <div className="fr">{renderFace(true)}</div>
            <div className="bk">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-current/15 text-xs">
                <span className="font-bold truncate">
                  {normalizedCard.companyName || normalizedCard.fullName}
                </span>
                <span className="flip-hint shrink-0">
                  <RotateCw className="w-3.5 h-3.5" />
                  بازگشت به رو
                </span>
              </div>
              {renderMore()}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Standard & 3D Tilt Cards (.card > .face + .more)
  return (
    <div
      className={`card-wrapper ${isTilt ? 'tilt-wrap' : ''}`}
      style={cssVars as React.CSSProperties}
      onMouseMove={staticPreview ? undefined : handleMouseMove}
      onMouseLeave={staticPreview ? undefined : handleMouseLeave}
    >
      <div ref={cardRef} className={`card ${template.layoutClass}`}>
        {renderFace(false)}
        {renderMore()}
      </div>
    </div>
  );
};
