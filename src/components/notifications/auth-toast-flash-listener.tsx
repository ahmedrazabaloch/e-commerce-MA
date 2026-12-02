"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/components/notifications/toast";
import { consumeAuthToastFlashFromDocument } from "@/modules/identity/auth-toast-flash";

/**
 * Consumes a server-set one-time auth flash cookie after navigation and
 * surfaces it through the shared toast host.
 */
export function AuthToastFlashListener() {
  const pathname = usePathname();

  useEffect(() => {
    const payload = consumeAuthToastFlashFromDocument();
    if (!payload) {
      return;
    }
    if (payload.variant === "SUCCESS") {
      toast.success(payload.message, { id: payload.id });
      return;
    }
    toast.info(payload.message, { id: payload.id });
  }, [pathname]);

  return null;
}
