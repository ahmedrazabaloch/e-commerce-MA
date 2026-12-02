import { FabricForm } from "@/components/admin/fabric-form";
import {
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/ui";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminNewFabricPage() {
  await requireAdminCatalogPageAccess("/admin/fabrics/new");

  return (
    <div className="space-y-6 pb-6">
      <AdminPageHeader
        title="New fabric code"
        description="Codes are distinct and preserved exactly (for example, Noor and Nur stay different). Activation is managed after create from the fabric codes list or edit page."
        actions={
          <AdminLinkButton href="/admin/fabrics" variant="secondary">
            Back to fabric codes
          </AdminLinkButton>
        }
      />
      <AdminPanel>
        <FabricForm mode="create" />
      </AdminPanel>
    </div>
  );
}
