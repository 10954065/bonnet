"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";

import {
  addToCart,
  applyDiscountCode,
  fetchStorefrontState,
  removeCartItem,
  removeDiscountCode,
  updateCartItem,
} from "@/lib/cart/actions";
import { EMPTY_CART, type CartActionResult, type CartView, type StorefrontState } from "@/lib/cart/types";
import { toggleWishlist, type WishlistResult } from "@/lib/wishlist/actions";

export interface Notice {
  id: number;
  tone: "info" | "error";
  message: string;
  action?: { label: string; href: string };
}

interface StorefrontContextValue {
  cart: CartView;
  ready: boolean;
  pending: boolean;
  user: StorefrontState["user"];
  wishlist: ReadonlySet<string>;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (variantId: string, quantity: number, options?: { openDrawer?: boolean }) => Promise<CartActionResult>;
  updateItem: (itemId: string, quantity: number) => Promise<CartActionResult>;
  removeItem: (itemId: string) => Promise<CartActionResult>;
  applyCode: (code: string) => Promise<CartActionResult>;
  removeCode: () => Promise<CartActionResult>;
  toggleWish: (productId: string) => Promise<WishlistResult>;
  notices: Notice[];
  notify: (notice: Omit<Notice, "id">) => void;
  dismiss: (id: number) => void;
  refresh: () => Promise<void>;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

let noticeId = 0;

/**
 * Client state for the bag, wishlist and account indicator.
 * State is fetched after hydration so every page keeps its static, cacheable
 * shell; all mutations go through server actions that return the
 * server-calculated cart.
 */
export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartView>(EMPTY_CART);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<StorefrontState["user"]>(null);
  const [wishlist, setWishlist] = useState<ReadonlySet<string>>(new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [pending, startTransition] = useTransition();

  const applyState = useCallback((state: StorefrontState) => {
    setCart(state.cart);
    setUser(state.user);
    setWishlist(new Set(state.wishlistProductIds));
    setReady(true);
  }, []);

  const refresh = useCallback(async () => {
    applyState(await fetchStorefrontState());
  }, [applyState]);

  useEffect(() => {
    let active = true;
    fetchStorefrontState()
      .then((state) => {
        if (active) applyState(state);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [applyState]);

  const dismiss = useCallback((id: number) => setNotices((list) => list.filter((notice) => notice.id !== id)), []);
  const notify = useCallback(
    (notice: Omit<Notice, "id">) => {
      const id = ++noticeId;
      setNotices((list) => [...list.slice(-2), { ...notice, id }]);
      setTimeout(() => dismiss(id), notice.tone === "error" ? 6000 : 3500);
    },
    [dismiss],
  );

  const run = useCallback(
    (action: () => Promise<CartActionResult>): Promise<CartActionResult> =>
      new Promise((resolve) => {
        startTransition(async () => {
          try {
            const result = await action();
            setCart(result.cart);
            if (!result.ok) notify({ tone: "error", message: result.error });
            resolve(result);
          } catch {
            const result: CartActionResult = { ok: false, cart, error: "Something went wrong. Please try again." };
            notify({ tone: "error", message: result.error });
            resolve(result);
          }
        });
      }),
    [cart, notify],
  );

  const value = useMemo<StorefrontContextValue>(
    () => ({
      cart,
      ready,
      pending,
      user,
      wishlist,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem: async (variantId, quantity, options) => {
        const result = await run(() => addToCart(variantId, quantity));
        if (result.ok && options?.openDrawer !== false) setDrawerOpen(true);
        return result;
      },
      updateItem: (itemId, quantity) => run(() => updateCartItem(itemId, quantity)),
      removeItem: (itemId) => run(() => removeCartItem(itemId)),
      applyCode: async (code) => {
        const result = await run(() => applyDiscountCode(code));
        if (result.ok) notify({ tone: "info", message: result.message ?? "Discount applied." });
        return result;
      },
      removeCode: () => run(() => removeDiscountCode()),
      toggleWish: async (productId) => {
        const result = await toggleWishlist(productId);
        if (result.ok) {
          setWishlist((current) => {
            const next = new Set(current);
            if (result.wishlisted) next.add(productId);
            else next.delete(productId);
            return next;
          });
          notify({ tone: "info", message: result.wishlisted ? "Saved to your wishlist." : "Removed from your wishlist." });
        } else {
          notify({
            tone: "error",
            message: result.error,
            action: result.requiresLogin ? { label: "Sign in", href: "/account/login" } : undefined,
          });
        }
        return result;
      },
      notices,
      notify,
      dismiss,
      refresh,
    }),
    [cart, ready, pending, user, wishlist, drawerOpen, run, notices, notify, dismiss, refresh],
  );

  return <StorefrontContext value={value}>{children}</StorefrontContext>;
}

export function useStorefront(): StorefrontContextValue {
  const context = use(StorefrontContext);
  if (!context) throw new Error("useStorefront must be used inside <StorefrontProvider>");
  return context;
}
