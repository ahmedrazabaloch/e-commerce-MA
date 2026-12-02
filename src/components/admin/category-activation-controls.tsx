"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";
import {
  activateCategoryAdminAction,
  deactivateCategoryAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogCategoryDto } from "@/modules/catalog/types";

export function CategoryActivationControls({
  category,
}: {
  category: CatalogCategoryDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const deactivating = category.isActive;
      const result = deactivating
        ? await deactivateCategoryAdminAction(category.id)
        : await activateCategoryAdminAction(category.id);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-category-activation",
        });
        setError(result.error);
        return;
      }
      notifyAdminMutationSuccess(
        deactivating ? "Category deactivated." : "Category activated.",
        { id: `admin-category-activation-${category.id}` },
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <AdminButton
        type="button"
        variant={category.isActive ? "danger" : "primary"}
        disabled={pending}
        onClick={toggle}
      >
        {category.isActive ? "Deactivate" : "Activate"}
      </AdminButton>
      {error ? (
        <p className="text-xs text-rose-800" aria-hidden="true">
          {error}
        </p>
      ) : null}
    </div>
  );
}
