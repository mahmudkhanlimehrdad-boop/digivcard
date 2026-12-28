import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  MessageSquare,
  Moon,
  Navigation,
  Phone,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sun,
  UserPlus,
} from 'lucide-react';
import type { BusinessCard, SocialLinks } from '../types';
import { auth, db } from '../lib/firebase';
import { haversineDistanceKm } from '../lib/geohash';
import type { AppTheme } from '../lib/storage';
import { cardRepository, syncCardFloatingLocation } from '../lib/repository';
import { toEnglishDigits, toPersianDigits } from '../lib/slug';
import { downloadVCard } from '../lib/vcard';
import {
  downloadStyledQr,
  evaluateQrContrast,
  getQrTargetUrl,
  resolveQrConfig,
} from '../lib/qr';
import {
  copyToClipboard,
  decodeCardSharePayload,
  getAvailableMapLinks,
  getPublicCardUrl,
  shareCard,
  SOCIAL_PLATFORMS,
} from '../lib/share';
import { CardRenderer } from './CardRenderer';
import { MapPickerModal } from './MapPickerModal';
import { LeafletMap } from './LeafletMap';
import { QrCodeCanvas } from './QrCodeCanvas';
import { SocialGlyph } from './SocialIcon';
import { DigiVcardLogo } from './DigiVcardLogo';
import { recordCardStat } from '../lib/stats';

interface PublicCardPageProps {
  slug: string;
  theme: AppTheme;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
  onOpenPrint: (card: BusinessCard) => void;
  onCreateOwn: () => void;
}

