"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  activateFabricCodeAdminAction,
  deactivateFabricCodeAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogFabricCodeDto } from "@/modules/catalog/types";
import { AdminButton } from "@/components/admin/ui";

export function FabricActivationControls({
  fabric,
}: {
  fabric: CatalogFabricCodeDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result = fabric.isActive
        ? await deactivateFabricCodeAdminAction(fabric.id)
        : await activateFabricCodeAdminAction(fabric.id);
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
        variant={fabric.isActive ? "danger" : "primary"}
        disabled={pending}
        onClick={toggle}
      >
        {fabric.isActive ? "Deactivate" : "Activate"}
      </AdminButton>
      {error ? (
        <p className="text-xs text-rose-800" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
