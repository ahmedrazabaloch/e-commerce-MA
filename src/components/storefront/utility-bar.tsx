"use client";

import { useMemo } from "react";
import { AccountMenu } from "@/components/storefront/account-menu";
import { useStorefront } from "@/components/storefront/store-provider";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { listCountryOptions } from "@/modules/storefront/countries";
import { CURRENCIES } from "@/modules/storefront/navigation";

export function UtilityBar({ viewer }: { viewer: StorefrontAuthViewer }) {
  const { prefs, setCountry, setCurrency } = useStorefront();
  const countries = useMemo(() => listCountryOptions(), []);

  return (
    <div className="border-border bg-background text-muted-foreground border-b text-[0.68rem] tracking-[0.14em] uppercase">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Deliver to</span>
            <select
              className="border-0 bg-transparent py-0 pr-6 text-[0.68rem] tracking-[0.14em] uppercase outline-none"
              value={prefs.country}
              onChange={(event) => setCountry(event.target.value)}
              aria-label="Delivery country"
            >
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Currency</span>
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
        <AccountMenu
          viewer={viewer}
          triggerClassName="inline-flex items-center gap-1 text-[0.68rem] tracking-[0.14em] uppercase hover:text-stone-900"
        />
      </div>
    </div>
  );
}
