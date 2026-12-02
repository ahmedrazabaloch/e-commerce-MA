import { describe, expect, it } from "vitest";
import { cn, deterministicDomId } from "@/lib/utils";

describe("cn", () => {
  it("merges Tailwind classes and resolves conflicts deterministically", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
    expect(cn("text-foreground", false && "hidden", "font-medium")).toBe(
      "text-foreground font-medium",
    );
  });
});

describe("deterministicDomId", () => {
  it("produces valid deterministic IDs without runtime randomness", () => {
    const a = deterministicDomId("Hero Carousel", "slide-01|slide-02");
    const b = deterministicDomId("Hero Carousel", "slide-01|slide-02");
    const c = deterministicDomId("Hero Carousel", "slide-01|slide-03");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[a-z][a-z0-9-]+$/);
  });
});
