import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import { CatalogDomainError } from "@/modules/catalog/errors";
import type { ProductImageVariant } from "@/modules/catalog/media/constants";
import { resolveProductImageFile } from "@/modules/catalog/media/image-service";

export async function serveProductImageResponse(
  prisma: PrismaClient,
  input: {
    productId: string;
    imageId: string;
    variant: ProductImageVariant;
    allowPrivate: boolean;
    cacheControl: string;
  },
): Promise<NextResponse> {
  const resolved = await resolveProductImageFile(prisma, {
    productId: input.productId,
    imageId: input.imageId,
    variant: input.variant,
    allowPrivate: input.allowPrivate,
  });

  try {
    const info = await stat(resolved.absolutePath);
    if (!info.isFile()) {
      throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
    }
  } catch {
    throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
  }

  const nodeStream = createReadStream(resolved.absolutePath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Cache-Control": input.cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function parseImageVariant(raw: string): ProductImageVariant | null {
  if (raw === "original" || raw === "webp" || raw === "avif") {
    return raw;
  }
  return null;
}
