// The cart, saved on the device. Same item shape as the website's cart, so an order
// can be sent to the same /api/orders endpoint.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = {
  key: string; // slug|size
  slug: string;
  name: Record<string, string>;
  price: number;
  size: string;
  qty: number;
  color: string;
  category: string;
  image?: string | null;
  /** A piece from the design studio: the print of every side, sent with the order. */
  design?: CartDesign;
};

export type CartDesign = {
  garment: string;
  fabric: string;
  svg: string;
  views?: Record<string, string>;
  prompt?: string;
  title?: string;
  scale?: number;
  designId?: string;
};

type Cart = {
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, "key" | "qty">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const Ctx = createContext<Cart | null>(null);
const KEY = "cliche-cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setItems(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
  }, [items, loaded]);

  const add = useCallback<Cart["add"]>((item, qty = 1) => {
    // Every studio design is its own line; catalogue pieces merge by slug + size.
    const key = item.design ? `${item.slug}|${item.design.designId ?? Date.now().toString(36)}` : `${item.slug}|${item.size}`;
    setItems((prev) => {
      const found = prev.find((i) => i.key === key);
      if (found) return prev.map((i) => (i.key === key ? { ...i, qty: Math.min(20, i.qty + qty) } : i));
      return [...prev, { ...item, key, qty }];
    });
  }, []);

  const value = useMemo<Cart>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: items.reduce((n, i) => n + i.qty * i.price, 0),
      add,
      setQty: (key, qty) =>
        setItems((prev) => (qty <= 0 ? prev.filter((i) => i.key !== key) : prev.map((i) => (i.key === key ? { ...i, qty: Math.min(20, qty) } : i)))),
      remove: (key) => setItems((prev) => prev.filter((i) => i.key !== key)),
      clear: () => setItems([]),
    }),
    [items, add],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
