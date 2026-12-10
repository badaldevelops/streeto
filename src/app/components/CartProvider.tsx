"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { readProductAddOns, type ProductAddOn } from "@/lib/product-addons";
import type { ProductVariant } from "@/lib/product-variants";

const cartStoragePrefix = "qtoo:customer-cart:v2:";
const cartSyncEvent = "qtoo:customer-cart-sync";

type CartItem = {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  companyId: string;
  companyName: string;
  outletId: string;
  outletName: string;
  addOns: ProductAddOn[];
  variant: ProductVariant | null;
  lineId: string;
};

type AddCartItem = Omit<CartItem, "quantity" | "lineId"> & { lineId?: string };

export function getCartLineId(productId: string, addOns: ProductAddOn[] = [], variantId: string | null = null) {
  const addOnIds = addOns.map((addOn) => addOn.id).sort().join(",");
  return `${productId}::${variantId ?? ""}::${addOnIds}`;
}

type CartContextType = {
  items: CartItem[];
  cartLoaded: boolean;
  cartNotice: string;
  clearCart: () => void;
  addItem: (item: AddCartItem) => void;
  decreaseItem: (productId: string) => void;
  cartCount: number;
  cartTotal: number;
  cartCompanyId: string | null;
  cartCompanyName: string | null;
  cartOutletId: string | null;
  cartOutletName: string | null;
  isCartOpen: boolean;
openCart: () => void;
closeCart: () => void;
};

const CartContext =
  createContext<CartContextType | null>(null);

