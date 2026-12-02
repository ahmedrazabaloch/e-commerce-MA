import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import { serveHomepageReelResponse } from "@/modules/storefront/reels/serve";

const TEST_REEL_ID = `reel_${"a".repeat(32)}`;
const TEST_REEL_PATH = `reels/${TEST_REEL_ID}/original/${TEST_REEL_ID}.mp4`;

function makeReelPrisma(overrides: Record<string, unknown> | null = {}) {
  return {
    homepageReel: {
      findUnique: vi.fn().mockResolvedValue(
        overrides === null
          ? null
          : {
              id: TEST_REEL_ID,
              isEnabled: true,
              originalPath: TEST_REEL_PATH,
              originalMime: "video/mp4",
              ...overrides,
            },
      ),
    },
  };
}

describe("serveHomepageReelResponse", () => {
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

  it("streams a full 200 MP4 response and byte-accurate 206 Range slices", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-reel-serve-"));
    process.env.MEDIA_ROOT = mediaRoot;

    const payload = Buffer.alloc(160 * 1024);
    for (let i = 0; i < payload.length; i += 1) {
      payload[i] = i % 251;
    }
    const absolute = path.join(mediaRoot, ...TEST_REEL_PATH.split("/"));
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, payload);

    const fullResponse = await serveHomepageReelResponse(
      makeReelPrisma() as never,
      {
        reelId: TEST_REEL_ID,
        allowPrivate: false,
        cacheControl: "public, max-age=60, stale-while-revalidate=30",
      },
    );

    expect(fullResponse.status).toBe(200);
    expect(fullResponse.headers.get("Accept-Ranges")).toBe("bytes");
    expect(fullResponse.headers.get("Content-Length")).toBe(
      String(payload.length),
    );
    const fullBytes = new Uint8Array(await fullResponse.arrayBuffer());
    expect(Buffer.from(fullBytes).equals(payload)).toBe(true);

    const probeResponse = await serveHomepageReelResponse(
      makeReelPrisma() as never,
      {
        reelId: TEST_REEL_ID,
        allowPrivate: false,
        cacheControl: "public, max-age=60, stale-while-revalidate=30",
        rangeHeader: "bytes=0-1",
      },
    );
    expect(probeResponse.status).toBe(206);
    expect(probeResponse.headers.get("Content-Range")).toBe(
      `bytes 0-1/${payload.length}`,
    );
    expect(
      Buffer.from(await probeResponse.arrayBuffer()).equals(
        payload.subarray(0, 2),
      ),
    ).toBe(true);

    const rangeResponse = await serveHomepageReelResponse(
      makeReelPrisma() as never,
      {
        reelId: TEST_REEL_ID,
        allowPrivate: false,
        cacheControl: "public, max-age=60, stale-while-revalidate=30",
        rangeHeader: "bytes=1024-70000",
      },
    );

    expect(rangeResponse.status).toBe(206);
    expect(rangeResponse.headers.get("Content-Range")).toBe(
      `bytes 1024-70000/${payload.length}`,
    );
    expect(rangeResponse.headers.get("Content-Length")).toBe(
      String(70000 - 1024 + 1),
    );
    const sliceBytes = new Uint8Array(await rangeResponse.arrayBuffer());
    expect(Buffer.from(sliceBytes).equals(payload.subarray(1024, 70001))).toBe(
      true,
    );
  });

  it("handles mid-stream cancellation and AbortController disconnects without throwing ERR_INVALID_STATE", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-reel-abort-"));
    process.env.MEDIA_ROOT = mediaRoot;

    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);

    try {
      const payload = Buffer.alloc(512 * 1024, 7);
      const absolute = path.join(mediaRoot, ...TEST_REEL_PATH.split("/"));
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, payload);

      const response = await serveHomepageReelResponse(
        makeReelPrisma() as never,
        {
          reelId: TEST_REEL_ID,
          allowPrivate: false,
          cacheControl: "public, max-age=60, stale-while-revalidate=30",
          rangeHeader: "bytes=0-",
        },
      );

      expect(response.status).toBe(206);
      expect(response.body).toBeTruthy();

      const abortController = new AbortController();
      let chunksSeen = 0;
      const writable = new WritableStream<Uint8Array>({
        write() {
          chunksSeen += 1;
          if (chunksSeen === 1) {
            abortController.abort(
              new DOMException("Client disconnected", "AbortError"),
            );
          }
        },
      });

      await expect(
        response.body!.pipeTo(writable, { signal: abortController.signal }),
      ).rejects.toMatchObject({ name: "AbortError" });

      await new Promise((resolve) => setTimeout(resolve, 25));

      const response2 = await serveHomepageReelResponse(
        makeReelPrisma() as never,
        {
          reelId: TEST_REEL_ID,
          allowPrivate: false,
          cacheControl: "public, max-age=60, stale-while-revalidate=30",
        },
      );
      const reader = response2.body!.getReader();
      const first = await reader.read();
      expect(first.done).toBe(false);
      await expect(reader.cancel("client closed")).resolves.toBeUndefined();
      await new Promise((resolve) => setTimeout(resolve, 25));

      expect(unhandled).toHaveLength(0);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("rejects missing or disabled reels with NOT_FOUND when allowPrivate is false", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-reel-private-"));
    process.env.MEDIA_ROOT = mediaRoot;

    await expect(
      serveHomepageReelResponse(makeReelPrisma(null) as never, {
        reelId: TEST_REEL_ID,
        allowPrivate: false,
        cacheControl: "public, max-age=60",
      }),
    ).rejects.toMatchObject({
      name: "ReelDomainError",
      code: "NOT_FOUND",
    } satisfies Partial<ReelDomainError>);

    await expect(
      serveHomepageReelResponse(makeReelPrisma({ isEnabled: false }) as never, {
        reelId: TEST_REEL_ID,
        allowPrivate: false,
        cacheControl: "public, max-age=60",
      }),
    ).rejects.toMatchObject({
      name: "ReelDomainError",
      code: "NOT_FOUND",
    } satisfies Partial<ReelDomainError>);
  });
});
