import { z } from "zod";
import type {
  HomepageContentDisplayMode,
  HomepageContentTone,
} from "@/generated/prisma/client";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";

const SAFE_OBJECT_POSITION_KEYWORDS = new Set([
  "center",
  "top",
  "bottom",
  "left",
  "right",
]);

const PERCENT_PAIR_REGEX = /^(\d{1,3})%\s+(\d{1,3})%$/;

function cleanMultilineText(value: string): string {
  return value.replace(/\0/g, "").replace(/\r\n?/g, "\n").trim();
}

function cleanSingleLineText(value: string): string {
  return value
    .replace(/[\0\r\n\u2028\u2029]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

const optionalSingleLine = (max: number) =>
  z
    .string()
    .max(max * 2)
    .nullable()
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      const cleaned = cleanSingleLineText(value);
      return cleaned.length > 0 ? cleaned.slice(0, max) : null;
    });

const optionalMultiLine = (max: number) =>
  z
    .string()
    .max(max * 2)
    .nullable()
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      const cleaned = cleanMultilineText(value);
      return cleaned.length > 0 ? cleaned.slice(0, max) : null;
    });

export function normalizeHomepageObjectPosition(raw: string): string {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (SAFE_OBJECT_POSITION_KEYWORDS.has(normalized)) {
    return normalized;
  }
  const match = PERCENT_PAIR_REGEX.exec(normalized);
  if (match) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    if (x >= 0 && x <= 100 && y >= 0 && y <= 100) {
      return `${x}% ${y}%`;
    }
  }
  throw new HomepageContentDomainError(
    "VALIDATION",
    "Image focal point must be a percentage pair (e.g. 50% 50%) or center/top/bottom/left/right.",
  );
}

const displayModeSchema: z.ZodType<HomepageContentDisplayMode> = z.enum([
  "PLACEHOLDER",
  "IMAGE",
]);

const toneSchema: z.ZodType<HomepageContentTone> = z.enum([
  "IVORY",
  "CHAMPAGNE",
  "ESPRESSO",
]);

export const createTemplatePreviewSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Card title is required.")
    .max(160, "Card title must be at most 160 characters.")
    .transform((value) => cleanSingleLineText(value))
    .refine((value) => value.length > 0, "Card title is required."),
  eyebrow: optionalSingleLine(80),
  description: optionalMultiLine(500),
  supportingText: optionalMultiLine(400),
  tone: toneSchema.optional(),
  isEnabled: z.boolean().optional(),
  imageAlt: optionalSingleLine(240),
  imageObjectPosition: z
    .string()
    .optional()
    .transform((value) =>
      value === undefined ? undefined : normalizeHomepageObjectPosition(value),
    ),
});

export const updateHomepageContentItemSchema = z.object({
  itemId: z.string().trim().min(1, "Item id is required."),
  isEnabled: z.boolean().optional(),
  displayMode: displayModeSchema.optional(),
  tone: toneSchema.optional(),
  eyebrow: optionalSingleLine(80),
  title: optionalSingleLine(160),
  description: optionalMultiLine(600),
  supportingText: optionalMultiLine(400),
  imageAlt: optionalSingleLine(240),
  imageObjectPosition: z
    .string()
    .optional()
    .transform((value) =>
      value === undefined ? undefined : normalizeHomepageObjectPosition(value),
    ),
});

export const reorderTemplatePreviewSchema = z.object({
  orderedIds: z
    .array(z.string().trim().min(1))
    .min(1, "At least one card id is required."),
});

export function parseCreateTemplatePreviewInput(input: unknown) {
  const result = createTemplatePreviewSchema.safeParse(input);
  if (!result.success) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      result.error.issues[0]?.message ?? "Invalid template study card input.",
    );
  }
  return result.data;
}

export function parseUpdateHomepageContentItemInput(input: unknown) {
  const result = updateHomepageContentItemSchema.safeParse(input);
  if (!result.success) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      result.error.issues[0]?.message ?? "Invalid homepage content update.",
    );
  }
  return result.data;
}

export function parseReorderTemplatePreviewInput(input: unknown) {
  const result = reorderTemplatePreviewSchema.safeParse(input);
  if (!result.success) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      result.error.issues[0]?.message ?? "Invalid reorder payload.",
    );
  }
  return result.data;
}
