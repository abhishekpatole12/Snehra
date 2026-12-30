import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, lte, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  appointments,
  auditLogs,
  backupSnapshots,
  branches,
  bulkImportJobs,
  categories,
  enquiries,
  legalPages,
  mediaAssets,
  metalRates,
  offers,
  pricingRules,
  productRevisions,
  products,
  securitySettings,
  siteContent,
  siteContentRevisions,
  users,
} from '../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { logAudit } from './audit.ts';
import {
  ENQUIRY_STATUSES,
  metalRateOverrideSchema,
  parseNullableNumeric,
  productInputSchema,
  sanitizeCsvCell,
  toSlug,
} from './validation.ts';

const router = express.Router();

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
});

const MEDIA_DIR = path.resolve(process.cwd(), 'uploads', 'media');
function ensureMediaDir(): void {
  if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

function isValidImageBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === '.webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

const sheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Protect EVERY route under /api/admin with Firebase ID token verification + DB RBAC check
router.use(adminLimiter, requireAuth);

// Current authenticated profile
router.get('/me', (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

// Dashboard Overview with real PostgreSQL counts
router.get('/overview', async (req: AuthRequest, res) => {
  try {
    const role = req.dbUser!.role;
    const isEmployee = role === 'EMPLOYEE';

    const [
      totalProductsRes,
      publishedRes,
      pendingApprovalsRes,
      lowStockRes,
      archivedRes,
      enquiriesCountRes,
      appointmentsCountRes,
      recentAuditRes,
      recentEnquiriesRes,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(products).where(ne(products.status, 'ARCHIVED')),
      db.select({ count: sql<number>`count(*)::int` }).from(products).where(and(eq(products.status, 'PUBLISHED'), eq(products.approvalStatus, 'APPROVED'))),
      db.select({ count: sql<number>`count(*)::int` }).from(products).where(eq(products.approvalStatus, 'PENDING')),
      db.select({ count: sql<number>`count(*)::int` }).from(products).where(and(ne(products.status, 'ARCHIVED'), lte(products.stockQuantity, products.lowStockThreshold))),
      db.select({ count: sql<number>`count(*)::int` }).from(products).where(eq(products.status, 'ARCHIVED')),
      isEmployee
        ? db.select({ count: sql<number>`count(*)::int` }).from(enquiries).where(eq(enquiries.assignedToId, req.dbUser!.id))
        : db.select({ count: sql<number>`count(*)::int` }).from(enquiries),
      db.select({ count: sql<number>`count(*)::int` }).from(appointments).where(eq(appointments.status, 'NEW')),
      role === 'SUPER_ADMIN'
        ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8)
        : Promise.resolve([]),
      isEmployee
        ? db.select().from(enquiries).where(eq(enquiries.assignedToId, req.dbUser!.id)).orderBy(desc(enquiries.createdAt)).limit(5)
        : db.select().from(enquiries).orderBy(desc(enquiries.createdAt)).limit(5),
    ]);

    res.json({
      stats: {
        totalProducts: totalProductsRes[0]?.count ?? 0,
        publishedProducts: publishedRes[0]?.count ?? 0,
        pendingApprovals: pendingApprovalsRes[0]?.count ?? 0,
        lowStockCount: lowStockRes[0]?.count ?? 0,
        archivedCount: archivedRes[0]?.count ?? 0,
        totalEnquiries: enquiriesCountRes[0]?.count ?? 0,
        pendingAppointments: appointmentsCountRes[0]?.count ?? 0,
      },
      recentAudit: recentAuditRes,
      recentEnquiries: recentEnquiriesRes,
    });
  } catch (error) {
    console.error('Overview error:', error);
    res.status(500).json({ error: 'Unable to load dashboard overview.' });
  }
});

// ================= PRODUCTS & APPROVAL WORKFLOW =================

router.get('/products', async (req: AuthRequest, res) => {
  try {
    const includeArchived = req.query.archived === 'true';
    const onlyPending = req.query.pending === 'true';
    const rows = await db
      .select({
        product: products,
        categoryName: categories.nameEn,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        includeArchived
          ? eq(products.status, 'ARCHIVED')
          : onlyPending
            ? eq(products.approvalStatus, 'PENDING')
            : ne(products.status, 'ARCHIVED')
      )
      .orderBy(desc(products.updatedAt));

    res.json({
      products: rows.map((r) => ({ ...r.product, categoryName: r.categoryName ?? 'Uncategorised' })),
    });
  } catch (error) {
    console.error('Admin products list error:', error);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

router.get('/products/:id/revisions', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const rows = await db
      .select({
        revision: productRevisions,
        changedByEmail: users.email,
      })
      .from(productRevisions)
      .leftJoin(users, eq(productRevisions.changedById, users.id))
      .where(eq(productRevisions.productId, id))
      .orderBy(desc(productRevisions.createdAt));

    res.json({
      revisions: rows.map((r) => ({
        ...r.revision,
        changedByEmail: r.changedByEmail ?? 'unknown',
      })),
    });
  } catch (error) {
    console.error('Revisions error:', error);
    res.status(500).json({ error: 'Unable to load product history.' });
  }
});

router.post('/products', async (req: AuthRequest, res) => {
  try {
    const parsed = productInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed.', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const d = parsed.data;
    const isEmployee = req.dbUser!.role === 'EMPLOYEE';
    const baseSlug = toSlug(d.nameEn) || toSlug(d.sku);
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const [created] = await db
      .insert(products)
      .values({
        sku: d.sku.toUpperCase(),
        slug,
        nameEn: d.nameEn,
        nameMr: d.nameMr,
        categoryId: d.categoryId,
        subcategory: d.subcategory,
        descriptionEn: d.descriptionEn,
        descriptionMr: d.descriptionMr,
        images: d.images,
        videoUrl: d.videoUrl,
        specifications: d.specifications,
        materials: d.materials,
        dimensions: d.dimensions,
        weightGrams: parseNullableNumeric(d.weightGrams),
        purity: d.purity,
        variants: d.variants,
        color: d.color,
        size: d.size,
        basePriceInr: isEmployee ? null : parseNullableNumeric(d.basePriceInr),
        makingChargesInr: isEmployee ? null : parseNullableNumeric(d.makingChargesInr),
        gemstoneChargesInr: isEmployee ? null : parseNullableNumeric(d.gemstoneChargesInr),
        additionalChargesInr: isEmployee ? null : parseNullableNumeric(d.additionalChargesInr),
        taxRatePercent: parseNullableNumeric(d.taxRatePercent) ?? '3.00',
        discountPercent: isEmployee ? '0.00' : (parseNullableNumeric(d.discountPercent) ?? '0.00'),
        stockQuantity: d.stockQuantity,
        lowStockThreshold: d.lowStockThreshold,
        branchAvailability: d.branchAvailability,
        isCustomizable: d.isCustomizable,
        isFeatured: d.isFeatured,
        isNewArrival: d.isNewArrival,
        // Employees CANNOT publish directly without owner approval
        status: isEmployee ? 'DRAFT' : (d.status ?? 'DRAFT'),
        approvalStatus: isEmployee ? 'PENDING' : 'APPROVED',
        seoTitle: d.seoTitle,
        seoDescription: d.seoDescription,
        createdById: req.dbUser!.id,
        updatedById: req.dbUser!.id,
        approvedById: isEmployee ? null : req.dbUser!.id,
      })
      .returning();

    await db.insert(productRevisions).values({
      productId: created.id,
      action: 'CREATE',
      previousValues: null,
      newValues: created as unknown as Record<string, unknown>,
      changedById: req.dbUser!.id,
      approvedById: isEmployee ? null : req.dbUser!.id,
      approvalStatus: isEmployee ? 'PENDING' : 'APPROVED',
      note: isEmployee ? 'Submitted for owner approval' : 'Created by authorised owner',
    });

    await logAudit({
      req,
      action: 'PRODUCT_CREATE',
      entityType: 'product',
      entityId: created.id,
      summary: `${created.sku} (${created.nameEn}) created [${created.approvalStatus}]`,
    });

    res.status(201).json({ product: created });
  } catch (error: unknown) {
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      res.status(409).json({ error: 'A product with this SKU already exists.' });
      return;
    }
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

router.put('/products/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existingRows = await db.select().from(products).where(eq(products.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const parsed = productInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product fields.', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const d = parsed.data;
    const isEmployee = req.dbUser!.role === 'EMPLOYEE';

    const proposed: Record<string, unknown> = {};
    if (d.nameEn !== undefined) proposed.nameEn = d.nameEn;
    if (d.nameMr !== undefined) proposed.nameMr = d.nameMr;
    if (d.categoryId !== undefined) proposed.categoryId = d.categoryId;
    if (d.subcategory !== undefined) proposed.subcategory = d.subcategory;
    if (d.descriptionEn !== undefined) proposed.descriptionEn = d.descriptionEn;
    if (d.descriptionMr !== undefined) proposed.descriptionMr = d.descriptionMr;
    if (d.images !== undefined) proposed.images = d.images;
    if (d.videoUrl !== undefined) proposed.videoUrl = d.videoUrl;
    if (d.specifications !== undefined) proposed.specifications = d.specifications;
    if (d.materials !== undefined) proposed.materials = d.materials;
    if (d.dimensions !== undefined) proposed.dimensions = d.dimensions;
    if (d.weightGrams !== undefined) proposed.weightGrams = parseNullableNumeric(d.weightGrams);
    if (d.purity !== undefined) proposed.purity = d.purity;
    if (d.variants !== undefined) proposed.variants = d.variants;
    if (d.color !== undefined) proposed.color = d.color;
    if (d.size !== undefined) proposed.size = d.size;
    if (d.stockQuantity !== undefined) proposed.stockQuantity = d.stockQuantity;
    if (d.lowStockThreshold !== undefined) proposed.lowStockThreshold = d.lowStockThreshold;
    if (d.branchAvailability !== undefined) proposed.branchAvailability = d.branchAvailability;
    if (d.isCustomizable !== undefined) proposed.isCustomizable = d.isCustomizable;
    if (d.isFeatured !== undefined) proposed.isFeatured = d.isFeatured;
    if (d.isNewArrival !== undefined) proposed.isNewArrival = d.isNewArrival;
    if (d.seoTitle !== undefined) proposed.seoTitle = d.seoTitle;
    if (d.seoDescription !== undefined) proposed.seoDescription = d.seoDescription;

    // Employees may NOT modify pricing formulas/discounts or publish directly
    if (!isEmployee) {
      if (d.basePriceInr !== undefined) proposed.basePriceInr = parseNullableNumeric(d.basePriceInr);
      if (d.makingChargesInr !== undefined) proposed.makingChargesInr = parseNullableNumeric(d.makingChargesInr);
      if (d.gemstoneChargesInr !== undefined) proposed.gemstoneChargesInr = parseNullableNumeric(d.gemstoneChargesInr);
      if (d.additionalChargesInr !== undefined) proposed.additionalChargesInr = parseNullableNumeric(d.additionalChargesInr);
      if (d.taxRatePercent !== undefined) proposed.taxRatePercent = parseNullableNumeric(d.taxRatePercent) ?? '3.00';
      if (d.discountPercent !== undefined) proposed.discountPercent = parseNullableNumeric(d.discountPercent) ?? '0.00';
      if (d.status !== undefined) proposed.status = d.status;
    }

    if (isEmployee) {
      // Keep published version untouched; stage edits in pendingChanges for owner approval!
      const [updated] = await db
        .update(products)
        .set({
          // Stock updates are allowed immediately for employees
          ...(d.stockQuantity !== undefined ? { stockQuantity: d.stockQuantity } : {}),
          pendingChanges: proposed,
          approvalStatus: 'PENDING',
          updatedById: req.dbUser!.id,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      await db.insert(productRevisions).values({
        productId: id,
        action: 'EDIT_REQUEST',
        previousValues: existing as unknown as Record<string, unknown>,
        newValues: proposed,
        changedById: req.dbUser!.id,
        approvalStatus: 'PENDING',
        note: 'Employee edit queued for owner review (live version unchanged)',
      });

      await logAudit({
        req,
        action: 'PRODUCT_EDIT_REQUESTED',
        entityType: 'product',
        entityId: id,
        summary: `Employee submitted edit request for ${existing.sku}`,
      });

      res.json({ product: updated, message: 'Changes submitted for owner approval.' });
      return;
    }

    const [updated] = await db
      .update(products)
      .set({
        ...proposed,
        pendingChanges: null,
        approvalStatus: 'APPROVED',
        updatedById: req.dbUser!.id,
        approvedById: req.dbUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    await db.insert(productRevisions).values({
      productId: id,
      action: 'APPROVE',
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: proposed,
      changedById: req.dbUser!.id,
      approvedById: req.dbUser!.id,
      approvalStatus: 'APPROVED',
      note: 'Updated directly by authorised owner',
    });

    await logAudit({
      req,
      action: 'PRODUCT_UPDATED',
      entityType: 'product',
      entityId: id,
      summary: `Updated product ${updated.sku}`,
    });

    res.json({ product: updated });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

// Approve or reject pending employee edits/creations (Owners & Super Admin only)
router.post('/products/:id/approve', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const decision = z.enum(['APPROVE', 'REJECT']).safeParse(req.body?.decision);
    const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 400) : '';
    if (!Number.isInteger(id) || id <= 0 || !decision.success) {
      res.status(400).json({ error: 'Invalid approval request.' });
      return;
    }

    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (decision.data === 'APPROVE') {
      const staged = (existing.pendingChanges ?? {}) as Record<string, unknown>;
      const allowedKeys = [
        'nameEn', 'nameMr', 'categoryId', 'subcategory', 'descriptionEn', 'descriptionMr',
        'images', 'videoUrl', 'specifications', 'materials', 'dimensions', 'weightGrams',
        'purity', 'variants', 'color', 'size', 'stockQuantity', 'lowStockThreshold',
        'branchAvailability', 'isCustomizable', 'isFeatured', 'isNewArrival', 'seoTitle', 'seoDescription',
      ];
      const applySet: Record<string, unknown> = {};
      for (const key of allowedKeys) {
        if (key in staged) applySet[key] = staged[key];
      }

      const [updated] = await db
        .update(products)
        .set({
          ...applySet,
          pendingChanges: null,
          approvalStatus: 'APPROVED',
          status: existing.status === 'DRAFT' ? 'PUBLISHED' : existing.status,
          approvedById: req.dbUser!.id,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      await db.insert(productRevisions).values({
        productId: id,
        action: 'APPROVE',
        previousValues: existing as unknown as Record<string, unknown>,
        newValues: applySet,
        changedById: req.dbUser!.id,
        approvedById: req.dbUser!.id,
        approvalStatus: 'APPROVED',
        note: note || 'Approved and published',
      });

      await logAudit({
        req,
        action: 'PRODUCT_APPROVED',
        entityType: 'product',
        entityId: id,
        summary: `Approved ${existing.sku}`,
      });

      res.json({ product: updated });
      return;
    }

    const [rejected] = await db
      .update(products)
      .set({
        pendingChanges: null,
        approvalStatus: 'REJECTED',
        approvedById: req.dbUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    await db.insert(productRevisions).values({
      productId: id,
      action: 'REJECT',
      previousValues: existing.pendingChanges ?? null,
      newValues: null,
      changedById: req.dbUser!.id,
      approvedById: req.dbUser!.id,
      approvalStatus: 'REJECTED',
      note: note || 'Rejected by owner',
    });

    await logAudit({
      req,
      action: 'PRODUCT_REJECTED',
      entityType: 'product',
      entityId: id,
      summary: `Rejected pending changes on ${existing.sku}`,
    });

    res.json({ product: rejected });
  } catch (error) {
    console.error('Approval error:', error);
    res.status(500).json({ error: 'Unable to process approval.' });
  }
});

// Soft delete / archive (Employees can only submit deletion requests)
router.post('/products/:id/archive', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.dbUser!.role === 'EMPLOYEE') {
      const [updated] = await db
        .update(products)
        .set({ deletionRequested: true, updatedById: req.dbUser!.id, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();
      await db.insert(productRevisions).values({
        productId: id,
        action: 'DELETE_REQUEST',
        previousValues: null,
        newValues: { deletionRequested: true },
        changedById: req.dbUser!.id,
        approvalStatus: 'PENDING',
        note: 'Employee submitted deletion request',
      });
      await logAudit({ req, action: 'PRODUCT_DELETE_REQUESTED', entityType: 'product', entityId: id, summary: `Deletion requested for ${existing.sku}` });
      res.json({ product: updated, message: 'Deletion request submitted to owner.' });
      return;
    }

    const [archived] = await db
      .update(products)
      .set({
        status: 'ARCHIVED',
        deletionRequested: false,
        archivedAt: new Date(),
        updatedById: req.dbUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    await db.insert(productRevisions).values({
      productId: id,
      action: 'ARCHIVE',
      previousValues: { status: existing.status },
      newValues: { status: 'ARCHIVED' },
      changedById: req.dbUser!.id,
      approvalStatus: 'APPROVED',
      note: 'Archived (soft deleted)',
    });
    await logAudit({ req, action: 'PRODUCT_ARCHIVED', entityType: 'product', entityId: id, summary: `Archived ${existing.sku}` });
    res.json({ product: archived });
  } catch (error) {
    console.error('Archive error:', error);
    res.status(500).json({ error: 'Unable to archive product.' });
  }
});

// Restore archived product (SUPER_ADMIN only)
router.post('/products/:id/restore', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [restored] = await db
      .update(products)
      .set({ status: 'DRAFT', archivedAt: null, updatedById: req.dbUser!.id, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    if (!restored) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    await db.insert(productRevisions).values({
      productId: id,
      action: 'RESTORE',
      previousValues: { status: 'ARCHIVED' },
      newValues: { status: 'DRAFT' },
      changedById: req.dbUser!.id,
      approvalStatus: 'APPROVED',
      note: 'Restored from archive by Super Admin',
    });
    await logAudit({ req, action: 'PRODUCT_RESTORED', entityType: 'product', entityId: id, summary: `Restored ${restored.sku}` });
    res.json({ product: restored });
  } catch (error) {
    console.error('Restore error:', error);
    res.status(500).json({ error: 'Unable to restore product.' });
  }
});

// Permanent delete (SUPER_ADMIN only)
router.delete('/products/:id', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db.delete(products).where(eq(products.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    await logAudit({ req, action: 'PRODUCT_DELETED_PERMANENT', entityType: 'product', entityId: id, summary: `Permanently deleted ${deleted.sku}` });
    res.json({ ok: true });
  } catch (error) {
    console.error('Permanent delete error:', error);
    res.status(500).json({ error: 'Unable to permanently delete product.' });
  }
});

// ================= CATEGORIES =================

router.get('/categories', async (_req, res) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  res.json({ categories: rows });
});

router.post('/categories', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const schema = z.object({
    nameEn: z.string().trim().min(2).max(100),
    nameMr: z.string().trim().max(100).optional().default(''),
    descriptionEn: z.string().trim().max(500).optional().default(''),
    descriptionMr: z.string().trim().max(500).optional().default(''),
    imageUrl: z.string().trim().max(400).optional().default(''),
    sortOrder: z.coerce.number().int().optional().default(10),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category details.' });
    return;
  }
  try {
    const [created] = await db
      .insert(categories)
      .values({ ...parsed.data, slug: toSlug(parsed.data.nameEn) })
      .returning();
    await logAudit({ req, action: 'CATEGORY_CREATED', entityType: 'category', entityId: created.id, summary: `Created category ${created.nameEn}` });
    res.status(201).json({ category: created });
  } catch {
    res.status(409).json({ error: 'A category with this name already exists.' });
  }
});

router.put('/categories/:id', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    nameEn: z.string().trim().min(2).max(100),
    nameMr: z.string().trim().max(100).optional().default(''),
    descriptionEn: z.string().trim().max(500).optional().default(''),
    descriptionMr: z.string().trim().max(500).optional().default(''),
    imageUrl: z.string().trim().max(400).optional().default(''),
    sortOrder: z.coerce.number().int().optional().default(10),
    isActive: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category details.' });
    return;
  }
  const [updated] = await db
    .update(categories)
    .set(parsed.data)
    .where(eq(categories.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  await logAudit({ req, action: 'CATEGORY_UPDATED', entityType: 'category', entityId: id, summary: `Updated category ${updated.nameEn}` });
  res.json({ category: updated });
});

// Admin setup readiness checklist backed by real DB state
router.get('/setup-checklist', async (_req, res) => {
  try {
    const [branchRows, contentRows, activeRates, legalPending, backupRows] = await Promise.all([
      db.select().from(branches).where(eq(branches.isPrimary, true)).limit(1),
      db.select().from(siteContent),
      db.select({ count: sql<number>`count(*)::int` }).from(metalRates).where(eq(metalRates.isActive, true)),
      db.select({ count: sql<number>`count(*)::int` }).from(legalPages).where(eq(legalPages.requiresReview, true)),
      db.select({ count: sql<number>`count(*)::int` }).from(backupSnapshots),
    ]);
    const contentMap = new Map(contentRows.map((c) => [c.key, c.valueEn]));
    const primaryBranch = branchRows[0];
    const hasAddress = Boolean(primaryBranch && !primaryBranch.address.toLowerCase().includes('to be updated'));
    const hasPhone = Boolean(contentMap.get('contact_phone') && !contentMap.get('contact_phone')!.toLowerCase().includes('to be updated'));
    const hasEmail = Boolean(contentMap.get('contact_email') && !contentMap.get('contact_email')!.toLowerCase().includes('to be updated'));
    const hasRates = (activeRates[0]?.count ?? 0) > 0;
    const legalReviewed = (legalPending[0]?.count ?? 0) === 0;
    const hasBackup = (backupRows[0]?.count ?? 0) > 0;

    res.json({
      items: [
        { id: 'address', label: 'Add verified Pune studio street address & hours', done: hasAddress, tab: 'catalogMeta' },
        { id: 'contact', label: 'Update official contact phone & email address', done: hasPhone && hasEmail, tab: 'cms' },
        { id: 'rates', label: 'Record daily verified gold/silver rate (or configure API)', done: hasRates, tab: 'pricing' },
        { id: 'legal', label: 'Mark legal policies reviewed by lawyer & CA', done: legalReviewed, tab: 'cms' },
        { id: 'backup', label: 'Create your first database snapshot backup', done: hasBackup, tab: 'governance' },
      ],
      apiFeedConfigured: Boolean(process.env['METAL_RATES_API_URL']),
    });
  } catch (error) {
    console.error('Setup checklist error:', error);
    res.status(500).json({ error: 'Unable to check setup progress.' });
  }
});

// ================= MEDIA LIBRARY & SAFE ZIP IMPORT =================

router.get('/media', async (_req, res) => {
  const rows = await db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(200);
  res.json({ assets: rows });
});

router.post('/media/upload', mediaUpload.array('files', 15), async (req: AuthRequest, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Select at least one image file.' });
      return;
    }
    ensureMediaDir();
    const saved = [];
    for (const file of files) {
      const origExt = path.extname(file.originalname).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp'].includes(origExt) || !isValidImageBytes(file.buffer, origExt)) {
        continue;
      }
      const filename = `${crypto.randomUUID()}${origExt}`;
      const target = path.resolve(MEDIA_DIR, filename);
      if (!target.startsWith(MEDIA_DIR + path.sep)) continue;
      fs.writeFileSync(target, file.buffer);

      // Extract optional SKU hint from filename (e.g. SNR-NCK-001.jpg)
      const base = path.basename(file.originalname, origExt).toUpperCase();
      const [asset] = await db
        .insert(mediaAssets)
        .values({
          filename,
          originalName: file.originalname.slice(0, 140),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          url: `/uploads/media/${filename}`,
          skuHint: base,
          altText: path.basename(file.originalname, origExt).replace(/[-_]/g, ' '),
          uploadedById: req.dbUser!.id,
        })
        .returning();
      saved.push(asset);
    }

    await logAudit({ req, action: 'MEDIA_UPLOADED', entityType: 'media', summary: `Uploaded ${saved.length} image(s)` });
    res.status(201).json({ assets: saved });
  } catch (error) {
    console.error('Media upload error:', error);
    res.status(500).json({ error: 'Failed to upload images.' });
  }
});

router.post('/media/upload-zip', zipUpload.single('zip'), async (req: AuthRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a ZIP archive.' });
      return;
    }
    const zip = await JSZip.loadAsync(file.buffer);
    const entries = Object.values(zip.files).filter((f) => !f.dir);
    if (entries.length > 40) {
      res.status(400).json({ error: 'ZIP extraction limit exceeded (max 40 files).' });
      return;
    }
    ensureMediaDir();
    let totalExtractedBytes = 0;
    const matchedSkus: string[] = [];
    const savedAssets = [];

    for (const entry of entries) {
      const safeBase = path.basename(entry.name);
      if (entry.name.includes('..') || safeBase.startsWith('.')) continue;
      const ext = path.extname(safeBase).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;

      const buf = await entry.async('nodebuffer');
      if (buf.length > 5 * 1024 * 1024) continue;
      totalExtractedBytes += buf.length;
      if (totalExtractedBytes > 40 * 1024 * 1024) break;
      if (!isValidImageBytes(buf, ext)) continue;

      const filename = `${crypto.randomUUID()}${ext}`;
      const target = path.resolve(MEDIA_DIR, filename);
      if (!target.startsWith(MEDIA_DIR + path.sep)) continue;
      fs.writeFileSync(target, buf);

      const skuHint = path.basename(safeBase, ext).toUpperCase().replace(/_\d+$/, '');
      const url = `/uploads/media/${filename}`;
      const [asset] = await db
        .insert(mediaAssets)
        .values({
          filename,
          originalName: safeBase,
          mimeType: ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg',
          sizeBytes: buf.length,
          url,
          skuHint,
          altText: safeBase,
          uploadedById: req.dbUser!.id,
        })
        .returning();
      savedAssets.push(asset);

      // Auto-attach image to matching SKU
      const [matchedProduct] = await db.select().from(products).where(eq(products.sku, skuHint)).limit(1);
      if (matchedProduct) {
        const nextImgs = Array.from(new Set([...(matchedProduct.images ?? []), url]));
        await db.update(products).set({ images: nextImgs, updatedAt: new Date() }).where(eq(products.id, matchedProduct.id));
        matchedSkus.push(skuHint);
      }
    }

    await logAudit({ req, action: 'ZIP_MEDIA_IMPORT', entityType: 'media', summary: `Imported ${savedAssets.length} images from ZIP (${matchedSkus.length} matched SKUs)` });
    res.status(201).json({ assets: savedAssets, matchedSkus });
  } catch (error) {
    console.error('ZIP import error:', error);
    res.status(400).json({ error: 'Invalid ZIP archive or extraction limit exceeded.' });
  }
});

// ================= BULK PRODUCT IMPORT & TEMPLATE =================

router.get('/bulk/template', (_req, res) => {
  const rows = [
    {
      sku: 'SNR-EX-001',
      name_en: 'Example Gold Necklace',
      name_mr: 'उदाहरण सुवर्ण हार',
      category_slug: 'necklaces',
      subcategory: 'Collar',
      purity: '22K',
      color: 'Yellow Gold',
      size: 'Customisable',
      materials: '22K Yellow Gold',
      dimensions: '16 inches',
      weight_grams: '',
      base_price_inr: '',
      making_charges_inr: '',
      stock_quantity: 1,
      is_customizable: 'true',
      is_featured: 'false',
      is_new_arrival: 'true',
      description_en: 'Description here',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="snehra-product-import-template.xlsx"');
  res.send(buf);
});

router.post('/bulk/preview', sheetUpload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select an Excel or CSV file.' });
      return;
    }
    const wb = XLSX.read(file.buffer, { type: 'buffer', cellFormula: false, cellHTML: false });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      res.status(400).json({ error: 'Spreadsheet has no sheets.' });
      return;
    }
    const parsedRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });
    if (parsedRows.length > 500) {
      res.status(400).json({ error: 'Maximum 500 rows per import batch.' });
      return;
    }
    const rawRows = parsedRows.map((entry) => {
      const clean: Record<string, string> = Object.create(null);
      for (const [k, v] of Object.entries(entry)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        clean[k.slice(0, 60)] = String(v ?? '').slice(0, 2000);
      }
      return clean;
    });

    const [catRows, existingProducts] = await Promise.all([
      db.select().from(categories),
      db.select({ sku: products.sku }).from(products),
    ]);
    const catBySlug = new Map(catRows.map((c) => [c.slug.toLowerCase(), c]));
    const existingSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
    const seenSkus = new Set<string>();

    const preview = rawRows.map((row, i) => {
      const rowNum = i + 2;
      const sku = String(row['sku'] ?? '').trim().toUpperCase();
      const nameEn = String(row['name_en'] ?? '').trim();
      const categorySlug = String(row['category_slug'] ?? '').trim().toLowerCase();
      const errs: string[] = [];
      if (!sku) errs.push('Missing SKU');
      if (sku && existingSkus.has(sku)) errs.push(`SKU ${sku} already exists`);
      if (sku && seenSkus.has(sku)) errs.push(`Duplicate SKU ${sku} in file`);
      if (sku) seenSkus.add(sku);
      if (!nameEn) errs.push('Missing English product name');
      if (!catBySlug.has(categorySlug)) errs.push(`Unknown category_slug: ${categorySlug}`);

      return { row: rowNum, sku, nameEn, categorySlug, valid: errs.length === 0, errors: errs, raw: row };
    });

    res.json({
      filename: file.originalname,
      totalRows: preview.length,
      validCount: preview.filter((r) => r.valid).length,
      invalidCount: preview.filter((r) => !r.valid).length,
      rows: preview,
    });
  } catch (error) {
    console.error('Bulk preview error:', error);
    res.status(400).json({ error: 'Unable to parse spreadsheet.' });
  }
});

router.post('/bulk/commit', async (req: AuthRequest, res) => {
  try {
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'import.xlsx';
    const validRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    const catRows = await db.select().from(categories);
    const catBySlug = new Map(catRows.map((c) => [c.slug.toLowerCase(), c]));
    const assets = await db.select().from(mediaAssets);
    const isEmployee = req.dbUser!.role === 'EMPLOYEE';

    const insertedIds: number[] = [];
    const errors: Array<{ row: number; field: string; message: string }> = [];

    for (const item of validRows) {
      const raw = item.raw ?? {};
      const sku = String(raw.sku ?? '').trim().toUpperCase();
      const cat = catBySlug.get(String(raw.category_slug ?? '').trim().toLowerCase());
      if (!sku || !cat) {
        errors.push({ row: item.row ?? 0, field: 'sku', message: 'Missing SKU or valid category' });
        continue;
      }
      try {
        const matchedImages = assets.filter((a) => a.skuHint === sku).map((a) => a.url);
        const [created] = await db
          .insert(products)
          .values({
            sku,
            slug: `${toSlug(String(raw.name_en ?? sku))}-${crypto.randomBytes(2).toString('hex')}`,
            nameEn: String(raw.name_en ?? sku).trim(),
            nameMr: String(raw.name_mr ?? '').trim(),
            categoryId: cat.id,
            subcategory: String(raw.subcategory ?? '').trim(),
            descriptionEn: String(raw.description_en ?? '').trim(),
            purity: String(raw.purity ?? '22K').trim() || '22K',
            color: String(raw.color ?? 'Yellow Gold').trim(),
            size: String(raw.size ?? 'Standard').trim(),
            materials: String(raw.materials ?? '').trim(),
            dimensions: String(raw.dimensions ?? '').trim(),
            weightGrams: parseNullableNumeric(raw.weight_grams),
            basePriceInr: isEmployee ? null : parseNullableNumeric(raw.base_price_inr),
            makingChargesInr: isEmployee ? null : parseNullableNumeric(raw.making_charges_inr),
            stockQuantity: Math.max(0, Math.floor(Number(raw.stock_quantity) || 0)),
            isCustomizable: String(raw.is_customizable).toLowerCase() !== 'false',
            isFeatured: String(raw.is_featured).toLowerCase() === 'true',
            isNewArrival: String(raw.is_new_arrival).toLowerCase() === 'true',
            images: matchedImages,
            status: 'DRAFT',
            approvalStatus: isEmployee ? 'PENDING' : 'APPROVED',
            createdById: req.dbUser!.id,
            updatedById: req.dbUser!.id,
          })
          .returning({ id: products.id });
        insertedIds.push(created.id);
      } catch (err) {
        console.error('Row import failed:', err);
        errors.push({ row: item.row ?? 0, field: 'sku', message: `Duplicate or invalid row for ${sku}` });
      }
    }

    const [job] = await db
      .insert(bulkImportJobs)
      .values({
        filename,
        totalRows: validRows.length,
        importedRows: insertedIds.length,
        failedRows: errors.length,
        errors,
        insertedProductIds: insertedIds,
        status: 'COMPLETED',
        importedById: req.dbUser!.id,
      })
      .returning();

    await logAudit({ req, action: 'BULK_IMPORT', entityType: 'bulk_import', entityId: job.id, summary: `Imported ${insertedIds.length} products from ${filename}` });
    res.status(201).json({ job });
  } catch (error) {
    console.error('Bulk commit error:', error);
    res.status(500).json({ error: 'Bulk import failed.' });
  }
});

router.get('/bulk/history', async (_req, res) => {
  const jobs = await db.select().from(bulkImportJobs).orderBy(desc(bulkImportJobs.createdAt)).limit(50);
  res.json({ jobs });
});

router.post('/bulk/:id/rollback', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [job] = await db.select().from(bulkImportJobs).where(eq(bulkImportJobs.id, id)).limit(1);
    if (!job || job.status === 'ROLLED_BACK') {
      res.status(404).json({ error: 'Import job not found or already rolled back.' });
      return;
    }
    const ids = job.insertedProductIds ?? [];
    if (ids.length > 0) {
      await db
        .update(products)
        .set({ status: 'ARCHIVED', archivedAt: new Date(), updatedAt: new Date() })
        .where(inArray(products.id, ids));
    }
    const [updated] = await db
      .update(bulkImportJobs)
      .set({ status: 'ROLLED_BACK' })
      .where(eq(bulkImportJobs.id, id))
      .returning();

    await logAudit({ req, action: 'BULK_ROLLBACK', entityType: 'bulk_import', entityId: id, summary: `Rolled back ${ids.length} products from ${job.filename}` });
    res.json({ job: updated });
  } catch (error) {
    console.error('Rollback error:', error);
    res.status(500).json({ error: 'Rollback failed.' });
  }
});

