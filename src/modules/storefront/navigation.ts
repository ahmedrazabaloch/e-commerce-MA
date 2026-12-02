export type StorefrontNavItem = {
  label: string;
  href: string;
  description?: string;
};

/** Home in navigation is the home-textiles category, not the site homepage. */
export const MAIN_NAV: StorefrontNavItem[] = [
  {
    label: "New Arrivals",
    href: "/collections/new-arrivals",
    description: "Latest atelier releases",
  },
  {
    label: "Luxury Prèt",
    href: "/collections/luxury-pret",
    description: "Elevated everyday luxury",
  },
  {
    label: "Formals",
    href: "/collections/formals",
    description: "Evening and occasion wear",
  },
  {
    label: "Bridals",
    href: "/collections/bridals",
    description: "Bridal couture and trousseau",
  },
  {
    label: "Mini-Me",
    href: "/collections/mini-me",
    description: "Refined pieces for children",
  },
  {
    label: "Home",
    href: "/collections/home",
    description: "Luxury home textiles",
  },
  {
    label: "About Us",
    href: "/about",
  },
  {
    label: "Custom Order",
    href: "/custom-order",
  },
  {
    label: "The Atelier",
    href: "/atelier",
  },
];

export const UTILITY_LINKS = {
  bookAppointment: "/book-appointment",
  trackOrder: "/track-order",
  login: "/auth/login",
  signup: "/auth/login?mode=register",
  account: "/account",
  admin: "/admin",
  search: "/search",
  wishlist: "/wishlist",
  bag: "/bag",
} as const;

/** @deprecated Prefer listCountryOptions() from countries.ts (full ISO list). */
export const DELIVERY_COUNTRIES = [
  { code: "PK", label: "Pakistan" },
  { code: "AE", label: "United Arab Emirates" },
  { code: "GB", label: "United Kingdom" },
  { code: "US", label: "United States" },
] as const;

export const CURRENCIES = [
  { code: "PKR", label: "PKR" },
  { code: "AED", label: "AED" },
  { code: "GBP", label: "GBP" },
  { code: "USD", label: "USD" },
] as const;
