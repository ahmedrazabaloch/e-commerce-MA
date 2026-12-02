import { describe, expect, it } from "vitest";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  isEnospcError,
  mapFilesystemWriteError,
  MEDIA_DISK_FIXED_MARGIN_BYTES,
  requiredFreeBytesForImageUpload,
} from "@/modules/catalog/media/disk-space";

describe("disk-space helpers", () => {
  it("computes required free bytes with headroom", () => {
    expect(requiredFreeBytesForImageUpload(1_000_000)).toBe(
      4_000_000 + MEDIA_DISK_FIXED_MARGIN_BYTES,
    );
  });

  it("maps ENOSPC to a catalog conflict", () => {
    expect(isEnospcError({ code: "ENOSPC" })).toBe(true);
    expect(() => mapFilesystemWriteError({ code: "ENOSPC" })).toThrow(
      CatalogDomainError,
    );
    try {
      mapFilesystemWriteError({ code: "ENOSPC" });
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(CatalogDomainError);
      expect((error as CatalogDomainError).code).toBe("CONFLICT");
    }
  });
});
