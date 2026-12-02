/**
 * Canonical permission keys for RBAC seeding.
 * STAFF receives no grants by default (least privilege).
 * SUPER_ADMIN receives exactly these keys via the seed script (no more, no less).
 */
export const PERMISSION_CATALOG = [
  {
    key: "admin.access",
    description: "Access the staff administration surface.",
  },
  {
    key: "admin.users.read",
    description: "View staff and customer accounts.",
  },
  {
    key: "admin.users.manage",
    description: "Invite, deactivate, and assign staff roles.",
  },
  {
    key: "admin.catalog.manage",
    description: "Manage catalog products and collections.",
  },
  {
    key: "admin.homepage.manage",
    description: "Manage homepage hero slides and related homepage content.",
  },
  {
    key: "admin.appointments.manage",
    description:
      "Review and manage atelier appointment requests (confirm, reject, cancel).",
  },
  {
    key: "admin.quotations.manage",
    description:
      "Review and manage product quotation inquiries (respond, accept, reject).",
  },
  {
    key: "admin.newsletter.manage",
    description:
      "View and manage newsletter subscribers (unsubscribe, reactivate, export).",
  },
  {
    key: "admin.orders.read",
    description: "View customer orders.",
  },
  {
    key: "admin.orders.manage",
    description: "Update order fulfillment state.",
  },
  {
    key: "admin.audit.read",
    description: "Read security and admin audit events.",
  },
] as const;

export type PermissionKey = (typeof PERMISSION_CATALOG)[number]["key"];
