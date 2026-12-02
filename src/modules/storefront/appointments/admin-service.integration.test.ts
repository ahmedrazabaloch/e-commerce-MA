import { randomBytes } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import { ROLE_SUPER_ADMIN } from "@/modules/identity/constants";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { sendMail } from "@/modules/identity/mail/mailer";
import {
  adminCancelAppointmentRequest,
  adminConfirmAppointmentRequest,
  adminRejectAppointmentRequest,
  createPendingAppointmentFixture,
} from "@/modules/storefront/appointments/admin-service";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

describe("appointment admin-service (isolated integration)", () => {
  let prisma: PrismaClient;
  let actorUserId: string;
  let claims: { sub: string; sid: string; typ: "session" };

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
    await prisma.appointmentRequest.deleteMany({});
    await resetIdentityIntegrationFixtures(prisma);
    await seedRolesAndPermissions(prisma);

    const user = await prisma.user.create({
      data: {
        email: `appt-actor-${randomBytes(3).toString("hex")}@example.com`,
        emailVerified: new Date(),
        name: "Appointment Actor",
      },
    });
    actorUserId = user.id;
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_SUPER_ADMIN },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });
    await prisma.staffMfa.create({
      data: {
        userId: user.id,
        secretCiphertext: "ciphertext",
        secretNonce: "nonce",
        secretAuthTag: "tag",
        keyVersion: 1,
        verifiedAt: new Date(),
      },
    });
    const control = await createAuthSessionControl(prisma, {
      userId: user.id,
      kind: SessionKind.STAFF,
    });
    claims = { sub: user.id, sid: control.id, typ: "session" };
  });

  it("confirms a PENDING request, audits actor, and emails after commit", async () => {
    const pending = await createPendingAppointmentFixture(prisma);

    const result = await adminConfirmAppointmentRequest(prisma, claims, {
      appointmentId: pending.id,
      adminNote: "Looking forward to seeing you.",
    });

    expect(result.appointment.status).toBe("CONFIRMED");
    expect(result.appointment.reviewedByUserId).toBe(actorUserId);
    expect(result.emailDeliveryWarning).toBeNull();
    expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();
    expect(vi.mocked(sendMail).mock.calls[0]?.[0]?.text).toMatch(/CONFIRMED/);

    const audit = await prisma.auditEvent.findFirst({
      where: {
        type: "APPOINTMENT_REQUEST_CONFIRMED",
        actorUserId,
      },
    });
    expect(audit).not.toBeNull();
  });

  it("rejects a PENDING request", async () => {
    const pending = await createPendingAppointmentFixture(prisma);
    const result = await adminRejectAppointmentRequest(prisma, claims, {
      appointmentId: pending.id,
      adminNote: "Unable to accommodate this date.",
    });
    expect(result.appointment.status).toBe("REJECTED");
  });

  it("allows admin cancellation of PENDING and CONFIRMED", async () => {
    const pending = await createPendingAppointmentFixture(prisma, {
      idempotencyKey: `cancel-pending-${randomBytes(4).toString("hex")}`,
    });
    const cancelledPending = await adminCancelAppointmentRequest(
      prisma,
      claims,
      { appointmentId: pending.id },
    );
    expect(cancelledPending.appointment.status).toBe("CANCELLED");

    const confirmed = await createPendingAppointmentFixture(prisma, {
      idempotencyKey: `cancel-confirmed-${randomBytes(4).toString("hex")}`,
    });
    await adminConfirmAppointmentRequest(prisma, claims, {
      appointmentId: confirmed.id,
      skipEmail: true,
    });
    vi.mocked(sendMail).mockClear();
    const cancelledConfirmed = await adminCancelAppointmentRequest(
      prisma,
      claims,
      { appointmentId: confirmed.id },
    );
    expect(cancelledConfirmed.appointment.status).toBe("CANCELLED");
    expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();
  });

  it("rejects invalid transitions", async () => {
    const pending = await createPendingAppointmentFixture(prisma);
    await adminRejectAppointmentRequest(prisma, claims, {
      appointmentId: pending.id,
      skipEmail: true,
    });

    await expect(
      adminConfirmAppointmentRequest(prisma, claims, {
        appointmentId: pending.id,
      }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("handles concurrent status changes safely", async () => {
    const pending = await createPendingAppointmentFixture(prisma);

    const outcomes = await Promise.allSettled([
      adminConfirmAppointmentRequest(prisma, claims, {
        appointmentId: pending.id,
        skipEmail: true,
      }),
      adminConfirmAppointmentRequest(prisma, claims, {
        appointmentId: pending.id,
        skipEmail: true,
      }),
    ]);

    const fulfilled = outcomes.filter((item) => item.status === "fulfilled");
    const rejected = outcomes.filter((item) => item.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({
      status: "rejected",
      reason: expect.any(AppointmentDomainError),
    });

    const row = await prisma.appointmentRequest.findUniqueOrThrow({
      where: { id: pending.id },
    });
    expect(row.status).toBe("CONFIRMED");
  });

  it("keeps status when SMTP fails after commit", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("SMTP down"));
    const pending = await createPendingAppointmentFixture(prisma);

    const result = await adminConfirmAppointmentRequest(prisma, claims, {
      appointmentId: pending.id,
    });

    expect(result.appointment.status).toBe("CONFIRMED");
    expect(result.appointment.statusNotifyEmailStatus).toBe("FAILED");
    expect(result.emailDeliveryWarning).toMatch(/could not be delivered/i);

    const row = await prisma.appointmentRequest.findUniqueOrThrow({
      where: { id: pending.id },
    });
    expect(row.status).toBe("CONFIRMED");
    expect(row.statusNotifyEmailErrorCode).toBe("smtp_delivery_failed");
  });
});
