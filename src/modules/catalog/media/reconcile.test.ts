import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reconcileProductMedia } from "@/modules/catalog/media/reconcile";

describe("reconcileProductMedia", () => {
  let mediaRoot: string;

  afterEach(async () => {
    if (mediaRoot) {
      await rm(mediaRoot, { recursive: true, force: true });
    }
  });

  it("reports missing DB files, unreferenced files, and stale staging without deleting by default", async () => {
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-reconcile-"));
    const productDir = path.join(mediaRoot, "products", "productid01");
    await mkdir(path.join(productDir, "original"), { recursive: true });
    await mkdir(path.join(productDir, "variants"), { recursive: true });

    await writeFile(
      path.join(productDir, "original", "orphan.jpg"),
      Buffer.from("orphan"),
    );
    await writeFile(
      path.join(productDir, "variants", "imageid01xxxx.webp.incoming.abc123"),
      Buffer.from("incoming"),
    );

    const prisma = {
      productImage: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "imageid01xxxx",
            productId: "productid01",
            originalPath: "products/productid01/original/imageid01xxxx.jpg",
            webpPath: "products/productid01/variants/imageid01xxxx.webp",
            avifPath: "products/productid01/variants/imageid01xxxx.avif",
          },
        ]),
      },
    };

    const report = await reconcileProductMedia(prisma as never, {
      mediaRoot,
      dryRun: true,
    });

    expect(report.findings.some((row) => row.kind === "missing_db_file")).toBe(
      true,
    );
    expect(
      report.findings.some((row) => row.kind === "unreferenced_file"),
    ).toBe(true);
    expect(
      report.findings.some((row) => row.kind === "stale_staging_file"),
    ).toBe(true);
    expect(report.deletedStagingFiles).toEqual([]);
  });
});
