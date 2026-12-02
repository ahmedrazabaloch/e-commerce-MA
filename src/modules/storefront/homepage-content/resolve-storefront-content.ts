import type { PrismaClient } from "@/generated/prisma/client";
import {
  SLOT_KEY_BRAND_INTRODUCTION,
  SLOT_KEY_JUST_FROM_ATELIER,
  SLOT_KEY_PRIVATE_APPOINTMENTS,
  TEMPLATE_STUDY_DEFAULT_SLOT_KEYS,
} from "@/modules/storefront/homepage-content/constants";
import { getDefaultSeedBySlotKey } from "@/modules/storefront/homepage-content/defaults";
import {
  defaultSeedToStorefrontSlot,
  toStorefrontContentSlot,
  type HomepageContentRow,
  type StorefrontHomepageContentSlot,
} from "@/modules/storefront/homepage-content/dto";
import { isHomepageContentSchemaUnavailable } from "@/modules/storefront/homepage-content/schema-availability";

export type StorefrontHomepageContentSource = "database" | "static";

export type StorefrontHomepageContentResolution = {
  source: StorefrontHomepageContentSource;
  schemaReady: boolean;
  justFromAtelier: StorefrontHomepageContentSlot;
  templatePreviewItems: StorefrontHomepageContentSlot[];
  privateAppointments: StorefrontHomepageContentSlot;
  brandIntroduction: StorefrontHomepageContentSlot;
};

function buildStaticResolution(
  schemaReady: boolean,
): StorefrontHomepageContentResolution {
  return {
    source: "static",
    schemaReady,
    justFromAtelier: defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_JUST_FROM_ATELIER),
    ),
    templatePreviewItems: TEMPLATE_STUDY_DEFAULT_SLOT_KEYS.map((slotKey) =>
      defaultSeedToStorefrontSlot(getDefaultSeedBySlotKey(slotKey)),
    ),
    privateAppointments: defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_PRIVATE_APPOINTMENTS),
    ),
    brandIntroduction: defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_BRAND_INTRODUCTION),
    ),
  };
}

function resolveSingletonSlot(
  rows: HomepageContentRow[],
  sectionKey:
    | "JUST_FROM_ATELIER"
    | "PRIVATE_APPOINTMENTS"
    | "BRAND_INTRODUCTION",
  fallbackSlotKey: string,
): StorefrontHomepageContentSlot {
  const row = rows.find((item) => item.sectionKey === sectionKey);
  if (!row) {
    return defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(fallbackSlotKey),
    );
  }
  return toStorefrontContentSlot(row);
}

/**
 * Resolves the four managed homepage sections for `/`.
 *
 * Policy:
 * - Schema missing (migration pending) → static Coming Soon defaults (schemaReady=false).
 * - Schema ready + zero managed rows → static Coming Soon defaults (schemaReady=true).
 * - Schema ready + DB rows present → database-backed content; disabled singletons
 *   and deleted/disabled template cards are never resurrected from defaults.
 * - Unexpected DB errors bubble up instead of masking incidents.
 */
export async function resolveStorefrontHomepageContent(
  prisma: PrismaClient,
): Promise<StorefrontHomepageContentResolution> {
  try {
    const rows = await prisma.homepageContentItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (rows.length === 0) {
      return buildStaticResolution(true);
    }

    const templatePreviewItems = rows
      .filter((row) => row.sectionKey === "TEMPLATE_PREVIEW" && row.isEnabled)
      .sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.createdAt.getTime() - b.createdAt.getTime();
      })
      .map(toStorefrontContentSlot);

    return {
      source: "database",
      schemaReady: true,
      justFromAtelier: resolveSingletonSlot(
        rows,
        "JUST_FROM_ATELIER",
        SLOT_KEY_JUST_FROM_ATELIER,
      ),
      templatePreviewItems,
      privateAppointments: resolveSingletonSlot(
        rows,
        "PRIVATE_APPOINTMENTS",
        SLOT_KEY_PRIVATE_APPOINTMENTS,
      ),
      brandIntroduction: resolveSingletonSlot(
        rows,
        "BRAND_INTRODUCTION",
        SLOT_KEY_BRAND_INTRODUCTION,
      ),
    };
  } catch (error: unknown) {
    if (isHomepageContentSchemaUnavailable(error)) {
      return buildStaticResolution(false);
    }
    throw error;
  }
}
