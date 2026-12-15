import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import type { PlanId, UserProfile } from '../types';
import { PLAN_LIST } from '../lib/plans';
import {
  activePaymentGateway,
  checkoutPlanWithGateway,
} from '../lib/payment/gateway';
import { toPersianDigits } from '../lib/slug';

interface PricingPageProps {
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
  onPlanUpdated: () => Promise<void>;
  onBack: () => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({
  userProfile,
  onRequireAuth,
  onPlanUpdated,
  onBack,
}) => {
  const [processingPlan, setProcessingPlan] = useState<PlanId | null>(null);
  const [receiptMsg, setReceiptMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentPlanId: 'free' | 'pro' =
    userProfile?.plan === 'pro' || userProfile?.plan === 'enterprise'
      ? 'pro'
      : 'free';

  const handleSelectPlan = async (planId: PlanId) => {
    setErrorMsg(null);
    setReceiptMsg(null);

    if (!userProfile) {
      onRequireAuth();
      return;
    }

    if (planId === currentPlanId) {
      return;
    }

    setProcessingPlan(planId);
    try {
      const result = await checkoutPlanWithGateway(userProfile.uid, planId, {
        email: userProfile.email,
        mobile: userProfile.phoneNumber,
      });

      if (!result.success) {
        setErrorMsg(result.errorMessage || 'عملیات پرداخت ناموفق بود.');
        return;
      }

      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }

      await onPlanUpdated();
      const refText = result.refId
        ? ` · کد پیگیری: ${toPersianDigits(result.refId)}`
        : '';
      setReceiptMsg(`حساب شما با موفقیت به پلن انتخابی ارتقا یافت${refText}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در ثبت اشتراک رخ داد.'
      );
    } finally {
      setProcessingPlan(null);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <section className="p-5 sm:p-7 rounded-3xl glass-surface flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <button
            type="button"
            onClick={onBack}
            className="glass-btn px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold text-teal-700 dark:text-cyan-300 inline-flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            بازگشت به DigiVcard
          </button>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-950 dark:text-white text-balance pt-1">
            تعرفه‌ها و پلن‌های DigiVcard
          </h1>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
            با پلن رایگان شروع کنید و هر زمان نیاز به قالب‌های سه‌بعدی، چاپ حرفه‌ای و آمار دقیق داشتید ارتقا دهید.
          </p>
        </div>

        <div className="glass-well p-4 rounded-2xl text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-zinc-100">
            <span className="glass-socket w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
            </span>
            <span>{activePaymentGateway.displayNameFa}</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-300">
            ساختار پرداخت جدا از هسته و آماده اتصال مستقیم به زرین‌پال
          </p>
        </div>
      </section>

      {receiptMsg && (
        <div
          role="status"
          className="glass-well p-4 rounded-2xl text-emerald-800 dark:text-emerald-300 text-sm font-semibold flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{receiptMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="glass-well p-4 rounded-2xl text-rose-700 dark:text-rose-300 text-sm font-semibold"
        >
          {errorMsg}
        </div>
      )}

      {/* Two Plans Grid (Free & Pro) */}
      <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-6 items-stretch">
        {PLAN_LIST.map((plan) => {
          const isCurrent = userProfile && currentPlanId === plan.id;
          const isBusy = processingPlan === plan.id;

          return (
            <section
              key={plan.id}
              className={`p-6 sm:p-7 rounded-3xl flex flex-col justify-between gap-6 transition-transform ${
                plan.highlighted
                  ? 'glass-radar-panel text-white'
                  : 'glass-surface text-slate-900 dark:text-zinc-100'
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">{plan.nameFa}</h2>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        plan.highlighted
                          ? 'text-slate-300'
                          : 'text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      {plan.taglineFa}
                    </p>
                  </div>
                  {plan.highlighted && (
                    <span className="text-[11px] font-bold text-cyan-300 whitespace-nowrap">
                      پیشنهادی
                    </span>
                  )}
                </div>

                <div
                  className={`p-4 rounded-2xl ${
                    plan.highlighted ? 'glass-radar-well' : 'glass-well-sm'
                  }`}
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black tabular-nums-fa">
                      {plan.priceLabelFa}
                    </span>
                    {plan.priceToman > 0 && plan.billingPeriodFa && (
                      <span
                        className={`text-xs ${
                          plan.highlighted
                            ? 'text-slate-300'
                            : 'text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        / {plan.billingPeriodFa}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-1.5 font-semibold ${
                      plan.highlighted
                        ? 'text-cyan-300'
                        : 'text-teal-700 dark:text-cyan-300'
                    }`}
                  >
                    {plan.limitsSummaryFa}
                  </p>
                </div>

                <ul className="space-y-2.5 text-xs sm:text-sm">
                  {plan.featuresFa.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <span
                        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          plan.highlighted ? 'glass-radar-well' : 'glass-socket-inset'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 ${
                            plan.highlighted
                              ? 'text-cyan-300'
                              : 'text-teal-700 dark:text-cyan-300'
                          }`}
                        />
                      </span>
                      <span
                        className={
                          plan.highlighted
                            ? 'text-slate-100'
                            : 'text-slate-700 dark:text-zinc-300'
                        }
                      >
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={Boolean(isCurrent) || isBusy}
                onClick={() => handleSelectPlan(plan.id)}
                className={`w-full px-5 py-3 min-h-[48px] rounded-xl text-sm font-bold disabled:opacity-60 ${
                  isCurrent
                    ? plan.highlighted
                      ? 'glass-radar-well text-emerald-300 cursor-default'
                      : 'glass-well-sm text-emerald-700 dark:text-emerald-400 cursor-default'
                    : plan.highlighted
                    ? 'glass-btn-primary'
                    : 'glass-btn text-slate-900 dark:text-zinc-100'
                }`}
              >
                {isBusy
                  ? 'در حال اتصال به درگاه...'
                  : isCurrent
                  ? 'پلن فعال فعلی شما'
                  : !userProfile
                  ? 'ورود و انتخاب پلن'
                  : plan.priceToman === 0
                  ? 'تغییر به پلن رایگان'
                  : `پرداخت و ارتقا به ${plan.nameFa}`}
              </button>
            </section>
          );
        })}
      </div>

      {/* ZarinPal Interface Architecture Info */}
      <section className="glass-card p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="glass-socket-inset w-10 h-10 rounded-2xl flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-cyan-300" />
          </div>
          <div className="space-y-1 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-zinc-100">
              معماری آماده اتصال به زرین‌پال (PaymentGateway Interface)
            </h3>
            <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">
              تراکنش‌ها در کالکشن <span dir="ltr">paymentTransactions</span> ثبت شده و منطق پرداخت از طریق رابط <span dir="ltr">PaymentGateway</span> جدا شده است تا با افزودن Merchant ID زرین‌پال در سرور، بلافاصله به درگاه واقعی متصل شود.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};