// ================= ENQUIRIES & APPOINTMENTS =================

router.get('/enquiries', async (req: AuthRequest, res) => {
  try {
    const isEmployee = req.dbUser!.role === 'EMPLOYEE';
    const rows = isEmployee
      ? await db.select().from(enquiries).where(eq(enquiries.assignedToId, req.dbUser!.id)).orderBy(desc(enquiries.createdAt))
      : await db.select().from(enquiries).orderBy(desc(enquiries.createdAt));
    res.json({ enquiries: rows });
  } catch (error) {
    console.error('Enquiries fetch error:', error);
    res.status(500).json({ error: 'Unable to load enquiries.' });
  }
});

router.patch('/enquiries/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(ENQUIRY_STATUSES).optional(),
      internalNotes: z.string().max(2000).optional(),
      assignedToId: z.coerce.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enquiry update.' });
      return;
    }
    const [existing] = await db.select().from(enquiries).where(eq(enquiries.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (req.dbUser!.role === 'EMPLOYEE' && existing.assignedToId !== req.dbUser!.id) {
      res.status(403).json({ error: 'You may only update enquiries assigned to you.' });
      return;
    }

    const updateSet: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.status) updateSet.status = parsed.data.status;
    if (parsed.data.internalNotes !== undefined) updateSet.internalNotes = parsed.data.internalNotes;
    if (parsed.data.assignedToId !== undefined && req.dbUser!.role !== 'EMPLOYEE') {
      updateSet.assignedToId = parsed.data.assignedToId;
    }

    const [updated] = await db.update(enquiries).set(updateSet).where(eq(enquiries.id, id)).returning();
    await logAudit({ req, action: 'ENQUIRY_UPDATED', entityType: 'enquiry', entityId: id, summary: `Updated enquiry ${existing.referenceNumber} → ${updated.status}` });
    res.json({ enquiry: updated });
  } catch (error) {
    console.error('Enquiry update error:', error);
    res.status(500).json({ error: 'Unable to update enquiry.' });
  }
});

