import Link from "next/link";
import { AuthNavLinks } from "@/components/storefront/auth-nav-links";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { MAIN_NAV, UTILITY_LINKS } from "@/modules/storefront/navigation";

const SOCIAL = [
  { label: "Instagram", href: "https://instagram.com" },
  { label: "Facebook", href: "https://facebook.com" },
  { label: "Pinterest", href: "https://pinterest.com" },
];

export function SiteFooter({ viewer }: { viewer: StorefrontAuthViewer }) {
  return (
    <footer className="border-t border-stone-200 bg-[#efe8dc] text-stone-800">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:px-8">
        <div className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo.svg"
            alt="Mehmooda Aftab"
            width={220}
            height={42}
            className="h-8 w-auto"
          />
          <p className="max-w-sm text-sm leading-relaxed text-stone-600">
            A Karachi atelier crafting luxury prêt, formals, bridals, mini-me
            pieces, and refined home textiles with considered embroidery and
            quiet elegance.
          </p>
        </div>

        <div>
          <p className="mb-4 text-[0.65rem] tracking-[0.24em] text-stone-500 uppercase">
            Explore
          </p>
          <ul className="space-y-2 text-sm">
            {MAIN_NAV.slice(0, 6).map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-stone-950">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="mb-4 text-[0.65rem] tracking-[0.24em] text-stone-500 uppercase">
            Client care
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href={UTILITY_LINKS.bookAppointment}>Book appointment</Link>
            </li>
            <li>
              <Link href={UTILITY_LINKS.trackOrder}>Track order</Link>
            </li>
            <li>
              <Link href="/custom-order">Custom order</Link>
            </li>
            <li>
              <Link href="/atelier">The Atelier</Link>
            </li>
            <li>
              <AuthNavLinks
                viewer={viewer}
                layout="stack"
                linkClassName="hover:text-stone-950"
              />
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-4 text-[0.65rem] tracking-[0.24em] text-stone-500 uppercase">
            Contact
          </p>
          <ul className="space-y-2 text-sm text-stone-600">
            <li>7-C Lane 6, DHA Phase 6</li>
            <li>Bukhari Commercial, Karachi</li>
            <li>
              <a href="tel:+923452072828" className="hover:text-stone-950">
                +92 345 2072828
              </a>
            </li>
            <li className="pt-3">
              <p className="mb-2 text-[0.65rem] tracking-[0.24em] text-stone-500 uppercase">
                Social
              </p>
              <div className="flex flex-wrap gap-3">
                {SOCIAL.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-stone-950"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-stone-300/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-stone-500 md:flex-row md:items-center md:justify-between md:px-8">
          <p>
            © {new Date().getFullYear()} Mehmooda Aftab. All rights reserved.
          </p>
          <p>Crafted in Karachi · Luxury fashion & home textiles</p>
        </div>
      </div>
    </footer>
  );
}
