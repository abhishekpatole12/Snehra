import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { and, asc, desc, eq, gt, ilike, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  branches,
  categories,
  cookieConsents,
  enquiries,
  legalPages,
  metalRates,
  offers,
  pricingRules,
  products,
  siteContent,
} from '../db/schema.ts';
import {
  appointmentInputSchema,
  enquiryInputSchema,
  generateRef,
} from './validation.ts';
import { logAudit } from './audit.ts';
import { z } from 'zod';

const router = express.Router();

const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' },
});

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'references');

function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function isAllowedImageBuffer(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const refUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, or WebP images are permitted.'));
    }
  },
});

// Strip confidential stock quantities & internal metadata from public responses
function toPublicProduct(row: typeof products.$inferSelect, categorySlug?: string, categoryNameEn?: string, categoryNameMr?: string) {
  return {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    nameEn: row.nameEn,
    nameMr: row.nameMr,
    categoryId: row.categoryId,
    categorySlug: categorySlug ?? '',
    categoryNameEn: categoryNameEn ?? '',
    categoryNameMr: categoryNameMr ?? '',
    subcategory: row.subcategory,
    descriptionEn: row.descriptionEn,
    descriptionMr: row.descriptionMr,
    images: row.images,
    videoUrl: row.videoUrl,
    specifications: row.specifications,
    materials: row.materials,
    dimensions: row.dimensions,
    weightGrams: row.weightGrams,
    purity: row.purity,
    variants: row.variants,
    color: row.color,
    size: row.size,
    basePriceInr: row.basePriceInr,
    makingChargesInr: row.makingChargesInr,
    gemstoneChargesInr: row.gemstoneChargesInr,
    additionalChargesInr: row.additionalChargesInr,
    taxRatePercent: row.taxRatePercent,
    discountPercent: row.discountPercent,
    availability: row.stockQuantity > 0 ? 'Available for Viewing' : 'Made to Order',
    branchAvailability: row.branchAvailability,
    isCustomizable: row.isCustomizable,
    isFeatured: row.isFeatured,
    isNewArrival: row.isNewArrival,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
  };
}

// Bootstrap payload for storefront (site content, categories, branches, offers, metal rates)
router.get('/bootstrap', async (_req, res) => {
  try {
    const [cats, contentRows, branchRows, offerRows, rateRows, rulesRows] = await Promise.all([
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder)),
      db.select().from(siteContent).where(eq(siteContent.status, 'PUBLISHED')),
      db.select().from(branches).where(eq(branches.isActive, true)).orderBy(desc(branches.isPrimary)),
      db.select().from(offers).where(eq(offers.isActive, true)).orderBy(desc(offers.createdAt)),
      db
        .select()
        .from(metalRates)
        .where(and(eq(metalRates.isActive, true), gt(metalRates.expiresAt, new Date())))
        .orderBy(desc(metalRates.createdAt)),
      db.select().from(pricingRules),
    ]);

    const contentMap: Record<string, { en: string; mr: string; metadata: Record<string, unknown> }> = {};
    for (const row of contentRows) {
      contentMap[row.key] = { en: row.valueEn, mr: row.valueMr, metadata: row.metadata ?? {} };
    }

    // Deduplicate latest active rate per metal
    const latestRates: Record<string, typeof metalRates.$inferSelect> = {};
    for (const r of rateRows) {
      if (!latestRates[r.metal]) latestRates[r.metal] = r;
    }

    res.json({
      categories: cats,
      content: contentMap,
      branches: branchRows,
      offers: offerRows,
      metalRates: {
        status: Object.keys(latestRates).length > 0 ? 'available' : 'unavailable',
        rates: Object.values(latestRates).map((r) => ({
          metal: r.metal,
          ratePerGramInr: r.ratePerGramInr,
          sourceName: r.sourceName,
          sourceType: r.sourceType,
          publishedAtIst: r.publishedAtIst,
          expiresAt: r.expiresAt,
          note: r.note,
        })),
        pricingRules: rulesRows.map((p) => ({
          purity: p.purity,
          defaultMakingChargePerGramInr: p.defaultMakingChargePerGramInr,
          defaultGstPercent: p.defaultGstPercent,
          formulaNote: p.formulaNote,
        })),
      },
    });
  } catch (error) {
    console.error('Bootstrap query failed:', error);
    res.status(500).json({ error: 'Unable to load storefront data.' });
  }
});

