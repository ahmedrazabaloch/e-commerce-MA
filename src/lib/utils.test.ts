import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("merges Tailwind classes and resolves conflicts deterministically", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
    expect(cn("text-foreground", false && "hidden", "font-medium")).toBe(
      "text-foreground font-medium",
    );
  });
});
