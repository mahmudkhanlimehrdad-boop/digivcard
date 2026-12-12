import type { BusinessCard, GuildType, TemplateId } from '../types.ts';
import { TEMPLATES } from '../templates/registry.ts';
import { encodeGeohash } from './geohash.ts';

export interface SampleBNearbySeed {
  id: string;
  slug: string;
  guild: GuildType;
  templateId: TemplateId;
  fullName: string;
  jobTitle: string;
  companyName: string;
  bio: string;
  phone: string;
  address: string;
  workingHours: string;
  lat: number;
  lng: number;
  geohash: string;
  socials: BusinessCard['socials'];
  maps: BusinessCard['maps'];
  updatedAt: string;
}

function makeSampleB(
  id: string,
  slug: string,
  guild: GuildType,
  templateId: TemplateId,
  data: {
    fullName: string;
    jobTitle: string;
    companyName: string;
    bio: string;
    phone: string;
    address: string;
    workingHours: string;
    lat: number;
    lng: number;
    instagram?: string;
    telegram?: string;
    whatsapp?: string;
    updatedAt: string;
  }
): SampleBNearbySeed {
  return {
    id,
    slug,
    guild,
    templateId,
    fullName: data.fullName,
    jobTitle: data.jobTitle,
    companyName: data.companyName,
    bio: data.bio,
    phone: data.phone,
    address: data.address,
    workingHours: data.workingHours,
    lat: data.lat,
    lng: data.lng,
    geohash: encodeGeohash(data.lat, data.lng, 9),
    socials: {
      ...(data.instagram ? { instagram: data.instagram } : {}),
      ...(data.telegram ? { telegram: data.telegram } : {}),
      ...(data.whatsapp ? { whatsapp: data.whatsapp } : {}),
    },
    maps: {
      neshan: `https://neshan.org/maps/@${data.lat},${data.lng},16z`,
      balad: `https://balad.ir/#16/${data.lat}/${data.lng}`,
      googleMaps: `https://www.google.com/maps/search/?api=1&query=${data.lat},${data.lng}`,
    },
    updatedAt: data.updatedAt,
  };
}

/**
 * Sample Data B — curated local businesses across Tehran, Karaj, Isfahan & Shiraz
 * with precomputed Geohash indexes for instant server-side spatial search.
 */
