import { ProductCard } from "@/components/storefront/product-card";
import { EmptyState } from "@/components/storefront/empty-state";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";

type ProductGridProps = {
  products: StorefrontProduct[];
  emptyTitle: string;
  emptyDescription: string;
};

export function ProductGrid({
  products,
  emptyTitle,
  emptyDescription,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        primaryHref="/atelier"
        primaryLabel="Visit the atelier"
        secondaryHref="/custom-order"
        secondaryLabel="Custom order"
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.slug} product={product} />
      ))}
    </div>
  );
}
