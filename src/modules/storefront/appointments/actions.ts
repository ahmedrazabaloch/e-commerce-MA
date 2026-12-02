"use server";

import { headers } from "next/headers";
import { getPrismaClient } from "@/lib/db";
import { createAppointmentRequest } from "@/modules/storefront/appointments/service";
import {
  appointmentSubmitOk,
  mapAppointmentSubmitError,
  type AppointmentSubmitResult,
} from "@/modules/storefront/appointments/result";
import { APPOINTMENT_VISIT_PURPOSES } from "@/modules/storefront/appointments/constants";

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function resolveClientIp(headerList: Headers): string | null {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first.slice(0, 64);
    }
  }
  const realIp = headerList.get("x-real-ip")?.trim();
  return realIp ? realIp.slice(0, 64) : null;
}

function normalizePurpose(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if ((APPOINTMENT_VISIT_PURPOSES as readonly string[]).includes(upper)) {
    return upper;
  }
  return raw.trim();
}

/**
 * Public storefront Server Action — persists PENDING appointment requests only.
 */
export async function submitAppointmentRequestAction(
  formData: FormData,
): Promise<AppointmentSubmitResult> {
  try {
    const headerList = await headers();
    const prisma = getPrismaClient();

    const result = await createAppointmentRequest(prisma, {
      idempotencyKey: readFormString(formData, "idempotencyKey"),
      customerName: readFormString(formData, "customerName"),
      email: readFormString(formData, "email"),
      phone: readFormString(formData, "phone"),
      preferredDate: readFormString(formData, "preferredDate"),
      preferredTimeRange: readFormString(formData, "preferredTimeRange"),
      purpose: normalizePurpose(readFormString(formData, "purpose")),
      message: readFormString(formData, "message") || null,
      clientIp: resolveClientIp(headerList),
    });

    return appointmentSubmitOk(result.id);
  } catch (error: unknown) {
    return mapAppointmentSubmitError(error);
  }
}