// Authorised CSV export (Owners & Super Admin only — NEVER Employees!)
router.get('/enquiries/export', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const rows = await db.select().from(enquiries).orderBy(desc(enquiries.createdAt));
  const header = ['Reference', 'Type', 'Customer', 'Phone', 'Email', 'Status', 'Material', 'Budget', 'Created'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [r.referenceNumber, r.type, r.customerName, r.customerPhone, r.customerEmail, r.status, r.material, r.budgetInr, r.createdAt.toISOString()]
        .map((c) => `"${sanitizeCsvCell(c).replace(/"/g, '""')}"`)
        .join(',')
    );
  }
  await logAudit({ req, action: 'ENQUIRIES_EXPORTED', entityType: 'enquiry', summary: `Exported ${rows.length} enquiry rows` });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="snehra-enquiries.csv"');
  res.send(lines.join('\n'));
});

router.get('/appointments', async (_req, res) => {
  const rows = await db.select().from(appointments).orderBy(desc(appointments.createdAt));
  res.json({ appointments: rows });
});

router.patch('/appointments/:id', async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const statusSchema = z.object({ status: z.enum(['NEW', 'CONFIRMED', 'COMPLETED', 'CANCELLED']) });
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const [updated] = await db
    .update(appointments)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(appointments.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  await logAudit({ req, action: 'APPOINTMENT_UPDATED', entityType: 'appointment', entityId: id, summary: `Appointment ${updated.referenceNumber} → ${updated.status}` });
  res.json({ appointment: updated });
});

