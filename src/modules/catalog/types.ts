import type {
  ProductAvailability,
  ProductPricingKind,
  ProductStatus,
} from "@/generated/prisma/client";

/** Admin/domain product DTO — pricePaisa is a digit string for JSON safety. */
export type CatalogProductDto = {
  id: string;
  slug: string;
  name: string;
  description: string;
  specifications: string | null;
  categoryId: string;
  fabricCodeId: string | null;
  pricingKind: ProductPricingKind;
  pricePaisa: string | null;
  currency: string;
  availability: ProductAvailability;
  status: ProductStatus;
  sizes: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date | null;
  unpublishedAt: Date | null;
  archivedAt: Date | null;
  createdByUserId: string | null;
  updatedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  relatedProductIds: string[];
};

export type CatalogCategoryDto = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  panelTone: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CatalogFabricCodeDto = {
  id: string;
  code: string;
  name: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminProductListFilter = {
  status?: ProductStatus | ProductStatus[];
  categoryId?: string;
  fabricCodeId?: string;
  /** Case-insensitive contains match on name or slug. */
  search?: string;
  includeArchived?: boolean;
  take?: number;
  skip?: number;
};
