"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { toast } from "@/components/notifications/toast";
import { submitNewsletterSubscribeAction } from "@/modules/storefront/newsletter/actions";
import {
  NEWSLETTER_CONSENT_METHOD_POPUP,
  NEWSLETTER_CONSENT_VERSION,
} from "@/modules/storefront/newsletter/consent";
import {
  NEWSLETTER_LOCAL_STORAGE_DISMISSED_AT_KEY,
  NEWSLETTER_LOCAL_STORAGE_SUBSCRIBED_KEY,
  NEWSLETTER_POPUP_ACTIVATION,
  NEWSLETTER_POPUP_DELAY_MS,
  NEWSLETTER_POPUP_DISMISS_TTL_MS,
  NEWSLETTER_SOURCE_POPUP,
  isNewsletterPopupPubliclyEnabled,
} from "@/modules/storefront/newsletter/constants";

const STOREFRONT_VALIDATION_SUMMARY =
  "Please review the required fields and try again.";

/**
 * Compact newsletter popup. Public mounting remains gated by
 * NEWSLETTER_POPUP_ACTIVATION.enabled until product/legal review.
 */
export function NewsletterPopup() {
  const titleId = useId();
  const descriptionId = useId();
  const emailId = useId();
  const consentId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const [eligible, setEligible] = useState(false);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorFromToast, setErrorFromToast] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [successFromToast, setSuccessFromToast] = useState(false);

  const privacyCopy =
    NEWSLETTER_POPUP_ACTIVATION.privacyConsentCopy?.trim() ?? "";
  const privacyHref =
    NEWSLETTER_POPUP_ACTIVATION.privacyPolicyHref?.trim() ?? "";

  const dismiss = useCallback((permanentSubscribe = false) => {
    setOpen(false);
    try {
      if (permanentSubscribe) {
        window.localStorage.setItem(
          NEWSLETTER_LOCAL_STORAGE_SUBSCRIBED_KEY,
          "1",
        );
      } else {
        window.localStorage.setItem(
          NEWSLETTER_LOCAL_STORAGE_DISMISSED_AT_KEY,
          String(Date.now()),
        );
      }
    } catch {
      /* private mode — still close for this session */
    }
    restoreFocusRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isNewsletterPopupPubliclyEnabled()) {
      return;
    }

    try {
      if (
        window.localStorage.getItem(NEWSLETTER_LOCAL_STORAGE_SUBSCRIBED_KEY)
      ) {
        return;
      }
      const dismissedAtRaw = window.localStorage.getItem(
        NEWSLETTER_LOCAL_STORAGE_DISMISSED_AT_KEY,
      );
      if (dismissedAtRaw) {
        const dismissedAt = Number.parseInt(dismissedAtRaw, 10);
        if (
          Number.isFinite(dismissedAt) &&
          Date.now() - dismissedAt < NEWSLETTER_POPUP_DISMISS_TTL_MS
        ) {
          return;
        }
      }
    } catch {
      /* continue — treat as eligible */
    }

    setEligible(true);
    const timer = window.setTimeout(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        restoreFocusRef.current = active;
      }
      setOpen(true);
    }, NEWSLETTER_POPUP_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    emailRef.current?.focus();

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss(false);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = [
        ...panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => el.tabIndex >= 0);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [dismiss, open]);

  if (!isNewsletterPopupPubliclyEnabled() || !eligible || !open) {
    return null;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setErrorFromToast(false);
    setSuccess(null);
    setSuccessFromToast(false);

    if (!consentAccepted) {
      setError(
        "Please confirm you agree to receive email updates before subscribing.",
      );
      setErrorFromToast(false);
      return;
    }

    setPending(true);
    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("source", NEWSLETTER_SOURCE_POPUP);
      formData.set("consentAccepted", "true");
      formData.set("consentVersion", NEWSLETTER_CONSENT_VERSION);
      formData.set("consentMethod", NEWSLETTER_CONSENT_METHOD_POPUP);
      const result = await submitNewsletterSubscribeAction(formData);
      if (!result.ok) {
        if (result.code === "RATE_LIMITED") {
          toast.warning(result.error, {
            id: "storefront-newsletter-subscribe-rate-limit",
          });
          setError(result.error);
        } else if (result.code === "VALIDATION") {
          toast.error(STOREFRONT_VALIDATION_SUMMARY, {
            id: "storefront-newsletter-subscribe",
          });
          setError(STOREFRONT_VALIDATION_SUMMARY);
        } else {
          toast.error(result.error, {
            id: "storefront-newsletter-subscribe",
          });
          setError(result.error);
        }
        setErrorFromToast(true);
        return;
      }
      toast.success(result.message, {
        id: "storefront-newsletter-subscribe-success",
      });
      setSuccess(result.message);
      setSuccessFromToast(true);
      window.setTimeout(() => dismiss(true), 1200);
    } finally {
      setPending(false);
    }
  }

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      dismiss(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        className="animate-in fade-in absolute inset-0 bg-stone-950/50 duration-300 ease-out motion-reduce:animate-none"
        aria-label="Dismiss newsletter signup"
        tabIndex={-1}
        onClick={() => dismiss(false)}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={onPanelKeyDown}
        className="animate-in fade-in border-brand-espresso/15 bg-brand-ivory text-brand-espresso absolute top-1/2 left-1/2 flex w-[min(92vw,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden border shadow-lg duration-300 ease-out motion-reduce:animate-none md:flex-row"
      >
        <div className="relative aspect-[4/5] w-full md:aspect-auto md:w-[42%]">
          <Image
            src="/hero/slide-01-mobile.webp"
            alt=""
            fill
            sizes="(max-width: 768px) 92vw, 15rem"
            className="object-cover"
            priority={false}
          />
        </div>

        <div className="relative flex flex-1 flex-col justify-center gap-4 p-5 md:p-6">
          <button
            ref={closeRef}
            type="button"
            className="text-brand-espresso/70 hover:text-brand-espresso focus-visible:ring-brand-gold absolute top-3 right-3 inline-flex size-9 items-center justify-center transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
            aria-label="Close newsletter signup"
            onClick={() => dismiss(false)}
          >
            <X className="size-4" aria-hidden />
          </button>

          <div className="pr-8">
            <p
              id={titleId}
              className="font-display text-xl tracking-tight md:text-2xl"
            >
              Stay with the atelier
            </p>
            <p
              id={descriptionId}
              className="text-brand-espresso/75 mt-2 text-sm leading-relaxed"
            >
              Occasional updates on new collections and atelier moments.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={emailId} className="text-sm font-medium">
                Email
              </label>
              <input
                ref={emailRef}
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                disabled={pending || Boolean(success)}
                onChange={(event) => setEmail(event.target.value)}
                className="border-brand-espresso/25 focus:border-brand-espresso bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>

            {privacyCopy && privacyHref ? (
              <label
                htmlFor={consentId}
                className="text-brand-espresso/80 flex items-start gap-2.5 text-xs leading-relaxed"
              >
                <input
                  id={consentId}
                  name="consentAccepted"
                  type="checkbox"
                  checked={consentAccepted}
                  disabled={pending || Boolean(success)}
                  onChange={(event) => setConsentAccepted(event.target.checked)}
                  className="border-brand-espresso/40 mt-0.5 size-4 shrink-0"
                />
                <span>
                  {privacyCopy}{" "}
                  <Link
                    href={privacyHref}
                    className="underline underline-offset-2"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
            ) : null}

            {error ? (
              <p
                role={errorFromToast ? undefined : "alert"}
                aria-hidden={errorFromToast ? true : undefined}
                className="text-destructive text-sm"
              >
                {error}
              </p>
            ) : null}
            {success ? (
              <p
                role={successFromToast ? undefined : "status"}
                aria-hidden={successFromToast ? true : undefined}
                className="text-sm text-emerald-900"
              >
                {success}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={pending || Boolean(success)}
              className="bg-brand-espresso text-brand-ivory hover:bg-brand-espresso/90 focus-visible:ring-brand-gold inline-flex w-full items-center justify-center px-4 py-2.5 text-sm transition-[background-color,opacity] duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              {pending ? "Subscribing…" : "Subscribe"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