// Public catalogue query with search, category, featured, newArrival, purity filters
router.get('/products', async (req, res) => {
  try {
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const featured = req.query.featured === 'true';
    const newArrivals = req.query.new === 'true';
    const purity = typeof req.query.purity === 'string' ? req.query.purity.trim() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 48, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const conditions = [
      eq(products.status, 'PUBLISHED'),
      eq(products.approvalStatus, 'APPROVED'),
    ];
    if (featured) conditions.push(eq(products.isFeatured, true));
    if (newArrivals) conditions.push(eq(products.isNewArrival, true));
    if (purity && purity !== 'ALL') conditions.push(eq(products.purity, purity));
    if (categorySlug && categorySlug !== 'all') {
      conditions.push(eq(categories.slug, categorySlug));
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(products.nameEn, pattern),
          ilike(products.nameMr, pattern),
          ilike(products.descriptionEn, pattern),
          ilike(products.sku, pattern),
          ilike(products.subcategory, pattern),
          ilike(products.materials, pattern)
        )!
      );
    }

    const rows = await db
      .select({
        product: products,
        categorySlug: categories.slug,
        categoryNameEn: categories.nameEn,
        categoryNameMr: categories.nameMr,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(products.isFeatured), desc(products.createdAt))
      .limit(limit)
      .offset(offset);

    res.json({
      products: rows.map((r) =>
        toPublicProduct(r.product, r.categorySlug, r.categoryNameEn, r.categoryNameMr)
      ),
    });
  } catch (error) {
    console.error('Products list query failed:', error);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

// Single product detail + related items
router.get('/products/:slug', async (req, res) => {
  try {
    const slug = req.params.slug.trim();
    const rows = await db
      .select({
        product: products,
        categorySlug: categories.slug,
        categoryNameEn: categories.nameEn,
        categoryNameMr: categories.nameMr,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          eq(products.slug, slug),
          eq(products.status, 'PUBLISHED'),
          eq(products.approvalStatus, 'APPROVED')
        )
      )
      .limit(1);

    if (!rows[0]) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const current = rows[0];
    const relatedRows = await db
      .select({
        product: products,
        categorySlug: categories.slug,
        categoryNameEn: categories.nameEn,
        categoryNameMr: categories.nameMr,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          eq(products.status, 'PUBLISHED'),
          eq(products.approvalStatus, 'APPROVED'),
          eq(products.categoryId, current.product.categoryId)
        )
      )
      .limit(5);

    res.json({
      product: toPublicProduct(
        current.product,
        current.categorySlug,
        current.categoryNameEn,
        current.categoryNameMr
      ),
      related: relatedRows
        .filter((r) => r.product.id !== current.product.id)
        .slice(0, 4)
        .map((r) => toPublicProduct(r.product, r.categorySlug, r.categoryNameEn, r.categoryNameMr)),
    });
  } catch (error) {
    console.error('Product detail query failed:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

// Legal policy pages
router.get('/legal', async (_req, res) => {
  try {
    const pages = await db
      .select({
        slug: legalPages.slug,
        titleEn: legalPages.titleEn,
        titleMr: legalPages.titleMr,
        requiresReview: legalPages.requiresReview,
        updatedAt: legalPages.updatedAt,
      })
      .from(legalPages)
      .where(eq(legalPages.status, 'PUBLISHED'))
      .orderBy(asc(legalPages.id));
    res.json({ pages });
  } catch (error) {
    console.error('Legal list error:', error);
    res.status(500).json({ error: 'Unable to load legal policies.' });
  }
});

router.get('/legal/:slug', async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(legalPages)
      .where(and(eq(legalPages.slug, req.params.slug), eq(legalPages.status, 'PUBLISHED')))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Policy page not found.' });
      return;
    }
    res.json({ page: rows[0] });
  } catch (error) {
    console.error('Legal page error:', error);
    res.status(500).json({ error: 'Unable to load legal policy.' });
  }
});

// Upload customer reference image for bespoke enquiry (validated magic bytes + confined path)
router.post('/upload-reference', publicWriteLimiter, refUpload.single('file'), (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select an image file.' });
      return;
    }
    if (!isAllowedImageBuffer(file.buffer, file.mimetype)) {
      res.status(400).json({ error: 'Invalid or corrupted image file.' });
      return;
    }
    ensureUploadDir();
    const ext = file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
    const filename = `ref-${crypto.randomUUID()}${ext}`;
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    fs.writeFileSync(resolved, file.buffer);
    res.status(201).json({ url: `/uploads/references/${filename}` });
  } catch (error) {
    console.error('Reference upload error:', error);
    res.status(400).json({ error: 'Could not upload reference image.' });
  }
});

// Submit customer enquiry / customisation request
router.post('/enquiries', publicWriteLimiter, async (req, res) => {
  try {
    const parsed = enquiryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your enquiry details.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    const data = parsed.data;
    if (!data.customerPhone && !data.customerEmail) {
      res.status(400).json({ error: 'Please provide either a phone number or email address.' });
      return;
    }

    const referenceNumber = generateRef('SNR-ENQ');
    const [created] = await db
      .insert(enquiries)
      .values({
        referenceNumber,
        type: data.type,
        productId: data.productId ?? null,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail,
        preferredDesign: data.preferredDesign,
        material: data.material,
        color: data.color,
        size: data.size,
        budgetInr: data.budgetInr,
        quantity: data.quantity,
        instructions: data.instructions,
        referenceImageUrl: data.referenceImageUrl,
        preferredDeliveryDate: data.preferredDeliveryDate,
        preferredBranchId: data.preferredBranchId ?? null,
        preferredContactMethod: data.preferredContactMethod,
        wantsAppointment: data.wantsAppointment,
        status: 'NEW',
      })
      .returning({ referenceNumber: enquiries.referenceNumber, id: enquiries.id });

    await logAudit({
      actorEmail: 'public-customer',
      actorRole: 'PUBLIC',
      action: 'ENQUIRY_SUBMITTED',
      entityType: 'enquiry',
      entityId: created.id,
      summary: `New ${data.type} enquiry ${created.referenceNumber} submitted`,
    });

    res.status(201).json({ referenceNumber: created.referenceNumber });
  } catch (error) {
    console.error('Enquiry creation failed:', error);
    res.status(500).json({ error: 'Unable to submit your enquiry right now.' });
  }
});

// Submit showroom / private consultation appointment
router.post('/appointments', publicWriteLimiter, async (req, res) => {
  try {
    const parsed = appointmentInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your appointment details.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    const data = parsed.data;
    if (!data.customerPhone && !data.customerEmail) {
      res.status(400).json({ error: 'Please provide either a phone number or email address.' });
      return;
    }

    const referenceNumber = generateRef('SNR-APT');
    const [created] = await db
      .insert(appointments)
      .values({
        referenceNumber,
        branchId: data.branchId ?? null,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        purpose: data.purpose,
        notes: data.notes,
        status: 'NEW',
      })
      .returning({ referenceNumber: appointments.referenceNumber, id: appointments.id });

    await logAudit({
      actorEmail: 'public-customer',
      actorRole: 'PUBLIC',
      action: 'APPOINTMENT_REQUESTED',
      entityType: 'appointment',
      entityId: created.id,
      summary: `Appointment ${created.referenceNumber} requested for ${data.preferredDate}`,
    });

    res.status(201).json({ referenceNumber: created.referenceNumber });
  } catch (error) {
    console.error('Appointment creation failed:', error);
    res.status(500).json({ error: 'Unable to request appointment right now.' });
  }
});

// Persist DPDP cookie consent preference
const consentSchema = z.object({
  sessionId: z.string().trim().min(8).max(120),
  analytics: z.boolean(),
  embeds: z.boolean(),
});

router.post('/consent', async (req, res) => {
  try {
    const parsed = consentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid consent payload.' });
      return;
    }
    await db
      .insert(cookieConsents)
      .values({
        sessionId: parsed.data.sessionId,
        necessary: true,
        analytics: parsed.data.analytics,
        embeds: parsed.data.embeds,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: cookieConsents.sessionId,
        set: {
          analytics: parsed.data.analytics,
          embeds: parsed.data.embeds,
          updatedAt: new Date(),
        },
      });
    res.json({ ok: true });
  } catch (error) {
    console.error('Consent record error:', error);
    res.status(500).json({ error: 'Could not save consent preference.' });
  }
});

