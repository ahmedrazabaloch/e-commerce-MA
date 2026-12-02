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

export function StoreProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<StorePrefs>({
    country: "PK",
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
        setPrefs(JSON.parse(storedPrefs) as StorePrefs);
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
    setPrefs((current) => ({ ...current, country }));
  }, []);

  const setCurrency = useCallback((currency: string) => {
    setPrefs((current) => ({ ...current, currency }));
  }, []);

  const toggleWishlist = useCallback((slug: string) => {
    setWishlist((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
    setWishlistOpen(true);
  }, []);

  const addToBag = useCallback((item: BagItem) => {
    setBag((current) => {
      if (current.some((entry) => entry.slug === item.slug)) {
        return current;
      }
      return [...current, item];
    });
    setBagOpen(true);
  }, []);

  const removeFromBag = useCallback((slug: string) => {
    setBag((current) => current.filter((item) => item.slug !== slug));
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
