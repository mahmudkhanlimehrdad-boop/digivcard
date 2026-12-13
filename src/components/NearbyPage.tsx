import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Database,
  Eraser,
  Eye,
  EyeOff,
  ExternalLink,
  Flag,
  Lock,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Minus,
  Navigation,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import type {
  BusinessCard,
  CardLocation,
  GuildType,
  NearbyCardItem,
  NearbyReportReason,
  NearbySearchResponse,
  NearbySortId,
  UserProfile,
} from '../types';
import { auth, db } from '../lib/firebase';
import { GUILD_PRESETS, TEMPLATES } from '../templates/registry';
import { formatRadiusLabelFa } from '../lib/geohash';
import { cardRepository, syncSampleBToFirestore } from '../lib/repository';
import { getAvailableMapLinks } from '../lib/share';
import { toPersianDigits } from '../lib/slug';
import { CardRenderer } from './CardRenderer';
import { NearbyLeafletMap } from './NearbyLeafletMap';
import { GuildIcon } from './SocialIcon';

interface NearbyPageProps {
  savedCards: BusinessCard[];
  userProfile: UserProfile | null;
  onOpenCard: (slug: string) => void;
  onOpenAuth: (reason?: string) => void;
  onRefreshCards: () => Promise<void>;
}

const RADIUS_STEPS_KM = [0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 3, 5, 10, 15, 20, 25];

const SORT_OPTIONS: { id: NearbySortId; labelFa: string }[] = [
  { id: 'distance', labelFa: 'نزدیک‌ترین فاصله' },
  { id: 'newest', labelFa: 'جدیدترین' },
  { id: 'name', labelFa: 'مرتب‌سازی الفبایی' },
];

const REPORT_REASONS: { id: NearbyReportReason; labelFa: string }[] = [
  { id: 'wrong_location', labelFa: 'موقعیت مکانی روی نقشه نادرست است' },
  { id: 'closed_business', labelFa: 'این کسب‌وکار جابجا یا تعطیل شده است' },
  { id: 'wrong_contact', labelFa: 'شماره تماس یا اطلاعات نادرست است' },
  { id: 'spam', labelFa: 'محتوای تبلیغاتی یا نامناسب (اسپم)' },
];

const OFFLINE_CITY_FALLBACKS: {
  keywords: string[];
  title: string;
  address: string;
  lat: number;
  lng: number;
}[] = [
  {
    keywords: ['ولیعصر', 'کریم خان', 'کریم‌خان', 'تهران'],
    title: 'تهران — میدان ولیعصر و کریم‌خان',
    address: 'تهران، مرکز شهر',
    lat: 35.7109,
    lng: 51.4185,
  },
  {
    keywords: ['ونک', 'سعادت', 'شهرک غرب'],
    title: 'تهران — ونک / سعادت‌آباد',
    address: 'شمال غرب تهران',
    lat: 35.7575,
    lng: 51.41,
  },
  {
    keywords: ['تجریش', 'شریعتی', 'میرداماد', 'نیاوران'],
    title: 'تهران — میرداماد / شریعتی',
    address: 'شمال تهران',
    lat: 35.7641,
    lng: 51.4419,
  },
  {
    keywords: ['انقلاب', 'آزادی'],
    title: 'تهران — میدان انقلاب',
    address: 'تهران، خیابان انقلاب',
    lat: 35.7018,
    lng: 51.391,
  },
  {
    keywords: ['کرج', 'عظیمیه', 'مهرشهر', 'گوهردشت'],
    title: 'کرج',
    address: 'استان البرز',
    lat: 35.8327,
    lng: 50.9915,
  },
  {
    keywords: ['اصفهان', 'چهارباغ'],
    title: 'اصفهان — چهارباغ',
    address: 'اصفهان',
    lat: 32.6335,
    lng: 51.6675,
  },
  {
    keywords: ['شیراز', 'معالی'],
    title: 'شیراز — معالی‌آباد',
    address: 'شیراز',
    lat: 29.6695,
    lng: 52.4735,
  },
  {
    keywords: ['مشهد'],
    title: 'مشهد',
    address: 'خراسان رضوی',
    lat: 36.2605,
    lng: 59.6168,
  },
  {
    keywords: ['تبریز'],
    title: 'تبریز',
    address: 'آذربایجان شرقی',
    lat: 38.0962,
    lng: 46.2738,
  },
];

interface PlaceSearchHit {
  title: string;
  address: string;
  lat: number;
  lng: number;
  source?: string;
}

interface UndoAction {
  type: 'block' | 'report';
  cardId: string;
  cardName: string;
  reportId?: string;
}

const BLOCKED_STORAGE_KEY = 'kartnegar_nearby_blocked_v1';

