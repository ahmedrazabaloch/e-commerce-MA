"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";
import {
  activateFabricCodeAdminAction,
  deactivateFabricCodeAdminAction,
} from "@/modules/catalog/admin/actions";
import type { CatalogFabricCodeDto } from "@/modules/catalog/types";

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
      const deactivating = fabric.isActive;
      const result = deactivating
        ? await deactivateFabricCodeAdminAction(fabric.id)
        : await activateFabricCodeAdminAction(fabric.id);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-fabric-activation",
        });
        setError(result.error);
        return;
      }
      notifyAdminMutationSuccess(
        deactivating ? "Fabric code deactivated." : "Fabric code activated.",
        { id: `admin-fabric-activation-${fabric.id}` },
      );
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
        <p className="text-xs text-rose-800" aria-hidden="true">
          {error}
        </p>
      ) : null}
    </div>
  );
}
