import type { Prisma, PrismaClient } from "@/generated/prisma/client";

export type CatalogSeedTransactionClient = Prisma.TransactionClient;

type CategorySeedDefinition = {
  slug: string;
  name: string;
  tagline: string;
  description?: string;
  panelTone: string;
  sortOrder: number;
};

/**
 * Initial business categories only.
 * New Arrivals is intentionally absent — it is a virtual published-products query.
 * Slugs match existing storefront collection routes.
 */
export const INITIAL_CATEGORY_DEFINITIONS: readonly CategorySeedDefinition[] = [
  {
    slug: "luxury-pret",
    name: "Luxury Prèt",
    tagline: "Refined ready-to-wear for considered days",
    panelTone: "sand",
    sortOrder: 10,
  },
  {
    slug: "formals",
    name: "Formals",
    tagline: "Occasion dressing with quiet drama",
    panelTone: "ink",
    sortOrder: 20,
  },
  {
    slug: "bridals",
    name: "Bridals",
    tagline: "Couture bridal and trousseau pieces",
    panelTone: "ivory",
    sortOrder: 30,
  },
  {
    slug: "mini-me",
    name: "Mini-Me",
    tagline: "Thoughtful luxury for little ones",
    panelTone: "rose",
    sortOrder: 40,
  },
  {
    slug: "home",
    name: "Home",
    tagline: "Textiles that soften living spaces",
    description: "Home textiles",
    panelTone: "sage",
    sortOrder: 50,
  },
];

/** 22 individual fabric / cloth codes. Noor and Nur are distinct records. */
export const INITIAL_FABRIC_CODE_DEFINITIONS = [
  "Raya",
  "Nina",
  "Noor",
  "Nur",
  "Ria",
  "Lyra",
  "Eza",
  "Ara",
  "Ayla",
  "Lana",
  "Kaya",
  "Tara",
  "Liana",
  "Alaya",
  "Ziva",
  "Nora",
  "Mila",
  "Amelia",
  "Falisha",
  "Nuril",
  "Salena",
  "Elanoor",
] as const;

export const INITIAL_CATEGORY_SLUGS = INITIAL_CATEGORY_DEFINITIONS.map(
  (category) => category.slug,
);

export const INITIAL_FABRIC_CODES: readonly string[] = [
  ...INITIAL_FABRIC_CODE_DEFINITIONS,
];

export interface SeedCatalogTaxonomyOptions {
  /**
   * Test-only fault injection. Production seed never sets this.
   * Throws after the named stage to verify transactional rollback.
   */
  injectFailureAfter?: "categories" | "fabrics";
}

export interface SeedCatalogTaxonomyResult {
  categorySlugs: string[];
  fabricCodes: string[];
  categoryCount: number;
  fabricCodeCount: number;
}

async function seedCatalogTaxonomyInTransaction(
  tx: CatalogSeedTransactionClient,
  options?: SeedCatalogTaxonomyOptions,
): Promise<SeedCatalogTaxonomyResult> {
  for (const category of INITIAL_CATEGORY_DEFINITIONS) {
    await tx.category.upsert({
      where: { slug: category.slug },
      create: {
        slug: category.slug,
        name: category.name,
        tagline: category.tagline,
        description: category.description,
        panelTone: category.panelTone,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      update: {
        name: category.name,
        tagline: category.tagline,
        description: category.description ?? null,
        panelTone: category.panelTone,
        sortOrder: category.sortOrder,
        isActive: true,
      },
    });
  }

  if (options?.injectFailureAfter === "categories") {
    throw new Error("Simulated catalog seed failure after categories upsert.");
  }

  for (const code of INITIAL_FABRIC_CODE_DEFINITIONS) {
    await tx.fabricCode.upsert({
      where: { code },
      create: {
        code,
        name: code,
        isActive: true,
      },
      update: {
        name: code,
        isActive: true,
      },
    });
  }

  if (options?.injectFailureAfter === "fabrics") {
    throw new Error("Simulated catalog seed failure after fabrics upsert.");
  }

  const categories = await tx.category.findMany({
    where: { slug: { in: [...INITIAL_CATEGORY_SLUGS] } },
    orderBy: { slug: "asc" },
    select: { slug: true },
  });
  const fabrics = await tx.fabricCode.findMany({
    where: { code: { in: [...INITIAL_FABRIC_CODES] } },
    orderBy: { code: "asc" },
    select: { code: true },
  });

  if (categories.length !== INITIAL_CATEGORY_DEFINITIONS.length) {
    throw new Error(
      "Catalog seed integrity error: initial categories were not fully upserted.",
    );
  }
  if (fabrics.length !== INITIAL_FABRIC_CODE_DEFINITIONS.length) {
    throw new Error(
      "Catalog seed integrity error: initial fabric codes were not fully upserted.",
    );
  }

  return {
    categorySlugs: categories.map((row) => row.slug),
    fabricCodes: fabrics.map((row) => row.code),
    categoryCount: categories.length,
    fabricCodeCount: fabrics.length,
  };
}

/**
 * Idempotent catalog taxonomy seed (categories + fabric codes).
 * - Upserts only the approved initial set by stable slug/code
 * - Never deletes manually created categories or fabric codes
 * - Never creates products, users, staff profiles, or role assignments
 * - Separate from the RBAC seed
 */
export async function seedCatalogTaxonomy(
  prisma: PrismaClient,
  options?: SeedCatalogTaxonomyOptions,
): Promise<SeedCatalogTaxonomyResult> {
  return prisma.$transaction(async (tx) =>
    seedCatalogTaxonomyInTransaction(tx, options),
  );
}