function readBlockedIds(): { id: string; name: string }[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BLOCKED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBlockedIds(list: { id: string; name: string }[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota
  }
}

function getInitialRadiusKm(): number {
  if (typeof window !== 'undefined') {
    const raw = Number(new URLSearchParams(window.location.search).get('r'));
    if (Number.isFinite(raw) && raw >= 0.05 && raw <= 25) {
      let nearest = RADIUS_STEPS_KM[0];
      let diff = Math.abs(raw - nearest);
      for (const step of RADIUS_STEPS_KM) {
        const d = Math.abs(raw - step);
        if (d < diff) {
          diff = d;
          nearest = step;
        }
      }
      return nearest;
    }
  }
  return 5;
}

function nearbyItemToBusinessCard(item: NearbyCardItem): BusinessCard {
  return {
    id: item.id,
    slug: item.slug,
    guild: item.guild,
    templateId: item.templateId,
    fullName: item.fullName,
    jobTitle: item.jobTitle,
    companyName: item.companyName,
    bio: item.bio,
    phone: item.phone,
    website: item.website,
    address: item.address,
    workingHours: item.workingHours,
    logoDataUrl: item.logoDataUrl,
    avatarDataUrl: item.avatarDataUrl,
    socials: item.socials,
    maps: item.maps,
    location: item.location,
    floatingLocation: item.floatingLocation || item.guild === 'personal',
    locationUpdatedAt: item.locationUpdatedAt,
    geohash: item.geohash,
    appearance: { ...TEMPLATES[item.templateId].defaultAppearance },
    createdAt: item.updatedAt,
    updatedAt: item.updatedAt,
    isDemo: item.source === 'sample-b',
  };
}

export const NearbyPage: React.FC<NearbyPageProps> = ({
  savedCards,
  userProfile,
  onOpenCard,
  onOpenAuth,
  onRefreshCards,
}) => {
  // Searcher location is strictly ephemeral in React state and NEVER persisted anywhere
  const [searchCenter, setSearchCenter] = useState<CardLocation>({
    lat: 35.7109,
    lng: 51.4185,
  });
  const [hasClearedLocation, setHasClearedLocation] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(() => getInitialRadiusKm());
  const [guildFilter, setGuildFilter] = useState<GuildType | 'all'>('all');
  const [sortBy, setSortBy] = useState<NearbySortId>('distance');

  const [results, setResults] = useState<NearbyCardItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [gpsActive, setGpsActive] = useState(false);
  const [mapSelectActive, setMapSelectActive] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Manual location search (supports address/neighborhood/city + coordinates)
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeHits, setPlaceHits] = useState<PlaceSearchHit[]>([]);
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  // Blocked cards + Report + Undo state
  const [blockedList, setBlockedList] = useState<{ id: string; name: string }[]>(() =>
    readBlockedIds()
  );
  const [undoBanner, setUndoBanner] = useState<UndoAction | null>(null);
  const [reportingCardId, setReportingCardId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<NearbyReportReason>('wrong_location');
  const [showBlockedModal, setShowBlockedModal] = useState(false);

  // Privacy Settings Panel
  const [showPrivacyPanel, setShowPrivacyPanel] = useState(false);
  const [privacyBusyId, setPrivacyBusyId] = useState<string | null>(null);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  const autoLocateAttemptedRef = useRef(false);
  const manualOverrideRef = useRef(false);
  const mapStageRef = useRef<HTMLDivElement | null>(null);

  const blockedIdSet = useMemo(
    () => new Set(blockedList.map((b) => b.id)),
    [blockedList]
  );

  // Exclude the searching user's own cards so only other users' cards are shown
  const ownCards = useMemo(
    () => savedCards.filter((c) => !c.isDemo),
    [savedCards]
  );

  const ownCardIds = useMemo(() => ownCards.map((c) => c.id), [ownCards]);
  const ownCardIdSet = useMemo(() => new Set(ownCardIds), [ownCardIds]);
  const ownSlugSet = useMemo(() => new Set(ownCards.map((c) => c.slug)), [ownCards]);

  const radiusIndex = useMemo(() => {
    const idx = RADIUS_STEPS_KM.indexOf(radiusKm);
    return idx >= 0 ? idx : 8;
  }, [radiusKm]);

  const applyDetectedCoords = useCallback(
    (coords: GeolocationCoordinates, isAuto: boolean) => {
      if (isAuto && manualOverrideRef.current) return;
      setHasClearedLocation(false);
      setGpsActive(true);
      setMapSelectActive(false);
      setSearchCenter({
        lat: Number(coords.latitude.toFixed(6)),
        lng: Number(coords.longitude.toFixed(6)),
      });
      if (!isAuto) {
        setGeoStatus(
          'موقعیت فعلی شما دریافت شد و جستجو روی موقعیت لحظه‌ای انجام می‌شود.'
        );
      }
    },
    []
  );

  const requestCurrentLocation = useCallback(
    (isAuto: boolean) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (!isAuto) {
          setGeoStatus(
            'مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند؛ موقعیت را تایپ کنید یا از روی نقشه انتخاب نمایید.'
          );
        }
        return;
      }

      if (!isAuto) {
        manualOverrideRef.current = false;
        setGeoStatus('در حال دریافت موقعیت فعلی (بدون ذخیره‌سازی)...');
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          applyDetectedCoords(pos.coords, isAuto);
        },
        () => {
          // Retry with network/Wi-Fi accuracy fallback so indoor & desktop browsers still resolve automatically
          navigator.geolocation.getCurrentPosition(
            (fallbackPos) => {
              applyDetectedCoords(fallbackPos.coords, isAuto);
            },
            () => {
              setGpsActive(false);
              if (!isAuto) {
                setGeoStatus(
                  'دسترسی به موقعیت داده نشد؛ موقعیت را دستی تایپ کنید یا روی نقشه کلیک کنید.'
                );
              }
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
          );
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    },
    [applyDetectedCoords]
  );

  // Always automatically determine current user location in background
  useEffect(() => {
    if (!autoLocateAttemptedRef.current) {
      autoLocateAttemptedRef.current = true;
      requestCurrentLocation(true);
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        applyDetectedCoords(pos.coords, true);
      },
      () => {
        // Silent background watch; avoid visible auto-location alerts
      },
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
    );

    let permStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (permStatus?.state === 'granted' && !manualOverrideRef.current) {
        requestCurrentLocation(true);
      }
    };

    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          permStatus = status;
          status.addEventListener('change', handlePermChange);
        })
        .catch(() => {
          // Permissions API optional across browsers
        });
    }

    return () => {
      navigator.geolocation.clearWatch(watchId);
      permStatus?.removeEventListener('change', handlePermChange);
    };
  }, [applyDetectedCoords, requestCurrentLocation]);

  const runServerSearch = useCallback(async () => {
    setIsLoading(true);
    try {
      const currentUid = userProfile?.uid || auth.currentUser?.uid || undefined;
      const excludeIds = Array.from(
        new Set([...blockedList.map((b) => b.id), ...ownCardIds])
      );

      const response = await fetch('/api/nearby/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: searchCenter.lat,
          lng: searchCenter.lng,
          radiusKm,
          guild: guildFilter,
          sort: sortBy,
          excludeIds,
          excludeOwnerId: currentUid,
        }),
      });

      if (!response.ok) {
        throw new Error('خطا در جستجوی مکانی سرور');
      }

      const data = (await response.json()) as NearbySearchResponse;

      const items = data.items.filter(
        (item) => !ownCardIdSet.has(item.id) && !ownSlugSet.has(item.slug)
      );

      setResults(items);
      if (items.length > 0 && !items.some((i) => i.id === selectedId)) {
        setSelectedId(items[0].id);
      } else if (items.length === 0) {
        setSelectedId(null);
      }
    } catch (err) {
      console.error('Nearby search error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [
    searchCenter.lat,
    searchCenter.lng,
    radiusKm,
    guildFilter,
    sortBy,
    blockedList,
    ownCardIds,
    ownCardIdSet,
    ownSlugSet,
    userProfile?.uid,
    selectedId,
  ]);

  useEffect(() => {
    void runServerSearch();
  }, [runServerSearch]);

  const selectedCard = useMemo(
    () => results.find((item) => item.id === selectedId) ?? results[0] ?? null,
    [results, selectedId]
  );

  const handleClearEphemeralLocation = () => {
    manualOverrideRef.current = true;
    setHasClearedLocation(true);
    setGpsActive(false);
    setMapSelectActive(false);
    setGeoStatus(
      'موقعیت مکانی شما از حافظه موقت پاک شد و مرکز جستجو به حالت پیش‌فرض شهر برگشت.'
    );
    setSearchCenter({ lat: 35.7109, lng: 51.4185 });
  };

  const handleEnableMapPick = () => {
    setMapSelectActive(true);
    setGeoStatus(
      'حالت انتخاب از روی نقشه فعال است؛ روی نقطه دلخواه ضربه بزنید یا پین را بکشید.'
    );
    mapStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = placeQuery.trim();
    if (!term) return;

    setPlaceSearching(true);
    setPlaceError(null);

    try {
      const res = await fetch(
        `/api/places/search?term=${encodeURIComponent(term)}&lat=${
          searchCenter.lat
        }&lng=${searchCenter.lng}`
      );
      if (res.ok) {
        const json = (await res.json()) as { items?: PlaceSearchHit[] };
        if (Array.isArray(json.items) && json.items.length > 0) {
          const hits = json.items.slice(0, 6);
          setPlaceHits(hits);
          // Immediately jump to the top hit for instant feedback, user can still switch hits
          if (hits.length === 1) {
            manualOverrideRef.current = true;
            setSearchCenter({ lat: hits[0].lat, lng: hits[0].lng });
            setHasClearedLocation(false);
            setGpsActive(false);
            setGeoStatus(`موقعیت جستجو به «${hits[0].title}» منتقل شد.`);
            setPlaceHits([]);
          }
          return;
        }
      }

      // Offline / fallback city-district lookup
      const lower = term.toLowerCase();
      const localMatches = OFFLINE_CITY_FALLBACKS.filter((c) =>
        c.keywords.some((kw) => lower.includes(kw))
      );
      if (localMatches.length > 0) {
        setPlaceHits(localMatches);
      } else {
        setPlaceHits([]);
        setPlaceError(
          'محلی با این نام پیدا نشد؛ نام محله یا شهر دقیق‌تر بنویسید یا از روی نقشه انتخاب کنید.'
        );
      }
    } catch {
      const lower = term.toLowerCase();
      const localMatches = OFFLINE_CITY_FALLBACKS.filter((c) =>
        c.keywords.some((kw) => lower.includes(kw))
      );
      if (localMatches.length > 0) {
        setPlaceHits(localMatches);
      } else {
        setPlaceError('خطا در جستجوی موقعیت؛ می‌توانید نقطه دلخواه را از روی نقشه انتخاب کنید.');
      }
    } finally {
      setPlaceSearching(false);
    }
  };

  const handleBlockCard = (item: NearbyCardItem) => {
    if (blockedIdSet.has(item.id)) return;
    const next = [...blockedList, { id: item.id, name: item.fullName }];
    setBlockedList(next);
    writeBlockedIds(next);
    setUndoBanner({
      type: 'block',
      cardId: item.id,
      cardName: item.fullName,
    });
    if (selectedId === item.id) {
      setSelectedId(null);
    }
  };

  const handleUnblockCard = (cardId: string) => {
    const next = blockedList.filter((b) => b.id !== cardId);
    setBlockedList(next);
    writeBlockedIds(next);
    if (undoBanner?.cardId === cardId) {
      setUndoBanner(null);
    }
  };

  const handleSubmitReport = async (item: NearbyCardItem) => {
    let createdReportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'nearbyReports', createdReportId), {
          id: createdReportId,
          cardId: item.id,
          reporterId: auth.currentUser.uid,
          reason: reportReason,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Fallback to server endpoint if offline or demo
      }
    } else {
      try {
        const res = await fetch('/api/nearby/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: item.id, reason: reportReason }),
        });
        const data = (await res.json()) as { reportId?: string };
        if (data.reportId) createdReportId = data.reportId;
      } catch {
        // ignore network hiccup
      }
    }

    const nextBlocked = blockedIdSet.has(item.id)
      ? blockedList
      : [...blockedList, { id: item.id, name: item.fullName }];
    setBlockedList(nextBlocked);
    writeBlockedIds(nextBlocked);
    setReportingCardId(null);
    setUndoBanner({
      type: 'report',
      cardId: item.id,
      cardName: item.fullName,
      reportId: createdReportId,
    });
  };

  const handleUndoAction = async () => {
    if (!undoBanner) return;
    if (undoBanner.type === 'report' && undoBanner.reportId && auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'nearbyReports', undoBanner.reportId));
      } catch {
        // ignore if already removed
      }
    }
    handleUnblockCard(undoBanner.cardId);
    setUndoBanner(null);
  };

  const handleToggleCardPrivacy = async (card: BusinessCard) => {
    setPrivacyBusyId(card.id);
    try {
      await cardRepository.saveCard({
        ...card,
        nearbyVisible: card.nearbyVisible === false ? true : false,
      });
      await onRefreshCards();
      await runServerSearch();
    } finally {
      setPrivacyBusyId(null);
    }
  };

  const handleSyncSampleB = async () => {
    if (!auth.currentUser) {
      onOpenAuth('برای ثبت داده نمونه B در Firestore لطفاً وارد حساب خود شوید.');
      return;
    }
    setSeedBusy(true);
    setSeedNotice(null);
    try {
      const count = await syncSampleBToFirestore();
      setSeedNotice(
        count > 0
          ? `${toPersianDigits(count)} کارت نمونه B در Firestore ثبت و همگام‌سازی شد.`
          : 'همه کارت‌های نمونه B از پیش در Firestore ثبت شده‌اند.'
      );
      await runServerSearch();
    } finally {
      setSeedBusy(false);
    }
  };

  const cardsWithLocation = useMemo(
    () => savedCards.filter((c) => Boolean(c.location)),
    [savedCards]
  );

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-5 sm:space-y-6">
      {/* Page Header & Location Mode Actions */}
      <section className="p-5 sm:p-7 rounded-3xl glass-surface flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-teal-800 dark:text-cyan-300">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>جستجوی لحظه‌ای با حفظ کامل حریم خصوصی</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-950 dark:text-white">
            جستجوی کارت‌های نزدیک من
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 max-w-2xl leading-relaxed">
            با تایپ نام محله و آدرس یا انتخاب مستقیم روی نقشه، نزدیک‌ترین کارت‌های ویزیت از ۵۰ متر تا ۲۵ کیلومتر را پیدا کنید.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => requestCurrentLocation(false)}
            className="px-3.5 py-2.5 min-h-[44px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Crosshair className="w-4 h-4 shrink-0" />
            <span>موقعیت فعلی من</span>
          </button>

          <button
            type="button"
            onClick={handleEnableMapPick}
            className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              mapSelectActive
                ? 'glass-tab-active'
                : 'glass-btn text-slate-700 dark:text-zinc-200'
            }`}
          >
            <MapIcon className="w-4 h-4 shrink-0" />
            <span>انتخاب روی نقشه</span>
          </button>

          <button
            type="button"
            onClick={handleClearEphemeralLocation}
            className="px-3.5 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-700 dark:text-zinc-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Eraser className="w-4 h-4 shrink-0" />
            <span>پاک کردن موقعیت</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPrivacyPanel((v) => !v)}
            className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              showPrivacyPanel
                ? 'glass-tab-active'
                : 'glass-btn text-slate-700 dark:text-zinc-200'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>حریم خصوصی</span>
          </button>

          {blockedList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowBlockedModal((v) => !v)}
              className="col-span-2 sm:col-span-1 px-3.5 py-2.5 min-h-[44px] rounded-xl glass-btn text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              مسدودشده‌ها ({toPersianDigits(blockedList.length)})
            </button>
          )}
        </div>
      </section>

      {/* Privacy Drawer */}
      {showPrivacyPanel && (
        <section className="p-5 sm:p-6 rounded-3xl glass-surface space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <Lock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                تنظیم حریم خصوصی و کنترل نمایش کارت در اطراف
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                موقعیت جغرافیایی جستجوگر فقط به‌صورت لحظه‌ای در حافظه موقت صفحه نگهداری می‌شود و در هیچ کوکی، حافظه محلی یا پایگاه‌داده‌ای ذخیره نمی‌شود. صاحبان کارت می‌توانند نمایش یا عدم نمایش کارت خود در جستجوی اطراف را اینجا مدیریت کنند.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacyPanel(false)}
              aria-label="بستن"
              className="w-9 h-9 rounded-xl glass-btn text-slate-500 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-3 border-t border-slate-300/40 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                وضعیت نمایش کارت‌های موقعیت‌دار شما در جستجوی اطراف:
              </span>
              <button
                type="button"
                disabled={seedBusy}
                onClick={handleSyncSampleB}
                className="px-3.5 py-2 rounded-xl glass-btn text-[11px] font-bold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                {seedBusy ? 'در حال ثبت...' : 'ثبت داده نمونه B در Firestore'}
              </button>
            </div>

            {seedNotice && (
              <p className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                {seedNotice}
              </p>
            )}

            {cardsWithLocation.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                شما هنوز کارتی با موقعیت مکانی ثبت نکرده‌اید. هنگام ساخت یا ویرایش کارت در گام ۳، موقعیت مکانی را مشخص کنید.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cardsWithLocation.map((card) => {
                  const isVisible = card.nearbyVisible !== false;
                  const busy = privacyBusyId === card.id;
                  return (
                    <div
                      key={card.id}
                      className="p-3.5 rounded-2xl glass-well-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate">
                          {card.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {isVisible
                            ? 'قابل مشاهده در صفحه جستجوی کارت‌های نزدیک من'
                            : 'مخفی از جستجوی اطراف'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleCardPrivacy(card)}
                        className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          isVisible
                            ? 'glass-btn-primary'
                            : 'glass-btn text-slate-700 dark:text-zinc-200'
                        }`}
                      >
                        {isVisible ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            فعال
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            مخفی
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Blocked Cards Drawer */}
      {showBlockedModal && blockedList.length > 0 && (
        <section className="p-4 sm:p-5 rounded-3xl glass-surface space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100">
              کارت‌های مسدودشده در مرورگر شما
            </h3>
            <button
              type="button"
              onClick={() => {
                setBlockedList([]);
                writeBlockedIds([]);
                setShowBlockedModal(false);
              }}
              className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
            >
              برگردان همه کارت‌ها
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {blockedList.map((b) => (
              <div
                key={b.id}
                className="px-3 py-1.5 rounded-xl glass-well-sm text-xs flex items-center gap-2"
              >
                <span>{b.name}</span>
                <button
                  type="button"
                  onClick={() => handleUnblockCard(b.id)}
                  className="text-teal-700 dark:text-teal-400 font-bold hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  برگردان
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Undo Banner for Report / Block */}
      {undoBanner && (
        <div
          role="status"
          className="p-4 rounded-2xl glass-radar-panel text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {undoBanner.type === 'block'
                ? `کارت «${undoBanner.cardName}» مسدود و از فهرست و نقشه پنهان شد.`
                : `گزارش شما برای «${undoBanner.cardName}» ثبت شد و کارت موقتاً پنهان گردید.`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndoAction}
              className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              برگردان
            </button>
            <button
              type="button"
              onClick={() => setUndoBanner(null)}
              aria-label="بستن اعلان"
              className="p-1 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Manual Location Input + Volume Radius Slider + Filters */}
      <section className="p-4 sm:p-6 rounded-3xl glass-surface space-y-5">
        {/* Manual Location Typing Box */}
        <div className="space-y-2.5">
          <form
            onSubmit={handlePlaceSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => {
                  setPlaceQuery(e.target.value);
                  if (placeError) setPlaceError(null);
                }}
                placeholder="تایپ دستی موقعیت: نام محله، خیابان، شهر یا مختصات (مثلاً ونک، انقلاب، ۳۵.۷۱, ۵۱.۴۱)"
                className="w-full pr-10 pl-3 py-2.5 min-h-[44px] rounded-xl glass-input text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={placeSearching}
              className="px-5 py-2.5 min-h-[44px] rounded-xl glass-btn-primary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              {placeSearching ? 'در حال یافتن...' : 'جستجوی موقعیت'}
            </button>
          </form>

          {placeError && (
            <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
              {placeError}
            </p>
          )}

          {placeHits.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {placeHits.map((hit, idx) => (
                <button
                  key={`${hit.title}-${idx}`}
                  type="button"
                  onClick={() => {
                    manualOverrideRef.current = true;
                    setSearchCenter({ lat: hit.lat, lng: hit.lng });
                    setHasClearedLocation(false);
                    setGpsActive(false);
                    setMapSelectActive(false);
                    setGeoStatus(`مرکز جستجو روی «${hit.title}» تنظیم شد.`);
                    setPlaceHits([]);
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl glass-btn text-xs text-slate-800 dark:text-zinc-200 text-right"
                >
                  <span className="font-bold text-teal-700 dark:text-cyan-300">{hit.title}</span>
                  {hit.address ? ` · ${hit.address}` : ''}
                </button>
              ))}
            </div>
          )}

          {geoStatus && (
            <p className="text-xs text-teal-700 dark:text-cyan-300 font-medium">
              {geoStatus}
            </p>
          )}
        </div>

        {/* Volume-Style Radius Control ("حالت ولومی": ۵۰ متر تا ۲۵ کیلومتر) */}
        <div className="p-4 sm:p-5 rounded-2xl glass-well space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl glass-socket text-teal-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </span>
              <div>
                <span className="block text-xs sm:text-sm font-extrabold text-slate-900 dark:text-zinc-100">
                  شعاع جستجو (حالت ولومی)
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                  از ۵۰ متر تا ۲۵ کیلومتر — نوار یا دکمه‌های ولوم را جابجا کنید
                </span>
              </div>
            </div>

            <div className="px-4 py-1.5 rounded-xl glass-btn-primary text-sm font-black tabular-nums-fa">
              {formatRadiusLabelFa(radiusKm)}
            </div>
          </div>

          {/* Interactive Equalizer Volume Bars */}
          <div
            dir="ltr"
            className="flex items-end gap-1.5 sm:gap-2 h-14 pt-2 px-1"
            role="group"
            aria-label="پله‌های شعاع ولومی"
          >
            {RADIUS_STEPS_KM.map((stepKm, idx) => {
              const isActiveStep = idx <= radiusIndex;
              const isCurrent = idx === radiusIndex;
              const heightPct = 24 + Math.round(((idx + 1) / RADIUS_STEPS_KM.length) * 76);
              return (
                <button
                  key={stepKm}
                  type="button"
                  onClick={() => setRadiusKm(stepKm)}
                  title={formatRadiusLabelFa(stepKm)}
                  aria-label={`تنظیم شعاع به ${formatRadiusLabelFa(stepKm)}`}
                  className="flex-1 h-full flex items-end justify-center group py-0.5"
                >
                  <span
                    className={`w-full rounded-t-lg transition-all ${
                      isCurrent
                        ? 'bg-gradient-to-t from-teal-700 to-cyan-400 shadow-[0_0_14px_rgba(43,240,255,0.6)]'
                        : isActiveStep
                        ? 'bg-gradient-to-t from-teal-700/90 to-cyan-500/80 shadow-sm'
                        : 'glass-socket-inset opacity-75 group-hover:opacity-100'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>

          {/* Native Range Slider + Stepper Buttons */}
          <div dir="ltr" className="flex items-center gap-3">
            <button
              type="button"
              disabled={radiusIndex <= 0}
              onClick={() =>
                setRadiusKm(RADIUS_STEPS_KM[Math.max(0, radiusIndex - 1)])
              }
              aria-label="کاهش شعاع جستجو"
              className="w-11 h-11 rounded-xl glass-btn text-slate-800 dark:text-zinc-100 flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <Minus className="w-4 h-4" />
            </button>

            <input
              type="range"
              dir="ltr"
              min={0}
              max={RADIUS_STEPS_KM.length - 1}
              step={1}
              value={radiusIndex}
              aria-label="تنظیم ولومی شعاع جستجو"
              onChange={(e) => {
                const nextIdx = Number(e.target.value);
                if (RADIUS_STEPS_KM[nextIdx] !== undefined) {
                  setRadiusKm(RADIUS_STEPS_KM[nextIdx]);
                }
              }}
              className="w-full h-2.5 rounded-lg accent-teal-700 dark:accent-cyan-400 cursor-pointer"
            />

            <button
              type="button"
              disabled={radiusIndex >= RADIUS_STEPS_KM.length - 1}
              onClick={() =>
                setRadiusKm(
                  RADIUS_STEPS_KM[
                    Math.min(RADIUS_STEPS_KM.length - 1, radiusIndex + 1)
                  ]
                )
              }
              aria-label="افزایش شعاع جستجو"
              className="w-11 h-11 rounded-xl glass-btn text-slate-800 dark:text-zinc-100 flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div
            className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-zinc-400 tabular-nums-fa px-1"
            dir="ltr"
          >
            <span>۵۰ متر</span>
            <span>۳۰۰ متر</span>
            <span>۲ کیلومتر</span>
            <span>۲۵ کیلومتر</span>
          </div>
        </div>

        {/* Guild & Sort Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pt-3 border-t border-slate-300/40 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGuildFilter('all')}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold transition-all ${
                guildFilter === 'all'
                  ? 'glass-tab-active'
                  : 'glass-btn text-slate-600 dark:text-zinc-300'
              }`}
            >
              همه اصناف
            </button>
            {GUILD_PRESETS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGuildFilter(g.id)}
                className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                  guildFilter === g.id
                    ? 'glass-tab-active'
                    : 'glass-btn text-slate-600 dark:text-zinc-300'
                }`}
              >
                <GuildIcon guild={g.id} className="w-3 h-3" />
                {g.nameFa.split(/[،\s]/)[0]}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <label
              htmlFor="nearby-sort"
              className="text-xs font-bold text-slate-600 dark:text-zinc-400 whitespace-nowrap"
            >
              مرتب‌سازی:
            </label>
            <select
              id="nearby-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as NearbySortId)}
              className="px-3.5 py-2 min-h-[40px] rounded-xl glass-input text-xs font-bold text-slate-800 dark:text-zinc-200 focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelFa}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Main Split: Leaflet Map + Results List + Selected Card Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map + Results Summary */}
        <div ref={mapStageRef} id="nearby-map-stage" className="lg:col-span-7 space-y-4">
          <div
            className={`rounded-3xl transition-all ${
              mapSelectActive ? 'ring-2 ring-cyan-400 ring-offset-2 ring-offset-transparent' : ''
            }`}
          >
            <NearbyLeafletMap
              center={searchCenter}
              radiusKm={radiusKm}
              items={results}
              selectedId={selectedCard?.id ?? null}
              onChangeCenter={(next) => {
                manualOverrideRef.current = true;
                setHasClearedLocation(false);
                setGpsActive(false);
                setMapSelectActive(false);
                setSearchCenter(next);
                setGeoStatus('مرکز جستجو به نقطه انتخابی روی نقشه منتقل شد.');
              }}
              onSelectCard={(id) => setSelectedId(id)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200 glass-well px-4 py-2.5 rounded-2xl">
            <span className="tabular-nums-fa font-bold text-teal-800 dark:text-cyan-300">
              {isLoading
                ? 'در حال جستجوی کارت‌های نزدیک...'
                : `${toPersianDigits(results.length)} کارت در شعاع ${formatRadiusLabelFa(
                    radiusKm
                  )}`}
            </span>
            <span>
              {hasClearedLocation
                ? 'موقعیت قبلی پاک شده است (مرکز پیش‌فرض شهر)'
                : 'روی نقشه بزنید یا پین را بکشید تا مرکز جستجو تغییر کند'}
            </span>
          </div>

          {/* Cards Results List */}
          <div className="space-y-3.5">
            {results.length === 0 && !isLoading ? (
              <div className="p-6 sm:p-8 rounded-3xl glass-well text-center space-y-3">
                <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">
                  کارتی در شعاع {formatRadiusLabelFa(radiusKm)} و فیلتر فعلی پیدا نشد.
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  ولوم شعاع جستجو را به سمت راست ببرید یا موقعیت دیگری را تایپ کرده و روی نقشه انتخاب کنید.
                </p>
              </div>
            ) : (
              results.map((item) => {
                const isSelected = selectedCard?.id === item.id;
                const guildLabel =
                  GUILD_PRESETS.find((g) => g.id === item.guild)?.nameFa || item.guild;

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`p-4 rounded-2xl cursor-pointer transition-all flex items-start justify-between gap-3 sm:gap-4 ${
                      isSelected
                        ? 'glass-well border-2 border-cyan-400/70'
                        : 'glass-card glass-card-interactive'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl glass-socket-inset text-teal-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <GuildIcon guild={item.guild} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-zinc-100 truncate">
                            {item.fullName}
                          </h3>
                          <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                            {guildLabel}
                          </span>
                          {(item.floatingLocation || item.guild === 'personal') && (
                            <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                              · موقعیت شناور
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-zinc-400 truncate">
                          {item.jobTitle}
                          {item.companyName ? ` · ${item.companyName}` : ''}
                        </p>
                        {item.address && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-500 truncate">
                            {item.address}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-left shrink-0 space-y-1">
                      <span className="block text-xs font-black text-teal-700 dark:text-teal-400 tabular-nums-fa">
                        {item.distanceLabelFa}
                      </span>
                      {item.workingHours && (
                        <span className="hidden sm:block text-[10px] text-slate-500 dark:text-zinc-400 max-w-[110px] truncate">
                          {item.workingHours}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Card Panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24">
          {selectedCard ? (
            <div className="p-4 sm:p-6 rounded-3xl glass-surface space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-bold text-teal-700 dark:text-cyan-300 block tabular-nums-fa">
                    کارت انتخاب‌شده · فاصله {selectedCard.distanceLabelFa}
                  </span>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-zinc-50 truncate mt-0.5">
                    {selectedCard.fullName}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setReportingCardId((cur) =>
                        cur === selectedCard.id ? null : selectedCard.id
                      )
                    }
                    title="گزارش کارت"
                    aria-label="گزارش کارت"
                    className="px-2.5 py-1.5 min-h-[36px] rounded-xl glass-btn text-xs font-bold text-slate-600 dark:text-zinc-300 inline-flex items-center gap-1"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    گزارش
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlockCard(selectedCard)}
                    title="مسدود کردن و پنهان از نقشه"
                    aria-label="مسدود کردن کارت"
                    className="px-2.5 py-1.5 min-h-[36px] rounded-xl glass-btn text-xs font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    مسدود
                  </button>
                </div>
              </div>

              {/* Inline Report Panel */}
              {reportingCardId === selectedCard.id && (
                <div className="p-4 rounded-2xl glass-well space-y-3">
                  <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                    علت گزارش این کارت چیست؟
                  </p>
                  <div className="space-y-1.5">
                    {REPORT_REASONS.map((reason) => (
                      <label
                        key={reason.id}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name={`report-${selectedCard.id}`}
                          checked={reportReason === reason.id}
                          onChange={() => setReportReason(reason.id)}
                          className="accent-teal-700"
                        />
                        <span>{reason.labelFa}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSubmitReport(selectedCard)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
                    >
                      ثبت گزارش
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportingCardId(null)}
                      className="px-3.5 py-2 rounded-xl glass-btn text-xs font-bold text-slate-600 dark:text-zinc-300"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${selectedCard.phone}`}
                  className="px-3 py-2.5 min-h-[44px] rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  تماس مستقیم
                </a>
                <a
                  href={`sms:${selectedCard.phone}`}
                  className="px-3 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
                  ارسال پیامک
                </a>
                <a
                  href={
                    getAvailableMapLinks(nearbyItemToBusinessCard(selectedCard))[0]
                      ?.url ||
                    `https://neshan.org/maps/@${selectedCard.location.lat},${selectedCard.location.lng},16z`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
                  مسیریابی نشان
                </a>
                <button
                  type="button"
                  onClick={() => onOpenCard(selectedCard.slug)}
                  className="px-3 py-2.5 min-h-[44px] rounded-xl glass-btn text-slate-900 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
                  صفحه کامل کارت
                </button>
              </div>

              {/* Embedded CardRenderer Preview */}
              <div className="p-3 rounded-2xl glass-well">
                <CardRenderer card={nearbyItemToBusinessCard(selectedCard)} />
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-3xl glass-surface text-center space-y-2">
              <MapPin className="w-7 h-7 text-teal-700 dark:text-cyan-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800 dark:text-zinc-100">
                کارتی انتخاب نشده است
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                روی یکی از پین‌های نقشه یا کارت‌های فهرست کلیک کنید تا جزئیات و دکمه‌های ارتباطی آن نمایش داده شود.
              </p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
};
