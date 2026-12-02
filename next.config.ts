import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Product image uploads allow a single original up to 15 MB.
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
    },
  },
  serverExternalPackages: ["sharp", "file-type"],
  /**
   * Token-bearing unsubscribe pages must not leak the query token via Referer
   * and must not be cached by shared caches.
   */
  async headers() {
    return [
      {
        source: "/newsletter/unsubscribe",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store, private" },
        ],
      },
    ];
  },
};

export default nextConfig;
