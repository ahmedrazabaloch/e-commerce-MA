"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  activateCategoryAdminAction,
  deactivateCategoryAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogCategoryDto } from "@/modules/catalog/types";
import { AdminButton } from "@/components/admin/ui";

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
      const result = category.isActive
        ? await deactivateCategoryAdminAction(category.id)
        : await activateCategoryAdminAction(category.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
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
        <p className="text-xs text-rose-800" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
