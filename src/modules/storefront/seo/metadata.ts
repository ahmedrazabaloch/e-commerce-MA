import type { Metadata } from "next";
import {
  SITE_DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
  SITE_ORIGIN,
} from "@/modules/storefront/seo/site";

export const INDEX_FOLLOW = {
  index: true,
  follow: true,
} as const;

export const NOINDEX_NOFOLLOW = {
  index: false,
  follow: false,
} as const;

export const NOINDEX_FOLLOW = {
  index: false,
  follow: true,
} as const;

type BuildPageMetadataInput = {
  title: string;
  description: string;
  /** Pathname beginning with `/` (no origin). */
  pathname: string;
  robots?: Metadata["robots"];
  imagePath?: string | null;
  imageAlt?: string;
  type?: "website" | "article";
};

/**
 * Builds absolute-canonical page metadata against SITE_ORIGIN via metadataBase.
 */
export function buildPageMetadata(input: BuildPageMetadataInput): Metadata {
  const imagePath = input.imagePath?.trim() || SITE_DEFAULT_OG_IMAGE_PATH;
  const imageAlt = input.imageAlt?.trim() || SITE_NAME;

  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: input.pathname,
    },
    openGraph: {
      type: input.type ?? "website",
      locale: "en_PK",
      url: input.pathname,
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      images: [
        {
          url: imagePath,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [imagePath],
    },
    robots: input.robots ?? INDEX_FOLLOW,
  };
}

export function rootMetadataBase(): URL {
  return new URL(SITE_ORIGIN);
}
