import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatusActions } from "@/components/admin/appointment-status-actions";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
} from "@/components/admin/ui";
import { adminGetAppointmentRequest } from "@/modules/storefront/appointments/admin-service";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import { requireAdminAppointmentsPageAccess } from "@/modules/storefront/appointments/page-access";
import { isAppointmentSchemaUnavailable } from "@/modules/storefront/appointments/schema-availability";

type PageProps = {
  params: Promise<{ appointmentId: string }>;
};

export default async function AdminAppointmentDetailPage({
  params,
}: PageProps) {
  const { appointmentId } = await params;
  const { prisma, claims } = await requireAdminAppointmentsPageAccess(
    `/admin/appointments/${appointmentId}`,
  );

  let appointment;
  try {
    appointment = await adminGetAppointmentRequest(
      prisma,
      claims,
      appointmentId,
    );
  } catch (error: unknown) {
    if (isAppointmentSchemaUnavailable(error)) {
      return (
        <div>
          <AdminPageHeader title="Appointment" />
          <AdminPanel>
            <p className="text-sm">
              Appointment tables are not available yet. Apply the Phase 6A/6B
              migrations before opening request details.
            </p>
            <Link
              href="/admin/appointments"
              className="text-foreground mt-4 inline-block text-sm underline-offset-2 hover:underline"
            >
              Back to appointments
            </Link>
          </AdminPanel>
        </div>
      );
    }
    if (error instanceof AppointmentDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  return (
    <div>
      <AdminPageHeader
        title={appointment.customerName}
        description={`Request ${appointment.id}`}
        actions={
          <Link
            href="/admin/appointments"
            className="border-border text-foreground hover:bg-secondary rounded-sm border px-3.5 py-2 text-sm"
          >
            Back to list
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AdminPanel>
          <div className="mb-4 flex items-center gap-3">
            <StatusBadge status={appointment.status} />
            <span className="text-muted-foreground text-sm">
              {appointment.statusLabel}
            </span>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="text-foreground mt-1">{appointment.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="text-foreground mt-1">{appointment.phone}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Preferred date</dt>
              <dd className="text-foreground mt-1">
                {appointment.preferredDate}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Preferred time</dt>
              <dd className="text-foreground mt-1">
                {appointment.preferredTimeRange}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Purpose</dt>
              <dd className="text-foreground mt-1">
                {appointment.purposeLabel}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="text-foreground mt-1">
                {new Date(appointment.createdAt).toLocaleString()}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Customer message</dt>
              <dd className="text-foreground mt-1 whitespace-pre-wrap">
                {appointment.message?.trim() || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Admin note</dt>
              <dd className="text-foreground mt-1 whitespace-pre-wrap">
                {appointment.adminNote?.trim() || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reviewed</dt>
              <dd className="text-foreground mt-1">
                {appointment.reviewedAt
                  ? new Date(appointment.reviewedAt).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Status email</dt>
              <dd className="text-foreground mt-1">
                {appointment.statusNotifyEmailStatus}
                {appointment.statusNotifyEmailErrorCode
                  ? ` (${appointment.statusNotifyEmailErrorCode})`
                  : ""}
              </dd>
            </div>
          </dl>
        </AdminPanel>

        <AdminPanel>
          <h2 className="text-foreground mb-3 text-sm font-medium tracking-wide uppercase">
            Status actions
          </h2>
          <AppointmentStatusActions appointment={appointment} />
        </AdminPanel>
      </div>
    </div>
  );
}
