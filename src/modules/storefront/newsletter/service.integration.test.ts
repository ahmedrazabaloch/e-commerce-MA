/**
 * Isolated-DB integration coverage for newsletter subscribe / unsubscribe.
 * Requires INTEGRATION_TEST_DATABASE_URL and newsletter schema on that DB.
 */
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
import type { PrismaClient } from "@/generated/prisma/client";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { sendMail } from "@/modules/identity/mail/mailer";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { NEWSLETTER_CONSENT_VERSION } from "@/modules/storefront/newsletter/consent";
import {
  NEWSLETTER_EMAIL_RATE_LIMIT,
  NEWSLETTER_IP_RATE_LIMIT,
} from "@/modules/storefront/newsletter/constants";

const consentOk = {
  consentAccepted: true as const,
  consentVersion: NEWSLETTER_CONSENT_VERSION,
};
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import {
  confirmNewsletterUnsubscribe,
  lookupNewsletterUnsubscribeToken,
  subscribeNewsletter,
} from "@/modules/storefront/newsletter/service";
import {
  generateNewsletterUnsubscribeToken,
  hashNewsletterUnsubscribeToken,
} from "@/modules/storefront/newsletter/tokens";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

const runIntegration = Boolean(process.env.INTEGRATION_TEST_DATABASE_URL);

describe.skipIf(!runIntegration)(
  "newsletter subscribe/unsubscribe (isolated integration)",
  () => {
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
      await prisma.newsletterSubscriber.deleteMany({});
      await resetIdentityIntegrationFixtures(prisma);
    });

    it("persists ACTIVE subscriber and soft-succeeds on duplicate", async () => {
      const email = `news-${randomBytes(4).toString("hex")}@example.com`;
      const created = await subscribeNewsletter(
        prisma,
        { email, source: "POPUP", ...consentOk },
        {
          envSource: { EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>" },
        },
      );
      expect(created.outcome).toBe("CREATED");
      expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();

      const stored = await prisma.newsletterSubscriber.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(stored.consentVersion).toBe(NEWSLETTER_CONSENT_VERSION);
      expect(stored.consentAcceptedAt).not.toBeNull();
      expect(stored.consentTextSnapshot).toBeTruthy();
      expect(stored.privacyPolicyVersion).toBeTruthy();

      const again = await subscribeNewsletter(prisma, {
        email,
        source: "POPUP",
        ...consentOk,
      });
      expect(again.outcome).toBe("ALREADY_ACTIVE");
      expect(again.id).toBe(created.id);
    });

    it("rate-limits already-active addresses on repeated submit", async () => {
      const email = `news-active-rl-${randomBytes(4).toString("hex")}@example.com`;
      await subscribeNewsletter(
        prisma,
        { email, ...consentOk },
        { skipEmails: true },
      );

      for (let i = 0; i < NEWSLETTER_EMAIL_RATE_LIMIT - 1; i += 1) {
        const again = await subscribeNewsletter(
          prisma,
          { email, ...consentOk },
          { skipEmails: true },
        );
        expect(again.outcome).toBe("ALREADY_ACTIVE");
      }

      await expect(
        subscribeNewsletter(
          prisma,
          { email, ...consentOk },
          { skipEmails: true },
        ),
      ).rejects.toBeInstanceOf(AuthRateLimitedError);
    });

    it("keeps the row when welcome email SMTP fails", async () => {
      vi.mocked(sendMail).mockRejectedValue(new Error("SMTP down"));
      const email = `news-fail-${randomBytes(4).toString("hex")}@example.com`;
      const created = await subscribeNewsletter(prisma, {
        email,
        ...consentOk,
      });
      const row = await prisma.newsletterSubscriber.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(row.status).toBe("ACTIVE");
      expect(row.confirmationEmailStatus).toBe("FAILED");
    });

    it("invalidates unsubscribe token after confirm (replay fails)", async () => {
      const email = `news-unsub-${randomBytes(4).toString("hex")}@example.com`;
      const created = await subscribeNewsletter(
        prisma,
        { email, ...consentOk },
        { skipEmails: true },
      );

      const raw = generateNewsletterUnsubscribeToken();
      await prisma.newsletterSubscriber.update({
        where: { id: created.id },
        data: { unsubscribeTokenHash: hashNewsletterUnsubscribeToken(raw) },
      });

      const unsub = await confirmNewsletterUnsubscribe(prisma, { token: raw });
      expect(unsub.alreadyUnsubscribed).toBe(false);

      const row = await prisma.newsletterSubscriber.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(row.status).toBe("UNSUBSCRIBED");
      expect(row.unsubscribeTokenHash).not.toBe(
        hashNewsletterUnsubscribeToken(raw),
      );

      await expect(
        confirmNewsletterUnsubscribe(prisma, { token: raw }),
      ).rejects.toBeInstanceOf(NewsletterDomainError);

      await expect(
        lookupNewsletterUnsubscribeToken(prisma, { token: raw }),
      ).rejects.toSatisfy((error: unknown) => {
        return (
          error instanceof NewsletterDomainError &&
          error.code === "INVALID_TOKEN" &&
          !/expired/i.test(error.message)
        );
      });

      const reactivated = await subscribeNewsletter(prisma, {
        email,
        ...consentOk,
      });
      expect(reactivated.outcome).toBe("REACTIVATED");
      expect(vi.mocked(sendMail)).toHaveBeenCalled();

      const reactivatedRow =
        await prisma.newsletterSubscriber.findUniqueOrThrow({
          where: { id: reactivated.id },
        });
      expect(reactivatedRow.consentVersion).toBe(NEWSLETTER_CONSENT_VERSION);
      expect(reactivatedRow.consentAcceptedAt).not.toBeNull();
    });

    it("rate-limits by client IP when provided", async () => {
      const ip = "203.0.113.77";
      for (let i = 0; i < NEWSLETTER_IP_RATE_LIMIT; i += 1) {
        await subscribeNewsletter(
          prisma,
          {
            email: `news-ip-${i}-${randomBytes(3).toString("hex")}@example.com`,
            clientIp: ip,
            ...consentOk,
          },
          { skipEmails: true },
        );
      }

      await expect(
        subscribeNewsletter(
          prisma,
          {
            email: `news-ip-final-${randomBytes(3).toString("hex")}@example.com`,
            clientIp: ip,
            ...consentOk,
          },
          { skipEmails: true },
        ),
      ).rejects.toBeInstanceOf(AuthRateLimitedError);
    });
  },
);
