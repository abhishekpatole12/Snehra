export type Language = 'en' | 'mr';

export interface CategoryItem {
  id: number;
  slug: string;
  nameEn: string;
  nameMr: string;
  descriptionEn: string;
  descriptionMr: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductVariant {
  label: string;
  size?: string;
  color?: string;
  priceDeltaInr?: number;
}

export interface PublicProduct {
  id: number;
  sku: string;
  slug: string;
  nameEn: string;
  nameMr: string;
  categoryId: number;
  categorySlug: string;
  categoryNameEn: string;
  categoryNameMr: string;
  subcategory: string;
  descriptionEn: string;
  descriptionMr: string;
  images: string[];
  videoUrl: string;
  specifications: ProductSpec[];
  materials: string;
  dimensions: string;
  weightGrams: string | null;
  purity: string;
  variants: ProductVariant[];
  color: string;
  size: string;
  basePriceInr: string | null;
  makingChargesInr: string | null;
  gemstoneChargesInr: string | null;
  additionalChargesInr: string | null;
  taxRatePercent: string | null;
  discountPercent: string | null;
  availability: string;
  branchAvailability: number[];
  isCustomizable: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  seoTitle: string;
  seoDescription: string;
}

export interface BranchItem {
  id: number;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface OfferItem {
  id: number;
  titleEn: string;
  titleMr: string;
  descriptionEn: string;
  descriptionMr: string;
  discountLabel: string;
  code: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export interface MetalRateItem {
  metal: string;
  ratePerGramInr: string;
  sourceName: string;
  sourceType: string;
  publishedAtIst: string;
  expiresAt: string;
  note: string;
}

export interface PricingRuleItem {
  purity: string;
  defaultMakingChargePerGramInr: string;
  defaultGstPercent: string;
  formulaNote: string;
}

export interface StorefrontBootstrap {
  categories: CategoryItem[];
  content: Record<string, { en: string; mr: string; metadata?: Record<string, unknown> }>;
  branches: BranchItem[];
  offers: OfferItem[];
  metalRates: {
    status: 'available' | 'unavailable';
    rates: MetalRateItem[];
    pricingRules: PricingRuleItem[];
  };
}

export interface LegalPageSummary {
  slug: string;
  titleEn: string;
  titleMr: string;
  requiresReview: boolean;
  updatedAt: string;
}

export interface LegalPageDetail extends LegalPageSummary {
  bodyEn: string;
  bodyMr: string;
  version: number;
}

export const HERO_IMAGE = '/src/assets/images/snehra_hero_gold_1798650516466.jpg';
export const BRIDAL_IMAGE = '/src/assets/images/snehra_showcase_bridal_1798650516180.jpg';
export const BANGLES_IMAGE = '/src/assets/images/snehra_bangles_collection_1798650517986.jpg';
export const EARRINGS_IMAGE = '/src/assets/images/snehra_earrings_jhumka_1798650518131.jpg';
export const RINGS_IMAGE = '/src/assets/images/snehra_rings_minimal_1798650518470.jpg';
export const ATELIER_IMAGE = '/src/assets/images/snehra_atelier_craft_1798650519043.jpg';
