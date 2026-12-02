"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "@/components/notifications/toast";
import {
  QUOTATION_MESSAGE_MAX,
  QUOTATION_SUCCESS_MESSAGE,
} from "@/modules/storefront/quotations/constants";
import { submitQuotationInquiryAction } from "@/modules/storefront/quotations/actions";

export type QuotationRequestFormProduct = {
  slug: string;
  name: string;
  fabric: string | null;
  clothCode: string | null;
  selectedSize: string | null;
  sizes: string[];
  primaryImageUrl: string | null;
  primaryImageAlt: string | null;
};

type FormValues = {
  customerName: string;
  email: string;
  phone: string;
  message: string;
};

const EMPTY_VALUES: FormValues = {
  customerName: "",
  email: "",
  phone: "",
  message: "",
};

function createIdempotencyKey(): string {
  return globalThis.crypto.randomUUID().replace(/-/g, "");
}

const fieldClassName =
  "border border-[var(--input)] bg-[var(--background)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition-[border-color] focus:border-[var(--ring)]";

const STOREFRONT_VALIDATION_SUMMARY =
  "Please review the required fields and try again.";

type Props = {
  product: QuotationRequestFormProduct;
};

export function QuotationRequestForm({ product }: Props) {
  const formId = useId();
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [errorFromToast, setErrorFromToast] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [successFromToast, setSuccessFromToast] = useState(false);
  const [pending, startTransition] = useTransition();

  const fabricLine = [product.fabric, product.clothCode]
    .filter(Boolean)
    .join(" · ");

  function updateField<K extends keyof FormValues>(
    key: K,
    value: FormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setErrorFromToast(false);
    setSuccess(null);
    setSuccessFromToast(false);

    const formData = new FormData(event.currentTarget);
    formData.set("idempotencyKey", idempotencyKey);
    formData.set("productSlug", product.slug);
    formData.set("selectedSize", product.selectedSize ?? "");
    formData.set("customerName", values.customerName);
    formData.set("email", values.email);
    formData.set("phone", values.phone);
    formData.set("message", values.message);

    startTransition(async () => {
      const result = await submitQuotationInquiryAction(formData);
      if (!result.ok) {
        if (result.code === "RATE_LIMITED") {
          toast.warning(result.error, {
            id: "storefront-quotation-rate-limit",
          });
          setError(result.error);
        } else if (result.code === "VALIDATION") {
          toast.error(STOREFRONT_VALIDATION_SUMMARY, {
            id: "storefront-quotation-submit",
          });
          setError(STOREFRONT_VALIDATION_SUMMARY);
        } else {
          toast.error(result.error, {
            id: "storefront-quotation-submit",
          });
          setError(result.error);
        }
        setErrorFromToast(true);
        return;
      }
      const message = result.message || QUOTATION_SUCCESS_MESSAGE;
      toast.success(message, {
        id: `storefront-quotation-submit-${result.inquiryId}`,
      });
      setSuccess(message);
      setSuccessFromToast(true);
      setValues(EMPTY_VALUES);
      setIdempotencyKey(createIdempotencyKey());
    });
  }

  return (
    <div className="grid max-w-3xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="space-y-4 border border-[var(--border)] bg-[var(--card)] p-5">
        {product.primaryImageUrl ? (
          <div className="aspect-[4/5] overflow-hidden bg-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element -- public catalog WebP path, same pattern as PDP gallery */}
            <img
              src={product.primaryImageUrl}
              alt={product.primaryImageAlt ?? product.name}
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}
        <div className="space-y-2">
          <p className="text-[0.7rem] tracking-[0.2em] text-[var(--muted-foreground)] uppercase">
            Quotation inquiry
          </p>
          <h2 className="font-display text-2xl text-[var(--foreground)]">
            {product.name}
          </h2>
          {fabricLine ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              {fabricLine}
            </p>
          ) : null}
          {product.selectedSize ? (
            <p className="text-sm text-[var(--foreground)]">
              Selected size: {product.selectedSize}
            </p>
          ) : product.sizes.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              No size selection required for this piece.
            </p>
          ) : null}
        </div>
        <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
          Submitting this form creates a quotation inquiry only. It does not
          place an order, accept a price, or start checkout.
        </p>
      </aside>

      <form
        id={formId}
        onSubmit={onSubmit}
        className="bg-card grid gap-5 border border-[var(--border)] p-6 md:p-8"
        noValidate
      >
        {success ? (
          <div
            role={successFromToast ? undefined : "status"}
            aria-hidden={successFromToast ? true : undefined}
            className="border border-[var(--border)] bg-[var(--secondary)] px-4 py-3 text-sm text-[var(--foreground)]"
          >
            {success}
          </div>
        ) : null}

        {error ? (
          <div
            role={errorFromToast ? undefined : "alert"}
            aria-hidden={errorFromToast ? true : undefined}
            className="border border-[var(--destructive)]/40 bg-[var(--background)] px-4 py-3 text-sm text-[var(--destructive)]"
          >
            {error}
          </div>
        ) : null}

        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Full name
          <input
            required
            name="customerName"
            autoComplete="name"
            maxLength={120}
            value={values.customerName}
            onChange={(event) =>
              updateField("customerName", event.target.value)
            }
            className={fieldClassName}
          />
        </label>

        <div className="grid gap-5 md:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
            Email
            <input
              required
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={values.email}
              onChange={(event) => updateField("email", event.target.value)}
              className={fieldClassName}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
            Phone number
            <input
              required
              type="tel"
              name="phone"
              autoComplete="tel"
              maxLength={40}
              value={values.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              className={fieldClassName}
            />
          </label>
        </div>

        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Message{" "}
          <span className="font-normal text-[var(--muted-foreground)]">
            (optional)
          </span>
          <textarea
            name="message"
            rows={4}
            maxLength={QUOTATION_MESSAGE_MAX}
            value={values.message}
            onChange={(event) => updateField("message", event.target.value)}
            className={`${fieldClassName} min-h-28 resize-y`}
            placeholder="Occasion, timeline, or fabric notes…"
          />
        </label>

        <button
          type="submit"
          disabled={pending}
          className="bg-primary text-primary-foreground px-5 py-3 text-xs tracking-[0.18em] uppercase disabled:opacity-60"
        >
          {pending ? "Sending request…" : "Submit quotation request"}
        </button>

        <p className="text-xs text-[var(--muted-foreground)]">
          You will receive an acknowledgement that your inquiry is pending. A
          quotation response is arranged by client care — never automatically.
        </p>
      </form>
    </div>
  );
}
