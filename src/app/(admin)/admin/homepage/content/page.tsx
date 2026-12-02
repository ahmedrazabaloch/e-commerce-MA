import { HomepageContentManager } from "@/components/admin/homepage-content-manager";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { requireAdminHomepagePageAccess } from "@/modules/storefront/hero/page-access";
import { ensureAndListHomepageContent } from "@/modules/storefront/homepage-content/content-service";
import type { HomepageContentItemDto } from "@/modules/storefront/homepage-content/dto";
import { isHomepageContentSchemaUnavailable } from "@/modules/storefront/homepage-content/schema-availability";

export default async function AdminHomepageContentPage() {
  const { prisma } = await requireAdminHomepagePageAccess(
    "/admin/homepage/content",
  );

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let initialItems: HomepageContentItemDto[] = [];

  try {
    initialItems = await ensureAndListHomepageContent(prisma);
  } catch (error: unknown) {
    if (isHomepageContentSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Homepage content tables are not available yet. Apply the additive homepage content migration before managing these sections. The public storefront continues to display the branded Coming Soon defaults.";
    } else {
      throw error;
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Homepage Content"
        description="Homepage → Homepage Content. Manage Coming Soon panels and uploaded photography for Just from the Atelier, Product Detail Template Preview, Private Appointments, and Brand Introduction. Requires admin.homepage.manage."
      />

      {!schemaReady ? (
        <AdminPanel className="mb-6">
          <p className="text-foreground text-sm font-medium">
            Database activation pending
          </p>
          <p className="text-muted-foreground mt-2 text-sm">{schemaMessage}</p>
        </AdminPanel>
      ) : null}

      <HomepageContentManager
        initialItems={initialItems}
        schemaReady={schemaReady}
      />
    </div>
  );
}
