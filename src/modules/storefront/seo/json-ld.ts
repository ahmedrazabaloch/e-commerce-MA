import type { StorefrontProduct } from "@/modules/storefront/catalog/types";
import { paisaDigitStringToPkrOfferAmount } from "@/modules/storefront/seo/money-schema";
import {
  SITE_ADDRESS,
  SITE_LOGO_PATH,
  SITE_NAME,
  SITE_ORIGIN,
  SITE_TELEPHONE,
  absoluteUrl,
} from "@/modules/storefront/seo/site";

export type JsonLdRecord = Record<string, unknown>;

export function buildOrganizationJsonLd(): JsonLdRecord {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_ORIGIN,
    logo: absoluteUrl(SITE_LOGO_PATH),
    telephone: SITE_TELEPHONE,
    address: {
      "@type": "PostalAddress",
      streetAddress: SITE_ADDRESS.streetAddress,
      addressLocality: SITE_ADDRESS.addressLocality,
      addressCountry: SITE_ADDRESS.addressCountry,
    },
  };
}

export function buildWebSiteJsonLd(): JsonLdRecord {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_ORIGIN,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
): JsonLdRecord {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * Product JSON-LD from published storefront DTO only.
 * FIXED with positive price → Offer (PKR). QUOTATION → no Offer.
 * Never invents availability, reviews, shipping, or ratings.
 */
export function buildProductJsonLd(product: StorefrontProduct): JsonLdRecord {
  const path = `/products/${product.slug}`;
  const images = product.images
    .map((image) => absoluteUrl(image.srcWebp))
    .filter((url, index, all) => all.indexOf(url) === index);

  if (images.length === 0 && product.primaryImageUrl) {
    images.push(absoluteUrl(product.primaryImageUrl));
  }

  const record: JsonLdRecord = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    url: absoluteUrl(path),
    sku: product.slug,
  };

  if (images.length > 0) {
    record.image = images;
  }

  if (product.categorySlug) {
    record.category = product.categorySlug;
  }

  const materialParts = [product.fabric, product.clothCode].filter(
    (value): value is string => Boolean(value?.trim()),
  );
  if (materialParts.length > 0) {
    record.material = materialParts.join(" · ");
  }

  record.brand = {
    "@type": "Brand",
    name: SITE_NAME,
  };

  if (product.pricing.kind === "fixed") {
    const amount = paisaDigitStringToPkrOfferAmount(product.pricePaisa ?? null);
    if (amount) {
      record.offers = {
        "@type": "Offer",
        url: absoluteUrl(path),
        priceCurrency: "PKR",
        price: amount,
      };
    }
  }

  return record;
}