// ================= PRICING & METAL RATES =================

router.get('/pricing', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (_req, res) => {
  const [rules, rates] = await Promise.all([
    db.select().from(pricingRules).orderBy(asc(pricingRules.purity)),
    db.select().from(metalRates).orderBy(desc(metalRates.createdAt)).limit(30),
  ]);
  res.json({ rules, rates });
});

router.put('/pricing/rules/:purity', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const schema = z.object({
    defaultMakingChargePerGramInr: z.coerce.number().min(0).max(100000),
    defaultGstPercent: z.coerce.number().min(0).max(50),
    formulaNote: z.string().max(400).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid pricing rule.' });
    return;
  }
  const purity = req.params.purity;
  const [updated] = await db
    .insert(pricingRules)
    .values({
      purity,
      defaultMakingChargePerGramInr: parsed.data.defaultMakingChargePerGramInr.toFixed(2),
      defaultGstPercent: parsed.data.defaultGstPercent.toFixed(2),
      formulaNote: parsed.data.formulaNote,
      updatedById: req.dbUser!.id,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: pricingRules.purity,
      set: {
        defaultMakingChargePerGramInr: parsed.data.defaultMakingChargePerGramInr.toFixed(2),
        defaultGstPercent: parsed.data.defaultGstPercent.toFixed(2),
        formulaNote: parsed.data.formulaNote,
        updatedById: req.dbUser!.id,
        updatedAt: new Date(),
      },
    })
    .returning();
  await logAudit({ req, action: 'PRICING_RULE_UPDATED', entityType: 'pricing', entityId: purity, summary: `Updated ${purity} pricing rule` });
  res.json({ rule: updated });
});

