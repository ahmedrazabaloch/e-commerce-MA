import type { JsonLdRecord } from "@/modules/storefront/seo/json-ld";

type JsonLdScriptProps = {
  data: JsonLdRecord | JsonLdRecord[];
};

/**
 * Server-safe JSON-LD emitter. Serializes with JSON.stringify only
 * (no user HTML injection paths).
 */
export function JsonLdScript({ data }: JsonLdScriptProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
