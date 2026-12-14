import React from 'react';
import {
  Contact,
  CreditCard,
  Home,
  LogOut,
  MapPin,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { UserProfile } from '../types';
import type { AppTheme } from '../lib/storage';
import { getPlanConfig } from '../lib/plans';
import { DigiVcardLogo } from './DigiVcardLogo';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  userProfile: UserProfile | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onNavigate,
  theme,
  onToggleTheme,
  userProfile,
  onOpenAuth,
  onSignOut,
}) => {
  const handleAnchorOrRoute = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const userLabel =
    userProfile?.displayName ||
    userProfile?.phoneNumber ||
    userProfile?.email?.split('@')[0] ||
    'حساب من';

  return (
    <>
      <header className="sticky top-0 z-40 glass-header">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-4 md:gap-6 lg:gap-8">
          {/* Zone 1: Brand logo & wordmark */}
          <a
            href="/"
            onClick={(e) => handleAnchorOrRoute(e, '/')}
            aria-label="DigiVcard - صفحه اصلی"
            className="inline-flex items-center min-w-0 whitespace-nowrap shrink-0 transition-transform duration-200 hover:scale-[1.02]"
          >
            <DigiVcardLogo size="md" className="origin-right scale-90 sm:scale-100" />
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium text-slate-700 dark:text-slate-200">
            <a
              href="/"
              onClick={(e) => handleAnchorOrRoute(e, '/')}
              className={`glass-nav-link whitespace-nowrap shrink-0 py-1 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors ${
                currentPath === '/'
                  ? 'glass-nav-active text-teal-700 dark:text-cyan-300 font-bold'
                  : ''
              }`}
            >
              خانه
            </a>
            <a
              href="/#templates"
              onClick={(e) => {
                e.preventDefault();
                if (currentPath !== '/') {
                  onNavigate('/');
                  setTimeout(() => {
                    document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
                  }, 80);
                } else {
                  document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="glass-nav-link whitespace-nowrap shrink-0 py-1 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors"
            >
              <span className="xl:hidden">قالب‌ها</span>
              <span className="hidden xl:inline">گالری قالب‌ها</span>
            </a>
            <a
              href="/nearby"
              onClick={(e) => handleAnchorOrRoute(e, '/nearby')}
              className={`glass-nav-link whitespace-nowrap shrink-0 py-1 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors ${
                currentPath === '/nearby'
                  ? 'glass-nav-active text-teal-700 dark:text-cyan-300 font-bold'
                  : ''
              }`}
            >
              <span className="xl:hidden">نزدیک من</span>
              <span className="hidden xl:inline">جستجوی کارت‌های نزدیک من</span>
            </a>
            <a
              href="/#my-cards"
              onClick={(e) => {
                e.preventDefault();
                if (currentPath !== '/') {
                  onNavigate('/');
                  setTimeout(() => {
                    document.getElementById('my-cards')?.scrollIntoView({ behavior: 'smooth' });
                  }, 80);
                } else {
                  document.getElementById('my-cards')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="glass-nav-link whitespace-nowrap shrink-0 py-1 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors"
            >
              کارت‌های من
            </a>
            <a
              href="/pricing"
              onClick={(e) => handleAnchorOrRoute(e, '/pricing')}
              className={`glass-nav-link whitespace-nowrap shrink-0 py-1 hover:text-teal-700 dark:hover:text-cyan-300 transition-colors ${
                currentPath === '/pricing'
                  ? 'glass-nav-active text-teal-700 dark:text-cyan-300 font-bold'
                  : ''
              }`}
            >
              تعرفه‌ها
            </a>
          </nav>

          {/* Zone 3: Theme, Auth & Primary CTA */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl glass-btn text-slate-700 dark:text-slate-100 flex items-center justify-center shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {userProfile ? (
              <div className="flex items-center gap-1 sm:gap-2">
                {(userProfile.isAdmin || userProfile.isPendingAdminVerification) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin')}
                    title="پنل مدیریت سامانه"
                    className={`px-2 sm:px-3 py-2 min-h-[38px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                      currentPath === '/admin'
                        ? 'glass-segment-active text-teal-800 dark:text-cyan-200'
                        : 'glass-btn text-teal-800 dark:text-cyan-300'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">پنل ادمین</span>
                    <span className="sm:hidden">ادمین</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  title={`پلن ${getPlanConfig(userProfile.plan).nameFa}`}
                  aria-label={userLabel}
                  className="px-2 sm:px-3.5 py-2 min-h-[38px] sm:min-h-[40px] rounded-xl glass-btn text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300 shrink-0" />
                  <span className="hidden sm:inline max-w-[84px] lg:max-w-[110px] truncate">{userLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="خروج از حساب"
                  aria-label="خروج از حساب"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl glass-btn text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-2.5 sm:px-3 lg:px-4 py-2 min-h-[38px] sm:min-h-[40px] rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <span className="hidden lg:inline">ورود / ثبت‌نام</span>
                <span className="lg:hidden">ورود</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/create')}
              className="px-2.5 sm:px-4 py-2 min-h-[38px] sm:min-h-[40px] rounded-xl glass-btn-primary text-[11px] sm:text-xs lg:text-sm font-bold whitespace-nowrap shrink-0"
            >
              <span className="hidden lg:inline">ساخت کارت رایگان</span>
              <span className="lg:hidden">ساخت کارت</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="منوی سریع موبایل"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 glass-header border-t border-white/40 dark:border-cyan-300/15 grid grid-cols-5 items-center gap-1 px-1.5 py-1"
      >
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className={`h-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] whitespace-nowrap transition-all ${
            currentPath === '/'
              ? 'glass-well-sm text-teal-700 dark:text-cyan-300 font-bold'
              : 'text-slate-700 dark:text-slate-300 font-medium'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>خانه</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (currentPath !== '/') {
              onNavigate('/');
              setTimeout(() => {
                document.getElementById('my-cards')?.scrollIntoView({ behavior: 'smooth' });
              }, 90);
            } else {
              document.getElementById('my-cards')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          className="h-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] whitespace-nowrap text-slate-700 dark:text-slate-200 font-semibold hover:text-teal-700 dark:hover:text-cyan-300 transition-colors"
        >
          <Contact className="w-5 h-5" />
          <span>کارت‌های من</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/nearby')}
          className={`h-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] whitespace-nowrap transition-all ${
            currentPath === '/nearby'
              ? 'glass-well-sm text-teal-700 dark:text-cyan-300 font-bold'
              : 'text-slate-700 dark:text-slate-300 font-medium'
          }`}
        >
          <MapPin className="w-5 h-5" />
          <span>نزدیک من</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/create')}
          className={`h-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] whitespace-nowrap transition-all ${
            currentPath === '/create' || currentPath.startsWith('/edit')
              ? 'glass-well-sm text-teal-700 dark:text-cyan-300 font-bold'
              : 'text-slate-700 dark:text-slate-300 font-medium'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>ساخت کارت</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/pricing')}
          className={`h-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] whitespace-nowrap transition-all ${
            currentPath === '/pricing'
              ? 'glass-well-sm text-teal-700 dark:text-cyan-300 font-bold'
              : 'text-slate-700 dark:text-slate-300 font-medium'
          }`}
        >
          <CreditCard className="w-5 h-5" />
          <span>تعرفه‌ها</span>
        </button>
      </nav>
    </>
  );
};
