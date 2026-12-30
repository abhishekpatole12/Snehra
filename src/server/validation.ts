import { z } from 'zod';

export const safeUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/')) return !val.startsWith('//');
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must be a relative path or http(s) URL.' }
  );

export const productInputSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  nameEn: z.string().trim().min(2).max(160),
  nameMr: z.string().trim().max(160).optional().default(''),
  categoryId: z.coerce.number().int().positive(),
  subcategory: z.string().trim().max(100).optional().default(''),
  descriptionEn: z.string().trim().max(4000).optional().default(''),
  descriptionMr: z.string().trim().max(4000).optional().default(''),
  images: z.array(safeUrlSchema).max(12).optional().default([]),
  videoUrl: safeUrlSchema.optional().default(''),
  specifications: z
    .array(z.object({ label: z.string().trim().max(80), value: z.string().trim().max(240) }))
    .max(30)
    .optional()
    .default([]),
  materials: z.string().trim().max(240).optional().default(''),
  dimensions: z.string().trim().max(240).optional().default(''),
  weightGrams: z.union([z.string(), z.number(), z.null()]).optional(),
  purity: z.string().trim().max(30).optional().default('22K'),
  variants: z
    .array(
      z.object({
        label: z.string().trim().max(80),
        size: z.string().trim().max(40).optional(),
        color: z.string().trim().max(40).optional(),
        priceDeltaInr: z.number().optional(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  color: z.string().trim().max(60).optional().default('Yellow Gold'),
  size: z.string().trim().max(60).optional().default('Standard'),
  basePriceInr: z.union([z.string(), z.number(), z.null()]).optional(),
  makingChargesInr: z.union([z.string(), z.number(), z.null()]).optional(),
  gemstoneChargesInr: z.union([z.string(), z.number(), z.null()]).optional(),
  additionalChargesInr: z.union([z.string(), z.number(), z.null()]).optional(),
  taxRatePercent: z.union([z.string(), z.number()]).optional(),
  discountPercent: z.union([z.string(), z.number()]).optional(),
  stockQuantity: z.coerce.number().int().min(0).max(100000).optional().default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000).optional().default(2),
  branchAvailability: z.array(z.coerce.number().int().positive()).optional().default([]),
  isCustomizable: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  status: z.enum(['PUBLISHED', 'DRAFT', 'ARCHIVED']).optional(),
  seoTitle: z.string().trim().max(120).optional().default(''),
  seoDescription: z.string().trim().max(260).optional().default(''),
});

export const enquiryInputSchema = z.object({
  type: z.enum(['CUSTOMISATION', 'PRODUCT', 'CONTACT']).default('CUSTOMISATION'),
  productId: z.coerce.number().int().positive().nullable().optional(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(40).optional().default(''),
  customerEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
  preferredDesign: z.string().trim().max(240).optional().default(''),
  material: z.string().trim().max(120).optional().default(''),
  color: z.string().trim().max(80).optional().default(''),
  size: z.string().trim().max(80).optional().default(''),
  budgetInr: z.string().trim().max(80).optional().default(''),
  quantity: z.coerce.number().int().min(1).max(100).optional().default(1),
  instructions: z.string().trim().max(2500).optional().default(''),
  referenceImageUrl: safeUrlSchema.optional().default(''),
  preferredDeliveryDate: z.string().trim().max(40).optional().default(''),
  preferredBranchId: z.coerce.number().int().positive().nullable().optional(),
  preferredContactMethod: z.enum(['Phone', 'WhatsApp', 'Email', 'In-Store']).optional().default('Phone'),
  wantsAppointment: z.boolean().optional().default(false),
});

export const appointmentInputSchema = z.object({
  branchId: z.coerce.number().int().positive().nullable().optional(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(40).optional().default(''),
  customerEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
  preferredDate: z.string().trim().min(4).max(30),
  preferredTime: z.string().trim().min(2).max(30),
  purpose: z.string().trim().min(2).max(160).default('Private Consultation'),
  notes: z.string().trim().max(1500).optional().default(''),
});

export const metalRateOverrideSchema = z.object({
  metal: z.enum(['GOLD_24K', 'GOLD_22K', 'GOLD_18K', 'SILVER_999']),
  ratePerGramInr: z.coerce.number().positive().max(1000000),
  sourceName: z.string().trim().min(2).max(160),
  publishedAtIst: z.string().trim().min(4).max(80),
  validHours: z.coerce.number().min(1).max(168).default(24),
  note: z.string().trim().max(500).optional().default(''),
});

export const ENQUIRY_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'QUOTATION_PREPARED',
  'CUSTOMER_CONFIRMATION',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function generateRef(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function parseNullableNumeric(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return num.toFixed(2);
}

export function sanitizeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
  return str;
}
