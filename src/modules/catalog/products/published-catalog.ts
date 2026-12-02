import type { PrismaClient, ProductStatus } from "@/generated/prisma/client";
import { toCatalogProductImageDto } from "@/modules/catalog/media/dto";
import { serializePricePaisa } from "@/modules/catalog/money";

const PUBLISHED: ProductStatus = "PUBLISHED";

const publishedProductInclude = {
  category: true,
  fabricCode: true,
  images: {
    orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
  },
  relationsFrom: {
    select: { relatedProductId: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
};

export type PublishedCatalogProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  specifications: string | null;
  pricingKind: "FIXED" | "QUOTATION";
  pricePaisa: string | null;
  currency: string;
  availability: "AVAILABLE" | "MADE_TO_ORDER";
  sizes: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date | null;
  category: {
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    panelTone: string | null;
    isActive: boolean;
  };
  fabricCode: {
    id: string;
    code: string;
    name: string | null;
  } | null;
  images: ReturnType<typeof toCatalogProductImageDto>[];
  relatedProductIds: string[];
};

function mapPublishedRow(product: {
  id: string;
  slug: string;
  name: string;
  description: string;
  specifications: string | null;
  pricingKind: "FIXED" | "QUOTATION";
  pricePaisa: bigint | null;
  currency: string;
  availability: "AVAILABLE" | "MADE_TO_ORDER";
  sizes: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date | null;
  category: {
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    panelTone: string | null;
    isActive: boolean;
  };
  fabricCode: {
    id: string;
    code: string;
    name: string | null;
  } | null;
  images: {
    id: string;
    productId: string;
    sortOrder: number;
    alt: string | null;
    isPrimary: boolean;
    originalMime: string;
    originalBytes: number;
    width: number | null;
    height: number | null;
    createdAt: Date;
    updatedAt: Date;
  }[];
  relationsFrom: { relatedProductId: string; sortOrder: number }[];
}): PublishedCatalogProductRow {
  const related = [...product.relationsFrom].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    specifications: product.specifications,
    pricingKind: product.pricingKind,
    pricePaisa: serializePricePaisa(product.pricePaisa),
    currency: product.currency,
    availability: product.availability,
    sizes: product.sizes,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    publishedAt: product.publishedAt,
    category: product.category,
    fabricCode: product.fabricCode
      ? {
          id: product.fabricCode.id,
          code: product.fabricCode.code,
          name: product.fabricCode.name,
        }
      : null,
    images: product.images.map(toCatalogProductImageDto),
    relatedProductIds: related.map((row) => row.relatedProductId),
  };
}

const publishedWhereBase = {
  status: PUBLISHED,
  category: { isActive: true },
} as const;

/**
 * Lists published products, optionally filtered by active category slug.
 * `new-arrivals` is not a category — use getNewArrivals instead.
 */
export async function getPublishedProducts(
  prisma: PrismaClient,
  options: { categorySlug?: string; take?: number; skip?: number } = {},
): Promise<PublishedCatalogProductRow[]> {
  const take = Math.min(Math.max(options.take ?? 48, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);
  const categorySlug = options.categorySlug?.trim();

  const rows = await prisma.product.findMany({
    where: {
      ...publishedWhereBase,
      ...(categorySlug
        ? { category: { isActive: true, slug: categorySlug } }
        : {}),
    },
    include: publishedProductInclude,
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take,
    skip,
  });

  return rows.map(mapPublishedRow);
}

export async function getPublishedProductsByCategory(
  prisma: PrismaClient,
  categorySlug: string,
  options: { take?: number; skip?: number } = {},
): Promise<PublishedCatalogProductRow[]> {
  return getPublishedProducts(prisma, {
    categorySlug,
    take: options.take,
    skip: options.skip,
  });
}

/** Virtual New Arrivals query — publishedAt desc, then id asc. */
export async function getNewArrivals(
  prisma: PrismaClient,
  options: { take?: number; skip?: number } = {},
): Promise<PublishedCatalogProductRow[]> {
  const take = Math.min(Math.max(options.take ?? 12, 1), 48);
  const skip = Math.max(options.skip ?? 0, 0);

  const rows = await prisma.product.findMany({
    where: publishedWhereBase,
    include: publishedProductInclude,
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take,
    skip,
  });

  return rows.map(mapPublishedRow);
}

export async function getPublishedProductBySlug(
  prisma: PrismaClient,
  slug: string,
): Promise<PublishedCatalogProductRow | null> {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      ...publishedWhereBase,
    },
    include: publishedProductInclude,
  });
  return product ? mapPublishedRow(product) : null;
}

/**
 * Batch resolve published products by slug (active categories only).
 * Preserves the order of `slugs`. Unknown / unpublished / archived slugs are omitted.
 */
export async function getPublishedProductsBySlugs(
  prisma: PrismaClient,
  slugs: string[],
): Promise<PublishedCatalogProductRow[]> {
  if (slugs.length === 0) {
    return [];
  }

  const rows = await prisma.product.findMany({
    where: {
      slug: { in: slugs },
      ...publishedWhereBase,
    },
    include: publishedProductInclude,
  });

  const bySlug = new Map(rows.map((row) => [row.slug, mapPublishedRow(row)]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((row): row is PublishedCatalogProductRow => row !== undefined);
}

/** Related products that are still PUBLISHED and in an active category. */
export async function getPublishedRelatedProducts(
  prisma: PrismaClient,
  productId: string,
  options: { take?: number } = {},
): Promise<PublishedCatalogProductRow[]> {
  const take = Math.min(Math.max(options.take ?? 8, 1), 24);
  const source = await prisma.product.findFirst({
    where: { id: productId, status: PUBLISHED },
    select: {
      relationsFrom: {
        orderBy: { sortOrder: "asc" },
        select: { relatedProductId: true },
      },
    },
  });
  if (!source || source.relationsFrom.length === 0) {
    return [];
  }

  const relatedIds = source.relationsFrom.map((row) => row.relatedProductId);
  const rows = await prisma.product.findMany({
    where: {
      id: { in: relatedIds },
      ...publishedWhereBase,
    },
    include: publishedProductInclude,
  });

  const byId = new Map(rows.map((row) => [row.id, mapPublishedRow(row)]));
  return relatedIds
    .map((id) => byId.get(id))
    .filter((row): row is PublishedCatalogProductRow => row !== undefined)
    .slice(0, take);
}

/**
 * Published-only search across name, description, fabric code, and category.
 */
export async function searchPublishedProducts(
  prisma: PrismaClient,
  rawQuery: string,
  options: { take?: number } = {},
): Promise<PublishedCatalogProductRow[]> {
  const query = rawQuery.trim();
  if (query.length < 2 || query.length > 120) {
    return [];
  }
  const take = Math.min(Math.max(options.take ?? 24, 1), 48);

  const rows = await prisma.product.findMany({
    where: {
      ...publishedWhereBase,
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
        { fabricCode: { code: { contains: query, mode: "insensitive" } } },
        { fabricCode: { name: { contains: query, mode: "insensitive" } } },
        { category: { name: { contains: query, mode: "insensitive" } } },
        { category: { slug: { contains: query, mode: "insensitive" } } },
      ],
    },
    include: publishedProductInclude,
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take,
  });

  return rows.map(mapPublishedRow);
}
