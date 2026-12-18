import React from 'react';
import { DigiVcardLogo } from './DigiVcardLogo';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-20 px-4 sm:px-6 pb-8">
      <div className="max-w-7xl mx-auto rounded-3xl glass-surface px-6 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-slate-600 dark:text-slate-300">
        <div className="space-y-2">
          <DigiVcardLogo size="lg" />
          <p className="text-xs leading-relaxed">
            ساخت کارت ویزیت الکترونیکی فارسی برای اصناف، پزشکان، وکلا، فروشگاه‌ها و فریلنسرها
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              onNavigate('/');
              setTimeout(() => {
                document.getElementById('my-cards')?.scrollIntoView({ behavior: 'smooth' });
              }, 90);
            }}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            کارت‌های من
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/create')}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            ساخت کارت رایگان
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/nearby')}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            جستجوی کارت‌های نزدیک من
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/pricing')}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            تعرفه‌ها و پلن‌ها
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/c/shahrzad-restaurant')}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            نمونه صفحه عمومی
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="px-3.5 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-cyan-300 font-semibold whitespace-nowrap"
          >
            پنل مدیریت
          </button>
        </div>
      </div>
    </footer>
  );
};