export const SAMPLE_B_NEARBY_CARDS: SampleBNearbySeed[] = [
  makeSampleB('sample_b_shahrzad', 'shahrzad-restaurant', 'restaurant', 'arch', {
    fullName: 'رستوران سنتی شهرزاد',
    jobTitle: 'غذای اصیل ایرانی و کافه سنتی',
    companyName: 'مجموعه پذیرایی شهرزاد',
    bio: 'سرو غذاهای سنتی ایرانی، دمنوش‌های گیاهی و فضای دلنشین خانوادگی.',
    phone: '02188451290',
    address: 'تهران، خیابان کریم‌خان زند، نبش آبان، پلاک ۱۸',
    workingHours: '۱۱:۳۰ تا ۲۳:۳۰',
    lat: 35.7109,
    lng: 51.4185,
    instagram: 'shahrzad.restaurant',
    whatsapp: '09128845129',
    updatedAt: '2026-12-09T18:00:00.000Z',
  }),
  makeSampleB('sample_b_kafe_baran', 'kafe-baran', 'restaurant', 'neu-capsule', {
    fullName: 'کافه کتاب باران',
    jobTitle: 'قهوه تخصصی، کتاب و فضای مطالعه',
    companyName: 'کافه باران',
    bio: 'قهوه‌های دمی، کیک خانگی و میز کار آرام در قلب خیابان انقلاب.',
    phone: '02166412233',
    address: 'تهران، خیابان انقلاب، کوچه فروردین، پلاک ۱۲',
    workingHours: '۸:۳۰ تا ۲۲:۳۰',
    lat: 35.7018,
    lng: 51.3965,
    instagram: 'kafe.baran',
    telegram: 'kafebaran_ir',
    updatedAt: '2026-12-09T16:30:00.000Z',
  }),
  makeSampleB('sample_b_rezaei_law', 'amirhossein-rezaei-law', 'lawyer', 'formal', {
    fullName: 'امیرحسین رضایی',
    jobTitle: 'وکیل پایه یک دادگستری',
    companyName: 'دفتر وکالت عدل و میزان',
    bio: 'مشاوره حقوقی تخصصی دعاوی ملکی، قراردادها و ثبت شرکت‌ها با تعیین وقت قبلی.',
    phone: '02188701122',
    address: 'تهران، میدان آرژانتین، خیابان الوند، پلاک ۲۴',
    workingHours: '۹:۰۰ تا ۱۸:۰۰ (شنبه تا چهارشنبه)',
    lat: 35.7366,
    lng: 51.4167,
    whatsapp: '09128870112',
    updatedAt: '2026-12-09T14:20:00.000Z',
  }),
  makeSampleB('sample_b_dr_kazemi', 'dr-maryam-kazemi', 'clinic', 'neu-center', {
    fullName: 'دکتر مریم کاظمی',
    jobTitle: 'متخصص پوست، مو و زیبایی',
    companyName: 'کلینیک تخصصی مهرآوا',
    bio: 'لیزر، جوان‌سازی و مراقبت‌های تخصصی پوست با تجهیزات تاییدشده.',
    phone: '02122658910',
    address: 'تهران، خیابان شریعتی، بالاتر از میرداماد، پلاک ۱۱۰',
    workingHours: '۱۰:۰۰ تا ۲۰:۰۰',
    lat: 35.7641,
    lng: 51.4419,
    instagram: 'dr.kazemi.clinic',
    whatsapp: '09122265891',
    updatedAt: '2026-12-09T12:00:00.000Z',
  }),
  makeSampleB('sample_b_barber_rad', 'barber-rad', 'salon', 'neu-dark-stripe', {
    fullName: 'آرش راد',
    jobTitle: 'هیرکات تخصصی و استایلینگ آقایان',
    companyName: 'باربرشاپ راد',
    bio: 'اصلاح کلاسیک و مدرن، مراقبت مو و رزرو آنلاین نوبت.',
    phone: '09127778899',
    address: 'تهران، سعادت‌آباد، بلوار دریا، پلاک ۶۸',
    workingHours: '۱۰:۰۰ تا ۲۱:۳۰',
    lat: 35.7768,
    lng: 51.3712,
    instagram: 'barber.rad',
    whatsapp: '09127778899',
    updatedAt: '2026-12-08T19:00:00.000Z',
  }),
  makeSampleB('sample_b_sohrab', 'sohrab-farhadi', 'freelancer', 'tech', {
    fullName: 'سهراب فرهادی',
    jobTitle: 'طراح رابط کاربری و توسعه‌دهنده وب',
    companyName: 'استودیو فرهادی',
    bio: 'طراحی فروشگاه اینترنتی، وب‌اپلیکیشن واکنش‌گرا و مشاوره سئو.',
    phone: '09351122334',
    address: 'تهران، ستارخان، نزدیک توحید، ساختمان پارسا',
    workingHours: '۱۰:۰۰ تا ۱۹:۰۰',
    lat: 35.7049,
    lng: 51.3672,
    telegram: 'sohrab_dev',
    whatsapp: '09351122334',
    updatedAt: '2026-12-08T15:00:00.000Z',
  }),
  makeSampleB('sample_b_salamat_clinic', 'clinic-salamat', 'clinic', 'neu-rings', {
    fullName: 'دکتر سارا احمدی',
    jobTitle: 'دندانپزشک زیبایی و ترمیمی',
    companyName: 'مرکز دندانپزشکی لبخند',
    bio: 'ایمپلنت، لمینت سرامیکی و درمان بدون درد در محیطی استریل.',
    phone: '02144223311',
    address: 'تهران، فلکه دوم صادقیه، بلوار فردوس شرق، پلاک ۴۵',
    workingHours: '۹:۳۰ تا ۲۰:۳۰',
    lat: 35.7224,
    lng: 51.3358,
    instagram: 'labkhand.dental',
    whatsapp: '09124422331',
    updatedAt: '2026-12-08T11:30:00.000Z',
  }),
  makeSampleB('sample_b_sokhan_books', 'classic-tahriiri', 'shop', 'classic', {
    fullName: 'کتابفروشی و لوازم‌التحریر سخن',
    jobTitle: 'کتاب‌های ادبی، دانشگاهی و لوازم هنری',
    companyName: 'نشر سخن',
    bio: 'تازه‌های نشر، نوشت‌افزار فانتزی و بسته‌بندی هدیه.',
    phone: '02166401122',
    address: 'تهران، خیابان ولیعصر، چهارراه طالقانی، پلاک ۴۱۲',
    workingHours: '۹:۰۰ تا ۲۱:۰۰',
    lat: 35.7062,
    lng: 51.4068,
    instagram: 'sokhan.books',
    telegram: 'sokhan_pub',
    updatedAt: '2026-12-07T17:45:00.000Z',
  }),
  makeSampleB('sample_b_noor_gold', 'javaheri-noor', 'shop', 'tilt-gold', {
    fullName: 'جواهری نور',
    jobTitle: 'طراحی و ساخت جواهرات دست‌ساز',
    companyName: 'گالری طلا و جواهر نور',
    bio: 'ساخت سفارشی طلا و جواهر ۱۸ عیار با فاکتور رسمی و طراحی سه‌بعدی.',
    phone: '02122014455',
    address: 'تهران، خیابان فرشته، مجتمع سام سنتر، طبقه اول',
    workingHours: '۱۱:۰۰ تا ۲۱:۰۰',
    lat: 35.7924,
    lng: 51.4235,
    instagram: 'noor.jewelry',
    whatsapp: '09122201445',
    updatedAt: '2026-12-07T13:10:00.000Z',
  }),
  makeSampleB('sample_b_nan_ghahve', 'nan-o-ghahve', 'restaurant', 'flip-kraft', {
    fullName: 'نانوایی و کافه کرافت',
    jobTitle: 'نان خمیرترش و قهوه دمی',
    companyName: 'نان و قهوه ونک',
    bio: 'پخت روزانه نان‌های فرانسوی خمیرترش، کروسان و اسپرسو ۱۰۰٪ عربیکا.',
    phone: '02188991122',
    address: 'تهران، میدان ونک، خیابان ملاصدرا، پلاک ۳۴',
    workingHours: '۷:۳۰ تا ۲۲:۰۰',
    lat: 35.7568,
    lng: 51.4041,
    instagram: 'nan.o.ghahve',
    updatedAt: '2026-12-06T20:00:00.000Z',
  }),
  makeSampleB('sample_b_pixel_karaj', 'pixel-game-cafe', 'freelancer', 'gameboy', {
    fullName: 'PIXEL CAFE',
    jobTitle: 'کافه‌گیم و بازی‌های ریترو',
    companyName: 'پیکسل‌لند کرج',
    bio: 'کنسول‌های نسل نهم، بردگیم و تورنمنت‌های آخر هفته.',
    phone: '09365551122',
    address: 'کرج، عظیمیه، بلوار طالقانی شمالی، نبش نیک‌نژاد',
    workingHours: '۱۲:۰۰ تا ۲۴:۰۰',
    lat: 35.8396,
    lng: 51.0038,
    instagram: 'pixel.cafe.karaj',
    telegram: 'pixelcafe_ir',
    updatedAt: '2026-12-06T10:00:00.000Z',
  }),
  makeSampleB('sample_b_sabz_karaj', 'golkhoone-sabz', 'shop', 'isometric', {
    fullName: 'گلخانه و گیاهان آپارتمانی سبز',
    jobTitle: 'طراحی فضای سبز و فروش گیاه',
    companyName: 'باغچه سبز',
    bio: 'ارسال گیاهان آپارتمانی مقاوم به نور کم به‌همراه مشاوره نگهداری رایگان.',
    phone: '09126543210',
    address: 'کرج، مهرشهر، بلوار ارم، بین خیابان دوم و سوم',
    workingHours: '۹:۰۰ تا ۲۰:۰۰',
    lat: 35.8042,
    lng: 50.9085,
    instagram: 'baghche.sabz',
    whatsapp: '09126543210',
    updatedAt: '2026-12-05T16:00:00.000Z',
  }),
  makeSampleB('sample_b_niloofar_shiraz', 'niloofar-glass', 'salon', 'glass', {
    fullName: 'سالن زیبایی نیلوفر',
    jobTitle: 'رنگ، لایت، کراتین و میکاپ تخصصی',
    companyName: 'استودیو زیبایی نیلوفر',
    bio: 'ارائه خدمات تخصصی مو و پوست با متریال اورجینال و تعیین وقت قبلی.',
    phone: '09128765432',
    address: 'شیراز، معالی‌آباد، نبش کوچه ۵، ساختمان یاس',
    workingHours: '۹:۳۰ تا ۱۹:۰۰',
    lat: 29.6695,
    lng: 52.4735,
    instagram: 'niloofar.beauty.shiraz',
    whatsapp: '09128765432',
    updatedAt: '2026-12-05T11:00:00.000Z',
  }),
  makeSampleB('sample_b_parsa_isfahan', 'parsa-leather', 'shop', 'flip-luxury', {
    fullName: 'گالری چرم پارسا',
    jobTitle: 'محصولات چرم طبیعی دست‌دوز',
    companyName: 'فروشگاه پارسا',
    bio: 'کیف، کفش و کمربند چرم طبیعی گاوی با دوخت دستی و گارانتی چرم.',
    phone: '09123456789',
    address: 'اصفهان، خیابان چهارباغ بالا، مجتمع تجاری کوثر',
    workingHours: '۱۰:۰۰ تا ۲۱:۰۰',
    lat: 32.6335,
    lng: 51.6675,
    instagram: 'parsa.leather',
    whatsapp: '09123456789',
    updatedAt: '2026-12-04T15:00:00.000Z',
  }),
];

export function sampleBToBusinessCard(item: SampleBNearbySeed): BusinessCard {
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
    address: item.address,
    workingHours: item.workingHours,
    socials: item.socials,
    maps: item.maps,
    location: { lat: item.lat, lng: item.lng },
    geohash: item.geohash,
    nearbyVisible: true,
    appearance: { ...TEMPLATES[item.templateId].defaultAppearance },
    createdAt: item.updatedAt,
    updatedAt: item.updatedAt,
    isDemo: true,
  };
}
