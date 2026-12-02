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
  createFabricCodeAdminAction,
  updateFabricCodeAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogFabricCodeDto } from "@/modules/catalog/types";

/** Lightweight field grouping inside an outer AdminPanel (avoids nested panels). */
function FabricFormSection({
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

export function FabricForm({
  mode,
  fabric,
}: {
  mode: "create" | "edit";
  fabric?: CatalogFabricCodeDto;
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
      const payload = {
        fabricCodeId: fabric?.id,
        code: String(formData.get("code") || ""),
        name: String(formData.get("name") || "") || null,
        description: String(formData.get("description") || "") || null,
      };

      const result =
        mode === "create"
          ? await createFabricCodeAdminAction(payload)
          : await updateFabricCodeAdminAction(payload);

      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-fabric-save" });
        setError(result.error);
        return;
      }

      notifyAdminMutationSuccess(
        mode === "create" ? "Fabric code created." : "Fabric code updated.",
        { id: `admin-fabric-save-${result.data.id}` },
      );
      router.push("/admin/fabrics");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FabricFormSection title="Identity">
        <AdminField
          label="Code"
          htmlFor="code"
          hint="Distinct codes are preserved exactly (e.g. Noor and Nur)."
        >
          <input
            id="code"
            name="code"
            required
            defaultValue={fabric?.code}
            className={adminInputClass}
          />
        </AdminField>
        <AdminField
          label="Display name"
          htmlFor="name"
          hint="Optional customer-facing label for this fabric code."
        >
          <input
            id="name"
            name="name"
            defaultValue={fabric?.name ?? ""}
            className={adminInputClass}
          />
        </AdminField>
      </FabricFormSection>

      <FabricFormSection title="Details">
        <AdminField
          label="Description"
          htmlFor="description"
          hint="Optional notes for staff and merchandising context."
        >
          <textarea
            id="description"
            name="description"
            rows={3}
            defaultValue={fabric?.description ?? ""}
            className={adminInputClass}
          />
        </AdminField>
      </FabricFormSection>

      {error ? (
        <p
          className="border-destructive/25 bg-destructive/10 text-destructive rounded-sm border px-3 py-2 text-sm"
          aria-hidden="true"
        >
          {error}
        </p>
      ) : null}

      <div className="border-border bg-card sticky bottom-0 z-10 -mx-1 flex gap-2 border-t px-1 py-3">
        <AdminButton type="submit" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create fabric code"
              : "Save fabric code"}
        </AdminButton>
      </div>
    </form>
  );
}
