import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import { serveHomepageReelResponse } from "@/modules/storefront/reels/serve";

type RouteContext = {
  params: Promise<{
    reelId: string;
  }>;
};

/**
 * Public reel originals for enabled clips only.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { reelId } = await context.params;
    const prisma = getPrismaClient();
    return await serveHomepageReelResponse(prisma, {
      reelId,
      allowPrivate: false,
      cacheControl: "public, max-age=30, must-revalidate",
      rangeHeader: request.headers.get("range"),
    });
  } catch (error: unknown) {
    if (error instanceof ReelDomainError && error.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Not found." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to serve video." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
