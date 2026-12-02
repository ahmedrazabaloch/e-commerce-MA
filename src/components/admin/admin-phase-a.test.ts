import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { adminButtonClassName } from "@/components/admin/admin-button-styles";
import {
  adminStatusTone,
  humanizeAdminStatusLabel,
} from "@/components/admin/admin-status";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase A — status labels", () => {
  it("humanizes product, appointment, quotation, newsletter, and email statuses", () => {
    expect(humanizeAdminStatusLabel("DRAFT")).toBe("Draft");
    expect(humanizeAdminStatusLabel("PUBLISHED")).toBe("Published");
    expect(humanizeAdminStatusLabel("UNPUBLISHED")).toBe("Unpublished");
    expect(humanizeAdminStatusLabel("ARCHIVED")).toBe("Archived");
    expect(humanizeAdminStatusLabel("PENDING")).toBe("Pending");
    expect(humanizeAdminStatusLabel("CONFIRMED")).toBe("Confirmed");
    expect(humanizeAdminStatusLabel("REJECTED")).toBe("Rejected");
    expect(humanizeAdminStatusLabel("CANCELLED")).toBe("Cancelled");
    expect(humanizeAdminStatusLabel("RESPONDED")).toBe("Responded");
    expect(humanizeAdminStatusLabel("ACCEPTED")).toBe("Accepted");
    expect(humanizeAdminStatusLabel("ACTIVE")).toBe("Active");
    expect(humanizeAdminStatusLabel("UNSUBSCRIBED")).toBe("Unsubscribed");
    expect(humanizeAdminStatusLabel("SENT")).toBe("Sent");
    expect(humanizeAdminStatusLabel("FAILED")).toBe("Failed");
    expect(humanizeAdminStatusLabel("SKIPPED")).toBe("Skipped");
    expect(humanizeAdminStatusLabel("MADE_TO_ORDER")).toBe("Made to order");
  });

  it("falls back to title case for unknown codes without inventing domain rules", () => {
    expect(humanizeAdminStatusLabel("CUSTOM_FLAG")).toBe("Custom Flag");
  });

  it("maps statuses to semantic tones without emerald/sky classes", () => {
    expect(adminStatusTone("PUBLISHED")).toBe("positive");
    expect(adminStatusTone("ACTIVE")).toBe("positive");
    expect(adminStatusTone("SENT")).toBe("positive");
    expect(adminStatusTone("PENDING")).toBe("caution");
    expect(adminStatusTone("DRAFT")).toBe("caution");
    expect(adminStatusTone("FAILED")).toBe("negative");
    expect(adminStatusTone("UNSUBSCRIBED")).toBe("negative");
    expect(adminStatusTone("SKIPPED")).toBe("muted");
    expect(adminStatusTone("UNKNOWN_X")).toBe("neutral");
  });
});

describe("Admin Phase A — button primitives", () => {
  it("shares identical CTA class builders for button and link surfaces", () => {
    const primary = adminButtonClassName("primary");
    const secondary = adminButtonClassName("secondary");
    expect(primary).toContain("bg-primary");
    expect(primary).toContain("text-primary-foreground");
    expect(secondary).toContain("border-border");
    expect(secondary).toContain("hover:bg-secondary");

    const ui = readSrc("src/components/admin/ui.tsx");
    expect(ui).toContain("adminButtonClassName");
    expect(ui).toContain("export function AdminLinkButton");
    expect(ui).toContain("export function AdminButton");
  });

  it("StatusBadge uses brand token tones and humanized labels", () => {
    const ui = readSrc("src/components/admin/ui.tsx");
    const status = readSrc("src/components/admin/admin-status.ts");
    expect(ui).toContain("humanizeAdminStatusLabel");
    expect(ui).toContain("adminStatusToneClass");
    expect(status).not.toContain("emerald");
    expect(status).not.toContain("sky-");
    expect(ui).not.toContain("bg-emerald");
    expect(ui).not.toContain("bg-sky");
  });
});

describe("Admin Phase A — list primitives", () => {
  it("adds filter bar, data table, empty state, and pagination modules", () => {
    const filterBar = readSrc("src/components/admin/admin-filter-bar.tsx");
    const dataTable = readSrc("src/components/admin/admin-data-table.tsx");
    const emptyState = readSrc("src/components/admin/admin-empty-state.tsx");
    const pagination = readSrc("src/components/admin/admin-pagination.tsx");

    expect(filterBar).toContain("export function AdminFilterBar");
    expect(dataTable).toContain("export function AdminDataTable");
    expect(dataTable).toContain("export function AdminDataTableRow");
    expect(dataTable).toContain("export function AdminDataTableCell");
    expect(emptyState).toContain("export function AdminEmptyState");
    expect(pagination).toContain("export function AdminPagination");
  });

  it("keeps storefront newsletter popup host unchanged by admin list primitives", () => {
    const popupHost = readSrc(
      "src/components/storefront/newsletter/newsletter-popup-host.tsx",
    );
    expect(popupHost).not.toContain("AdminDataTable");
  });
});
