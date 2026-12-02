"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";
import {
  archiveProductAdminAction,
  publishProductAdminAction,
  restoreProductAdminAction,
  unpublishProductAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogAdminResult } from "@/modules/catalog/admin/result";
import type { CatalogProductDto } from "@/modules/catalog/types";

export function ProductLifecycleControls({
  product,
}: {
  product: CatalogProductDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: (
      productId: string,
    ) => Promise<CatalogAdminResult<CatalogProductDto>>,
    successMessage: string,
    toastId: string,
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action(product.id);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: toastId });
        setError(result.error);
        return;
      }
      notifyAdminMutationSuccess(successMessage, {
        id: `${toastId}-${result.data.id}`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {product.status === "DRAFT" || product.status === "UNPUBLISHED" ? (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                publishProductAdminAction,
                "Product published.",
                "admin-product-publish",
              )
            }
          >
            Publish
          </AdminButton>
        ) : null}
        {product.status === "PUBLISHED" ? (
          <AdminButton
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              run(
                unpublishProductAdminAction,
                "Product unpublished.",
                "admin-product-unpublish",
              )
            }
          >
            Unpublish
          </AdminButton>
        ) : null}
        {product.status !== "ARCHIVED" ? (
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() =>
              run(
                archiveProductAdminAction,
                "Product archived.",
                "admin-product-archive",
              )
            }
          >
            Archive
          </AdminButton>
        ) : (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                restoreProductAdminAction,
                "Product restored.",
                "admin-product-restore",
              )
            }
          >
            Restore
          </AdminButton>
        )}
      </div>
      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          aria-hidden="true"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
