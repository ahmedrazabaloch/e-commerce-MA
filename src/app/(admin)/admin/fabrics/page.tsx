import { FabricActivationControls } from "@/components/admin/fabric-activation-controls";
import {
  AdminDataTable,
  AdminDataTableCell,
  AdminDataTableRow,
} from "@/components/admin/admin-data-table";
import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
  StatusBadge,
  adminInputClass,
} from "@/components/admin/ui";
import { adminListFabricCodes } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

const FABRIC_COLUMNS = [
  { key: "code", header: "Code" },
  { key: "name", header: "Name" },
  { key: "active", header: "Active" },
  { key: "actions", header: "Actions", className: "text-right" },
] as const;

type SearchParams = Promise<{ q?: string }>;

export default async function AdminFabricsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { prisma, claims } =
    await requireAdminCatalogPageAccess("/admin/fabrics");
  const params = await searchParams;
  const q = (params.q ?? "").trim().toLowerCase();

  const fabrics = await adminListFabricCodes(prisma, claims, {
    includeInactive: true,
  });
  const filtered = q
    ? fabrics.filter((fabric) => fabric.code.toLowerCase().includes(q))
    : fabrics;

  return (
    <div>
      <AdminPageHeader
        title="Fabric codes"
        description="Exact codes are distinct — Noor and Nur remain separate records."
        actions={
          <AdminLinkButton href="/admin/fabrics/new">
            New fabric code
          </AdminLinkButton>
        }
      />

      <AdminFilterBar>
        <div className="min-w-[14rem] flex-1">
          <label className="sr-only" htmlFor="q">
            Search fabric codes
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search by code"
            className={adminInputClass}
          />
        </div>
        <AdminButton type="submit">Search</AdminButton>
      </AdminFilterBar>

      <AdminDataTable
        columns={FABRIC_COLUMNS}
        isEmpty={filtered.length === 0}
        emptyMessage={
          q
            ? "No fabric codes match this search."
            : "No fabric codes yet. Create a code to assign to products."
        }
        minWidthClassName="min-w-[36rem]"
      >
        {filtered.map((fabric) => (
          <AdminDataTableRow key={fabric.id}>
            <AdminDataTableCell className="text-foreground font-medium">
              {fabric.code}
            </AdminDataTableCell>
            <AdminDataTableCell className="text-foreground">
              {fabric.name ?? "—"}
            </AdminDataTableCell>
            <AdminDataTableCell>
              <StatusBadge status={fabric.isActive ? "ACTIVE" : "INACTIVE"} />
            </AdminDataTableCell>
            <AdminDataTableCell>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <AdminLinkButton
                  href={`/admin/fabrics/${fabric.id}/edit`}
                  variant="secondary"
                  className="px-2.5 py-1.5 text-xs"
                >
                  Edit
                </AdminLinkButton>
                <FabricActivationControls fabric={fabric} />
              </div>
            </AdminDataTableCell>
          </AdminDataTableRow>
        ))}
      </AdminDataTable>
    </div>
  );
}
