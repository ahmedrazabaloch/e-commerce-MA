"use client";

import { NewsletterPopup } from "@/components/storefront/newsletter/newsletter-popup";
import { isNewsletterPopupPubliclyEnabled } from "@/modules/storefront/newsletter/constants";

/**
 * Layout host for the newsletter popup.
 * Renders nothing until NEWSLETTER_POPUP_ACTIVATION is fully enabled with
 * client-approved privacy consent copy and Privacy Policy href.
 */
export function NewsletterPopupHost() {
  if (!isNewsletterPopupPubliclyEnabled()) {
    return null;
  }
  return <NewsletterPopup />;
}
