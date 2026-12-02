import Link from "next/link";
import { notFound } from "next/navigation";
import { FabricForm } from "@/components/admin/fabric-form";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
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

  return (
    <div>
      <AdminPageHeader
        title="Edit fabric code"
        description={fabric.code}
        actions={
          <Link
            href="/admin/fabrics"
            className="text-sm text-stone-600 hover:underline"
          >
            Back to fabric codes
          </Link>
        }
      />
      <AdminPanel>
        <FabricForm mode="edit" fabric={fabric} />
      </AdminPanel>
    </div>
  );
}
