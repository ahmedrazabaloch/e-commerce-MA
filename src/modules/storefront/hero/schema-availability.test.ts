import { describe, expect, it } from "vitest";
import { isHomepageHeroSchemaUnavailable } from "@/modules/storefront/hero/schema-availability";

describe("isHomepageHeroSchemaUnavailable", () => {
  it("recognizes Prisma missing-table codes and messages", () => {
    expect(
      isHomepageHeroSchemaUnavailable({
        code: "P2021",
        message: "table does not exist",
      }),
    ).toBe(true);
    expect(
      isHomepageHeroSchemaUnavailable(
        new Error(
          'Relation "HomepageHeroSlide" does not exist on the database',
        ),
      ),
    ).toBe(true);
  });

  it("does not treat unrelated failures as schema-missing", () => {
    expect(
      isHomepageHeroSchemaUnavailable(new Error("connection refused")),
    ).toBe(false);
    expect(
      isHomepageHeroSchemaUnavailable({
        code: "P2002",
        message: "Unique constraint failed",
      }),
    ).toBe(false);
  });
});
