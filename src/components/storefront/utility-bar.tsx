"use client";

import Link from "next/link";
import { AuthNavLinks } from "@/components/storefront/auth-nav-links";
import { useStorefront } from "@/components/storefront/store-provider";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import {
  CURRENCIES,
  DELIVERY_COUNTRIES,
  UTILITY_LINKS,
} from "@/modules/storefront/navigation";

export function UtilityBar({ viewer }: { viewer: StorefrontAuthViewer }) {
  const { prefs, setCountry, setCurrency } = useStorefront();

  return (
    <div className="border-b border-stone-200 bg-[#f7f3ec] text-[0.68rem] tracking-[0.14em] text-stone-600 uppercase">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <span className="text-stone-400">Deliver to</span>
            <select
              className="border-0 bg-transparent py-0 pr-6 text-[0.68rem] tracking-[0.14em] uppercase outline-none"
              value={prefs.country}
              onChange={(event) => setCountry(event.target.value)}
              aria-label="Delivery country"
            >
              {DELIVERY_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-stone-400">Currency</span>
            <select
              className="border-0 bg-transparent py-0 pr-6 text-[0.68rem] tracking-[0.14em] uppercase outline-none"
              value={prefs.currency}
              onChange={(event) => setCurrency(event.target.value)}
              aria-label="Currency"
            >
              {CURRENCIES.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href={UTILITY_LINKS.bookAppointment}
            className="hover:text-stone-900"
          >
            Book appointment
          </Link>
          <Link
            href={UTILITY_LINKS.trackOrder}
            className="hover:text-stone-900"
          >
            Track order
          </Link>
          <AuthNavLinks
            viewer={viewer}
            linkClassName="hover:text-stone-900 uppercase tracking-[0.14em] text-[0.68rem]"
          />
        </div>
      </div>
    </div>
  );
}
