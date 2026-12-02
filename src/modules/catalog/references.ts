import { CatalogDomainError } from "@/modules/catalog/errors";

type RefClient = {
  category: {
    findUnique: (args: {
      where: { id: string };
      select: { id: true; isActive: true };
    }) => Promise<{ id: string; isActive: boolean } | null>;
  };
  fabricCode: {
    findUnique: (args: {
      where: { id: string };
      select: { id: true; isActive: true };
    }) => Promise<{ id: string; isActive: boolean } | null>;
  };
  product: {
    findMany: (args: {
      where: { id: { in: string[] } };
      select: { id: true; status: true };
    }) => Promise<Array<{ id: string; status: string }>>;
  };
};

export async function assertActiveCategory(
  tx: RefClient,
  categoryId: string,
): Promise<void> {
  const category = await tx.category.findUnique({
    where: { id: categoryId },
    select: { id: true, isActive: true },
  });
  if (!category) {
    throw new CatalogDomainError("NOT_FOUND", "Category not found.");
  }
  if (!category.isActive) {
    throw new CatalogDomainError(
      "INACTIVE_REFERENCE",
      "Category is inactive and cannot be assigned.",
    );
  }
}

export async function assertActiveFabricCode(
  tx: RefClient,
  fabricCodeId: string | null | undefined,
): Promise<void> {
  if (!fabricCodeId) {
    return;
  }
  const fabric = await tx.fabricCode.findUnique({
    where: { id: fabricCodeId },
    select: { id: true, isActive: true },
  });
  if (!fabric) {
    throw new CatalogDomainError("NOT_FOUND", "Fabric code not found.");
  }
  if (!fabric.isActive) {
    throw new CatalogDomainError(
      "INACTIVE_REFERENCE",
      "Fabric code is inactive and cannot be assigned.",
    );
  }
}

export async function assertRelatedProducts(
  tx: RefClient,
  productId: string,
  relatedProductIds: string[],
): Promise<void> {
  if (relatedProductIds.some((id) => id === productId)) {
    throw new CatalogDomainError(
      "VALIDATION",
      "A product cannot be related to itself.",
    );
  }

  const unique = new Set(relatedProductIds);
  if (unique.size !== relatedProductIds.length) {
    throw new CatalogDomainError(
      "VALIDATION",
      "relatedProductIds must be unique.",
    );
  }

  if (relatedProductIds.length === 0) {
    return;
  }

  const rows = await tx.product.findMany({
    where: { id: { in: relatedProductIds } },
    select: { id: true, status: true },
  });
  if (rows.length !== relatedProductIds.length) {
    throw new CatalogDomainError(
      "NOT_FOUND",
      "One or more related products were not found.",
    );
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}
