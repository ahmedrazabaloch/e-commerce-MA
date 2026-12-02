import Link from "next/link";
import { FabricActivationControls } from "@/components/admin/fabric-activation-controls";
import {
  AdminPageHeader,
  AdminPanel,
  adminInputClass,
} from "@/components/admin/ui";
import { adminListFabricCodes } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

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
          <Link
            href="/admin/fabrics/new"
            className="bg-primary text-primary-foreground inline-flex rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            New fabric code
          </Link>
        }
      />

      <AdminPanel className="mb-6">
        <form method="get" className="flex flex-col gap-3 sm:flex-row">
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
          <button
            type="submit"
            className="bg-primary text-primary-foreground rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            Search
          </button>
        </form>
      </AdminPanel>

      <AdminPanel className="overflow-x-auto p-0 sm:p-0">
        <table className="min-w-full text-left text-sm">
          <thead className="border-border bg-secondary text-muted-foreground border-b text-xs tracking-[0.12em] uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-stone-500"
                >
                  No fabric codes match.
                </td>
              </tr>
            ) : (
              filtered.map((fabric) => (
                <tr
                  key={fabric.id}
                  className="border-b border-stone-200/80 last:border-0"
                >
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {fabric.code}
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    {fabric.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        fabric.isActive ? "text-emerald-800" : "text-stone-500"
                      }
                    >
                      {fabric.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/admin/fabrics/${fabric.id}/edit`}
                        className="text-sm text-stone-700 hover:underline"
                      >
                        Edit
                      </Link>
                      <FabricActivationControls fabric={fabric} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminPanel>
    </div>
  );
}
