import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { ReelsManager } from "@/components/admin/reels-manager";
import { requireAdminHomepagePageAccess } from "@/modules/storefront/hero/page-access";
import { REEL_MAX_COUNT } from "@/modules/storefront/reels/constants";
import { listHomepageReels } from "@/modules/storefront/reels/reel-service";
import { isHomepageReelSchemaUnavailable } from "@/modules/storefront/reels/schema-availability";

export default async function AdminHomepageReelsPage() {
  const { prisma } = await requireAdminHomepagePageAccess(
    "/admin/homepage/reels",
  );

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let initialReels: Awaited<ReturnType<typeof listHomepageReels>> = [];

  try {
    initialReels = await listHomepageReels(prisma);
  } catch (error: unknown) {
    if (isHomepageReelSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Homepage reel tables are not available yet. Apply the homepage reels migration before managing database-backed clips. The public storefront continues to use the static demo reels.";
    } else {
      throw error;
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Reels"
        description={`Homepage → Reels. Manage up to ${REEL_MAX_COUNT} MP4 showcase clips (40 MB each). Successful uploads are immediately public. Requires admin.homepage.manage.`}
      />

      {!schemaReady ? (
        <AdminPanel className="mb-6">
          <p className="text-foreground text-sm font-medium">
            Database activation pending
          </p>
          <p className="text-muted-foreground mt-2 text-sm">{schemaMessage}</p>
        </AdminPanel>
      ) : null}

      <ReelsManager
        initialReels={initialReels}
        schemaReady={schemaReady}
        schemaMessage={schemaMessage}
      />
    </div>
  );
}
