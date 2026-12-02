-- Additive catalog foundation migration (NOT APPLIED — pending review approval).
-- Preserves identity / auth-security baselines; does not rewrite prior migrations.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy
-- (no automatic migration transaction). Requires PostgreSQL >= 12 for
-- ALTER TYPE ... ADD VALUE inside a transaction.
-- New AuditEventType values are NOT referenced by DML before COMMIT.

BEGIN;

-- AlterEnum (catalog lifecycle — values unused until after COMMIT)
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_UPDATED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_PUBLISHED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_UNPUBLISHED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_ARCHIVED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_RESTORED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_IMAGE_CHANGED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_CATEGORY_CHANGED';
ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_FABRIC_CHANGED';

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductPricingKind" AS ENUM ('FIXED', 'QUOTATION');

-- CreateEnum
CREATE TYPE "ProductAvailability" AS ENUM ('AVAILABLE', 'MADE_TO_ORDER');

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT,
    "description" TEXT,
    "panelTone" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FabricCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FabricCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "specifications" TEXT,
    "categoryId" TEXT NOT NULL,
    "fabricCodeId" TEXT,
    "pricingKind" "ProductPricingKind" NOT NULL,
    "pricePaisa" BIGINT,
    "currency" TEXT NOT NULL DEFAULT 'PKR',
    "availability" "ProductAvailability" NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "sizes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "publishedAt" TIMESTAMP(3),
    "unpublishedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Product_currency_pkr_check" CHECK ("currency" = 'PKR'),
    CONSTRAINT "Product_pricing_consistency_check" CHECK (
        ("pricingKind" = 'FIXED' AND "pricePaisa" IS NOT NULL AND "pricePaisa" > 0)
        OR
        ("pricingKind" = 'QUOTATION' AND "pricePaisa" IS NULL)
    ),
    CONSTRAINT "Product_published_requires_publishedAt_check" CHECK (
        "status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL
    )
);

-- CreateTable
CREATE TABLE "ProductRelation" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "relatedProductId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductRelation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductRelation_no_self_check" CHECK ("productId" <> "relatedProductId")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "alt" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "originalPath" TEXT NOT NULL,
    "originalMime" TEXT NOT NULL,
    "originalBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "checksum" TEXT NOT NULL,
    "webpPath" TEXT,
    "avifPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductImage_originalBytes_positive_check" CHECK ("originalBytes" > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_isActive_sortOrder_idx" ON "Category"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "FabricCode_code_key" ON "FabricCode"("code");

-- CreateIndex
CREATE INDEX "FabricCode_isActive_idx" ON "FabricCode"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_status_publishedAt_idx" ON "Product"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- CreateIndex
CREATE INDEX "Product_fabricCodeId_idx" ON "Product"("fabricCodeId");

-- CreateIndex
CREATE INDEX "Product_createdByUserId_idx" ON "Product"("createdByUserId");

-- CreateIndex
CREATE INDEX "Product_updatedByUserId_idx" ON "Product"("updatedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductRelation_productId_relatedProductId_key" ON "ProductRelation"("productId", "relatedProductId");

-- CreateIndex
CREATE INDEX "ProductRelation_relatedProductId_idx" ON "ProductRelation"("relatedProductId");

-- CreateIndex
CREATE INDEX "ProductRelation_productId_sortOrder_idx" ON "ProductRelation"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductImage_productId_sortOrder_idx" ON "ProductImage"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductImage_productId_isPrimary_idx" ON "ProductImage"("productId", "isPrimary");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_fabricCodeId_fkey" FOREIGN KEY ("fabricCodeId") REFERENCES "FabricCode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductRelation" ADD CONSTRAINT "ProductRelation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductRelation" ADD CONSTRAINT "ProductRelation_relatedProductId_fkey" FOREIGN KEY ("relatedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