// Public metal rates check (returns unavailable state honestly if no valid rate exists)
router.get('/metal-rates', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(metalRates)
      .where(and(eq(metalRates.isActive, true), gt(metalRates.expiresAt, new Date())))
      .orderBy(desc(metalRates.createdAt));

    const latestByMetal: Record<string, typeof metalRates.$inferSelect> = {};
    for (const r of rows) {
      if (!latestByMetal[r.metal]) latestByMetal[r.metal] = r;
    }
    const list = Object.values(latestByMetal);
    res.json({
      status: list.length > 0 ? 'available' : 'unavailable',
      message:
        list.length > 0
          ? 'Verified reference rates loaded. Final retail prices depend on exact weight, making charges, and applicable GST.'
          : 'Live benchmark feed is not configured yet. Please request a formal quotation for verified daily rates.',
      rates: list.map((r) => ({
        metal: r.metal,
        ratePerGramInr: r.ratePerGramInr,
        sourceName: r.sourceName,
        sourceType: r.sourceType,
        publishedAtIst: r.publishedAtIst,
        expiresAt: r.expiresAt,
        note: r.note,
      })),
    });
  } catch (error) {
    console.error('Metal rates error:', error);
    res.status(500).json({ error: 'Unable to fetch metal rates.' });
  }
});

