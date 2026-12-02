import { describe, expect, it, vi } from "vitest";
import { REEL_SLIDES } from "@/modules/storefront/home/reels";
import { resolveStorefrontReels } from "@/modules/storefront/reels/resolve-storefront-reels";

type MockReelRow = {
  id: string;
  label: string;
  isEnabled: boolean;
  originalPath: string;
  originalMime: string;
  originalBytes: number;
  checksum: string;
  legacyKey: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

function mockPrisma(options: { rows?: MockReelRow[]; findManyError?: Error }) {
  return {
    homepageReel: {
      findMany: options.findManyError
        ? vi.fn().mockRejectedValue(options.findManyError)
        : vi.fn().mockResolvedValue(options.rows ?? []),
    },
  };
}

describe("resolveStorefrontReels", () => {
  it("falls back to static REEL_SLIDES when the table is empty", async () => {
    const prisma = mockPrisma({ rows: [] });
    const resolved = await resolveStorefrontReels(prisma as never);
    expect(resolved.source).toBe("static");
    expect(resolved.schemaReady).toBe(true);
    expect(resolved.awaitingImport).toBe(true);
    expect(resolved.slides).toEqual([...REEL_SLIDES]);
    expect(prisma.homepageReel.findMany).toHaveBeenCalledTimes(1);
  });

  it("falls back when the schema is unavailable", async () => {
    const prisma = mockPrisma({
      findManyError: Object.assign(
        new Error('Relation "HomepageReel" does not exist'),
        { code: "P2021" },
      ),
    });
    const resolved = await resolveStorefrontReels(prisma as never);
    expect(resolved.source).toBe("static");
    expect(resolved.schemaReady).toBe(false);
    expect(resolved.slides).toEqual([...REEL_SLIDES]);
  });

  it("returns enabled database slides once any managed row exists", async () => {
    const updatedAt = new Date(1_700_000_000_000);
    const prisma = mockPrisma({
      rows: [
        {
          id: `reel_${"b".repeat(32)}`,
          legacyKey: null,
          sortOrder: 0,
          label: "Studio clip",
          isEnabled: true,
          originalPath: "reels/x/original/x.mp4",
          originalMime: "video/mp4",
          originalBytes: 12,
          checksum: "abc",
          createdAt: updatedAt,
          updatedAt,
        },
        {
          id: `reel_${"c".repeat(32)}`,
          legacyKey: null,
          sortOrder: 1,
          label: "Disabled clip",
          isEnabled: false,
          originalPath: "reels/y/original/y.mp4",
          originalMime: "video/mp4",
          originalBytes: 12,
          checksum: "def",
          createdAt: updatedAt,
          updatedAt,
        },
      ],
    });
    const resolved = await resolveStorefrontReels(prisma as never);
    expect(resolved.source).toBe("database");
    expect(resolved.awaitingImport).toBe(false);
    expect(resolved.slides).toHaveLength(1);
    expect(resolved.slides[0]?.src).toContain("/api/media/reels/");
  });

  it("rethrows unexpected database errors", async () => {
    const prisma = mockPrisma({
      findManyError: new Error("connection refused"),
    });
    await expect(resolveStorefrontReels(prisma as never)).rejects.toThrow(
      "connection refused",
    );
  });
});
