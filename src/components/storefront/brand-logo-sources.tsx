/**
 * Shared AVIF + WebP responsive `<source>` pair for the store brand lockup.
 * Pair with `<img src="/brand/logo-lockup.png" ... />` inside `<picture>`.
 */
export function BrandLogoSources() {
  return (
    <>
      <source srcSet="/brand/logo-lockup.avif" type="image/avif" />
      <source srcSet="/brand/logo-lockup.webp" type="image/webp" />
    </>
  );
}
