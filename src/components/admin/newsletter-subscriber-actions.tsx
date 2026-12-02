"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";
import {
  reactivateNewsletterSubscriberAdminAction,
  unsubscribeNewsletterSubscriberAdminAction,
} from "@/modules/storefront/newsletter/admin-actions";
import type { NewsletterSubscriberAdminDto } from "@/modules/storefront/newsletter/dto";

type Props = {
  subscriber: NewsletterSubscriberAdminDto;
};

export function NewsletterSubscriberActions({ subscriber }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [pending, startTransition] = useTransition();

  function runAction(action: "unsubscribe" | "reactivate") {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result =
        action === "unsubscribe"
          ? await unsubscribeNewsletterSubscriberAdminAction({
              subscriberId: subscriber.id,
            })
          : await reactivateNewsletterSubscriberAdminAction({
              subscriberId: subscriber.id,
            });

      const failureId = `admin-newsletter-${action}`;
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: failureId });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }

      notifyAdminMutationSuccess(
        action === "unsubscribe"
          ? "Subscriber unsubscribed."
          : "Subscriber reactivated.",
        {
          id: `admin-newsletter-${action}-${result.data.subscriber.id}`,
        },
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p
          className="text-destructive text-sm"
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
        >
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {subscriber.status === "ACTIVE" ? (
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => runAction("unsubscribe")}
          >
            {pending ? "Working…" : "Unsubscribe"}
          </AdminButton>
        ) : (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() => runAction("reactivate")}
          >
            {pending ? "Working…" : "Reactivate"}
          </AdminButton>
        )}
      </div>
    </div>
  );
}
