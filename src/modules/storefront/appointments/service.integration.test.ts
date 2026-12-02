import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import { createAppointmentRequest } from "@/modules/storefront/appointments/service";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { APPOINTMENT_EMAIL_RATE_LIMIT } from "@/modules/storefront/appointments/constants";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

function futureDateLabel(daysAhead = 14): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

describe("createAppointmentRequest (isolated integration)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
    await prisma.appointmentRequest.deleteMany({});
    await resetIdentityIntegrationFixtures(prisma);
  });

  function baseInput(overrides: Record<string, unknown> = {}) {
    return {
      idempotencyKey: `idem-${crypto.randomUUID().replace(/-/g, "")}`,
      customerName: "Ayesha Khan",
      email: "ayesha.appointment@example.com",
      phone: "+92 300 1234567",
      preferredDate: futureDateLabel(),
      preferredTimeRange: "11:00 AM – 1:00 PM",
      purpose: "BRIDAL",
      message: "Please call to confirm.",
      clientIp: "198.51.100.20",
      ...overrides,
    };
  }

  it("persists a PENDING request and never auto-confirms", async () => {
    const result = await createAppointmentRequest(prisma, baseInput(), {
      envSource: {
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
        APPOINTMENT_NOTIFY_EMAIL: "appointments@example.com",
        SMTP_HOST: "smtp.example.com",
        SMTP_PORT: "465",
        SMTP_USER: "user",
        SMTP_PASSWORD: "pass",
      },
    });

    expect(result.status).toBe("PENDING");
    expect(result.reusedExisting).toBe(false);
    expect(result.customerAckEmailStatus).toBe("SENT");
    expect(result.businessNotifyEmailStatus).toBe("SENT");

    const row = await prisma.appointmentRequest.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(row.status).toBe("PENDING");
    expect(row.reviewedAt).toBeNull();
    expect(row.reviewedByUserId).toBeNull();
    expect(vi.mocked(sendMail)).toHaveBeenCalledTimes(2);

    const audit = await prisma.auditEvent.findFirst({
      where: {
        type: "APPOINTMENT_REQUEST_CREATED",
        metadata: { path: ["appointmentRequestId"], equals: row.id },
      },
    });
    expect(audit).not.toBeNull();
  });

  it("rejects invalid requests before persistence", async () => {
    await expect(
      createAppointmentRequest(
        prisma,
        baseInput({ email: "not-an-email", purpose: "BRIDAL" }),
        { skipEmails: true },
      ),
    ).rejects.toThrow(/valid email/i);

    expect(await prisma.appointmentRequest.count()).toBe(0);
  });

  it("reuses an existing row for duplicate idempotency keys", async () => {
    const input = baseInput({
      idempotencyKey: "duplicate-key-aaaaaaaa",
    });

    const first = await createAppointmentRequest(prisma, input, {
      skipEmails: true,
    });
    const second = await createAppointmentRequest(prisma, input, {
      skipEmails: true,
    });

    expect(second.id).toBe(first.id);
    expect(second.reusedExisting).toBe(true);
    expect(await prisma.appointmentRequest.count()).toBe(1);
  });

  it("keeps the request when SMTP fails after commit", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("SMTP down"));

    const result = await createAppointmentRequest(prisma, baseInput(), {
      envSource: {
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
        SMTP_HOST: "smtp.example.com",
        SMTP_PORT: "465",
        SMTP_USER: "user",
        SMTP_PASSWORD: "pass",
      },
    });

    const row = await prisma.appointmentRequest.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(row.status).toBe("PENDING");
    expect(row.customerAckEmailStatus).toBe("FAILED");
    expect(row.customerAckEmailErrorCode).toBe("smtp_delivery_failed");
    expect(row.businessNotifyEmailStatus).toBe("FAILED");
    expect(row.businessNotifyEmailErrorCode).toBe("smtp_delivery_failed");
  });

  it("marks emails skipped when SMTP is not configured", async () => {
    vi.mocked(sendMail).mockRejectedValue(
      new MailConfigurationError("missing smtp"),
    );

    const result = await createAppointmentRequest(prisma, baseInput(), {
      envSource: {
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      },
    });

    expect(result.customerAckEmailStatus).toBe("SKIPPED");
    expect(result.businessNotifyEmailStatus).toBe("SKIPPED");

    const row = await prisma.appointmentRequest.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(row.status).toBe("PENDING");
    expect(row.customerAckEmailErrorCode).toBe("smtp_not_configured");
  });

  it("enforces email rate limits", async () => {
    for (let index = 0; index < APPOINTMENT_EMAIL_RATE_LIMIT; index += 1) {
      await createAppointmentRequest(
        prisma,
        baseInput({
          idempotencyKey: `rate-${index}-${crypto.randomUUID().replace(/-/g, "")}`,
          clientIp: null,
        }),
        { skipEmails: true },
      );
    }

    await expect(
      createAppointmentRequest(
        prisma,
        baseInput({
          idempotencyKey: `rate-overflow-${crypto.randomUUID().replace(/-/g, "")}`,
          clientIp: null,
        }),
        { skipEmails: true },
      ),
    ).rejects.toBeInstanceOf(AuthRateLimitedError);
  });
});
