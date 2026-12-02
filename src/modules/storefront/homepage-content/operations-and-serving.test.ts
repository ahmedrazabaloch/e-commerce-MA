import { access, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  adminCreateTemplatePreviewItem,
  adminDeleteTemplatePreviewItem,
  adminListHomepageContent,
  adminReorderTemplatePreviewItems,
  adminUpdateHomepageContentItem,
} from "@/modules/storefront/homepage-content/operations";
import { relativeHomepageContentVariantPath } from "@/modules/storefront/homepage-content/paths";
import { mapHomepageContentAdminError } from "@/modules/storefront/homepage-content/result";
import {
  parseHomepageContentImageVariant,
  serveHomepageContentImageResponse,
} from "@/modules/storefront/homepage-content/serve";
import { writeBufferAtomic } from "@/modules/catalog/media/storage";

const STAFF_CLAIMS = {
  sub: "staff_user_1",
  email: "staff@mehmoodaaftab.example",
  roles: ["STAFF"] as string[],
  mfaRequired: true,
  mfaVerified: true,
  sessionControlId: "sc_1",
};

describe("homepage content authorization & result mapping", () => {
  it("fails closed when caller lacks authentication or admin.homepage.manage", async () => {
    const prisma = {
      authSessionControl: { findUnique: vi.fn().mockResolvedValue(null) },
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      userRole: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient;

    await expect(
      adminListHomepageContent(prisma, {
        ...STAFF_CLAIMS,
        sub: undefined,
      }),
    ).rejects.toThrow(AuthorizationError);

    await expect(
      adminCreateTemplatePreviewItem(prisma, STAFF_CLAIMS, {
        title: "Unauthorized Card",
      }),
    ).rejects.toThrow(AuthorizationError);

    await expect(
      adminUpdateHomepageContentItem(prisma, STAFF_CLAIMS, {
        itemId: "hcontent_1",
        isEnabled: false,
      }),
    ).rejects.toThrow(AuthorizationError);

    await expect(
      adminReorderTemplatePreviewItems(prisma, STAFF_CLAIMS, ["hcontent_1"]),
    ).rejects.toThrow(AuthorizationError);

    await expect(
      adminDeleteTemplatePreviewItem(prisma, STAFF_CLAIMS, "hcontent_1"),
    ).rejects.toThrow(AuthorizationError);
  });

  it("maps domain, rate-limit, schema, auth, and unexpected errors without leaking internals", () => {
    expect(
      mapHomepageContentAdminError(
        new AuthorizationError("Authentication required."),
      ),
    ).toMatchObject({ ok: false, code: "UNAUTHORIZED", httpStatus: 401 });

    expect(
      mapHomepageContentAdminError(
        new AuthorizationError("Missing permission admin.homepage.manage."),
      ),
    ).toMatchObject({ ok: false, code: "FORBIDDEN", httpStatus: 403 });

    expect(mapHomepageContentAdminError(new AuthRateLimitedError())).toMatchObject(
      { ok: false, code: "RATE_LIMITED", httpStatus: 429 },
    );

    expect(
      mapHomepageContentAdminError(
        new HomepageContentDomainError("INVALID_TRANSITION", "Upload an image first."),
      ),
    ).toMatchObject({ ok: false, code: "INVALID_TRANSITION", httpStatus: 400 });

    expect(
      mapHomepageContentAdminError({
        code: "P2021",
        message: 'The table "public.HomepageContentItem" does not exist.',
      }),
    ).toMatchObject({ ok: false, code: "SCHEMA_UNAVAILABLE", httpStatus: 503 });

    const internal = mapHomepageContentAdminError(
      new Error("postgresql://secret:pass@localhost:5432/db"),
    );
    expect(internal).toEqual({
      ok: false,
      error: "An unexpected error occurred.",
      code: "INTERNAL",
      httpStatus: 500,
    });
  });
});

describe("homepage content media HTTP response builder (real filesystem)", () => {
  let tempRoot: string | undefined;
  let prevMediaRoot: string | undefined;

  afterEach(async () => {
    if (prevMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = prevMediaRoot;
    }
    if (tempRoot) {
      await rm(tempRoot, { recursive: true, force: true }).catch(
        () => undefined,
      );
      tempRoot = undefined;
    }
  });

  it("serves webp for enabled IMAGE items with nosniff header and blocks originals/disabled publicly", async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hp-serve-"));
    prevMediaRoot = process.env.MEDIA_ROOT;
    process.env.MEDIA_ROOT = tempRoot;

    const itemId = `hcontent_${"b".repeat(32)}`;
    const version = "0123456789abcdef";
    const webpRel = relativeHomepageContentVariantPath(itemId, "webp", version);
    const origRel = `homepage-content/${itemId}/original/${itemId}.${version}.png`;
    const webpAbs = path.join(tempRoot, webpRel);
    const origAbs = path.join(tempRoot, origRel);

    const pngBytes = await sharp({
      create: {
        width: 48,
        height: 48,
        channels: 3,
        background: { r: 232, g: 220, b: 201 },
      },
    })
      .png()
      .toBuffer();
    const webpBytes = await sharp(pngBytes).webp().toBuffer();

    await writeBufferAtomic(origAbs, pngBytes);
    await writeBufferAtomic(webpAbs, webpBytes);
    await expect(access(webpAbs)).resolves.toBeUndefined();

    const enabledImageRow = {
      id: itemId,
      isEnabled: true,
      displayMode: "IMAGE",
      imageOriginalPath: origRel,
      imageOriginalMime: "image/png",
      imageWebpPath: webpRel,
      imageAvifPath: null,
    };

    const prismaPublic = {
      homepageContentItem: {
        findUnique: vi.fn().mockResolvedValue(enabledImageRow),
      },
    } as unknown as PrismaClient;

    const okResponse = await serveHomepageContentImageResponse(prismaPublic, {
      itemId,
      variant: "webp",
      allowPrivate: false,
      cacheControl: "public, max-age=60",
    });
    expect(okResponse.status).toBe(200);
    expect(okResponse.headers.get("Content-Type")).toBe("image/webp");
    expect(okResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect((await okResponse.arrayBuffer()).byteLength).toBe(webpBytes.byteLength);

    // Originals are never exposed via public routes
    await expect(
      serveHomepageContentImageResponse(prismaPublic, {
        itemId,
        variant: "original",
        allowPrivate: false,
        cacheControl: "public, max-age=60",
      }),
    ).rejects.toThrow(HomepageContentDomainError);

    // Staff preview can fetch original even when disabled/placeholder
    const disabledRow = {
      ...enabledImageRow,
      isEnabled: false,
      displayMode: "PLACEHOLDER",
    };
    const prismaDisabled = {
      homepageContentItem: {
        findUnique: vi.fn().mockResolvedValue(disabledRow),
      },
    } as unknown as PrismaClient;

    await expect(
      serveHomepageContentImageResponse(prismaDisabled, {
        itemId,
        variant: "webp",
        allowPrivate: false,
        cacheControl: "public, max-age=60",
      }),
    ).rejects.toThrow(HomepageContentDomainError);

    const adminOriginalResponse = await serveHomepageContentImageResponse(
      prismaDisabled,
      {
        itemId,
        variant: "original",
        allowPrivate: true,
        cacheControl: "private, no-store",
      },
    );
    expect(adminOriginalResponse.status).toBe(200);
    expect(adminOriginalResponse.headers.get("Content-Type")).toBe("image/png");

    expect(parseHomepageContentImageVariant("webp")).toBe("webp");
    expect(parseHomepageContentImageVariant("avif")).toBe("avif");
    expect(parseHomepageContentImageVariant("original")).toBe("original");
    expect(parseHomepageContentImageVariant("svg")).toBeNull();
  });
});