router.post('/pricing/metal-rates', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const parsed = metalRateOverrideSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid rate entry.', details: parsed.error.flatten().fieldErrors });
    return;
  }
  const d = parsed.data;
  const expiresAt = new Date(Date.now() + d.validHours * 3600 * 1000);
  await db.update(metalRates).set({ isActive: false }).where(eq(metalRates.metal, d.metal));
  const [created] = await db
    .insert(metalRates)
    .values({
      metal: d.metal,
      ratePerGramInr: d.ratePerGramInr.toFixed(2),
      sourceName: d.sourceName,
      sourceType: 'MANUAL_OVERRIDE',
      publishedAtIst: d.publishedAtIst,
      expiresAt,
      isActive: true,
      note: d.note,
      recordedById: req.dbUser!.id,
    })
    .returning();
  await logAudit({ req, action: 'METAL_RATE_OVERRIDE', entityType: 'metal_rate', entityId: created.id, summary: `Set ${d.metal} = ₹${d.ratePerGramInr}/g from ${d.sourceName}` });
  res.status(201).json({ rate: created });
});

// ================= OFFERS =================

router.get('/offers', async (_req, res) => {
  const rows = await db.select().from(offers).orderBy(desc(offers.createdAt));
  res.json({ offers: rows });
});

router.post('/offers', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const schema = z.object({
    titleEn: z.string().trim().min(2).max(120),
    titleMr: z.string().trim().max(120).optional().default(''),
    descriptionEn: z.string().trim().max(500).optional().default(''),
    descriptionMr: z.string().trim().max(500).optional().default(''),
    discountLabel: z.string().trim().max(60).optional().default(''),
    code: z.string().trim().max(40).optional().default(''),
    validFrom: z.string().trim().max(30).optional().default(''),
    validUntil: z.string().trim().max(30).optional().default(''),
    isActive: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid offer details.' });
    return;
  }
  const [created] = await db.insert(offers).values(parsed.data).returning();
  await logAudit({ req, action: 'OFFER_CREATED', entityType: 'offer', entityId: created.id, summary: `Created offer ${created.titleEn}` });
  res.status(201).json({ offer: created });
});

