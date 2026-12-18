import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  BusinessCard,
  CardStats,
  GuildType,
  TemplateId,
  UserProfile,
} from './types';
import { auth } from './lib/firebase';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  ensureUserProfile,
  isPasswordUserVerified,
  signOutAccount,
  verifyEmailWithActionLinkOrCode,
} from './lib/firebaseAuth';
import { haversineDistanceKm } from './lib/geohash';
import { cardRepository, syncCardFloatingLocation } from './lib/repository';
import { fetchOwnerCardsStats } from './lib/stats';
import { getStoredTheme, saveTheme, type AppTheme } from './lib/storage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { WizardPage } from './components/WizardPage';
import { PublicCardPage } from './components/PublicCardPage';
import { PrintReadyPage } from './components/PrintReadyPage';
import { PricingPage } from './components/PricingPage';
import { NearbyPage } from './components/NearbyPage';
import { AdminPage } from './components/AdminPage';
import { AuthModal } from './components/AuthModal';
import { TunnelBackground } from './components/TunnelBackground';

interface CreatePrefill {
  guild?: GuildType;
  templateId?: TemplateId;
  editingCard?: BusinessCard | null;
}

function getCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
}

export default function App() {
  const [path, setPath] = useState<string>(() => getCurrentPath());
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());
  const [savedCards, setSavedCards] = useState<BusinessCard[]>([]);
  const [cardStatsMap, setCardStatsMap] = useState<Record<string, CardStats>>({});
  const [createPrefill, setCreatePrefill] = useState<CreatePrefill>({});
  const [printDraftCard, setPrintDraftCard] = useState<BusinessCard | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [pendingAdminEmail, setPendingAdminEmail] = useState<string | null>(null);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Pointer-reactive specular glare & rim refraction on Glass Premium surfaces
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafPending = false;
    let lastTarget: HTMLElement | null = null;
    let lastX = 0;
    let lastY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as HTMLElement | null)?.closest?.(
        '.glass-surface, .glass-card, .glass-radar-panel'
      ) as HTMLElement | null;
      if (!el) return;

      lastTarget = el;
      lastX = e.clientX;
      lastY = e.clientY;

      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(() => {
          rafPending = false;
          if (!lastTarget) return;
          const rect = lastTarget.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            lastTarget.style.setProperty('--gx', `${Math.round(lastX - rect.left)}px`);
            lastTarget.style.setProperty('--gy', `${Math.round(lastY - rect.top)}px`);
          }
        });
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, []);

  // Apply Firebase verifyEmail oobCode directly if present in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'verifyEmail' && params.get('oobCode')) {
      const currentHref = window.location.href;
      window.history.replaceState({}, '', '/');
      setPath('/');
      void verifyEmailWithActionLinkOrCode(currentHref)
        .then(async (verifiedUser) => {
          if (verifiedUser && isPasswordUserVerified(verifiedUser)) {
            setFirebaseUser(verifiedUser);
            const profile = await ensureUserProfile(verifiedUser);
            setUserProfile(profile);
            await cardRepository.syncLocalCardsToCloud?.();
          } else {
            setAuthReason('ایمیل شما با موفقیت تایید شد! اکنون با ایمیل و رمز عبور وارد شوید.');
            setAuthModalOpen(true);
          }
        })
        .catch(() => {
          setAuthReason('برای تکمیل تایید ایمیل یا ورود، اطلاعات حساب خود را وارد کنید.');
          setAuthModalOpen(true);
        });
    }
  }, []);

  // Listen for Firebase Auth state before running user-scoped queries
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && isPasswordUserVerified(user)) {
        setPendingAdminEmail(null);
        setFirebaseUser(user);
        try {
          const profile = await ensureUserProfile(user);
          setUserProfile(profile);
          await cardRepository.syncLocalCardsToCloud?.();
        } catch (err) {
          console.error('Profile load error:', err);
        }
      } else {
        setFirebaseUser(null);
        setUserProfile(null);
        setCardStatsMap({});
        const emailLower = (user?.email || '').trim().toLowerCase();
        if (user && emailLower === BOOTSTRAP_ADMIN_EMAIL) {
          setPendingAdminEmail(user.email || BOOTSTRAP_ADMIN_EMAIL);
        } else {
          setPendingAdminEmail(null);
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const profile = await ensureUserProfile(auth.currentUser);
    setUserProfile(profile);
  }, []);

  // Load saved cards & stats once auth readiness is known
  const refreshCards = useCallback(async () => {
    if (!authReady) return;
    const list = await cardRepository.listCards();
    setSavedCards(list);
    if (auth.currentUser) {
      try {
        const stats = await fetchOwnerCardsStats();
        setCardStatsMap(stats);
      } catch (err) {
        console.error('Stats fetch error:', err);
      }
    }
  }, [authReady]);

  useEffect(() => {
    if (authReady) {
      void refreshCards();
    }
  }, [authReady, firebaseUser?.uid, refreshCards]);

  const savedCardsRef = useRef<BusinessCard[]>([]);
  savedCardsRef.current = savedCards;
  const lastAutoFloatSyncRef = useRef<{ lat: number; lng: number; time: number } | null>(
    null
  );

  const hasFloatingCards = savedCards.some(
    (c) => !c.isDemo && (c.floatingLocation || c.guild === 'personal')
  );

  // Passive background live sync when user owns floating-location cards & permission is already granted
  useEffect(() => {
    if (!hasFloatingCards || typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    let watchId: number | null = null;
    let cancelled = false;

    const startWatch = () => {
      if (cancelled || watchId !== null) return;
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const now = Date.now();
          const prev = lastAutoFloatSyncRef.current;
          if (
            prev &&
            haversineDistanceKm(prev.lat, prev.lng, lat, lng) < 0.08 &&
            now - prev.time < 60000
          ) {
            return;
          }
          lastAutoFloatSyncRef.current = { lat, lng, time: now };

          const floatingTargets = savedCardsRef.current.filter(
            (c) => !c.isDemo && (c.floatingLocation || c.guild === 'personal')
          );
          if (floatingTargets.length === 0) return;

          void Promise.all(
            floatingTargets.map((card) =>
              syncCardFloatingLocation(card, { lat, lng })
            )
          ).then((updatedList) => {
            if (cancelled) return;
            const byId = new Map(updatedList.map((c) => [c.id, c]));
            setSavedCards((prevCards) =>
              prevCards.map((c) => byId.get(c.id) ?? c)
            );
          });
        },
        () => {
          // Silent background watch
        },
        { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
      );
    };

    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            startWatch();
          }
        })
        .catch(() => {
          // Ignore if Permissions API unavailable
        });
    }

    return () => {
      cancelled = true;
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [hasFloatingCards]);

  const handleSyncCardFloatingLocation = useCallback(
    async (card: BusinessCard): Promise<boolean> => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        return false;
      }
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const updated = await syncCardFloatingLocation(card, {
                lat: Number(pos.coords.latitude.toFixed(6)),
                lng: Number(pos.coords.longitude.toFixed(6)),
              });
              setSavedCards((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              );
              resolve(true);
            } catch {
              resolve(false);
            }
          },
          () => resolve(false),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    },
    []
  );

  // Browser history listener
  useEffect(() => {
    const handlePopState = () => {
      setPath(getCurrentPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (nextPath !== currentFull) {
      window.history.pushState({}, '', nextPath);
    }
    const [pathnameOnly] = nextPath.split('?');
    setPath(pathnameOnly || '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const openAuthModal = (reason?: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setUserProfile(null);
    setCardStatsMap({});
  };

  const handleStartCreate = (options?: {
    guild?: GuildType;
    templateId?: TemplateId;
  }) => {
    setCreatePrefill({
      guild: options?.guild,
      templateId: options?.templateId,
      editingCard: null,
    });
    navigate('/create');
  };

  const handleEditCard = async (cardId: string) => {
    const found =
      (await cardRepository.getCardById(cardId)) ??
      savedCards.find((c) => c.id === cardId);
    if (!found) return;
    setCreatePrefill({ editingCard: found });
    navigate('/create');
  };

  const handleDeleteCard = async (cardId: string) => {
    await cardRepository.deleteCard(cardId);
    await refreshCards();
  };

  const handleOpenPrint = (card: BusinessCard) => {
    setPrintDraftCard(card);
    navigate(`/print/${encodeURIComponent(card.slug)}`);
  };

  // Match /print/{slug} print-ready route
  const printMatch = path.match(/^\/print\/([^/]+)\/?$/);
  if (printMatch) {
    const slug = decodeURIComponent(printMatch[1]);
    return (
      <ErrorBoundary>
        <TunnelBackground />
        <div className="relative z-10">
          <PrintReadyPage
            slug={slug}
            draftCard={printDraftCard}
            onBack={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate(`/c/${encodeURIComponent(slug)}`);
              }
            }}
          />
        </div>
      </ErrorBoundary>
    );
  }

  // Match /c/{slug} public route
  const publicMatch = path.match(/^\/c\/([^/]+)\/?$/);
  if (publicMatch) {
    const slug = decodeURIComponent(publicMatch[1]);
    return (
      <ErrorBoundary>
        <TunnelBackground />
        <div className="relative z-10">
          <PublicCardPage
            slug={slug}
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateHome={() => navigate('/')}
            onOpenPrint={handleOpenPrint}
            onCreateOwn={() => handleStartCreate()}
          />
        </div>
      </ErrorBoundary>
    );
  }

  const isWizardRoute = path === '/create' || path.startsWith('/edit');
  const isPricingRoute = path === '/pricing';
  const isNearbyRoute = path === '/nearby';
  const isAdminRoute = path === '/admin';

  return (
    <ErrorBoundary>
      <TunnelBackground />
      <div className="relative z-10 min-h-screen flex flex-col glass-canvas text-slate-900 dark:text-zinc-100 overflow-x-clip pb-20 md:pb-0">
        <Header
          currentPath={path}
          onNavigate={(next) => {
            if (next === '/create') {
              handleStartCreate();
            } else {
              navigate(next);
            }
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
          userProfile={userProfile}
          onOpenAuth={() => openAuthModal()}
          onSignOut={handleSignOut}
        />

        <div className="flex-1">
          {isAdminRoute ? (
            <AdminPage
              userProfile={userProfile}
              pendingAdminEmail={pendingAdminEmail}
              onAdminAuthenticated={async (user) => {
                setPendingAdminEmail(null);
                setFirebaseUser(user);
                const profile = await ensureUserProfile(user);
                setUserProfile(profile);
                await cardRepository.syncLocalCardsToCloud?.();
                await refreshCards();
              }}
              onAdminPendingVerification={(email) => {
                setPendingAdminEmail(email);
              }}
              onSignOut={handleSignOut}
              onProfileUpdated={refreshProfile}
              onOpenCard={(slug) => navigate(`/c/${encodeURIComponent(slug)}`)}
              onEditCard={(card) => {
                setCreatePrefill({ editingCard: card });
                navigate('/create');
              }}
              onBack={() => navigate('/')}
            />
          ) : isNearbyRoute ? (
            <NearbyPage
              savedCards={savedCards}
              userProfile={userProfile}
              onOpenCard={(slug) => navigate(`/c/${encodeURIComponent(slug)}`)}
              onOpenAuth={(reason) => openAuthModal(reason)}
              onRefreshCards={refreshCards}
            />
          ) : isPricingRoute ? (
            <PricingPage
              userProfile={userProfile}
              onRequireAuth={() =>
                openAuthModal('برای ارتقای پلن و ثبت تراکنش، ابتدا وارد حساب خود شوید.')
              }
              onPlanUpdated={refreshProfile}
              onBack={() => navigate('/')}
            />
          ) : isWizardRoute ? (
            <WizardPage
              initialGuild={createPrefill.guild}
              initialTemplateId={createPrefill.templateId}
              editingCard={createPrefill.editingCard}
              userPlan={userProfile?.isAdmin ? 'pro' : (userProfile?.plan ?? 'free')}
              savedCardCount={savedCards.length}
              isAuthenticated={Boolean(firebaseUser)}
              onRequireAuth={(reason) => openAuthModal(reason)}
              onOpenPricing={() => navigate('/pricing')}
              onSaved={() => {
                void refreshCards();
              }}
              onOpenCard={(slug) => navigate(`/c/${encodeURIComponent(slug)}`)}
              onOpenPrint={handleOpenPrint}
              onDelete={async (cardId) => {
                await handleDeleteCard(cardId);
                setCreatePrefill({});
                navigate('/');
              }}
              onCancel={() => navigate('/')}
            />
          ) : (
            <HomePage
              savedCards={savedCards}
              userProfile={userProfile}
              cardStatsMap={cardStatsMap}
              onStartCreate={handleStartCreate}
              onOpenCard={(slug) => navigate(`/c/${encodeURIComponent(slug)}`)}
              onOpenPrint={handleOpenPrint}
              onEditCard={handleEditCard}
              onDeleteCard={handleDeleteCard}
              onSyncFloatingLocation={handleSyncCardFloatingLocation}
              onOpenAuth={() => openAuthModal()}
              onOpenPricing={() => navigate('/pricing')}
              onOpenNearby={(radiusKm) =>
                navigate(radiusKm ? `/nearby?r=${radiusKm}` : '/nearby')
              }
            />
          )}
        </div>

        <Footer
          onNavigate={(next) => {
            if (next === '/create') {
              handleStartCreate();
            } else {
              navigate(next);
            }
          }}
        />

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={async (user) => {
            setFirebaseUser(user);
            const profile = await ensureUserProfile(user);
            setUserProfile(profile);
            await cardRepository.syncLocalCardsToCloud?.();
            await refreshCards();
          }}
          reasonMessage={authReason}
        />
      </div>
    </ErrorBoundary>
  );
}
