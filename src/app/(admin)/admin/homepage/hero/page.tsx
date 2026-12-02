import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { HeroSlidesManager } from "@/components/admin/hero-slides-manager";
import { listHomepageHeroSlides } from "@/modules/storefront/hero/slide-service";
import { requireAdminHomepagePageAccess } from "@/modules/storefront/hero/page-access";
import { isHomepageHeroSchemaUnavailable } from "@/modules/storefront/hero/schema-availability";
import { HERO_SLIDE_MAX_COUNT } from "@/modules/storefront/hero/constants";

export default async function AdminHomepageHeroPage() {
  const { prisma } = await requireAdminHomepagePageAccess(
    "/admin/homepage/hero",
  );

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let initialSlides: Awaited<ReturnType<typeof listHomepageHeroSlides>> = [];

  try {
    initialSlides = await listHomepageHeroSlides(prisma);
  } catch (error: unknown) {
    if (isHomepageHeroSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Homepage hero tables are not available yet. Apply the Phase 3.1 migration and complete Phase 3.1C import before managing database-backed slides. The public storefront continues to use the static demo carousel.";
    } else {
      throw error;
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Hero Slides"
        description={`Homepage → Hero Slides. Manage up to ${HERO_SLIDE_MAX_COUNT} full-bleed carousel images with separate desktop and mobile assets. Requires admin.homepage.manage.`}
      />

      {!schemaReady ? (
        <AdminPanel className="mb-6">
          <p className="text-foreground text-sm font-medium">
            Database activation pending
          </p>
          <p className="text-muted-foreground mt-2 text-sm">{schemaMessage}</p>
        </AdminPanel>
      ) : null}

      <HeroSlidesManager
        initialSlides={initialSlides}
        schemaReady={schemaReady}
        schemaMessage={schemaMessage}
      />
    </div>
  );
}
