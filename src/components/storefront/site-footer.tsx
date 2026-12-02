import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandLogoSources } from "@/components/storefront/brand-logo-sources";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { MAIN_NAV, UTILITY_LINKS } from "@/modules/storefront/navigation";

/** Approved destinations already present in-repo — do not invent brand handles. */
const SOCIAL = [
  {
    label: "Instagram",
    href: "https://instagram.com",
    icon: InstagramIcon,
  },
  {
    label: "Facebook",
    href: "https://facebook.com",
    icon: FacebookIcon,
  },
  {
    label: "Pinterest",
    href: "https://pinterest.com",
    icon: PinterestIcon,
  },
] as const;

const EXPLORE_NAV = MAIN_NAV.slice(0, 6);

const footerLinkClass =
  "text-brand-espresso/85 hover:text-brand-espresso focus-visible:ring-brand-gold rounded-sm transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none";

const DEVELOPER_CREDIT_NAME = "Ahmed Raza";
/** Stakeholder-approved LinkedIn profile for the developer credit. */
const DEVELOPER_LINKEDIN_URL = "https://www.linkedin.com/in/ahmedrazabaloch/";

export function SiteFooter({ viewer }: { viewer: StorefrontAuthViewer }) {
  return (
    <footer className="border-brand-espresso/10 bg-brand-champagne text-brand-espresso w-full border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr] lg:gap-8 lg:px-8">
        <div className="space-y-4 md:col-span-2 lg:col-span-1">
          <picture>
            <BrandLogoSources />
            <img
              src="/brand/logo-lockup.png"
              alt="Mehmooda Aftab — luxury fashion and home textiles from a Karachi atelier"
              width={1407}
              height={1547}
              loading="lazy"
              decoding="async"
              className="h-12 w-auto md:h-14"
            />
          </picture>
          <p className="text-brand-espresso/85 max-w-sm text-sm leading-relaxed">
            A Karachi atelier crafting luxury prêt, formals, bridals, mini-me
            pieces, and refined home textiles with considered embroidery and
            quiet elegance.
          </p>
        </div>

        <div>
          <p className="text-muted-foreground mb-4 text-[0.65rem] tracking-[0.24em] uppercase">
            Explore
          </p>
          <ul className="space-y-2.5 text-sm">
            {EXPLORE_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={footerLinkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-muted-foreground mb-4 text-[0.65rem] tracking-[0.24em] uppercase">
            Client Care
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link
                href={UTILITY_LINKS.bookAppointment}
                className={footerLinkClass}
              >
                Book Appointment
              </Link>
            </li>
            <li>
              <Link href={UTILITY_LINKS.trackOrder} className={footerLinkClass}>
                Track Order
              </Link>
            </li>
            <li>
              <Link href="/custom-order" className={footerLinkClass}>
                Custom Order
              </Link>
            </li>
            <li>
              <Link href="/atelier" className={footerLinkClass}>
                The Atelier
              </Link>
            </li>
            <li>
              <Link href={UTILITY_LINKS.account} className={footerLinkClass}>
                My Account
              </Link>
            </li>
            <li>
              <Link href="/privacy-policy" className={footerLinkClass}>
                Privacy Policy
              </Link>
            </li>
            {viewer.authenticated ? (
              <li>
                <SignOutButton className={footerLinkClass} label="Sign Out" />
              </li>
            ) : null}
          </ul>
        </div>

        <div>
          <p className="text-muted-foreground mb-4 text-[0.65rem] tracking-[0.24em] uppercase">
            Contact
          </p>
          <ul className="text-brand-espresso/85 space-y-2.5 text-sm">
            <li>7-C Lane 6, DHA Phase 6</li>
            <li>Bukhari Commercial, Karachi</li>
            <li>
              <a href="tel:+923452072828" className={footerLinkClass}>
                +92 345 2072828
              </a>
            </li>
            {/* Contact email: not present in project docs/config — left pending. */}
            <li className="pt-4">
              <p className="text-muted-foreground mb-3 text-[0.65rem] tracking-[0.24em] uppercase">
                Social
              </p>
              <div className="flex flex-wrap gap-2">
                {SOCIAL.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${item.label} (opens in a new tab)`}
                      className="border-brand-espresso/20 text-brand-espresso hover:border-brand-espresso/45 hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-[background-color,border-color,color] duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
                    >
                      <Icon className="size-4" aria-hidden />
                    </a>
                  );
                })}
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-brand-espresso/10 border-t">
        <div className="text-muted-foreground mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs md:flex-row md:items-center md:justify-between md:gap-4 md:px-8">
          <p>
            © {new Date().getFullYear()} Mehmooda Aftab. All rights reserved.
          </p>
          <div className="flex flex-col gap-2 md:items-end">
            <p>Crafted in Karachi · Luxury fashion & home textiles</p>
            <p>
              Designed & Developed by{" "}
              <a
                href={DEVELOPER_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-espresso hover:text-brand-espresso/80 focus-visible:ring-brand-gold decoration-brand-espresso/60 hover:decoration-brand-espresso rounded-sm underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
              >
                {DEVELOPER_CREDIT_NAME}
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

type IconProps = {
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

/** Stroke icons sized to match Lucide defaults (brand icons not shipped in lucide-react). */
function InstagramIcon({ className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon({ className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <path d="M14 8h2V5h-2c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.2l.8-3H13V9c0-.6.4-1 1-1z" />
    </svg>
  );
}

function PinterestIcon({ className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10.5 20.5 12 12" />
      <path d="M12 12c.8-1.6 2.6-2.1 3.4-1.2.9 1 .2 2.8-1.4 3.4-1.4.5-2.7-.2-3.1-1.4-.3-1 .2-2.1 1.2-2.5" />
    </svg>
  );
}
