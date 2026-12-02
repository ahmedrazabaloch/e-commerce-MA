"use client";

import { useState, useTransition } from "react";
import { toast } from "@/components/notifications/toast";
import { confirmNewsletterUnsubscribeAction } from "@/modules/storefront/newsletter/actions";

type Props = {
  token: string;
  maskedEmail: string;
  alreadyUnsubscribed: boolean;
};

export function NewsletterUnsubscribeForm({
  token,
  maskedEmail,
  alreadyUnsubscribed,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(
    alreadyUnsubscribed
      ? "This email is already unsubscribed from Mehmooda Aftab updates."
      : null,
  );
  const [messageFromToast, setMessageFromToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorFromToast, setErrorFromToast] = useState(false);
  const [done, setDone] = useState(alreadyUnsubscribed);

  function onConfirm() {
    if (pending) return;
    setError(null);
    setErrorFromToast(false);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("token", token);
      const result = await confirmNewsletterUnsubscribeAction(formData);
      if (!result.ok) {
        toast.error(result.error, {
          id: "storefront-newsletter-unsubscribe",
        });
        setError(result.error);
        setErrorFromToast(true);
        return;
      }
      toast.success(result.message, {
        id: "storefront-newsletter-unsubscribe-success",
      });
      setDone(true);
      setMessage(result.message);
      setMessageFromToast(true);
    });
  }

  return (
    <div className="bg-card border-brand-espresso/15 max-w-lg border p-6 md:p-8">
      <p className="text-brand-espresso/80 text-sm">
        Subscription for <span className="font-medium">{maskedEmail}</span>
      </p>

      {message ? (
        <p
          role={messageFromToast ? undefined : "status"}
          aria-hidden={messageFromToast ? true : undefined}
          className="text-brand-espresso mt-4 text-sm"
        >
          {message}
        </p>
      ) : null}
      {error ? (
        <p
          role={errorFromToast ? undefined : "alert"}
          aria-hidden={errorFromToast ? true : undefined}
          className="text-destructive mt-4 text-sm"
        >
          {error}
        </p>
      ) : null}

      {!done ? (
        <div className="mt-6 space-y-4">
          <p className="text-brand-espresso text-sm">
            Confirm that you want to stop receiving Mehmooda Aftab email
            updates. Opening this page alone does not unsubscribe you.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="bg-brand-espresso text-brand-ivory hover:bg-brand-espresso/90 focus-visible:ring-brand-gold inline-flex items-center justify-center px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
          >
            {pending ? "Unsubscribing…" : "Confirm unsubscribe"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
