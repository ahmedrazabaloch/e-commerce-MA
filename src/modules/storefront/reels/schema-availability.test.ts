import { describe, expect, it } from "vitest";
import { isHomepageReelSchemaUnavailable } from "@/modules/storefront/reels/schema-availability";

describe("isHomepageReelSchemaUnavailable", () => {
  it("recognizes Prisma missing-table codes and messages", () => {
    expect(
      isHomepageReelSchemaUnavailable({
        code: "P2021",
        message: "table does not exist",
      }),
    ).toBe(true);
    expect(
      isHomepageReelSchemaUnavailable(
        new Error('Relation "HomepageReel" does not exist on the database'),
      ),
    ).toBe(true);
  });

  it("does not treat unrelated failures as schema-missing", () => {
    expect(
      isHomepageReelSchemaUnavailable(new Error("connection refused")),
    ).toBe(false);
    expect(
      isHomepageReelSchemaUnavailable({
        code: "P2002",
        message: "Unique constraint failed",
      }),
    ).toBe(false);
  });
});
