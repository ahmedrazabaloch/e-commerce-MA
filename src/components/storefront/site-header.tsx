"use client";

import Link from "next/link";
import { Heart, Menu, Search, ShoppingBag } from "lucide-react";
import { BrandLogoSources } from "@/components/storefront/brand-logo-sources";
import { useStorefront } from "@/components/storefront/store-provider";
import { MAIN_NAV, UTILITY_LINKS } from "@/modules/storefront/navigation";

export function SiteHeader() {
  const {
    bag,
    wishlist,
    setSearchOpen,
    setBagOpen,
    setWishlistOpen,
    setMobileNavOpen,
  } = useStorefront();

  return (
    <header className="border-border bg-background border-b">
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-4 md:px-8 md:py-5">
        <div className="flex items-center gap-2 justify-self-start">
          <button
            type="button"
            className="p-2 text-stone-800 lg:hidden"
            aria-label="Open menu"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <button
            type="button"
            className="hidden p-2 text-stone-800 sm:inline-flex"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="size-5" />
          </button>
        </div>

        <Link
          href="/"
          className="justify-self-center"
          aria-label="Mehmooda Aftab home"
        >
          <picture>
            <BrandLogoSources />
            <img
              src="/brand/logo-lockup.png"
              alt="Mehmooda Aftab"
              width={1407}
              height={1547}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-14 w-auto md:h-16 lg:h-[4.5rem]"
            />
          </picture>
        </Link>

        <div className="flex items-center gap-1 justify-self-end sm:gap-2">
          <button
            type="button"
            className="p-2 text-stone-800 sm:hidden"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="size-5" />
          </button>
          <button
            type="button"
            className="relative p-2 text-stone-800"
            aria-label="Wishlist"
            onClick={() => setWishlistOpen(true)}
          >
            <Heart className="size-5" />
            {wishlist.length > 0 ? (
              <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-4 items-center justify-center rounded-full text-[0.6rem]">
                {wishlist.length}
              </span>
            ) : null}
          </button>
          <Link href={UTILITY_LINKS.wishlist} className="sr-only">
            Wishlist page
          </Link>
          <button
            type="button"
            className="relative p-2 text-stone-800"
            aria-label="Shopping bag"
            onClick={() => setBagOpen(true)}
          >
            <ShoppingBag className="size-5" />
            {bag.length > 0 ? (
              <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-4 items-center justify-center rounded-full text-[0.6rem]">
                {bag.length}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      <nav
        aria-label="Primary"
        className="hidden border-t border-stone-200 lg:block"
      >
        <ul className="mx-auto flex max-w-7xl items-center justify-center gap-1 px-4 py-3 md:px-8">
          {MAIN_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="px-3 py-2 text-[0.72rem] font-semibold tracking-[0.2em] text-stone-800 uppercase transition-colors duration-200 ease-out hover:text-stone-950 motion-reduce:transition-none"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