router.patch('/offers/:id', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    titleEn: z.string().trim().min(2).max(120).optional(),
    titleMr: z.string().trim().max(120).optional(),
    descriptionEn: z.string().trim().max(500).optional(),
    descriptionMr: z.string().trim().max(500).optional(),
    discountLabel: z.string().trim().max(60).optional(),
    code: z.string().trim().max(40).optional(),
    validFrom: z.string().trim().max(30).optional(),
    validUntil: z.string().trim().max(30).optional(),
    isActive: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid offer update.' });
    return;
  }
  const [updated] = await db.update(offers).set(parsed.data).where(eq(offers.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  await logAudit({ req, action: 'OFFER_UPDATED', entityType: 'offer', entityId: id, summary: `Updated offer ${updated.titleEn}` });
  res.json({ offer: updated });
});

router.delete('/offers/:id', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const [deleted] = await db.delete(offers).where(eq(offers.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  await logAudit({ req, action: 'OFFER_DELETED', entityType: 'offer', entityId: id, summary: `Deleted offer ${deleted.titleEn}` });
  res.json({ ok: true });
});

// Optional external bullion API sync (strict SSRF protection: https only, blocks private/loopback hosts)
router.post('/pricing/sync-rates', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const apiUrl = (process.env['METAL_RATES_API_URL'] ?? '').trim();
  if (!apiUrl) {
    res.status(400).json({
      error: 'METAL_RATES_API_URL is not configured in environment secrets. Use Manual Verified Entry below until a verified bullion feed URL is added.',
    });
    return;
  }
  try {
    const parsedUrl = new URL(apiUrl);
    if (parsedUrl.protocol !== 'https:') {
      res.status(400).json({ error: 'Configured metal rates endpoint must use HTTPS.' });
      return;
    }
    const host = parsedUrl.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      res.status(400).json({ error: 'Invalid external API host.' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(parsedUrl.toString(), { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) {
      res.status(502).json({ error: `External bullion feed returned HTTP ${resp.status}.` });
      return;
    }
    const data = (await resp.json()) as {
      source?: string;
      publishedAtIst?: string;
      rates?: Partial<Record<'GOLD_24K' | 'GOLD_22K' | 'GOLD_18K' | 'SILVER_999', number>>;
    };
    const sourceName = String(data.source ?? parsedUrl.hostname).slice(0, 120);
    const publishedAtIst = String(data.publishedAtIst ?? new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST').slice(0, 80);
    const entries = Object.entries(data.rates ?? {}).filter(([k, v]) =>
      ['GOLD_24K', 'GOLD_22K', 'GOLD_18K', 'SILVER_999'].includes(k) && Number.isFinite(Number(v)) && Number(v) > 0
    );
    if (entries.length === 0) {
      res.status(422).json({ error: 'Feed response did not contain valid metal rates.' });
      return;
    }
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000);
    for (const [metal, val] of entries) {
      await db.update(metalRates).set({ isActive: false }).where(eq(metalRates.metal, metal));
      await db.insert(metalRates).values({
        metal,
        ratePerGramInr: Number(val).toFixed(2),
        sourceName,
        sourceType: 'API',
        publishedAtIst,
        expiresAt,
        isActive: true,
        note: 'Synced from configured HTTPS bullion API',
        recordedById: req.dbUser!.id,
      });
    }
    await logAudit({ req, action: 'METAL_RATES_SYNCED', entityType: 'metal_rate', summary: `Synced ${entries.length} metal rate(s) from ${sourceName}` });
    res.json({ synced: entries.length, sourceName, publishedAtIst });
  } catch (error) {
    console.error('Rate sync failed:', error);
    res.status(502).json({ error: 'Could not reach the configured bullion feed. Please use manual verified entry.' });
  }
});

// ================= BRANCHES =================

router.get('/branches', async (_req, res) => {
  const rows = await db.select().from(branches).orderBy(desc(branches.isPrimary), asc(branches.id));
  res.json({ branches: rows });
});

router.put('/branches/:id', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().max(80).optional().default('Maharashtra'),
    address: z.string().trim().max(400),
    phone: z.string().trim().max(40).optional().default(''),
    whatsapp: z.string().trim().max(40).optional().default(''),
    email: z.string().trim().max(120).optional().default(''),
    hours: z.string().trim().max(200).optional().default(''),
    isActive: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid branch details.' });
    return;
  }
  const [updated] = await db.update(branches).set(parsed.data).where(eq(branches.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: 'Branch not found.' });
    return;
  }
  await logAudit({ req, action: 'BRANCH_UPDATED', entityType: 'branch', entityId: id, summary: `Updated branch ${updated.name}` });
  res.json({ branch: updated });
});

