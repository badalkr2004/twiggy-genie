"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiFetch, type Bill, type Cart, type Profile } from "@/lib/api";
import { GenieWelcomeModal } from "./genie-welcome-modal";
import { ChristmasEffect } from "./christmas-effect";

const EMPTY_CART: Cart = {
  items: [],
  total: 0,
  restaurantId: null,
  restaurantName: null,
  etaMinutes: null,
  bill: { subtotal: 0, deliveryFee: 0, platformFee: 0, taxes: 0, grandTotal: 0 },
  overBudget: false,
  needsExtraConfirmation: false,
};

function computeBill(subtotal: number): Bill {
  if (subtotal <= 0) {
    return { subtotal: 0, deliveryFee: 0, platformFee: 0, taxes: 0, grandTotal: 0 };
  }
  const deliveryFee = subtotal >= 499 ? 0 : 29;
  const platformFee = 9;
  const taxes = Math.round(subtotal * 0.05);
  return {
    subtotal,
    deliveryFee,
    platformFee,
    taxes,
    grandTotal: subtotal + deliveryFee + platformFee + taxes,
  };
}

export interface OptimisticDishMeta {
  name: string;
  price: number;
  vegType?: string;
}

type ToastItem = { id: number; message: string; type: "info" | "success" | "error" };

interface AppContextValue {
  token: string | null;
  profile: Profile | null;
  cart: Cart;
  loading: boolean;
  dark: boolean;
  toggleDark: () => void;
  setSession: (token: string) => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
  refreshCart: () => Promise<void>;
  setCartQty: (dishId: string, qty: number, meta?: OptimisticDishMeta) => Promise<boolean>;
  clearCart: () => Promise<void>;
  applyCart: (next: Cart) => void;
  logout: () => Promise<void>;
  toast: (message: string, type?: ToastItem["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const cartRef = useRef<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [dark, setDark] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const toast = useCallback(
    (message: string, type: ToastItem["type"] = "info") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  useEffect(() => {
    const savedDark = localStorage.getItem("twiggy_dark") === "1";
    setDark(savedDark);
    document.documentElement.classList.toggle("dark", savedDark);
  }, []);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      localStorage.setItem("twiggy_dark", next ? "1" : "0");
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  }, []);

  const clearLocalSession = useCallback(() => {
    localStorage.removeItem("twiggy_token");
    setToken(null);
    setProfile(null);
    setCart(EMPTY_CART);
  }, []);

  const loadWithToken = useCallback(async (tok: string) => {
    const [p, c] = await Promise.all([
      apiFetch<Profile>("/profile", { token: tok }),
      apiFetch<Cart>("/cart", { token: tok }),
    ]);
    setToken(tok);
    setProfile(p);
    setCart(c);
    return p;
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("twiggy_token");
    if (!saved) {
      setLoading(false);
      return;
    }
    loadWithToken(saved)
      .catch(() => clearLocalSession())
      .finally(() => setLoading(false));
  }, [loadWithToken, clearLocalSession]);

  const setSession = useCallback(
    async (newToken: string) => {
      localStorage.setItem("twiggy_token", newToken);
      await loadWithToken(newToken);
    },
    [loadWithToken],
  );

  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    const p = await apiFetch<Profile>("/profile", { token });
    setProfile(p);
    return p;
  }, [token]);

  const refreshCart = useCallback(async () => {
    if (!token) return;
    const c = await apiFetch<Cart>("/cart", { token });
    setCart(c);
  }, [token]);

  const setCartQty = useCallback(
    async (dishId: string, qty: number, meta?: OptimisticDishMeta) => {
      if (!token) {
        toast("Please log in to add dishes to your cart", "info");
        return false;
      }

      // Instant optimistic update (rolls back automatically if server rejects)
      const prevCart = cartRef.current;
      const safeQty = Math.max(0, qty);
      const exists = prevCart.items.some((i) => i.dishId === dishId);
      let nextItems = prevCart.items;
      if (safeQty === 0) {
        nextItems = prevCart.items.filter((i) => i.dishId !== dishId);
      } else if (exists) {
        nextItems = prevCart.items.map((i) =>
          i.dishId === dishId ? { ...i, qty: safeQty } : i,
        );
      } else if (meta) {
        nextItems = [
          ...prevCart.items,
          { dishId, name: meta.name, price: meta.price, qty: safeQty, vegType: meta.vegType },
        ];
      }

      if (nextItems !== prevCart.items) {
        const total = nextItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        setCart({
          ...prevCart,
          items: nextItems,
          total,
          bill: computeBill(total),
          overBudget: profile ? total > profile.budget : prevCart.overBudget,
          needsExtraConfirmation: total > 2000,
        });
      }

      try {
        const serverCart = await apiFetch<Cart>("/cart/items", {
          method: "PUT",
          body: { dishId, qty: safeQty },
          token,
        });
        setCart(serverCart);
        return true;
      } catch (err) {
        setCart(prevCart);
        toast((err as Error).message, "error");
        return false;
      }
    },
    [token, profile, toast],
  );

  const clearCart = useCallback(async () => {
    if (!token) return;
    const prevCart = cartRef.current;
    setCart(EMPTY_CART);
    try {
      const next = await apiFetch<Cart>("/cart", { method: "DELETE", token });
      setCart(next);
      toast("Cart cleared");
    } catch (err) {
      setCart(prevCart);
      toast((err as Error).message, "error");
    }
  }, [token, toast]);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await apiFetch("/auth/logout", { method: "POST", token });
      } catch {
        // ignore
      }
    }
    clearLocalSession();
  }, [token, clearLocalSession]);

  const value = useMemo<AppContextValue>(
    () => ({
      token,
      profile,
      cart,
      loading,
      dark,
      toggleDark,
      setSession,
      refreshProfile,
      refreshCart,
      setCartQty,
      clearCart,
      applyCart: setCart,
      logout,
      toast,
    }),
    [
      token,
      profile,
      cart,
      loading,
      dark,
      toggleDark,
      setSession,
      refreshProfile,
      refreshCart,
      setCartQty,
      clearCart,
      logout,
      toast,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      <ChristmasEffect />
      {children}
      <GenieWelcomeModal />
      <div className="fixed bottom-20 md:bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-rise-in pointer-events-auto rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg transition-all ${
              t.type === "error"
                ? "bg-red-600 text-white"
                : t.type === "success"
                  ? "bg-emerald-600 text-white"
                  : "bg-[#1b120b] text-white dark:bg-white dark:text-[#1b120b]"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
