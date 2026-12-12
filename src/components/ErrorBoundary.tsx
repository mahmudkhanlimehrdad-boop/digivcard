import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'خطای غیرمنتظره رخ داد.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed?.error) {
          friendlyMsg = parsed.error.includes('permission')
            ? 'دسترسی لازم برای انجام این عملیات تایید نشد. لطفاً مطمئن شوید با حساب مالک کارت وارد شده‌اید.'
            : parsed.error;
        }
      } catch {
        // Keep plain message
      }

      return (
        <div
          dir="rtl"
          className="bg-[#0a0524] glass-canvas min-h-screen flex items-center justify-center p-6 text-slate-900 dark:text-zinc-100"
        >
          <div className="glass-surface max-w-md w-full p-7 rounded-3xl space-y-4 text-center">
            <h1 className="text-lg font-extrabold">خطا در بارگذاری یا دسترسی</h1>
            <p className="glass-well-sm p-3.5 rounded-2xl text-xs text-slate-600 dark:text-zinc-300 leading-relaxed break-words">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="glass-btn-primary px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold"
            >
              بارگذاری مجدد صفحه
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
