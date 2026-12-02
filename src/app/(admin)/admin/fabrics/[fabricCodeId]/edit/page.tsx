import { notFound } from "next/navigation";
import { FabricActivationControls } from "@/components/admin/fabric-activation-controls";
import { FabricForm } from "@/components/admin/fabric-form";
import {
  AdminDetailField,
  AdminDetailSection,
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
} from "@/components/admin/ui";
import { adminGetFabricCode } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";
import { CatalogDomainError } from "@/modules/catalog/errors";

type Params = Promise<{ fabricCodeId: string }>;

export default async function AdminEditFabricPage({
  params,
}: {
  params: Params;
}) {
  const { fabricCodeId } = await params;
  const { prisma, claims } = await requireAdminCatalogPageAccess(
    `/admin/fabrics/${fabricCodeId}/edit`,
  );

  let fabric;
  try {
    fabric = await adminGetFabricCode(prisma, claims, fabricCodeId);
  } catch (error: unknown) {
    if (error instanceof CatalogDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const statusKey = fabric.isActive ? "ACTIVE" : "INACTIVE";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Edit fabric code"
        description={`${fabric.code} · catalog fields below. Activation stays separate from the form.`}
        actions={
          <AdminLinkButton href="/admin/fabrics" variant="secondary">
            Back to fabric codes
          </AdminLinkButton>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(16rem,0.85fr)] lg:items-start">
        <div className="space-y-4">
          <AdminDetailSection title="Overview">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Code">{fabric.code}</AdminDetailField>
              <AdminDetailField label="Display name">
                {fabric.name?.trim() || "—"}
              </AdminDetailField>
              <AdminDetailField label="Created">
                {new Date(fabric.createdAt).toLocaleString()}
              </AdminDetailField>
              <AdminDetailField label="Updated">
                {new Date(fabric.updatedAt).toLocaleString()}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminPanel>
            <p className="text-muted-foreground mb-4 text-sm">
              Editable catalog fields. Save does not change active/inactive
              status.
            </p>
            <FabricForm mode="edit" fabric={fabric} />
          </AdminPanel>
        </div>

        <AdminDetailSection
          title="Status"
          className="lg:sticky lg:top-16 lg:self-start"
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={statusKey} />
          </div>
          <p className="text-muted-foreground text-sm">
            Use activate/deactivate here or on the fabric codes list. These
            actions are separate from saving catalog fields.
          </p>
          <FabricActivationControls fabric={fabric} />
        </AdminDetailSection>
      </div>
    </div>
  );
}
