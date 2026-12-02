"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";
import { setRelatedProductsAdminAction } from "@/modules/catalog/admin/actions";
import type { CatalogProductDto } from "@/modules/catalog/types";

export function RelatedProductsForm({
  product,
  options,
}: {
  product: CatalogProductDto;
  options: CatalogProductDto[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(product.relatedProductIds);

  function onSubmit(formData: FormData) {
    void formData;
    setError(null);
    startTransition(async () => {
      const result = await setRelatedProductsAdminAction({
        productId: product.id,
        relatedProductIds: selected,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-related",
        });
        setError(result.error);
        return;
      }
      notifyAdminMutationSuccess("Related products updated.", {
        id: `admin-product-related-${product.id}`,
      });
      router.refresh();
    });
  }

  return (
    <form action={onSubmit} className="space-y-4">
      <AdminField
        label="Related products"
        htmlFor="relatedProductIds"
        hint="Hold Ctrl/Cmd to select multiple. Self-links are rejected by domain rules."
      >
        <select
          id="relatedProductIds"
          multiple
          value={selected}
          onChange={(event) =>
            setSelected(
              Array.from(event.target.selectedOptions).map(
                (option) => option.value,
              ),
            )
          }
          className={`${adminInputClass} min-h-40`}
        >
          {options
            .filter((item) => item.id !== product.id)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.slug}) — {item.status}
              </option>
            ))}
        </select>
      </AdminField>
      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          aria-hidden="true"
        >
          {error}
        </p>
      ) : null}
      <AdminButton type="submit" disabled={pending}>
        {pending ? "Saving…" : "Update related products"}
      </AdminButton>
    </form>
  );
}
