"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveProductAdminAction,
  publishProductAdminAction,
  restoreProductAdminAction,
  unpublishProductAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogProductDto } from "@/modules/catalog/types";
import { AdminButton } from "@/components/admin/ui";

export function ProductLifecycleControls({
  product,
}: {
  product: CatalogProductDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: (productId: string) => Promise<{ ok: boolean; error?: string }>,
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action(product.id);
      if (!result.ok) {
        setError(result.error ?? "Lifecycle action failed.");
        return;
      }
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
            onClick={() => run(publishProductAdminAction)}
          >
            Publish
          </AdminButton>
        ) : null}
        {product.status === "PUBLISHED" ? (
          <AdminButton
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => run(unpublishProductAdminAction)}
          >
            Unpublish
          </AdminButton>
        ) : null}
        {product.status !== "ARCHIVED" ? (
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => run(archiveProductAdminAction)}
          >
            Archive
          </AdminButton>
        ) : (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() => run(restoreProductAdminAction)}
          >
            Restore
          </AdminButton>
        )}
      </div>
      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
