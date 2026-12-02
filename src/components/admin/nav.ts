export type AdminNavItem = {
  href: string;
  label: string;
  exact: boolean;
};

export type AdminNavGroup = {
  id: string;
  /** Section heading in the sidebar; null for ungrouped top items (Overview). */
  label: string | null;
  items: readonly AdminNavItem[];
};

/**
 * Grouped admin navigation (Phase B).
 * Every existing route/label is preserved — grouping is presentation only.
 */
export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "overview",
    label: null,
    items: [{ href: "/admin", label: "Overview", exact: true }],
  },
  {
    id: "catalog",
    label: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", exact: false },
      { href: "/admin/categories", label: "Categories", exact: false },
      { href: "/admin/fabrics", label: "Fabric Codes", exact: false },
    ],
  },
  {
    id: "homepage",
    label: "Homepage",
    items: [
      { href: "/admin/homepage/hero", label: "Hero Slides", exact: false },
      { href: "/admin/homepage/reels", label: "Reels", exact: false },
      {
        href: "/admin/homepage/content",
        label: "Homepage Content",
        exact: false,
      },
    ],
  },
  {
    id: "customer-requests",
    label: "Customer Requests",
    items: [
      { href: "/admin/appointments", label: "Appointments", exact: false },
      { href: "/admin/quotations", label: "Quotations", exact: false },
    ],
  },
  {
    id: "other",
    label: "Other",
    items: [{ href: "/admin/newsletter", label: "Newsletter", exact: false }],
  },
] as const;

/** Flat list derived from groups — same items/order as pre–Phase B ADMIN_NAV. */
export const ADMIN_NAV: readonly AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap(
  (group) => group.items,
);

export function isAdminNavItemActive(
  pathname: string,
  item: Pick<AdminNavItem, "href" | "exact">,
): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * Resolves the best-matching nav item for the current path (longest href wins).
 * Used by the slim desktop context bar.
 */
export function resolveAdminNavContext(pathname: string): {
  groupLabel: string | null;
  itemLabel: string;
  href: string;
} {
  let best: {
    groupLabel: string | null;
    item: AdminNavItem;
  } | null = null;

  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (!isAdminNavItemActive(pathname, item)) continue;
      if (!best || item.href.length > best.item.href.length) {
        best = { groupLabel: group.label, item };
      }
    }
  }

  if (!best) {
    return { groupLabel: null, itemLabel: "Admin", href: "/admin" };
  }

  return {
    groupLabel: best.groupLabel,
    itemLabel: best.item.label,
    href: best.item.href,
  };
}
