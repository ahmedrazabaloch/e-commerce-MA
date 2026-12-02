"use client";

import { useState, useTransition, type FormEvent } from "react";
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
import {
  createCategoryAdminAction,
  updateCategoryAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogCategoryDto } from "@/modules/catalog/types";

/** Lightweight field grouping inside an outer AdminPanel (avoids nested panels). */
function CategoryFormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border space-y-4 rounded-sm border p-4 sm:p-5">
      <h2 className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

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
  const [errorFromServer, setErrorFromServer] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    setError(null);
    setErrorFromServer(false);

    startTransition(async () => {
      const sortOrderRaw = String(formData.get("sortOrder") || "0");
      const sortOrder = Number.parseInt(sortOrderRaw, 10);
      if (!Number.isFinite(sortOrder) || sortOrder < 0) {
        setError("Sort order must be a non-negative integer.");
        setErrorFromServer(false);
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
        notifyAdminMutationFailure(result, { id: "admin-category-save" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }

      notifyAdminMutationSuccess(
        mode === "create" ? "Category created." : "Category updated.",
        { id: `admin-category-save-${result.data.id}` },
      );
      router.push("/admin/categories");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <CategoryFormSection title="Identity">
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
      </CategoryFormSection>

      <CategoryFormSection title="Content">
        <div className="space-y-4">
          <AdminField
            label="Tagline"
            htmlFor="tagline"
            hint="Optional short line shown with the category."
          >
            <input
              id="tagline"
              name="tagline"
              defaultValue={category?.tagline ?? ""}
              className={adminInputClass}
            />
          </AdminField>
          <AdminField
            label="Description"
            htmlFor="description"
            hint="Optional longer copy for category merchandising."
          >
            <textarea
              id="description"
              name="description"
              rows={4}
              defaultValue={category?.description ?? ""}
              className={adminInputClass}
            />
          </AdminField>
        </div>
      </CategoryFormSection>

      <CategoryFormSection title="Display & order">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Panel tone"
            htmlFor="panelTone"
            hint="Optional storefront panel accent token."
          >
            <input
              id="panelTone"
              name="panelTone"
              defaultValue={category?.panelTone ?? ""}
              className={adminInputClass}
            />
          </AdminField>
          <AdminField
            label="Sort order"
            htmlFor="sortOrder"
            hint="Non-negative integer. Lower values appear first."
          >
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
      </CategoryFormSection>

      {error ? (
        <p
          className="border-destructive/25 bg-destructive/10 text-destructive rounded-sm border px-3 py-2 text-sm"
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
        >
          {error}
        </p>
      ) : null}

      <div className="border-border bg-card sticky bottom-0 z-10 -mx-1 flex gap-2 border-t px-1 py-3">
        <AdminButton type="submit" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create category"
              : "Save category"}
        </AdminButton>
      </div>
    </form>
  );
}