// Public status lookup verified by matching phone or email so nobody can enumerate customer enquiries
const trackSchema = z.object({
  referenceNumber: z.string().trim().min(6).max(40),
  contact: z.string().trim().min(4).max(160),
});

router.post('/track', publicWriteLimiter, async (req, res) => {
  try {
    const parsed = trackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid reference number and matching phone or email.' });
      return;
    }
    const ref = parsed.data.referenceNumber.toUpperCase();
    const contactInput = parsed.data.contact.trim().toLowerCase();
    const digitsInput = contactInput.replace(/[^0-9]/g, '');

    const matchesContact = (phone: string, email: string): boolean => {
      if (email && email.trim().toLowerCase() === contactInput) return true;
      const storedDigits = (phone ?? '').replace(/[^0-9]/g, '');
      if (digitsInput.length >= 6 && storedDigits.length >= 6) {
        return storedDigits.endsWith(digitsInput.slice(-8)) || digitsInput.endsWith(storedDigits.slice(-8));
      }
      return false;
    };

    if (ref.startsWith('SNR-APT-')) {
      const [apt] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.referenceNumber, ref))
        .limit(1);
      if (!apt || !matchesContact(apt.customerPhone, apt.customerEmail)) {
        res.status(404).json({ error: 'No matching appointment found for that reference and contact.' });
        return;
      }
      res.json({
        kind: 'APPOINTMENT',
        referenceNumber: apt.referenceNumber,
        status: apt.status,
        purpose: apt.purpose,
        preferredDate: apt.preferredDate,
        preferredTime: apt.preferredTime,
        createdAt: apt.createdAt,
        updatedAt: apt.updatedAt,
      });
      return;
    }

    const [enq] = await db
      .select()
      .from(enquiries)
      .where(eq(enquiries.referenceNumber, ref))
      .limit(1);
    if (!enq || !matchesContact(enq.customerPhone, enq.customerEmail)) {
      res.status(404).json({ error: 'No matching enquiry found for that reference and contact.' });
      return;
    }
    res.json({
      kind: 'ENQUIRY',
      referenceNumber: enq.referenceNumber,
      type: enq.type,
      status: enq.status,
      preferredDesign: enq.preferredDesign,
      material: enq.material,
      preferredDeliveryDate: enq.preferredDeliveryDate,
      createdAt: enq.createdAt,
      updatedAt: enq.updatedAt,
    });
  } catch (error) {
    console.error('Track lookup error:', error);
    res.status(500).json({ error: 'Unable to check status right now.' });
  }
});

export default router;
