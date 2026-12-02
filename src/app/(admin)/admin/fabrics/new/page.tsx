import Link from "next/link";
import { FabricForm } from "@/components/admin/fabric-form";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminNewFabricPage() {
  await requireAdminCatalogPageAccess("/admin/fabrics/new");

  return (
    <div>
      <AdminPageHeader
        title="New fabric code"
        description="Codes are case-sensitive uniqueness keys in the catalog."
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
        <FabricForm mode="create" />
      </AdminPanel>
    </div>
  );
}
