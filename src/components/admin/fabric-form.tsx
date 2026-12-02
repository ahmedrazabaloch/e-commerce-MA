"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createFabricCodeAdminAction,
  updateFabricCodeAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogFabricCodeDto } from "@/modules/catalog/types";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";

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
        setError(result.error);
        return;
      }

      router.push("/admin/fabrics");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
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
      <AdminField label="Display name" htmlFor="name">
        <input
          id="name"
          name="name"
          defaultValue={fabric?.name ?? ""}
          className={adminInputClass}
        />
      </AdminField>
      <AdminField label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={fabric?.description ?? ""}
          className={adminInputClass}
        />
      </AdminField>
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
            ? "Create fabric code"
            : "Save fabric code"}
      </AdminButton>
    </form>
  );
}
