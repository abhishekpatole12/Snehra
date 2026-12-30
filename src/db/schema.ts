import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull().default('Maharashtra'),
  address: text('address').notNull().default('To be updated'),
  phone: text('phone').notNull().default(''),
  whatsapp: text('whatsapp').notNull().default(''),
  email: text('email').notNull().default(''),
  hours: text('hours').notNull().default('To be announced'),
  isPrimary: boolean('is_primary').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    displayName: text('display_name').notNull().default(''),
    role: text('role').notNull().default('EMPLOYEE'), // SUPER_ADMIN | COMPANY_OWNER | EMPLOYEE
    isActive: boolean('is_active').notNull().default(true),
    permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
    branchId: integer('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    mfaRequired: boolean('mfa_required').notNull().default(true),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_users_role').on(table.role)]
);

export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    nameEn: text('name_en').notNull(),
    nameMr: text('name_mr').notNull().default(''),
    descriptionEn: text('description_en').notNull().default(''),
    descriptionMr: text('description_mr').notNull().default(''),
    imageUrl: text('image_url').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('idx_categories_slug').on(table.slug)]
);

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    sku: text('sku').notNull().unique(),
    slug: text('slug').notNull().unique(),
    nameEn: text('name_en').notNull(),
    nameMr: text('name_mr').notNull().default(''),
    categoryId: integer('category_id')
      .references(() => categories.id, { onDelete: 'restrict' })
      .notNull(),
    subcategory: text('subcategory').notNull().default(''),
    descriptionEn: text('description_en').notNull().default(''),
    descriptionMr: text('description_mr').notNull().default(''),
    images: jsonb('images').$type<string[]>().notNull().default([]),
    videoUrl: text('video_url').notNull().default(''),
    specifications: jsonb('specifications')
      .$type<Array<{ label: string; value: string }>>()
      .notNull()
      .default([]),
    materials: text('materials').notNull().default(''),
    dimensions: text('dimensions').notNull().default(''),
    weightGrams: numeric('weight_grams', { precision: 10, scale: 3 }),
    purity: text('purity').notNull().default('22K'),
    variants: jsonb('variants')
      .$type<Array<{ label: string; size?: string; color?: string; priceDeltaInr?: number }>>()
      .notNull()
      .default([]),
    color: text('color').notNull().default('Yellow Gold'),
    size: text('size').notNull().default('Standard'),
    // Nullable so we never invent prices — price is shown as "On Enquiry" when null
    basePriceInr: numeric('base_price_inr', { precision: 12, scale: 2 }),
    makingChargesInr: numeric('making_charges_inr', { precision: 12, scale: 2 }),
    gemstoneChargesInr: numeric('gemstone_charges_inr', { precision: 12, scale: 2 }),
    additionalChargesInr: numeric('additional_charges_inr', { precision: 12, scale: 2 }),
    taxRatePercent: numeric('tax_rate_percent', { precision: 5, scale: 2 }).default('3.00'),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2 }).default('0.00'),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(2),
    branchAvailability: jsonb('branch_availability').$type<number[]>().notNull().default([]),
    isCustomizable: boolean('is_customizable').notNull().default(true),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    status: text('status').notNull().default('DRAFT'), // PUBLISHED | DRAFT | ARCHIVED
    approvalStatus: text('approval_status').notNull().default('PENDING'), // APPROVED | PENDING | REJECTED
    deletionRequested: boolean('deletion_requested').notNull().default(false),
    pendingChanges: jsonb('pending_changes').$type<Record<string, unknown> | null>(),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
    approvedById: integer('approved_by_id').references(() => users.id, { onDelete: 'set null' }),
    archivedAt: timestamp('archived_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_products_category').on(table.categoryId),
    index('idx_products_status').on(table.status),
    index('idx_products_approval').on(table.approvalStatus),
    index('idx_products_featured').on(table.isFeatured),
  ]
);

