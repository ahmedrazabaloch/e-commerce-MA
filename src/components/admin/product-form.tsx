"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createProductAdminAction,
  updateProductAdminAction,
} from "@/modules/catalog/admin/actions";
import {
  nextSlugFromNameChange,
  slugifyCatalogName,
} from "@/modules/catalog/slugify";
import type {
  CatalogCategoryDto,
  CatalogFabricCodeDto,
  CatalogProductDto,
} from "@/modules/catalog/types";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";

function paisaToRupeesLabel(pricePaisa: string | null): string {
  if (!pricePaisa) return "";
  const paisa = BigInt(pricePaisa);
  const rupees = paisa / 100n;
  const rem = paisa % 100n;
  if (rem === 0n) return rupees.toString();
  return `${rupees}.${rem.toString().padStart(2, "0")}`;
}

function rupeesInputToPaisa(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error("Price must be a non-negative PKR amount.");
  }
  const [whole, fraction = ""] = trimmed.split(".");
  const paisa = BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
  return paisa.toString();
}

export function ProductForm({
  mode,
  product,
  categories,
  fabrics,
  relatedOptions,
}: {
  mode: "create" | "edit";
  product?: CatalogProductDto;
  categories: CatalogCategoryDto[];
  fabrics: CatalogFabricCodeDto[];
  relatedOptions: CatalogProductDto[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === "edit");
  const [pricingKind, setPricingKind] = useState<"FIXED" | "QUOTATION">(
    product?.pricingKind ?? "FIXED",
  );
  const [selectedRelated, setSelectedRelated] = useState<string[]>(
    product?.relatedProductIds ?? [],
  );

  const activeCategories = useMemo(
    () =>
      categories.filter(
        (item) => item.isActive || item.id === product?.categoryId,
      ),
    [categories, product?.categoryId],
  );
  const activeFabrics = useMemo(
    () =>
      fabrics.filter(
        (item) => item.isActive || item.id === product?.fabricCodeId,
      ),
    [fabrics, product?.fabricCodeId],
  );

  function onNameChange(nextName: string) {
    setName(nextName);
    setSlug((current) =>
      nextSlugFromNameChange({
        name: nextName,
        currentSlug: current,
        slugManuallyEdited,
      }),
    );
  }

  function onSlugChange(nextSlug: string) {
    setSlugManuallyEdited(true);
    setSlug(nextSlug);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      try {
        const kind = String(formData.get("pricingKind") || "FIXED") as
          "FIXED" | "QUOTATION";
        const rupees = String(formData.get("pricePkr") || "");
        const pricePaisa = kind === "FIXED" ? rupeesInputToPaisa(rupees) : null;
        if (
          kind === "FIXED" &&
          (pricePaisa === null || BigInt(pricePaisa) <= 0n)
        ) {
          throw new Error("FIXED products require a positive PKR price.");
        }

        const sizesRaw = String(formData.get("sizes") || "");
        const sizes = sizesRaw
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);

        const payload = {
          productId: product?.id,
          name: String(formData.get("name") || ""),
          slug: String(formData.get("slug") || ""),
          description: String(formData.get("description") || ""),
          specifications: String(formData.get("specifications") || "") || null,
          categoryId: String(formData.get("categoryId") || ""),
          fabricCodeId: String(formData.get("fabricCodeId") || "") || null,
          pricingKind: kind,
          pricePaisa,
          currency: "PKR",
          availability: String(formData.get("availability") || "AVAILABLE"),
          sizes,
          seoTitle: String(formData.get("seoTitle") || "") || null,
          seoDescription: String(formData.get("seoDescription") || "") || null,
          relatedProductIds: mode === "create" ? selectedRelated : undefined,
        };

        const result =
          mode === "create"
            ? await createProductAdminAction(payload)
            : await updateProductAdminAction(payload);

        if (!result.ok) {
          setError(result.error);
          return;
        }

        router.push(`/admin/products/${result.data.id}`);
        router.refresh();
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "Unable to save product.",
        );
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate={false}>
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Product name" htmlFor="name">
          <input
            id="name"
            name="name"
            required
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField
          label="Slug"
          htmlFor="slug"
          hint={
            slugManuallyEdited
              ? "Lowercase kebab-case. Manually edited — no longer auto-updated from the name."
              : "Lowercase kebab-case. Auto-filled from the product name until you edit it."
          }
        >
          <input
            id="slug"
            name="slug"
            required
            value={slug}
            onChange={(event) => onSlugChange(event.target.value)}
            onBlur={() => {
              if (!slugManuallyEdited && name) {
                const generated = slugifyCatalogName(name);
                if (generated) {
                  setSlug(generated);
                }
              }
            }}
            className={adminInputClass}
          />
        </AdminField>
      </div>

      <AdminField label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          required
          rows={5}
          defaultValue={product?.description}
          className={adminInputClass}
        />
      </AdminField>

      <AdminField label="Specifications" htmlFor="specifications">
        <textarea
          id="specifications"
          name="specifications"
          rows={3}
          defaultValue={product?.specifications ?? ""}
          className={adminInputClass}
        />
      </AdminField>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Category" htmlFor="categoryId">
          <select
            id="categoryId"
            name="categoryId"
            required
            defaultValue={product?.categoryId}
            className={adminInputClass}
          >
            <option value="">Select category</option>
            {activeCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label="Fabric code (optional)" htmlFor="fabricCodeId">
          <select
            id="fabricCodeId"
            name="fabricCodeId"
            defaultValue={product?.fabricCodeId ?? ""}
            className={adminInputClass}
          >
            <option value="">None</option>
            {activeFabrics.map((fabric) => (
              <option key={fabric.id} value={fabric.id}>
                {fabric.code}
                {fabric.name ? ` — ${fabric.name}` : ""}
              </option>
            ))}
          </select>
        </AdminField>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Pricing kind" htmlFor="pricingKind">
          <select
            id="pricingKind"
            name="pricingKind"
            value={pricingKind}
            onChange={(event) =>
              setPricingKind(event.target.value as "FIXED" | "QUOTATION")
            }
            className={adminInputClass}
          >
            <option value="FIXED">FIXED</option>
            <option value="QUOTATION">QUOTATION</option>
          </select>
        </AdminField>
        <AdminField
          label="Price (PKR)"
          htmlFor="pricePkr"
          hint="Stored as integer paisa. Leave blank for quotation."
        >
          <input
            id="pricePkr"
            name="pricePkr"
            inputMode="decimal"
            disabled={pricingKind === "QUOTATION"}
            defaultValue={paisaToRupeesLabel(product?.pricePaisa ?? null)}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField label="Availability" htmlFor="availability">
          <select
            id="availability"
            name="availability"
            defaultValue={product?.availability ?? "AVAILABLE"}
            className={adminInputClass}
          >
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="MADE_TO_ORDER">MADE_TO_ORDER</option>
          </select>
        </AdminField>
      </div>

      <AdminField
        label="Sizes"
        htmlFor="sizes"
        hint="Comma-separated, e.g. XS, S, M, L"
      >
        <input
          id="sizes"
          name="sizes"
          defaultValue={(product?.sizes ?? []).join(", ")}
          className={adminInputClass}
        />
      </AdminField>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="SEO title" htmlFor="seoTitle">
          <input
            id="seoTitle"
            name="seoTitle"
            defaultValue={product?.seoTitle ?? ""}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField label="SEO description" htmlFor="seoDescription">
          <input
            id="seoDescription"
            name="seoDescription"
            defaultValue={product?.seoDescription ?? ""}
            className={adminInputClass}
          />
        </AdminField>
      </div>

      {mode === "create" ? (
        <AdminField
          label="Related products"
          htmlFor="related"
          hint="Optional. Managed separately after create as well."
        >
          <select
            id="related"
            multiple
            value={selectedRelated}
            onChange={(event) =>
              setSelectedRelated(
                Array.from(event.target.selectedOptions).map(
                  (option) => option.value,
                ),
              )
            }
            className={`${adminInputClass} min-h-32`}
          >
            {relatedOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.slug})
              </option>
            ))}
          </select>
        </AdminField>
      ) : null}

      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <AdminButton type="submit" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create draft"
              : "Save changes"}
        </AdminButton>
      </div>
    </form>
  );
}
