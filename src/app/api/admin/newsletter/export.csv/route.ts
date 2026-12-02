import { NextResponse } from "next/server";
import type { NewsletterSubscriptionStatus } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { adminExportNewsletterSubscribersCsv } from "@/modules/storefront/newsletter/admin-service";
import { authorizeNewsletterAdmin } from "@/modules/storefront/newsletter/authorize-newsletter-admin";
import { NEWSLETTER_SUBSCRIPTION_STATUSES } from "@/modules/storefront/newsletter/constants";
import { isNewsletterSchemaUnavailable } from "@/modules/storefront/newsletter/schema-availability";

export const dynamic = "force-dynamic";

/**
 * Permission-gated CSV export for newsletter subscribers.
 * Requires live admin.newsletter.manage (session control + MFA + RBAC).
 */
export async function GET(request: Request): Promise<Response> {
  const session = await auth();
  const claims = sessionClaimsFromAuthSession(session);

  if (!claims.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (claims.typ === MFA_PENDING_TYP) {
    return NextResponse.json({ error: "MFA required" }, { status: 401 });
  }

  const prisma = getPrismaClient();

  try {
    await authorizeNewsletterAdmin(prisma, claims);
  } catch (error: unknown) {
    if (
      error instanceof AuthorizationError ||
      error instanceof SessionControlError
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw error;
  }

  const url = new URL(request.url);
  const statusParam = (url.searchParams.get("status") ?? "ALL").toUpperCase();
  const status =
    statusParam !== "ALL" &&
    (NEWSLETTER_SUBSCRIPTION_STATUSES as readonly string[]).includes(
      statusParam,
    )
      ? (statusParam as NewsletterSubscriptionStatus)
      : "ALL";

  try {
    const csv = await adminExportNewsletterSubscribersCsv(prisma, claims, {
      status,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="newsletter-subscribers-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    if (isNewsletterSchemaUnavailable(error)) {
      return NextResponse.json(
        { error: "Newsletter schema is not available yet." },
        { status: 503 },
      );
    }
    throw error;
  }
}
