export type GuildType =
  | 'personal'
  | 'restaurant'
  | 'clinic'
  | 'shop'
  | 'salon'
  | 'lawyer'
  | 'freelancer'
  | 'realestate'
  | 'auto'
  | 'bakery'
  | 'pharmacy'
  | 'gold'
  | 'construction'
  | 'academy'
  | 'fitness'
  | 'electronics'
  | 'photography'
  | 'travel'
  | 'other';

export type TemplateCategory =
  | 'all'
  | 'glass'
  | 'neumorphic'
  | 'colorful'
  | '3d'
  | 'flip'
  | 'pixel'
  | 'classic';

export type TemplateId =
  | 'glass'
  | 'neu-center'
  | 'neu-dark-stripe'
  | 'neu-capsule'
  | 'neu-banner'
  | 'neu-horizontal'
  | 'neu-rings'
  | 'neu-night'
  | 'tilt-gold'
  | 'tech'
  | 'flip-luxury'
  | 'flip-sun-night'
  | 'flip-memphis'
  | 'flip-kraft'
  | 'flip-neon-cyan'
  | 'flip-vertical'
  | 'flip-cyberpunk'
  | 'flip-matrix'
  | 'holo'
  | 'gameboy'
  | 'trading-card'
  | 'classic'
  | 'formal'
  | 'youth'
  | 'girl'
  | 'strip'
  | 'isometric'
  | 'arch';

export type CardFontId =
  | 'vazirmatn'
  | 'naskh'
  | 'lalezar'
  | 'mono'
  | 'plex'
  | 'kufi'
  | 'amiri'
  | 'markazi'
  | 'readex'
  | 'changa'
  | 'gulzar';

export type CardRadiusId = 'none' | 'sm' | 'md' | 'lg' | 'xl';

export interface SocialLinks {
  instagram?: string;
  telegram?: string;
  whatsapp?: string;
  eitaa?: string;
  rubika?: string;
  bale?: string;
  linkedin?: string;
}

export interface MapLinks {
  neshan?: string;
  balad?: string;
  googleMaps?: string;
}

export interface CardLocation {
  lat: number;
  lng: number;
}

export interface CardAppearance {
  accentColor: string;
  surfaceColor?: string;
  textColor?: string;
  font: CardFontId;
  radius: CardRadiusId;
}

export type QrDotType = 'square' | 'rounded' | 'dots';
export type QrCornerSquareType = 'square' | 'extra-rounded' | 'dot';
export type QrCornerDotType = 'square' | 'dot';
export type QrColorMode = 'solid' | 'gradient';

export interface QrConfig {
  includeLogo: boolean;
  logoSize: number;
  logoMargin: number;
  dotType: QrDotType;
  cornerSquareType: QrCornerSquareType;
  cornerDotType: QrCornerDotType;
  colorMode: QrColorMode;
  fgColor: string;
  fgGradientEnd: string;
  bgColor: string;
  gradientRotation: number;
}

export type PrintFormatId = 'business-card' | 'stand-a6' | 'sticker-square';

export interface BusinessCard {
  id: string;
  ownerId?: string;
  slug: string;
  guild: GuildType;
  templateId: TemplateId;

  // Step 2: Core Info
  fullName: string;
  jobTitle: string;
  companyName: string;
  bio?: string;
  phone: string;
  email?: string;
  website?: string;
  address?: string;
  bankCardNumber?: string;
  workingHours?: string;

  // Step 3: Media, Socials & Maps
  logoDataUrl?: string;
  avatarDataUrl?: string;
  socials: SocialLinks;
  maps: MapLinks;
  location?: CardLocation;
  floatingLocation?: boolean;
  locationUpdatedAt?: string;
  geohash?: string;
  nearbyVisible?: boolean;
  mapQuery?: string;

