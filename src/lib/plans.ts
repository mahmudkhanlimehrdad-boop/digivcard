import type { PlanId, TemplateId } from '../types';

export interface PlanDefinition {
  id: PlanId;
  nameFa: string;
  taglineFa: string;
  priceToman: number;
  priceLabelFa: string;
  billingPeriodFa?: string;
  maxCards: number | null; // null = unlimited
  allowAllTemplates: boolean;
  freeTemplateIds: TemplateId[];
  allowQrLogoAndSvg: boolean;
  allowPrintReady: boolean;
  allowDetailedStats: boolean;
  highlighted?: boolean;
  featuresFa: string[];
  limitsSummaryFa: string;
}

export const FREE_TEMPLATE_IDS: TemplateId[] = [
  'classic',
  'formal',
  'glass',
  'neu-center',
  'neu-dark-stripe',
  'neu-capsule',
  'youth',
  'girl',
  'strip',
  'arch',
];

export const PLANS: Record<'free' | 'pro', PlanDefinition> = {
  free: {
    id: 'free',
    nameFa: 'رایگان',
    taglineFa: 'شروع سریع برای کسب‌وکارهای فردی و فریلنسرها',
    priceToman: 0,
    priceLabelFa: '۰ تومان',
    maxCards: 1,
    allowAllTemplates: false,
    freeTemplateIds: FREE_TEMPLATE_IDS,
    allowQrLogoAndSvg: false,
    allowPrintReady: false,
    allowDetailedStats: false,
    featuresFa: [
      'ساخت حداکثر ۱ کارت ویزیت فعال',
      'دسترسی به ۱۰ قالب پایه و استاندارد',
      'لینک اختصاصی /c/{slug} و فایل ذخیره مخاطب (vCard)',
      'کد QR استاندارد با رنگ ساده و دانلود PNG',
      'آمار تعداد کل بازدید کارت',
    ],
    limitsSummaryFa: 'حداکثر ۱ کارت · ۱۰ قالب پایه',
  },
  pro: {
    id: 'pro',
    nameFa: 'حرفه‌ای',
    taglineFa: 'دسترسی کامل به تمام امکانات برای پزشکان، کسب‌وکارها، تیم‌ها و برندها',
    priceToman: 500000,
    priceLabelFa: '۵۰۰,۰۰۰ تومان',
    billingPeriodFa: 'سالانه',
    maxCards: null,
    allowAllTemplates: true,
    freeTemplateIds: FREE_TEMPLATE_IDS,
    allowQrLogoAndSvg: true,
    allowPrintReady: true,
    allowDetailedStats: true,
    highlighted: true,
    featuresFa: [
      'ساخت کارت ویزیت نامحدود بدون محدودیت تعداد',
      'دسترسی نامحدود به هر ۲۸ قالب (سه‌بعدی، چرخان، هولوگرام، پیکسلی)',
      'QR اختصاصی با لوگوی وسط، گرادیان، «رنگ از لوگو» و خروجی SVG',
      'صفحه آماده چاپ (کارت ۹×۵، استند A6، استیکر مربعی) و خروجی چاپ و دیجیتال',
      'آمار کامل تعاملات (تماس، پیامک، مسیریابی، ذخیره مخاطب، اشتراک)',
      'موقعیت مکانی زنده (شناور) و پشتیبانی اولویت‌دار',
    ],
    limitsSummaryFa: 'کارت نامحدود · تمام ۲۸ قالب و همه امکانات',
  },
};

export const PLAN_LIST: PlanDefinition[] = [PLANS.free, PLANS.pro];

export function getPlanConfig(planId?: PlanId): PlanDefinition {
  if (planId === 'pro' || planId === 'enterprise') {
    return PLANS.pro;
  }
  return PLANS.free;
}

export function canCreateAnotherCard(
  planId: PlanId | undefined,
  currentCardCount: number
): boolean {
  const plan = getPlanConfig(planId);
  if (plan.maxCards === null) return true;
  return currentCardCount < plan.maxCards;
}

export function isTemplateAllowedOnPlan(
  planId: PlanId | undefined,
  templateId: TemplateId
): boolean {
  const plan = getPlanConfig(planId);
  if (plan.allowAllTemplates) return true;
  return plan.freeTemplateIds.includes(templateId);
}
