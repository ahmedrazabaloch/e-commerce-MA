import type {
  Category,
  FabricCode,
  Product,
  ProductRelation,
} from "@/generated/prisma/client";
import { serializePricePaisa } from "@/modules/catalog/money";
import type {
  CatalogCategoryDto,
  CatalogFabricCodeDto,
  CatalogProductDto,
} from "@/modules/catalog/types";

type ProductWithRelations = Product & {
  relationsFrom?: Pick<ProductRelation, "relatedProductId" | "sortOrder">[];
};

export function toCatalogProductDto(
  product: ProductWithRelations,
): CatalogProductDto {
  const related = [...(product.relationsFrom ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    specifications: product.specifications,
    categoryId: product.categoryId,
    fabricCodeId: product.fabricCodeId,
    pricingKind: product.pricingKind,
    pricePaisa: serializePricePaisa(product.pricePaisa),
    currency: product.currency,
    availability: product.availability,
    status: product.status,
    sizes: product.sizes,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    publishedAt: product.publishedAt,
    unpublishedAt: product.unpublishedAt,
    archivedAt: product.archivedAt,
    createdByUserId: product.createdByUserId,
    updatedByUserId: product.updatedByUserId,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    relatedProductIds: related.map((row) => row.relatedProductId),
  };
}

export function toCatalogCategoryDto(category: Category): CatalogCategoryDto {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    tagline: category.tagline,
    description: category.description,
    panelTone: category.panelTone,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

export function toCatalogFabricCodeDto(
  fabric: FabricCode,
): CatalogFabricCodeDto {
  return {
    id: fabric.id,
    code: fabric.code,
    name: fabric.name,
    description: fabric.description,
    isActive: fabric.isActive,
    createdAt: fabric.createdAt,
    updatedAt: fabric.updatedAt,
  };
}
