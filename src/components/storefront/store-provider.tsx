"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "@/components/notifications/toast";
import {
  DEFAULT_COUNTRY_CODE,
  normalizeCountryCode,
} from "@/modules/storefront/countries";

type StorePrefs = {
  country: string;
  currency: string;
};

type BagItem = {
  slug: string;
  name: string;
  size?: string;
};

type StoreContextValue = {
  prefs: StorePrefs;
  setCountry: (country: string) => void;
  setCurrency: (currency: string) => void;
  wishlist: string[];
  bag: BagItem[];
  toggleWishlist: (slug: string) => void;
  addToBag: (item: BagItem) => void;
  removeFromBag: (slug: string) => void;
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  wishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);

const PREFS_KEY = "ma.storefront.prefs";
const WISHLIST_KEY = "ma.storefront.wishlist";
const BAG_KEY = "ma.storefront.bag";

function sanitizePrefs(value: unknown, fallbackCountry: string): StorePrefs {
  const fallback = {
    country: normalizeCountryCode(fallbackCountry),
    currency: "PKR",
  };
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const country = normalizeCountryCode(
    typeof record.country === "string" ? record.country : fallback.country,
  );
  const currency =
    typeof record.currency === "string" && record.currency.trim().length > 0
      ? record.currency.trim().toUpperCase()
      : fallback.currency;
  return { country, currency };
}

export function StoreProvider({
  children,
  /**
   * Optional trusted-proxy country hint from the server.
   * Applied only when localStorage has no stored prefs — never overwrites a
   * manual selection.
   */
  detectedCountryCode = null,
}: {
  children: ReactNode;
  detectedCountryCode?: string | null;
}) {
  const initialCountry = normalizeCountryCode(
    detectedCountryCode,
    DEFAULT_COUNTRY_CODE,
  );
  const [prefs, setPrefs] = useState<StorePrefs>({
    country: initialCountry,
    currency: "PKR",
  });
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedPrefs = window.localStorage.getItem(PREFS_KEY);
      if (storedPrefs) {
        // Manual / prior selection always wins over automatic detection.
        setPrefs(sanitizePrefs(JSON.parse(storedPrefs), DEFAULT_COUNTRY_CODE));
      } else {
        setPrefs({
          country: normalizeCountryCode(
            detectedCountryCode,
            DEFAULT_COUNTRY_CODE,
          ),
          currency: "PKR",
        });
      }
      const storedWishlist = window.localStorage.getItem(WISHLIST_KEY);
      if (storedWishlist) {
        setWishlist(JSON.parse(storedWishlist) as string[]);
      }
      const storedBag = window.localStorage.getItem(BAG_KEY);
      if (storedBag) {
        setBag(JSON.parse(storedBag) as BagItem[]);
      }
    } catch {
      // Ignore malformed local preferences.
    }
    setHydrated(true);
    // detectedCountryCode is intentionally only consulted on first hydrate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(BAG_KEY, JSON.stringify(bag));
  }, [bag, hydrated]);

  const setCountry = useCallback((country: string) => {
    setPrefs((current) => ({
      ...current,
      country: normalizeCountryCode(country, current.country),
    }));
  }, []);

  const setCurrency = useCallback((currency: string) => {
    setPrefs((current) => ({ ...current, currency }));
  }, []);

  const toggleWishlist = useCallback((slug: string) => {
    let added = false;
    let removed = false;
    setWishlist((current) => {
      if (current.includes(slug)) {
        removed = true;
        return current.filter((item) => item !== slug);
      }
      added = true;
      return [...current, slug];
    });
    if (added) {
      toast.success("Saved to wishlist", {
        id: `storefront-wishlist-add-${slug}`,
      });
    } else if (removed) {
      toast.info("Removed from wishlist", {
        id: `storefront-wishlist-remove-${slug}`,
      });
    }
    setWishlistOpen(true);
  }, []);

  const addToBag = useCallback((item: BagItem) => {
    let added = false;
    setBag((current) => {
      if (current.some((entry) => entry.slug === item.slug)) {
        return current;
      }
      added = true;
      return [...current, item];
    });
    if (added) {
      toast.success("Added to bag", {
        id: `storefront-bag-add-${item.slug}`,
      });
    }
    setBagOpen(true);
  }, []);

  const removeFromBag = useCallback((slug: string) => {
    let removed = false;
    setBag((current) => {
      if (!current.some((entry) => entry.slug === slug)) {
        return current;
      }
      removed = true;
      return current.filter((item) => item.slug !== slug);
    });
    if (removed) {
      toast.success("Removed from bag", {
        id: `storefront-bag-remove-${slug}`,
      });
    }
  }, []);

  const value = useMemo(
    () => ({
      prefs,
      setCountry,
      setCurrency,
      wishlist,
      bag,
      toggleWishlist,
      addToBag,
      removeFromBag,
      bagOpen,
      setBagOpen,
      wishlistOpen,
      setWishlistOpen,
      searchOpen,
      setSearchOpen,
      mobileNavOpen,
      setMobileNavOpen,
    }),
    [
      prefs,
      setCountry,
      setCurrency,
      wishlist,
      bag,
      toggleWishlist,
      addToBag,
      removeFromBag,
      bagOpen,
      wishlistOpen,
      searchOpen,
      mobileNavOpen,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStorefront(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error("useStorefront must be used within StoreProvider");
  }
  return context;
}
