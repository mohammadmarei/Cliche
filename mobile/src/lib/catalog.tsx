// The store catalogue from Firestore (same collections as the website).
// The last good copy is cached on the device, so the app opens instantly and works offline.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, getDocs } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Category, Material, Product } from "@shared/types";
import { db } from "./firebase";

const CACHE_KEY = "cliche-catalog-v1";

// Same ordering and extra category names as the website (src/lib/data.ts).
const CATEGORY_RANK = ["hoodies", "tshirts", "caps", "kuffiyeh", "kids", "bags", "packages", "drinkware", "posters", "planners", "charms", "magnets", "coasters"];
const rank = (id: string) => CATEGORY_RANK.indexOf(id) + 1 || 99;
const CATEGORY_NAMES: Record<string, Record<string, string>> = {
  hoodies: { es: "Sudaderas", fr: "Sweats à capuche", ru: "Худи", zh: "连帽衫" },
  tshirts: { es: "Camisetas", fr: "T-shirts", ru: "Футболки", zh: "T恤" },
  caps: { es: "Gorras", fr: "Casquettes", ru: "Кепки", zh: "帽子" },
  kuffiyeh: { es: "Kufiya", fr: "Keffieh", ru: "Куфии", zh: "库菲亚头巾" },
  kids: { es: "Ropa infantil", fr: "Vêtements enfants", ru: "Детская одежда", zh: "童装" },
  bags: { es: "Bolsos", fr: "Sacs", ru: "Сумки", zh: "包袋" },
  packages: { es: "Paquetes", fr: "Coffrets", ru: "Наборы", zh: "礼盒" },
  drinkware: { es: "Tazas", fr: "Mugs et gourdes", ru: "Посуда для напитков", zh: "杯具" },
  posters: { es: "Pósteres", fr: "Affiches", ru: "Постеры", zh: "海报" },
  planners: { es: "Agendas y cuadernos", fr: "Agendas et carnets", ru: "Ежедневники и блокноты", zh: "手账与笔记本" },
  charms: { es: "Colgantes", fr: "Breloques", ru: "Брелоки", zh: "挂饰" },
  magnets: { es: "Imanes", fr: "Magnets", ru: "Магниты", zh: "冰箱贴" },
  coasters: { es: "Posavasos", fr: "Sous-verres", ru: "Подставки", zh: "杯垫" },
  gowns: { es: "Togas", fr: "Toges", ru: "Мантии", zh: "学位袍" },
};

type Data = { products: Product[]; categories: Category[]; materials: Material[] };
type Catalog = Data & {
  status: "loading" | "ready" | "error";
  refreshing: boolean;
  reload: () => Promise<void>;
  product: (id: string) => Product | undefined;
  material: (id: string) => Material | undefined;
  category: (id: string) => Category | undefined;
};

const Ctx = createContext<Catalog | null>(null);

function withTimeout<T>(p: Promise<T>, ms = 15000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

async function fetchAll(): Promise<Data> {
  const list = async <T,>(name: string) => {
    const snap = await withTimeout(getDocs(collection(db, name)));
    return snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
  };
  const [products, categories, materials] = await Promise.all([list<Product>("products"), list<Category>("categories"), list<Material>("materials")]);
  const used = new Set(products.map((p) => p.category));
  return {
    products: products.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    categories: categories
      .filter((c) => used.has(c.id))
      .map((c) => {
        const extra = CATEGORY_NAMES[c.id];
        if (!extra) return c;
        const name = { ...c.name };
        for (const [l, v] of Object.entries(extra)) if (!name[l] || (l === "es" && name.es === name.en)) name[l] = v;
        return { ...c, name };
      })
      .sort((a, b) => rank(a.id) - rank(b.id) || a.order - b.order),
    materials,
  };
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>({ products: [], categories: [], materials: [] });
  const [status, setStatus] = useState<Catalog["status"]>("loading");
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const fresh = await fetchAll();
      if (fresh.products.length) {
        setData(fresh);
        setStatus("ready");
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh)).catch(() => {});
      } else {
        setStatus((s) => (s === "ready" ? s : "error"));
      }
    } catch {
      setStatus((s) => (s === "ready" ? s : "error"));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const cached = JSON.parse(raw) as Data;
        if (cached.products?.length) {
          setData(cached);
          setStatus("ready");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setStatus((s) => (s === "ready" ? s : "loading"));
        reload();
      });
    return () => {
      alive = false;
    };
  }, [reload]);

  const value = useMemo<Catalog>(() => {
    const byId = new Map(data.products.map((p) => [p.id, p]));
    const mats = new Map(data.materials.map((m) => [m.id, m]));
    const cats = new Map(data.categories.map((c) => [c.id, c]));
    return {
      ...data,
      status,
      refreshing,
      reload,
      product: (id) => byId.get(id),
      material: (id) => mats.get(id),
      category: (id) => cats.get(id),
    };
  }, [data, status, refreshing, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCatalog must be used inside CatalogProvider");
  return ctx;
}
