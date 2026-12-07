"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// svg = the main (front) print; views = every printed side (front/back/left/right/side → svg).
export type CartDesign = { garment: string; fabric: string; svg: string; prompt: string; title?: string; scale?: number; designId?: string; views?: Record<string, string> };

export type CartItem = {
  key: string; // slug + size (+ design id)
  slug: string;
  name: Record<string, string>;
  price: number;
  size: string;
  qty: number;
  color: string;
  threads?: string[];
  category: string;
  image?: string | null;
  pattern?: string;
  design?: CartDesign;
};

type Cart = {
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, "key" | "qty">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const CartContext = createContext<Cart | null>(null);
const STORAGE_KEY = "cliche-cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage once
      if (raw) setItems(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, loaded]);

  const add = useCallback<Cart["add"]>((item, qty = 1) => {
    const key = [item.slug, item.size, item.design?.designId ?? item.design?.title ?? ""].join("|");
    setItems((prev) => {
      const found = prev.find((i) => i.key === key);
      if (found) return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i));
      return [...prev, { ...item, key, qty }];
    });
    setOpen(true);
  }, []);

  const value = useMemo<Cart>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: items.reduce((n, i) => n + i.qty * i.price, 0),
      add,
      setQty: (key, qty) =>
        setItems((prev) => (qty <= 0 ? prev.filter((i) => i.key !== key) : prev.map((i) => (i.key === key ? { ...i, qty } : i)))),
      remove: (key) => setItems((prev) => prev.filter((i) => i.key !== key)),
      clear: () => setItems([]),
      open,
      setOpen,
    }),
    [items, add, open],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
