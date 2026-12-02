import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminShellPageAccess } from "@/modules/storefront/hero/page-access";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

function resolveAdminCallbackPath(pathnameHeader: string | null): string {
  if (
    pathnameHeader &&
    pathnameHeader.startsWith("/admin") &&
    !pathnameHeader.startsWith("//")
  ) {
    return pathnameHeader;
  }
  return "/admin";
}

/**
 * Shell requires admin.access only.
 * Catalog and homepage sections enforce their own permissions on each page.
 * Pathname header (from middleware) preserves deep-link callbacks for MFA.
 */
export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const headerList = await headers();
  const callbackPath = resolveAdminCallbackPath(
    headerList.get("x-ma-pathname"),
  );
  await requireAdminShellPageAccess(callbackPath);
  return <AdminShell>{children}</AdminShell>;
}
