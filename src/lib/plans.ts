import type { PlanId, TemplateId } from '../types';

export interface PlanDefinition {
  id: PlanId;
  nameFa: string;
  taglineFa: string;
  priceMonthlyToman: number;
  priceLabelFa: string;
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

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    nameFa: 'رایگان',
    taglineFa: 'شروع سریع برای کسب‌وکارهای فردی و فریلنسرها',
    priceMonthlyToman: 0,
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
    taglineFa: 'مناسب پزشکان، وکلا، سالن‌ها، رستوران‌ها و فروشگاه‌ها',
    priceMonthlyToman: 149000,
    priceLabelFa: '۱۴۹,۰۰۰ تومان',
    maxCards: 5,
    allowAllTemplates: true,
    freeTemplateIds: FREE_TEMPLATE_IDS,
    allowQrLogoAndSvg: true,
    allowPrintReady: true,
    allowDetailedStats: true,
    highlighted: true,
    featuresFa: [
      'ساخت تا ۵ کارت ویزیت فعال هم‌زمان',
      'دسترسی نامحدود به هر ۲۸ قالب (سه‌بعدی، چرخان، هولوگرام، پیکسلی)',
      'QR اختصاصی با لوگوی وسط، گرادیان، «رنگ از لوگو» و خروجی SVG',
      'صفحه آماده چاپ (کارت ۹×۵، استند A6، استیکر مربعی)',
      'آمار کامل تعاملات (تماس، پیامک، مسیریابی، ذخیره مخاطب، اشتراک)',
    ],
    limitsSummaryFa: 'تا ۵ کارت · تمام ۲۸ قالب · چاپ و آمار کامل',
  },
  enterprise: {
    id: 'enterprise',
    nameFa: 'سازمانی',
    taglineFa: 'ویژه کلینیک‌ها، هلدینگ‌ها، تیم‌های فروش و کسب‌وکارهای چندشعبه',
    priceMonthlyToman: 390000,
    priceLabelFa: '۳۹۰,۰۰۰ تومان',
    maxCards: null,
    allowAllTemplates: true,
    freeTemplateIds: FREE_TEMPLATE_IDS,
    allowQrLogoAndSvg: true,
    allowPrintReady: true,
    allowDetailedStats: true,
    featuresFa: [
      'ساخت کارت ویزیت نامحدود برای تمام پرسنل و شعب',
      'دسترسی کامل به هر ۲۸ قالب اختصاصی و امکانات سفارشی‌سازی',
      'خروجی چاپ افست و دیجیتال (PNG / SVG / PDF چاپی)',
      'گزارش‌گیری و آمار کامل روی تمام کارت‌های سازمان',
      'پشتیبانی اختصاصی و اتصال اولویت‌دار به درگاه پرداخت',
    ],
    limitsSummaryFa: 'کارت نامحدود · تمام امکانات سازمانی',
  },
};

export const PLAN_LIST: PlanDefinition[] = [
  PLANS.free,
  PLANS.pro,
  PLANS.enterprise,
];

export function getPlanConfig(planId?: PlanId): PlanDefinition {
  if (planId && planId in PLANS) {
    return PLANS[planId];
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
