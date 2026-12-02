import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSION_CATALOG } from "@/modules/identity/rbac/permissions-catalog";

describe("Phase 6B appointment admin wiring", () => {
  it("registers admin.appointments.manage in the permission catalog", () => {
    expect(
      PERMISSION_CATALOG.some(
        (item) => item.key === "admin.appointments.manage",
      ),
    ).toBe(true);
  });

  it("registers Appointments nav and dedicated page guard", () => {
    const nav = readFileSync(
      path.join(process.cwd(), "src/components/admin/nav.ts"),
      "utf8",
    );
    const layout = readFileSync(
      path.join(process.cwd(), "src/app/(admin)/admin/appointments/page.tsx"),
      "utf8",
    );
    const detail = readFileSync(
      path.join(
        process.cwd(),
        "src/app/(admin)/admin/appointments/[appointmentId]/page.tsx",
      ),
      "utf8",
    );

    expect(nav).toContain('label: "Appointments"');
    expect(nav).toContain('href: "/admin/appointments"');
    expect(layout).toContain("requireAdminAppointmentsPageAccess");
    expect(detail).toContain("requireAdminAppointmentsPageAccess");
    expect(layout).not.toContain("admin.catalog.manage");
    expect(detail).not.toContain("admin.catalog.manage");
  });

  it("does not expose appointment admin routes under public API paths", () => {
    const publicApiTree = readFileSync(
      path.join(
        process.cwd(),
        "src/app/api/storefront/wishlist/resolve/route.ts",
      ),
      "utf8",
    );
    expect(publicApiTree).not.toMatch(
      /AppointmentRequest|appointments\.manage/i,
    );
  });
});