// ================= CMS CONTENT & REVISION HISTORY =================

router.get('/content', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (_req, res) => {
  const rows = await db.select().from(siteContent).orderBy(asc(siteContent.key));
  res.json({ items: rows });
});

router.put('/content/:key', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const key = req.params.key;
  const schema = z.object({
    valueEn: z.string().max(4000),
    valueMr: z.string().max(4000).optional().default(''),
    status: z.enum(['PUBLISHED', 'DRAFT']).optional().default('PUBLISHED'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid content.' });
    return;
  }
  const [existing] = await db.select().from(siteContent).where(eq(siteContent.key, key)).limit(1);
  const nextVersion = (existing?.version ?? 0) + 1;
  const [updated] = await db
    .insert(siteContent)
    .values({
      key,
      valueEn: parsed.data.valueEn,
      valueMr: parsed.data.valueMr,
      status: parsed.data.status,
      version: nextVersion,
      updatedById: req.dbUser!.id,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteContent.key,
      set: {
        valueEn: parsed.data.valueEn,
        valueMr: parsed.data.valueMr,
        status: parsed.data.status,
        version: nextVersion,
        updatedById: req.dbUser!.id,
        updatedAt: new Date(),
      },
    })
    .returning();

  await db.insert(siteContentRevisions).values({
    contentKey: key,
    valueEn: parsed.data.valueEn,
    valueMr: parsed.data.valueMr,
    version: nextVersion,
    savedById: req.dbUser!.id,
  });
  await logAudit({ req, action: 'CMS_UPDATED', entityType: 'site_content', entityId: key, summary: `Updated content "${key}" (v${nextVersion})` });
  res.json({ item: updated });
});

router.get('/content/:key/revisions', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req, res) => {
  const rows = await db
    .select()
    .from(siteContentRevisions)
    .where(eq(siteContentRevisions.contentKey, req.params.key))
    .orderBy(desc(siteContentRevisions.version))
    .limit(20);
  res.json({ revisions: rows });
});

