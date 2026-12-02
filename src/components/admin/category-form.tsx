"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createCategoryAdminAction,
  updateCategoryAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogCategoryDto } from "@/modules/catalog/types";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";

export function CategoryForm({
  mode,
  category,
}: {
  mode: "create" | "edit";
  category?: CatalogCategoryDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      const sortOrderRaw = String(formData.get("sortOrder") || "0");
      const sortOrder = Number.parseInt(sortOrderRaw, 10);
      if (!Number.isFinite(sortOrder) || sortOrder < 0) {
        setError("Sort order must be a non-negative integer.");
        return;
      }

      const payload = {
        categoryId: category?.id,
        name: String(formData.get("name") || ""),
        slug: String(formData.get("slug") || ""),
        tagline: String(formData.get("tagline") || "") || null,
        description: String(formData.get("description") || "") || null,
        panelTone: String(formData.get("panelTone") || "") || null,
        sortOrder,
      };

      const result =
        mode === "create"
          ? await createCategoryAdminAction(payload)
          : await updateCategoryAdminAction(payload);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.push("/admin/categories");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Name" htmlFor="name">
          <input
            id="name"
            name="name"
            required
            defaultValue={category?.name}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField
          label="Slug"
          htmlFor="slug"
          hint="Lowercase kebab-case only."
        >
          <input
            id="slug"
            name="slug"
            required
            defaultValue={category?.slug}
            className={adminInputClass}
          />
        </AdminField>
      </div>
      <AdminField label="Tagline" htmlFor="tagline">
        <input
          id="tagline"
          name="tagline"
          defaultValue={category?.tagline ?? ""}
          className={adminInputClass}
        />
      </AdminField>
      <AdminField label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={category?.description ?? ""}
          className={adminInputClass}
        />
      </AdminField>
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Panel tone" htmlFor="panelTone">
          <input
            id="panelTone"
            name="panelTone"
            defaultValue={category?.panelTone ?? ""}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField label="Sort order" htmlFor="sortOrder">
          <input
            id="sortOrder"
            name="sortOrder"
            type="number"
            min={0}
            step={1}
            required
            defaultValue={category?.sortOrder ?? 0}
            className={adminInputClass}
          />
        </AdminField>
      </div>
      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <AdminButton type="submit" disabled={pending}>
        {pending
          ? "Saving…"
          : mode === "create"
            ? "Create category"
            : "Save category"}
      </AdminButton>
    </form>
  );
}
