/**
 * Storefront Privacy Policy copy — only claims supported by current implementation.
 * Unresolved ops/legal items are omitted from public copy (not shown as placeholders).
 */

export const PRIVACY_POLICY_VERSION = "privacy-2026-11-07.v1" as const;

export const PRIVACY_POLICY_PATH = "/privacy-policy" as const;

export const PRIVACY_POLICY_TITLE = "Privacy Policy" as const;

export const PRIVACY_POLICY_DESCRIPTION =
  "How Mehmooda Aftab collects and uses information on mehmoodaaftab.com — accounts, appointments, quotations, newsletter, cookies, and your choices." as const;

export type PrivacyPolicySection = {
  id: string;
  title: string;
  paragraphs: string[];
};

export const PRIVACY_POLICY_INTRO = [
  "Mehmooda Aftab (“we”, “us”, “our”) operates the website at https://mehmoodaaftab.com (the “Site”). This Privacy Policy explains what personal information we collect through the Site, how we use it, and the choices available to you.",
  "This policy describes the Site as implemented today. Some features — including checkout, payment processing, and live order tracking — are not yet enabled.",
] as const;

export const PRIVACY_POLICY_SECTIONS: PrivacyPolicySection[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    paragraphs: [
      "Depending on how you use the Site, we may collect: account information such as email address and, where provided, name or profile image; a securely hashed password if you use password sign-in; authentication and session data needed to keep you signed in; appointment request details (name, email, phone, preferred date and time, visit purpose, and optional message); quotation inquiry details (selected product context, name, email, phone, and optional message); newsletter subscription email address and related subscription status timestamps; device preferences stored in your browser (country/currency preference, wishlist, and shopping bag); and limited technical security records used for rate limiting, which may reference an email address or network address when abuse prevention requires it.",
      "Authorized staff may upload product and homepage images used to operate the catalog and Site content. We do not currently collect payment card details or fulfill order lookups through the public track-order screen.",
    ],
  },
  {
    id: "how-we-use-information",
    title: "How We Use Information",
    paragraphs: [
      "We use personal information to create and maintain customer or staff accounts; keep you signed in securely; process atelier appointment requests and quotation inquiries and respond to you; send newsletter or update emails when you subscribe and honor unsubscribe requests; operate and secure the Site, including authentication, abuse prevention, and administration; and support published catalog browsing, including search of published products.",
      "We do not sell personal information as a business model of this Site.",
    ],
  },
  {
    id: "customer-accounts-and-authentication",
    title: "Customer Accounts and Authentication",
    paragraphs: [
      "Customers may sign in with Magic Link email and, when enabled for the Site, Google sign-in. Staff accounts require additional security controls, including multi-factor authentication, before administrative access is granted.",
      "Session cookies are used to keep you signed in. Staff administrative sessions are also controlled on our servers and may expire or be revoked for security.",
    ],
  },
  {
    id: "appointments-and-quotations",
    title: "Appointments and Quotations",
    paragraphs: [
      "When you submit an appointment or quotation form, we store your submission so our team can review it and contact you. We may email you an acknowledgement and status updates, and we may notify our internal operations inbox when email delivery is configured.",
    ],
  },
  {
    id: "newsletter-and-email",
    title: "Newsletter and Email Communications",
    paragraphs: [
      "If you subscribe, we store your email address to send Mehmooda Aftab updates about collections, atelier news, and related brand announcements. You can unsubscribe using the link in our emails or the Site’s unsubscribe flow.",
      "Unsubscribing stops further marketing updates. We may retain a record of the unsubscribe so we do not email you again by mistake.",
    ],
  },
  {
    id: "cookies-and-local-storage",
    title: "Cookies and Local Storage",
    paragraphs: [
      "Cookies: authentication and session cookies required to sign in and protect account sessions.",
      "Local storage: country and currency preference, wishlist, shopping bag, and newsletter popup dismiss or subscribe flags on your device.",
      "Session storage: a temporary sign-in return path during authentication.",
      "These technologies are primarily functional. The Site application does not currently load third-party advertising or analytics pixels.",
    ],
  },
  {
    id: "third-party-services",
    title: "Third-Party Services",
    paragraphs: [
      "Depending on how the Site is configured, we may use an email delivery service to send authentication, appointment, quotation, and newsletter messages; Google, if you choose Google sign-in; and hosting, database, and file-storage infrastructure used to run the Site.",
      "Outbound social media links take you to those platforms’ own sites and privacy practices.",
    ],
  },
  {
    id: "data-security",
    title: "Data Security",
    paragraphs: [
      "We apply technical measures appropriate to the Site, including encrypted password hashing where passwords are used, protected storage of staff authenticator secrets, hashed unsubscribe tokens, access controls for administration, and rate limiting on sensitive forms. No method of transmission or storage is perfectly secure.",
    ],
  },
  {
    id: "data-retention",
    title: "Data Retention",
    paragraphs: [
      "We retain personal information for as long as needed to provide the relevant feature, meet operational and security needs, and comply with applicable legal obligations. Specific automated erasure schedules may be refined as our operations mature.",
    ],
  },
  {
    id: "privacy-requests",
    title: "Privacy Requests and User Rights",
    paragraphs: [
      "Subject to applicable law, you may request access to, correction of, or deletion of personal information we hold about you, or raise questions about certain processing.",
      "You can unsubscribe from newsletter emails using the unsubscribe link, sign out of your account, and clear device local storage or cookies through your browser settings. For other privacy requests, including account deletion, contact us using the details below. We may need to verify your request.",
    ],
  },
  {
    id: "contact",
    title: "Contact Information",
    paragraphs: [
      "Mehmooda Aftab, 7-C Lane 6, DHA Phase 6, Bukhari Commercial, Karachi. Telephone: +92 345 2072828.",
    ],
  },
  {
    id: "changes",
    title: "Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time. When we do, we will revise the “Last updated” date on this page. Please review this page periodically for the current version.",
    ],
  },
];
