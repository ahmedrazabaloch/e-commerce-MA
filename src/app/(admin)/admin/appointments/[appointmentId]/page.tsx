import { notFound } from "next/navigation";
import { AppointmentStatusActions } from "@/components/admin/appointment-status-actions";
import {
  AdminDetailField,
  AdminDetailSection,
  AdminLinkButton,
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

function EmailDeliveryField({
  label,
  status,
  errorCode,
}: {
  label: string;
  status: string;
  errorCode: string | null;
}) {
  return (
    <AdminDetailField label={label}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        {errorCode ? (
          <span className="text-muted-foreground text-xs">({errorCode})</span>
        ) : null}
      </div>
    </AdminDetailField>
  );
}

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
        <div className="space-y-6">
          <AdminPageHeader
            title="Appointment"
            actions={
              <AdminLinkButton href="/admin/appointments" variant="secondary">
                Back to appointments
              </AdminLinkButton>
            }
          />
          <AdminPanel>
            <p className="text-foreground text-sm font-medium">
              Database activation pending
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              Appointment tables are not available yet. Apply the Phase 6A/6B
              migrations before opening request details.
            </p>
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
    <div className="space-y-6">
      <AdminPageHeader
        title={appointment.customerName}
        description={`Appointment request · ${appointment.id}`}
        actions={
          <AdminLinkButton href="/admin/appointments" variant="secondary">
            Back to list
          </AdminLinkButton>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.9fr)] lg:items-start">
        <div className="space-y-4">
          <AdminDetailSection title="Status">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={appointment.status} />
              <span className="text-muted-foreground text-sm">
                {appointment.statusLabel}
              </span>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Submitted">
                {new Date(appointment.createdAt).toLocaleString()}
              </AdminDetailField>
              <AdminDetailField label="Reviewed">
                {appointment.reviewedAt
                  ? new Date(appointment.reviewedAt).toLocaleString()
                  : "—"}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Customer">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Email">
                {appointment.email}
              </AdminDetailField>
              <AdminDetailField label="Phone">
                {appointment.phone}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Request">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Preferred date">
                {appointment.preferredDate}
              </AdminDetailField>
              <AdminDetailField label="Preferred time">
                {appointment.preferredTimeRange}
              </AdminDetailField>
              <AdminDetailField label="Purpose">
                {appointment.purposeLabel}
              </AdminDetailField>
              <AdminDetailField label="Message" className="sm:col-span-2">
                <span className="whitespace-pre-wrap">
                  {appointment.message?.trim() || "—"}
                </span>
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Internal note">
            <dl>
              <AdminDetailField label="Admin note">
                <span className="whitespace-pre-wrap">
                  {appointment.adminNote?.trim() || "—"}
                </span>
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Email delivery">
            <dl className="grid gap-4 sm:grid-cols-2">
              <EmailDeliveryField
                label="Customer acknowledgement"
                status={appointment.customerAckEmailStatus}
                errorCode={appointment.customerAckEmailErrorCode}
              />
              <EmailDeliveryField
                label="Business notify"
                status={appointment.businessNotifyEmailStatus}
                errorCode={appointment.businessNotifyEmailErrorCode}
              />
              <EmailDeliveryField
                label="Status notification"
                status={appointment.statusNotifyEmailStatus}
                errorCode={appointment.statusNotifyEmailErrorCode}
              />
            </dl>
          </AdminDetailSection>
        </div>

        <AdminDetailSection
          title="Actions"
          className="lg:sticky lg:top-16 lg:self-start"
        >
          <AppointmentStatusActions appointment={appointment} />
        </AdminDetailSection>
      </div>
    </div>
  );
}
