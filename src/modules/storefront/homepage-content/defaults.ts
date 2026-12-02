import type {
  HomepageContentDisplayMode,
  HomepageContentSectionKey,
  HomepageContentTone,
} from "@/generated/prisma/client";
import {
  SLOT_KEY_BRAND_INTRODUCTION,
  SLOT_KEY_JUST_FROM_ATELIER,
  SLOT_KEY_PRIVATE_APPOINTMENTS,
  TEMPLATE_STUDY_DEFAULT_SLOT_KEYS,
} from "@/modules/storefront/homepage-content/constants";

export type HomepageContentDefaultSeed = {
  slotKey: string;
  sectionKey: HomepageContentSectionKey;
  sortOrder: number;
  isEnabled: boolean;
  displayMode: HomepageContentDisplayMode;
  tone: HomepageContentTone;
  eyebrow: string;
  title: string;
  description: string | null;
  supportingText: string | null;
  imageAlt: string | null;
  imageObjectPosition: string;
};

/**
 * Single authoritative default content definitions shared between:
 * - Idempotent admin DB initialization (`ensureDefaultHomepageContent`)
 * - Graceful pre-migration / empty-DB storefront fallback (`resolveStorefrontHomepageContent`)
 */
export const HOMEPAGE_CONTENT_DEFAULT_SEEDS: readonly HomepageContentDefaultSeed[] =
  [
    {
      slotKey: SLOT_KEY_JUST_FROM_ATELIER,
      sectionKey: "JUST_FROM_ATELIER",
      sortOrder: 0,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "CHAMPAGNE",
      eyebrow: "Just from the Atelier",
      title: "Coming Soon",
      description: "A closer look at what's in the making at Mehmooda Aftab.",
      supportingText:
        "Our first studio-photographed seasonal release is currently being finished in Karachi.",
      imageAlt: "Just from the Atelier — Mehmooda Aftab upcoming collection preview",
      imageObjectPosition: "50% 50%",
    },
    {
      slotKey: TEMPLATE_STUDY_DEFAULT_SLOT_KEYS[0],
      sectionKey: "TEMPLATE_PREVIEW",
      sortOrder: 0,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "IVORY",
      eyebrow: "Product detail template",
      title: "Editorial Kaftan Study",
      description: "Sample layout · Coming soon",
      supportingText: "Silk chiffon draped silhouette with tone-on-tone zardozi.",
      imageAlt: "Editorial Kaftan Study placeholder visual",
      imageObjectPosition: "50% 50%",
    },
    {
      slotKey: TEMPLATE_STUDY_DEFAULT_SLOT_KEYS[1],
      sectionKey: "TEMPLATE_PREVIEW",
      sortOrder: 1,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "ESPRESSO",
      eyebrow: "Product detail template",
      title: "Formal Panel Study",
      description: "Sample layout · Coming soon",
      supportingText: "Raw silk three-piece architecture with antique tilla.",
      imageAlt: "Formal Panel Study placeholder visual",
      imageObjectPosition: "50% 50%",
    },
    {
      slotKey: TEMPLATE_STUDY_DEFAULT_SLOT_KEYS[2],
      sectionKey: "TEMPLATE_PREVIEW",
      sortOrder: 2,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "IVORY",
      eyebrow: "Product detail template",
      title: "Bridal Veil Study",
      description: "Sample layout · Coming soon",
      supportingText: "Organza veil study with heirloom gota and nakshi framing.",
      imageAlt: "Bridal Veil Study placeholder visual",
      imageObjectPosition: "50% 50%",
    },
    {
      slotKey: SLOT_KEY_PRIVATE_APPOINTMENTS,
      sectionKey: "PRIVATE_APPOINTMENTS",
      sortOrder: 0,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "IVORY",
      eyebrow: "The Atelier",
      title: "Private appointments in Karachi.",
      description:
        "Visit by appointment for fittings, bridal consultations, and fabric selections. Booking confirms interest — final scheduling is coordinated by our client care team.",
      supportingText: "Private Appointments",
      imageAlt: "Mehmooda Aftab Karachi private atelier appointments preview",
      imageObjectPosition: "50% 50%",
    },
    {
      slotKey: SLOT_KEY_BRAND_INTRODUCTION,
      sectionKey: "BRAND_INTRODUCTION",
      sortOrder: 0,
      isEnabled: true,
      displayMode: "PLACEHOLDER",
      tone: "ESPRESSO",
      eyebrow: "Brand experience",
      title: "Mehmooda Aftab",
      description:
        "We design for women who want presence without spectacle — pure fabrics, dimensional handwork, and finishing that respects the wearer. From festive ensembles to home textiles, every piece is shaped in our Karachi atelier.",
      supportingText: "Embroidery with intention.\nLuxury without noise.",
      imageAlt: "Mehmooda Aftab atelier craft preview",
      imageObjectPosition: "50% 50%",
    },
  ] as const;

export function getDefaultSeedBySlotKey(
  slotKey: string,
): HomepageContentDefaultSeed {
  const match = HOMEPAGE_CONTENT_DEFAULT_SEEDS.find(
    (seed) => seed.slotKey === slotKey,
  );
  if (!match) {
    throw new Error(`Unknown homepage content default slotKey: ${slotKey}`);
  }
  return match;
}

export const ATELIER_ADDRESS_LINE_1 = "7-C Lane 6, DHA Phase 6";
export const ATELIER_ADDRESS_LINE_2 = "Bukhari Commercial, Karachi";
