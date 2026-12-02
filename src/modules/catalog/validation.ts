import { z } from "zod";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  assertPricingConsistency,
  CATALOG_CURRENCY_PKR,
  parsePricePaisaInput,
} from "@/modules/catalog/money";

const pricingKindSchema = z.enum(["FIXED", "QUOTATION"]);
const availabilitySchema = z.enum(["AVAILABLE", "MADE_TO_ORDER"]);

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FABRIC_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const SIZE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 .\-/]{0,31}$/;

const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(SLUG_PATTERN, "slug must be lowercase kebab-case");

const sizeSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(SIZE_PATTERN, "invalid size token");

const pricePaisaInputSchema = z.union([
  z.bigint(),
  z.string().regex(/^\d+$/),
  z.null(),
]);

export const createProductInputSchema = z
  .object({
    slug: slugSchema,
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(20_000),
    specifications: z.string().trim().max(20_000).optional().nullable(),
    categoryId: z.string().min(1),
    fabricCodeId: z.string().min(1).optional().nullable(),
    pricingKind: pricingKindSchema,
    pricePaisa: pricePaisaInputSchema.optional(),
    currency: z.literal(CATALOG_CURRENCY_PKR).default(CATALOG_CURRENCY_PKR),
    availability: availabilitySchema,
    sizes: z.array(sizeSchema).default([]),
    seoTitle: z.string().trim().max(200).optional().nullable(),
    seoDescription: z.string().trim().max(500).optional().nullable(),
    relatedProductIds: z.array(z.string().min(1)).default([]),
    actorUserId: z.string().min(1),
  })
  .superRefine((value, ctx) => {
    const uniqueSizes = new Set(value.sizes);
    if (uniqueSizes.size !== value.sizes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["sizes"],
        message: "sizes must be unique",
      });
    }
    const uniqueRelated = new Set(value.relatedProductIds);
    if (uniqueRelated.size !== value.relatedProductIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedProductIds"],
        message: "relatedProductIds must be unique",
      });
    }
  });

export const updateProductInputSchema = z
  .object({
    productId: z.string().min(1),
    slug: slugSchema.optional(),
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().min(1).max(20_000).optional(),
    specifications: z.string().trim().max(20_000).optional().nullable(),
    categoryId: z.string().min(1).optional(),
    fabricCodeId: z.string().min(1).optional().nullable(),
    pricingKind: pricingKindSchema.optional(),
    pricePaisa: pricePaisaInputSchema.optional(),
    currency: z.literal(CATALOG_CURRENCY_PKR).optional(),
    availability: availabilitySchema.optional(),
    sizes: z.array(sizeSchema).optional(),
    seoTitle: z.string().trim().max(200).optional().nullable(),
    seoDescription: z.string().trim().max(500).optional().nullable(),
    actorUserId: z.string().min(1),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.sizes) {
      const uniqueSizes = new Set(value.sizes);
      if (uniqueSizes.size !== value.sizes.length) {
        ctx.addIssue({
          code: "custom",
          path: ["sizes"],
          message: "sizes must be unique",
        });
      }
    }
  });

export const setRelatedProductsInputSchema = z.object({
  productId: z.string().min(1),
  relatedProductIds: z.array(z.string().min(1)),
  actorUserId: z.string().min(1),
});

export const categoryWriteSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().max(5_000).optional().nullable(),
  panelTone: z.string().trim().max(40).optional().nullable(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  actorUserId: z.string().min(1),
});

export const fabricWriteSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(64)
    .regex(FABRIC_CODE_PATTERN, "invalid fabric code"),
  name: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(5_000).optional().nullable(),
  actorUserId: z.string().min(1),
});

export function parseOrThrow<T>(
  schema: z.ZodType<T>,
  input: unknown,
  message = "Invalid catalog input.",
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new CatalogDomainError(
      "VALIDATION",
      `${message} ${result.error.issues.map((issue) => issue.message).join("; ")}`,
    );
  }
  return result.data;
}

export function normalizePricingFields(input: {
  pricingKind: "FIXED" | "QUOTATION";
  pricePaisa?: bigint | string | null;
  currency?: string;
}): {
  pricingKind: "FIXED" | "QUOTATION";
  pricePaisa: bigint | null;
  currency: string;
} {
  const pricePaisa = parsePricePaisaInput(
    input.pricePaisa === undefined ? null : input.pricePaisa,
  );
  const currency = input.currency ?? CATALOG_CURRENCY_PKR;
  assertPricingConsistency({
    pricingKind: input.pricingKind,
    pricePaisa,
    currency,
  });
  return {
    pricingKind: input.pricingKind,
    pricePaisa,
    currency,
  };
}
