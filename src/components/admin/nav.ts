export const ADMIN_NAV = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/products", label: "Products", exact: false },
  { href: "/admin/categories", label: "Categories", exact: false },
  { href: "/admin/fabrics", label: "Fabric Codes", exact: false },
  { href: "/admin/homepage/hero", label: "Hero Slides", exact: false },
  { href: "/admin/appointments", label: "Appointments", exact: false },
  { href: "/admin/quotations", label: "Quotations", exact: false },
] as const;
