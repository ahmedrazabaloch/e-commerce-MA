import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  sanitizeEmailHeaderValue,
} from "@/modules/storefront/appointments/html";

describe("appointment html helpers", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<a href="x">O'Brien & Co</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;O&#39;Brien &amp; Co&lt;/a&gt;",
    );
  });

  it("strips CR/LF from header values", () => {
    expect(sanitizeEmailHeaderValue("Alice\r\nBcc: evil@example.com")).toBe(
      "Alice Bcc: evil@example.com",
    );
  });
});