  // Step 4: Appearance, QR & Metadata
  appearance: CardAppearance;
  qr?: QrConfig;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export type PlanId = 'free' | 'pro' | 'enterprise';

export interface UserProfile {
  uid: string;
  displayName?: string;
  email?: string;
  phoneNumber?: string;
  plan: PlanId;
  planExpiresAt?: string;
  isAdmin?: boolean;
  isPendingAdminVerification?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRecord {
  uid: string;
  email?: string;
  displayName?: string;
  grantedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type CardStatMetric =
  | 'totalViews'
  | 'totalCalls'
  | 'totalSms'
  | 'totalShares'
  | 'totalVCardDownloads'
  | 'totalMapClicks';

export interface CardStats {
  cardId: string;
  ownerId: string;
  totalViews: number;
  totalCalls: number;
  totalSms: number;
  totalShares: number;
  totalVCardDownloads: number;
  totalMapClicks: number;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  userId: string;
  planId: PlanId;
  amountToman: number;
  gateway: string;
  authority?: string;
  refId?: string;
  status: 'pending' | 'verified' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export type NearbySortId = 'distance' | 'newest' | 'name';

export type NearbyReportReason =
  | 'wrong_location'
  | 'closed_business'
  | 'wrong_contact'
  | 'spam';

export interface NearbyReportRecord {
  id: string;
  cardId: string;
  reporterId: string;
  reason: NearbyReportReason;
  createdAt: string;
}

export interface NearbyCardItem {
  id: string;
  slug: string;
  guild: GuildType;
  templateId: TemplateId;
  fullName: string;
  jobTitle: string;
  companyName: string;
  bio?: string;
  phone: string;
  website?: string;
  address?: string;
  workingHours?: string;
  logoDataUrl?: string;
  avatarDataUrl?: string;
  socials: SocialLinks;
  maps: MapLinks;
  location: CardLocation;
  floatingLocation?: boolean;
  locationUpdatedAt?: string;
  geohash: string;
  distanceKm: number;
  distanceLabelFa: string;
  updatedAt: string;
  source: 'firestore' | 'sample-b';
}

export interface NearbySearchResponse {
  items: NearbyCardItem[];
  meta: {
    engine: 'firestore-geohash';
    geohashPrefixes: string[];
    radiusKm: number;
    totalScanned: number;
    returnedCount: number;
    hasNeshanKey: boolean;
  };
}

export interface TemplateCssVariables {
  '--bg': string;
  '--fg': string;
  '--ac': string;
  '--r': string;
  '--card-font'?: string;
  '--nd'?: string;
  '--nl'?: string;
}

export interface TemplateConfig {
  id: TemplateId;
  nameFa: string;
  subtitleFa: string;
  category: Exclude<TemplateCategory, 'all'>;
  layoutClass: string;
  isFlip?: boolean;
  isTilt?: boolean;
  usesGlassButtons?: boolean;
  isPixelatedPhoto?: boolean;
  isDarkSurface: boolean;
  supportsInteractiveHint?: string;
  defaultAppearance: CardAppearance;
  defaultVars: TemplateCssVariables;
}

export interface GuildPreset {
  id: GuildType;
  nameFa: string;
  shortDescFa: string;
  recommendedTemplate: TemplateId;
  sampleData: {
    fullName: string;
    jobTitle: string;
    companyName: string;
    bio: string;
    phone: string;
    email: string;
    website: string;
    address: string;
    workingHours: string;
    bankCardNumber?: string;
  };
}

export interface CardRepository {
  listCards(): Promise<BusinessCard[]>;
  getCardBySlug(slug: string): Promise<BusinessCard | null>;
  getCardById(id: string): Promise<BusinessCard | null>;
  saveCard(card: BusinessCard): Promise<BusinessCard>;
  deleteCard(id: string): Promise<void>;
  isSlugAvailable(slug: string, excludeCardId?: string): Promise<boolean>;
  syncLocalCardsToCloud?: () => Promise<number>;
}
