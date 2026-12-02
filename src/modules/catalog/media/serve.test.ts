import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { serveProductImageResponse } from "@/modules/catalog/media/serve";

describe("serveProductImageResponse", () => {
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;

  afterEach(async () => {
    if (previousMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = previousMediaRoot;
    }
    if (mediaRoot) {
      await rm(mediaRoot, { recursive: true, force: true });
    }
  });

  it("returns Content-Type and X-Content-Type-Options nosniff", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-serve-"));
    process.env.MEDIA_ROOT = mediaRoot;

    const relative = "products/productid01/variants/imageid01xxxx.webp";
    const absolute = path.join(mediaRoot, ...relative.split("/"));
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, Buffer.from("webp-bytes"));

    const prisma = {
      product: {
        findUnique: vi.fn().mockResolvedValue({
          id: "productid01",
          status: "PUBLISHED",
        }),
      },
      productImage: {
        findFirst: vi.fn().mockResolvedValue({
          id: "imageid01xxxx",
          productId: "productid01",
          originalPath: "products/productid01/original/imageid01xxxx.jpg",
          originalMime: "image/jpeg",
          webpPath: relative,
          avifPath: "products/productid01/variants/imageid01xxxx.avif",
        }),
      },
    };

    const response = await serveProductImageResponse(prisma as never, {
      productId: "productid01",
      imageId: "imageid01xxxx",
      variant: "webp",
      allowPrivate: false,
      cacheControl: "public, max-age=60, stale-while-revalidate=30",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=60, stale-while-revalidate=30",
    );
  });
});
