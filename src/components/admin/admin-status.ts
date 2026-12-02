/**
 * Admin-facing status display helpers (Phase A).
 * Labels are presentation-only — stored enum values are never rewritten.
 */

const ADMIN_STATUS_LABELS: Record<string, string> = {
  // Product / hero
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
  ARCHIVED: "Archived",
  // Product availability / pricing (shown in admin details)
  AVAILABLE: "Available",
  MADE_TO_ORDER: "Made to order",
  FIXED: "Fixed",
  QUOTATION: "Quotation",
  // Appointments
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  // Quotations
  RESPONDED: "Responded",
  ACCEPTED: "Accepted",
  // Newsletter / taxonomy activation
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  UNSUBSCRIBED: "Unsubscribed",
  // Email delivery (appointments / quotations / newsletter)
  SENT: "Sent",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

export type AdminStatusTone =
  "positive" | "neutral" | "caution" | "negative" | "muted";

const POSITIVE = new Set([
  "PUBLISHED",
  "CONFIRMED",
  "ACCEPTED",
  "ACTIVE",
  "SENT",
  "AVAILABLE",
]);

const CAUTION = new Set([
  "DRAFT",
  "PENDING",
  "UNPUBLISHED",
  "RESPONDED",
  "QUOTATION",
  "MADE_TO_ORDER",
]);

const NEGATIVE = new Set([
  "REJECTED",
  "CANCELLED",
  "FAILED",
  "UNSUBSCRIBED",
  "ARCHIVED",
]);

const MUTED = new Set(["SKIPPED", "FIXED", "INACTIVE"]);

/**
 * Maps a machine status / enum code to a short admin label.
 * Unknown codes fall back to spaced title case (`MADE_TO_ORDER` → `Made to order`).
 */
export function humanizeAdminStatusLabel(status: string): string {
  const key = status.trim();
  if (!key) return "";
  const known = ADMIN_STATUS_LABELS[key];
  if (known) return known;
  return key
    .split(/_+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

/** Semantic tone for badge chrome — brand tokens only (no third-party palette classes). */
export function adminStatusTone(status: string): AdminStatusTone {
  const key = status.trim().toUpperCase();
  if (POSITIVE.has(key)) return "positive";
  if (CAUTION.has(key)) return "caution";
  if (NEGATIVE.has(key)) return "negative";
  if (MUTED.has(key)) return "muted";
  return "neutral";
}

export const adminStatusToneClass: Record<AdminStatusTone, string> = {
  positive: "bg-secondary text-foreground ring-1 ring-border/60",
  caution: "bg-muted text-foreground ring-1 ring-border/40",
  negative: "bg-destructive/10 text-destructive ring-1 ring-destructive/20",
  muted: "bg-muted text-muted-foreground",
  neutral: "bg-card text-foreground ring-1 ring-border/50",
};