export function CartProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const providerId = useId();
  const [items, setItems] = useState<CartItem[]>(
    []
  );
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [cartScope, setCartScope] = useState<string | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartChangedBeforeLoad = useRef(false);
  const skipCartSyncWrite = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function loadCart() {
    try {
      const meResponse = await fetch("/api/me", { cache: "no-store" });
      const me = meResponse.ok ? await meResponse.json() : null;
      const scope = me?.authenticated && me.user?.role === "CUSTOMER" && typeof me.user.id === "string"
        ? `customer:${me.user.id}` : "guest";
      if (cancelled) return;
      setCartScope(scope);
      const storageKey = `${cartStoragePrefix}${scope}`;
      const stored = window.localStorage.getItem(storageKey);
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      let restoredItems: CartItem[] = [];
      if (Array.isArray(parsed)) {
        restoredItems = parsed.filter((item): item is Omit<CartItem, "addOns" | "lineId" | "variant"> & Partial<Pick<CartItem, "addOns" | "lineId" | "variant">> =>
          item && typeof item.productId === "string" &&
          typeof item.productName === "string" &&
          typeof item.price === "number" &&
          Number.isFinite(item.price) &&
          Number.isInteger(item.quantity) && item.quantity > 0 &&
          typeof item.companyId === "string" &&
          typeof item.companyName === "string" &&
          typeof item.outletId === "string" &&
          typeof item.outletName === "string"
        ).map((item) => {
          const addOns = readProductAddOns(item.addOns);
          const variant = item.variant && typeof item.variant.id === "string" && typeof item.variant.name === "string" && Number.isFinite(item.variant.price)
            ? item.variant as ProductVariant
            : null;
          return { ...item, addOns, variant, lineId: getCartLineId(item.productId, addOns, variant?.id ?? null) };
        });
      }
      // Verify persisted products and outlet activation against live server data.
      if (restoredItems.length) {
        const response = await fetch("/api/customers/cart-status", {
          method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
          body: JSON.stringify({ items: restoredItems.map(({ productId, outletId }) => ({ productId, outletId })) }),
        });
        if (cancelled) return;
        if (response.ok) {
          const status = await response.json();
          const unavailable = new Set<string>(status.unavailableProductIds ?? []);
          if (status.outletActive === false) {
            restoredItems = [];
            setCartNotice("This outlet is unavailable. Its saved cart has been cleared.");
          } else {
            const filtered = restoredItems.filter((item) => !unavailable.has(item.productId));
            if (filtered.length !== restoredItems.length) setCartNotice("Some items are no longer available and were removed.");
            restoredItems = filtered;
          }
        }
      }
      setItems((current) => cartChangedBeforeLoad.current ? current : restoredItems);
    } catch {
      // Keep the cart usable when browser storage is unavailable or malformed.
    } finally {
      if (!cancelled) setCartLoaded(true);
    }
    }
    void loadCart();
    return () => { cancelled = true; };
  }, [authRevision]);

  useEffect(() => {
    function refreshCartForAuthChange() {
      cartChangedBeforeLoad.current = false;
      setItems([]);
      setCartLoaded(false);
      setCartScope(null);
      setAuthRevision((revision) => revision + 1);
    }
    window.addEventListener("qtoo:auth-changed", refreshCartForAuthChange);
    return () => window.removeEventListener("qtoo:auth-changed", refreshCartForAuthChange);
  }, []);

  useEffect(() => {
    function syncCartFromSiblingProvider(event: Event) {
      const detail = (event as CustomEvent<{ source: string; items: CartItem[] }>).detail;
      if (!detail || detail.source === providerId || !Array.isArray(detail.items) || detail.scope !== cartScope) return;

      if (!cartLoaded) cartChangedBeforeLoad.current = true;
      setItems((current) => {
        if (current === detail.items) return current;
        skipCartSyncWrite.current = true;
        return detail.items;
      });
    }

    window.addEventListener(cartSyncEvent, syncCartFromSiblingProvider);
    return () => window.removeEventListener(cartSyncEvent, syncCartFromSiblingProvider);
  }, [cartLoaded, providerId, cartScope]);

  useEffect(() => {
    if (!cartLoaded) return;
    if (skipCartSyncWrite.current) {
      skipCartSyncWrite.current = false;
      return;
    }
    try {
      if (!cartScope) return;
      window.localStorage.setItem(`${cartStoragePrefix}${cartScope}`, JSON.stringify(items));
    } catch {
      // Cart storage is best-effort when browser storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent(cartSyncEvent, { detail: { source: providerId, items, scope: cartScope } }));
  }, [cartLoaded, items, providerId, cartScope]);

function openCart() {
  setIsCartOpen(true);
}

function closeCart() {
  setIsCartOpen(false);
}

function clearCart() {
  if (!cartLoaded) cartChangedBeforeLoad.current = true;
  setItems([]);
  setIsCartOpen(false);
}

  function addItem(item: AddCartItem) {
    if (!cartLoaded) cartChangedBeforeLoad.current = true;
    setItems((current) => {
      /*
       * Cart ek hi business aur ek hi outlet
       * ke products rakhega.
       */
      if (current.length > 0) {
        const currentCompanyId =
          current[0].companyId;

        const currentOutletId =
          current[0].outletId;

        const differentBusiness =
          currentCompanyId !== item.companyId;

        const differentOutlet =
          currentOutletId !== item.outletId;

        if (
          differentBusiness ||
          differentOutlet
        ) {
          const shouldReplace =
            window.confirm(
              `Your cart already contains items from ${current[0].companyName} - ${current[0].outletName}.\n\nDo you want to clear the current cart and start a new cart for ${item.companyName} - ${item.outletName}?`
            );

          if (!shouldReplace) {
            return current;
          }

          return [
            {
              ...item,
              lineId: item.lineId ?? getCartLineId(item.productId, item.addOns, item.variant?.id ?? null),
              quantity: 1,
            },
          ];
        }
      }

      const existing = current.find(
        (cartItem) => cartItem.lineId === (item.lineId ?? getCartLineId(item.productId, item.addOns, item.variant?.id ?? null))
      );

      if (existing) {
        return current.map((cartItem) =>
          cartItem.lineId === (item.lineId ?? getCartLineId(item.productId, item.addOns, item.variant?.id ?? null))
            ? {
                ...cartItem,
                quantity:
                  cartItem.quantity + 1,
              }
            : cartItem
        );
      }

      return [
        ...current,
        {
          ...item,
          lineId: item.lineId ?? getCartLineId(item.productId, item.addOns, item.variant?.id ?? null),
          quantity: 1,
        },
      ];
    });
  }

  function decreaseItem(lineId: string) {
    if (!cartLoaded) cartChangedBeforeLoad.current = true;
    setItems((current) =>
      current
        .map((item) =>
          item.lineId === lineId
            ? {
                ...item,
                quantity:
                  item.quantity - 1,
              }
            : item
        )
        .filter(
          (item) => item.quantity > 0
        )
    );
  }

  const cartCount = items.reduce(
    (total, item) =>
      total + item.quantity,
    0
  );

  const cartTotal = items.reduce(
    (total, item) =>
      total +
      ((item.variant?.price ?? item.price) + item.addOns.reduce((sum, addOn) => sum + addOn.price, 0)) * item.quantity,
    0
  );

  const cartCompanyId =
    items.length > 0
      ? items[0].companyId
      : null;

  const cartCompanyName =
    items.length > 0
      ? items[0].companyName
      : null;

  const cartOutletId =
    items.length > 0
      ? items[0].outletId
      : null;

  const cartOutletName =
    items.length > 0
      ? items[0].outletName
      : null;

  return (
    <CartContext.Provider
      value={{
        items,
        cartLoaded,
        cartNotice,
        clearCart,
        addItem,
        decreaseItem,
        cartCount,
        cartTotal,
        cartCompanyId,
        cartCompanyName,
        cartOutletId,
        cartOutletName,
        isCartOpen,
openCart,
closeCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context =
    useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return context;
}