// ================= LEGAL PAGES =================

router.get('/legal', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (_req, res) => {
  const rows = await db.select().from(legalPages).orderBy(asc(legalPages.id));
  res.json({ pages: rows });
});

router.put('/legal/:slug', requireRole(['SUPER_ADMIN', 'COMPANY_OWNER']), async (req: AuthRequest, res) => {
  const schema = z.object({
    titleEn: z.string().trim().min(2).max(160),
    titleMr: z.string().trim().max(160).optional().default(''),
    bodyEn: z.string().max(30000),
    bodyMr: z.string().max(30000).optional().default(''),
    requiresReview: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid legal page data.' });
    return;
  }
  const [existing] = await db.select().from(legalPages).where(eq(legalPages.slug, req.params.slug)).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Legal page not found.' });
    return;
  }
  const [updated] = await db
    .update(legalPages)
    .set({
      ...parsed.data,
      version: existing.version + 1,
      updatedById: req.dbUser!.id,
      updatedAt: new Date(),
    })
    .where(eq(legalPages.slug, req.params.slug))
    .returning();
  await logAudit({ req, action: 'LEGAL_UPDATED', entityType: 'legal_page', entityId: req.params.slug, summary: `Updated legal page ${updated.titleEn}` });
  res.json({ page: updated });
});

// ================= USERS & EMPLOYEE MANAGEMENT (SUPER_ADMIN ONLY) =================

router.get('/users', requireRole(['SUPER_ADMIN']), async (_req, res) => {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      isActive: users.isActive,
      branchId: users.branchId,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.role), asc(users.email));
  res.json({ users: rows });
});

router.post('/users/invite', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    displayName: z.string().trim().min(2).max(120),
    role: z.enum(['COMPANY_OWNER', 'EMPLOYEE']),
    branchId: z.coerce.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email, name, and role are required.' });
    return;
  }
  try {
    const [created] = await db
      .insert(users)
      .values({
        uid: `pending-${crypto.randomUUID()}`,
        email: parsed.data.email.toLowerCase(),
        displayName: parsed.data.displayName,
        role: parsed.data.role,
        branchId: parsed.data.branchId ?? null,
        isActive: true,
      })
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        isActive: users.isActive,
      });
    await logAudit({ req, action: 'USER_INVITED', entityType: 'user', entityId: created.id, summary: `Invited ${created.email} as ${created.role}` });
    res.status(201).json({ user: created });
  } catch {
    res.status(409).json({ error: 'An account with this email already exists.' });
  }
});

router.patch('/users/:id', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    isActive: z.boolean().optional(),
    role: z.enum(['COMPANY_OWNER', 'EMPLOYEE']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user update.' });
    return;
  }
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Primary owner account cannot be modified or disabled here.' });
    return;
  }
  const [updated] = await db
    .update(users)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning({ id: users.id, email: users.email, role: users.role, isActive: users.isActive });
  await logAudit({ req, action: 'USER_UPDATED', entityType: 'user', entityId: id, summary: `Updated account ${updated.email}` });
  res.json({ user: updated });
});

// ================= AUDIT LOGS, SECURITY SETTINGS & BACKUPS (SUPER_ADMIN ONLY) =================

router.get('/audit-logs', requireRole(['SUPER_ADMIN']), async (_req, res) => {
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200);
  res.json({ logs: rows });
});

router.get('/security', requireRole(['SUPER_ADMIN']), async (_req, res) => {
  const rows = await db.select().from(securitySettings).orderBy(asc(securitySettings.key));
  res.json({ settings: rows });
});

router.put('/security/:key', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const value = String(req.body?.value ?? '').trim().slice(0, 120);
  if (!value) {
    res.status(400).json({ error: 'Setting value is required.' });
    return;
  }
  const [updated] = await db
    .update(securitySettings)
    .set({ value, updatedById: req.dbUser!.id, updatedAt: new Date() })
    .where(eq(securitySettings.key, req.params.key))
    .returning();
  if (!updated) {
    res.status(404).json({ error: 'Security setting not found.' });
    return;
  }
  await logAudit({ req, action: 'SECURITY_UPDATED', entityType: 'security', entityId: req.params.key, summary: `Updated ${req.params.key} → ${value}` });
  res.json({ setting: updated });
});

router.get('/backups', requireRole(['SUPER_ADMIN']), async (_req, res) => {
  const rows = await db
    .select({
      id: backupSnapshots.id,
      label: backupSnapshots.label,
      tablesIncluded: backupSnapshots.tablesIncluded,
      rowCounts: backupSnapshots.rowCounts,
      createdAt: backupSnapshots.createdAt,
    })
    .from(backupSnapshots)
    .orderBy(desc(backupSnapshots.createdAt));
  res.json({ backups: rows });
});

router.post('/backups', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  try {
    const label = typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim().slice(0, 120)
      : `Snapshot ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
    const [catData, prodData, branchData, contentData, legalData, ruleData] = await Promise.all([
      db.select().from(categories),
      db.select().from(products),
      db.select().from(branches),
      db.select().from(siteContent),
      db.select().from(legalPages),
      db.select().from(pricingRules),
    ]);
    const payload = {
      categories: catData,
      products: prodData,
      branches: branchData,
      siteContent: contentData,
      legalPages: legalData,
      pricingRules: ruleData,
    };
    const rowCounts = {
      categories: catData.length,
      products: prodData.length,
      branches: branchData.length,
      siteContent: contentData.length,
      legalPages: legalData.length,
      pricingRules: ruleData.length,
    };
    const [snap] = await db
      .insert(backupSnapshots)
      .values({
        label,
        tablesIncluded: Object.keys(rowCounts),
        rowCounts,
        payload,
        createdById: req.dbUser!.id,
      })
      .returning({
        id: backupSnapshots.id,
        label: backupSnapshots.label,
        tablesIncluded: backupSnapshots.tablesIncluded,
        rowCounts: backupSnapshots.rowCounts,
        createdAt: backupSnapshots.createdAt,
      });

    await logAudit({ req, action: 'BACKUP_CREATED', entityType: 'backup', entityId: snap.id, summary: `Created database snapshot "${label}"` });
    res.status(201).json({ backup: snap });
  } catch (error) {
    console.error('Backup error:', error);
    res.status(500).json({ error: 'Failed to create backup snapshot.' });
  }
});

router.get('/backups/:id/download', requireRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const [snap] = await db.select().from(backupSnapshots).where(eq(backupSnapshots.id, id)).limit(1);
  if (!snap) {
    res.status(404).json({ error: 'Snapshot not found.' });
    return;
  }
  await logAudit({ req, action: 'BACKUP_DOWNLOADED', entityType: 'backup', entityId: id, summary: `Downloaded backup "${snap.label}"` });
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="snehra-backup-${id}.json"`);
  res.send(JSON.stringify({ label: snap.label, createdAt: snap.createdAt, data: snap.payload }, null, 2));
});

export default router;