export const productRevisions = pgTable('product_revisions', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(), // CREATE | EDIT_REQUEST | APPROVE | REJECT | ARCHIVE | RESTORE | DELETE_REQUEST
  previousValues: jsonb('previous_values').$type<Record<string, unknown> | null>(),
  newValues: jsonb('new_values').$type<Record<string, unknown> | null>(),
  changedById: integer('changed_by_id').references(() => users.id, { onDelete: 'set null' }),
  approvedById: integer('approved_by_id').references(() => users.id, { onDelete: 'set null' }),
  approvalStatus: text('approval_status').notNull().default('PENDING'),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enquiries = pgTable(
  'enquiries',
  {
    id: serial('id').primaryKey(),
    referenceNumber: text('reference_number').notNull().unique(),
    type: text('type').notNull().default('CUSTOMISATION'), // CUSTOMISATION | PRODUCT | CONTACT
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull().default(''),
    customerEmail: text('customer_email').notNull().default(''),
    preferredDesign: text('preferred_design').notNull().default(''),
    material: text('material').notNull().default(''),
    color: text('color').notNull().default(''),
    size: text('size').notNull().default(''),
    budgetInr: text('budget_inr').notNull().default(''),
    quantity: integer('quantity').notNull().default(1),
    instructions: text('instructions').notNull().default(''),
    referenceImageUrl: text('reference_image_url').notNull().default(''),
    preferredDeliveryDate: text('preferred_delivery_date').notNull().default(''),
    preferredBranchId: integer('preferred_branch_id').references(() => branches.id, {
      onDelete: 'set null',
    }),
    preferredContactMethod: text('preferred_contact_method').notNull().default('Phone'),
    wantsAppointment: boolean('wants_appointment').notNull().default(false),
    status: text('status').notNull().default('NEW'), // NEW | UNDER_REVIEW | QUOTATION_PREPARED | CUSTOMER_CONFIRMATION | IN_PROGRESS | COMPLETED | CANCELLED
    assignedToId: integer('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
    internalNotes: text('internal_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_enquiries_status').on(table.status)]
);

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  referenceNumber: text('reference_number').notNull().unique(),
  branchId: integer('branch_id').references(() => branches.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull().default(''),
  customerEmail: text('customer_email').notNull().default(''),
  preferredDate: text('preferred_date').notNull(),
  preferredTime: text('preferred_time').notNull(),
  purpose: text('purpose').notNull().default('Private Consultation'),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('NEW'),
  assignedToId: integer('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const offers = pgTable('offers', {
  id: serial('id').primaryKey(),
  titleEn: text('title_en').notNull(),
  titleMr: text('title_mr').notNull().default(''),
  descriptionEn: text('description_en').notNull().default(''),
  descriptionMr: text('description_mr').notNull().default(''),
  discountLabel: text('discount_label').notNull().default(''),
  code: text('code').notNull().default(''),
  validFrom: text('valid_from').notNull().default(''),
  validUntil: text('valid_until').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteContent = pgTable('site_content', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  valueEn: text('value_en').notNull().default(''),
  valueMr: text('value_mr').notNull().default(''),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  status: text('status').notNull().default('PUBLISHED'), // PUBLISHED | DRAFT
  version: integer('version').notNull().default(1),
  updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteContentRevisions = pgTable('site_content_revisions', {
  id: serial('id').primaryKey(),
  contentKey: text('content_key').notNull(),
  valueEn: text('value_en').notNull().default(''),
  valueMr: text('value_mr').notNull().default(''),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  version: integer('version').notNull().default(1),
  savedById: integer('saved_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const legalPages = pgTable('legal_pages', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleMr: text('title_mr').notNull().default(''),
  bodyEn: text('body_en').notNull().default(''),
  bodyMr: text('body_mr').notNull().default(''),
  requiresReview: boolean('requires_review').notNull().default(true),
  version: integer('version').notNull().default(1),
  status: text('status').notNull().default('PUBLISHED'),
  updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const metalRates = pgTable('metal_rates', {
  id: serial('id').primaryKey(),
  metal: text('metal').notNull(), // GOLD_24K | GOLD_22K | GOLD_18K | SILVER_999
  ratePerGramInr: numeric('rate_per_gram_inr', { precision: 10, scale: 2 }).notNull(),
  sourceName: text('source_name').notNull(),
  sourceType: text('source_type').notNull().default('MANUAL_OVERRIDE'), // API | MANUAL_OVERRIDE
  publishedAtIst: text('published_at_ist').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  note: text('note').notNull().default(''),
  recordedById: integer('recorded_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pricingRules = pgTable('pricing_rules', {
  id: serial('id').primaryKey(),
  purity: text('purity').notNull().unique(),
  defaultMakingChargePerGramInr: numeric('default_making_charge_per_gram_inr', {
    precision: 10,
    scale: 2,
  })
    .notNull()
    .default('0.00'),
  defaultGstPercent: numeric('default_gst_percent', { precision: 5, scale: 2 })
    .notNull()
    .default('3.00'),
  formulaNote: text('formula_note').notNull().default(''),
  updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  originalName: text('original_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  url: text('url').notNull(),
  skuHint: text('sku_hint').notNull().default(''),
  altText: text('alt_text').notNull().default(''),
  isPrivate: boolean('is_private').notNull().default(false),
  uploadedById: integer('uploaded_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bulkImportJobs = pgTable('bulk_import_jobs', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  totalRows: integer('total_rows').notNull().default(0),
  importedRows: integer('imported_rows').notNull().default(0),
  failedRows: integer('failed_rows').notNull().default(0),
  errors: jsonb('errors').$type<Array<{ row: number; field: string; message: string }>>().notNull().default([]),
  insertedProductIds: jsonb('inserted_product_ids').$type<number[]>().notNull().default([]),
  status: text('status').notNull().default('COMPLETED'), // COMPLETED | ROLLED_BACK
  importedById: integer('imported_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').notNull().default('system'),
    actorRole: text('actor_role').notNull().default('SYSTEM'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull().default(''),
    summary: text('summary').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_audit_created').on(table.createdAt)]
);

export const securitySettings = pgTable('security_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  description: text('description').notNull().default(''),
  updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const backupSnapshots = pgTable('backup_snapshots', {
  id: serial('id').primaryKey(),
  label: text('label').notNull(),
  tablesIncluded: jsonb('tables_included').$type<string[]>().notNull().default([]),
  rowCounts: jsonb('row_counts').$type<Record<string, number>>().notNull().default({}),
  payload: jsonb('payload').$type<Record<string, unknown>>(),
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cookieConsents = pgTable('cookie_consents', {
  id: serial('id').primaryKey(),
  sessionId: text('session_id').notNull().unique(),
  necessary: boolean('necessary').notNull().default(true),
  analytics: boolean('analytics').notNull().default(false),
  embeds: boolean('embeds').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  revisions: many(productRevisions),
}));

export const productRevisionsRelations = relations(productRevisions, ({ one }) => ({
  product: one(products, {
    fields: [productRevisions.productId],
    references: [products.id],
  }),
}));