export const PublicCardPage: React.FC<PublicCardPageProps> = ({
  slug,
  theme,
  onToggleTheme,
  onNavigateHome,
  onOpenPrint,
  onCreateOwn,
}) => {
  const [card, setCard] = useState<BusinessCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [currentUid, setCurrentUid] = useState<string | null>(
    () => auth.currentUser?.uid ?? null
  );
  const [syncingLiveLoc, setSyncingLiveLoc] = useState(false);

  const lastOwnerSyncRef = useRef<{ lat: number; lng: number; time: number } | null>(
    null
  );

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setCurrentUid(user?.uid ?? null);
    });
  }, []);

  useEffect(() => {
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
          found ?? (dParam ? decodeCardSharePayload(dParam, slug) : null);
        setCard(resolved);
        setLoading(false);
        if (resolved) {
          void recordCardStat(resolved.id, 'totalViews', resolved.isDemo);
        }
      })
      .catch((err) => {
        console.error('Public card load error:', err);
        if (!active) return;
        const fallback = dParam ? decodeCardSharePayload(dParam, slug) : null;
        setCard(fallback);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const cardId = card?.id;
  const isFloatingCard = Boolean(
    card && (card.floatingLocation || card.guild === 'personal')
  );
  const hasCloudOwner = Boolean(card?.ownerId && !card.isDemo);
  const isOwnerViewing = Boolean(
    card &&
      !card.isDemo &&
      ((currentUid && card.ownerId === currentUid) || !card.ownerId)
  );

  // Real-time Firestore listener so visitors see live floating location updates automatically
  useEffect(() => {
    if (!cardId || !isFloatingCard || !hasCloudOwner) return;

    const unsubscribe = onSnapshot(
      doc(db, 'cards', cardId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setCard((prev) => {
          if (!prev || prev.id !== cardId) return prev;
          const nextLoc =
            data.location &&
            typeof data.location.lat === 'number' &&
            typeof data.location.lng === 'number'
              ? { lat: data.location.lat, lng: data.location.lng }
              : prev.location;
          return {
            ...prev,
            location: nextLoc,
            floatingLocation:
              typeof data.floatingLocation === 'boolean'
                ? data.floatingLocation
                : prev.floatingLocation,
            locationUpdatedAt:
              typeof data.locationUpdatedAt === 'string'
                ? data.locationUpdatedAt
                : prev.locationUpdatedAt,
            geohash:
              typeof data.geohash === 'string' ? data.geohash : prev.geohash,
          };
        });
      },
      (err) => {
        console.warn('Floating location live listener paused:', err);
      }
    );

    return () => unsubscribe();
  }, [cardId, isFloatingCard, hasCloudOwner]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setFeedback(msg);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setFeedback(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const cardRef = useRef(card);
  cardRef.current = card;

  const pushOwnerFloatingLocation = useCallback(
    async (coords: GeolocationCoordinates, manual: boolean) => {
      const targetCard = cardRef.current;
      if (!targetCard) return;

      const lat = Number(coords.latitude.toFixed(6));
      const lng = Number(coords.longitude.toFixed(6));
      const now = Date.now();
      const prevSync = lastOwnerSyncRef.current;

      if (!manual && prevSync) {
        const movedKm = haversineDistanceKm(prevSync.lat, prevSync.lng, lat, lng);
        if (movedKm < 0.08 && now - prevSync.time < 45000) {
          return;
        }
      }

      lastOwnerSyncRef.current = { lat, lng, time: now };
      if (manual) setSyncingLiveLoc(true);
      try {
        const updated = await syncCardFloatingLocation(targetCard, { lat, lng });
        setCard(updated);
        if (manual) {
          showToast('موقعیت مکانی لحظه‌ای شما با موفقیت به‌روزرسانی شد');
        }
      } catch (err) {
        console.warn('Owner floating location sync error:', err);
        if (manual) {
          showToast('خطا در همگام‌سازی موقعیت لحظه‌ای');
        }
      } finally {
        if (manual) setSyncingLiveLoc(false);
      }
    },
    [showToast]
  );

  // If the card owner opens their floating card, watch GPS and keep it synced
  useEffect(() => {
    if (!isFloatingCard || !isOwnerViewing) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void pushOwnerFloatingLocation(pos.coords, false);
      },
      () => {
        // Silent watch fallback
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isFloatingCard, isOwnerViewing, pushOwnerFloatingLocation]);

  const handleManualSyncOwnerLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند');
      return;
    }
    setSyncingLiveLoc(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void pushOwnerFloatingLocation(pos.coords, true);
      },
      () => {
        setSyncingLiveLoc(false);
        showToast('دسترسی به موقعیت مکانی مرورگر مجاز نیست');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (loading) {
    return (
      <main className="glass-canvas min-h-screen flex items-center justify-center p-6">
        <div className="glass-surface px-6 py-4 rounded-2xl text-sm font-medium text-slate-600 dark:text-zinc-300">
          در حال بارگذاری کارت ویزیت...
        </div>
      </main>
    );
  }

  if (!card) {
    return (
      <main className="glass-canvas min-h-screen flex items-center justify-center p-4">
        <div className="glass-surface max-w-md w-full p-7 rounded-3xl text-center space-y-4">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-zinc-100">
            کارت ویزیت پیدا نشد
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            ممکن است این کارت حذف شده باشد یا نشانی <span dir="ltr">/c/{slug}</span> اشتباه باشد.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="glass-btn flex-1 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-slate-800 dark:text-zinc-200"
            >
              صفحه اصلی
            </button>
            <button
              type="button"
              onClick={onCreateOwn}
              className="glass-btn-primary flex-1 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-bold"
            >
              ساخت کارت رایگان
            </button>
          </div>
        </div>
      </main>
    );
  }

  const cleanPhone = toEnglishDigits(card.phone || '').replace(/[^\d+]/g, '');
  const mapProviders = getAvailableMapLinks(card);
  const activeSocials = SOCIAL_PLATFORMS.filter(
    (p) => Boolean(card.socials?.[p.key]?.trim())
  );
  const qrConfig = resolveQrConfig(card.qr);
  const qrTargetUrl = getQrTargetUrl(card);
  const qrContrast = evaluateQrContrast(qrConfig);

  const handleNavigation = async () => {
    void recordCardStat(card.id, 'totalMapClicks', card.isDemo);
    if (mapProviders.length >= 1) {
      setMapModalOpen(true);
      return;
    }
    if (card.address) {
      const ok = await copyToClipboard(card.address);
      showToast(ok ? 'آدرس در حافظه کپی شد' : 'لینک نقشه ثبت نشده است');
    } else {
      showToast('لینک نقشه برای این کارت ثبت نشده است');
    }
  };

  const scrollToMapOrNavigate = () => {
    const mapSection = document.getElementById('public-card-map');
    if (mapSection) {
      mapSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      handleNavigation();
    }
  };

  const handleShare = async () => {
    void recordCardStat(card.id, 'totalShares', card.isDemo);
    const result = await shareCard(card);
    if (result === 'copied') {
      showToast('لینک کارت برای اشتراک‌گذاری کپی شد');
    } else if (result === 'shared') {
      showToast('کارت به اشتراک گذاشته شد');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(getPublicCardUrl(card));
    showToast(ok ? 'لینک کارت کپی شد' : 'امکان کپی وجود ندارد');
  };

  const handleSaveVCard = () => {
    void recordCardStat(card.id, 'totalVCardDownloads', card.isDemo);
    downloadVCard(card);
    showToast('فایل مخاطب (vCard) دانلود شد');
  };

  return (
    <div className="glass-canvas min-h-screen flex flex-col justify-between">
      {/* Compact minimal top utility bar */}
      <div className="max-w-lg w-full mx-auto px-4 pt-4 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onNavigateHome}
          className="glass-btn px-3 py-1.5 min-h-[40px] rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-2"
        >
          <ArrowRight className="w-4 h-4 shrink-0" />
          <DigiVcardLogo size="sm" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
          className="glass-btn w-10 h-10 rounded-xl text-slate-700 dark:text-zinc-200 flex items-center justify-center"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Mobile-First Card & Actions */}
      <main className="max-w-lg w-full mx-auto px-4 py-4 space-y-5 flex-1">
        <CardRenderer card={card} onAddressClick={scrollToMapOrNavigate} />

        {/* Feedback Toast */}
        {feedback && (
          <div
            role="status"
            className="glass-radar-panel px-4 py-2.5 rounded-2xl text-white text-xs font-medium flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4 text-cyan-400" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Primary Action Grid (Touch targets >= 48px) */}
        <section
          aria-label="اقدامات سریع ارتباط"
          className="glass-surface p-4 sm:p-5 rounded-3xl space-y-3.5"
        >
          {/* Save to Contacts Primary CTA */}
          <button
            type="button"
            onClick={handleSaveVCard}
            className="glass-btn-primary w-full px-4 py-3.5 min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2"
          >
            <UserPlus className="w-5 h-5" />
            ذخیره در مخاطبین (vCard)
          </button>

          {/* Call, SMS, Navigation */}
          <div className="grid grid-cols-3 gap-2.5">
            <a
              href={cleanPhone ? `tel:${cleanPhone}` : undefined}
              onClick={() => {
                if (cleanPhone) void recordCardStat(card.id, 'totalCalls', card.isDemo);
              }}
              className={`glass-btn px-3 py-3 min-h-[48px] rounded-2xl text-slate-800 dark:text-zinc-100 text-xs font-semibold flex flex-col items-center justify-center gap-1 ${
                !cleanPhone ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <Phone className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
              <span>تماس</span>
            </a>

            <a
              href={cleanPhone ? `sms:${cleanPhone}` : undefined}
              onClick={() => {
                if (cleanPhone) void recordCardStat(card.id, 'totalSms', card.isDemo);
              }}
              className={`glass-btn px-3 py-3 min-h-[48px] rounded-2xl text-slate-800 dark:text-zinc-100 text-xs font-semibold flex flex-col items-center justify-center gap-1 ${
                !cleanPhone ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <MessageSquare className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
              <span>پیامک</span>
            </a>

            <button
              type="button"
              onClick={handleNavigation}
              className="glass-btn px-3 py-3 min-h-[48px] rounded-2xl text-slate-800 dark:text-zinc-100 text-xs font-semibold flex flex-col items-center justify-center gap-1"
            >
              <Navigation className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
              <span>مسیریابی</span>
            </button>
          </div>

          {/* Share, Copy Link & QR */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="glass-btn px-1.5 sm:px-2 py-2.5 min-h-[44px] rounded-xl text-slate-700 dark:text-zinc-200 text-[10.5px] sm:text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>اشتراک</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="glass-btn px-1.5 sm:px-2 py-2.5 min-h-[44px] rounded-xl text-slate-700 dark:text-zinc-200 text-[10.5px] sm:text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              <span>کپی لینک</span>
            </button>

            <button
              type="button"
              onClick={() => setQrOpen((v) => !v)}
              className={`px-1.5 sm:px-2 py-2.5 min-h-[44px] rounded-xl text-[10.5px] sm:text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                qrOpen
                  ? 'glass-tab-active'
                  : 'glass-btn text-slate-700 dark:text-zinc-200'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>کد QR و چاپ</span>
            </button>
          </div>
        </section>

        {/* Expandable QR Code & Print Panel */}
        {qrOpen && (
          <section
            aria-label="کد QR اختصاصی و نسخه چاپ"
            className="glass-surface p-5 rounded-3xl flex flex-col items-center text-center space-y-4"
          >
            <div className="w-full flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                اسکن کد QR کارت
              </h2>
              <span dir="ltr" className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                /c/{card.slug}
              </span>
            </div>

            <div className="glass-well p-3.5 rounded-3xl inline-flex">
              <div
                className="p-2.5 rounded-2xl inline-flex"
                style={{ backgroundColor: qrConfig.bgColor || '#ffffff' }}
              >
                <QrCodeCanvas
                  url={qrTargetUrl}
                  config={qrConfig}
                  logoDataUrl={card.logoDataUrl}
                  size={200}
                />
              </div>
            </div>

            {qrContrast.status !== 'good' && (
              <div
                role="status"
                className="glass-well-sm w-full p-2.5 rounded-xl text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-2 text-right"
              >
                {qrContrast.status === 'danger' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                )}
                <span>{qrContrast.messageFa}</span>
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  downloadStyledQr(
                    qrTargetUrl,
                    qrConfig,
                    card.logoDataUrl,
                    'png',
                    card.slug
                  )
                }
                className="glass-btn px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-slate-800 dark:text-zinc-100 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                دانلود PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadStyledQr(
                    qrTargetUrl,
                    qrConfig,
                    card.logoDataUrl,
                    'svg',
                    card.slug
                  )
                }
                className="glass-btn px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-slate-800 dark:text-zinc-100 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                دانلود SVG
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenPrint(card)}
              className="glass-btn-primary w-full px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 text-center leading-snug"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>نسخه آماده چاپ (کارت ۹×۵، استند A6، استیکر)</span>
            </button>
          </section>
        )}

        {/* Direct Social Networks & Messengers Connect List */}
        {activeSocials.length > 0 && (
          <section
            aria-label="شبکه‌های اجتماعی و پیام‌رسان‌ها"
            className="glass-surface p-4 sm:p-5 rounded-3xl space-y-3"
          >
            <h2 className="text-xs font-bold text-slate-700 dark:text-zinc-300">
              اتصال مستقیم در شبکه‌های اجتماعی
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeSocials.map((platform) => {
                const rawVal = card.socials[platform.key as keyof SocialLinks] || '';
                const href = platform.buildUrl(rawVal);
                const cleanHandle = rawVal.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
                return (
                  <a
                    key={platform.key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-card glass-card-interactive px-3.5 py-2.5 min-h-[46px] rounded-2xl flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="glass-socket-inset w-8 h-8 rounded-xl text-teal-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <SocialGlyph platform={platform.key} className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {platform.labelFa}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-zinc-400 truncate" dir="ltr">
                          {cleanHandle}
                        </span>
                      </span>
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {/* Embedded Interactive Location Map (Fixed or Live Floating) */}
        {(card.location || isFloatingCard) && (
          <section
            id="public-card-map"
            aria-label="موقعیت مکانی روی نقشه"
            className="glass-surface p-4 sm:p-5 rounded-3xl space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                  {isFloatingCard ? (
                    <Radio className="w-4 h-4 text-cyan-600 dark:text-cyan-300 animate-pulse" />
                  ) : (
                    <MapPin className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
                  )}
                  {isFloatingCard
                    ? 'موقعیت مکانی شناور (لحظه‌ای)'
                    : 'موقعیت مکانی روی نقشه'}
                </h2>
                {isFloatingCard && card.locationUpdatedAt && (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums-fa">
                    آخرین همگام‌سازی:{' '}
                    {toPersianDigits(
                      new Date(card.locationUpdatedAt).toLocaleTimeString('fa-IR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    )}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isFloatingCard && isOwnerViewing && (
                  <button
                    type="button"
                    disabled={syncingLiveLoc}
                    onClick={handleManualSyncOwnerLocation}
                    className="px-3 py-1.5 rounded-xl glass-btn-primary text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${syncingLiveLoc ? 'animate-spin' : ''}`}
                    />
                    {syncingLiveLoc ? 'در حال ثبت...' : 'به‌روزرسانی موقعیت من'}
                  </button>
                )}
                {mapProviders.length > 0 && (
                  <button
                    type="button"
                    onClick={handleNavigation}
                    className="text-xs font-semibold text-teal-700 dark:text-cyan-300 hover:underline whitespace-nowrap"
                  >
                    باز کردن در مسیریاب
                  </button>
                )}
              </div>
            </div>

            {card.location ? (
              <LeafletMap
                location={card.location}
                editable={false}
                floating={isFloatingCard}
                title={card.fullName}
                address={
                  card.address ||
                  (isFloatingCard ? 'موقعیت مکانی لحظه‌ای' : undefined)
                }
                heightClass="h-52"
              />
            ) : (
              <div className="p-4 rounded-2xl glass-well text-xs text-slate-600 dark:text-zinc-300 text-center space-y-2">
                <p>موقعیت لحظه‌ای این کارت هنوز ثبت نشده است.</p>
                {isOwnerViewing && (
                  <button
                    type="button"
                    disabled={syncingLiveLoc}
                    onClick={handleManualSyncOwnerLocation}
                    className="px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    ثبت موقعیت فعلی من
                  </button>
                )}
              </div>
            )}

            {mapProviders.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {mapProviders.map((provider) => (
                  <a
                    key={provider.key}
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex-1 min-w-[110px] px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md ${provider.accentClass}`}
                  >
                    <span>{provider.labelFa}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Lightweight Brand Footer */}
      <footer className="max-w-lg w-full mx-auto px-4 py-6 text-center">
        <button
          type="button"
          onClick={onCreateOwn}
          className="glass-btn px-4 py-2 rounded-xl text-xs text-slate-800 dark:text-slate-100 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5"
        >
          <span>ساخته‌شده با</span>
          <DigiVcardLogo size="sm" />
          <span>· کارت رایگان خود را بسازید</span>
        </button>
      </footer>

      <MapPickerModal
        isOpen={mapModalOpen}
        address={card.address}
        providers={mapProviders}
        onClose={() => setMapModalOpen(false)}
      />
    </div>
  );
};
