// Catalogue reads (server + client). Reads Firestore; if Firestore is empty or
// unreachable (e.g. before setup), falls back to the bundled sample data so the
// demo always renders.
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import { ARTISANS, CATEGORIES, MATERIALS, PATTERNS, PRODUCTS, RECYCLE_POINTS } from "./seed-data";
import type { Artisan, Category, Material, Pattern, Product, RecyclePoint } from "./types";

async function list<T>(name: string, fallback: T[]): Promise<T[]> {
  try {
    const snap = await withTimeout(getDocs(collection(db, name)));
    if (snap.empty) return fallback;
    return snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
  } catch {
    return fallback;
  }
}

async function one<T extends { id: string }>(name: string, id: string, fallback: T[]): Promise<T | null> {
  try {
    const snap = await withTimeout(getDoc(doc(db, name, id)));
    if (snap.exists()) return { ...(snap.data() as T), id: snap.id };
  } catch {}
  return fallback.find((x) => x.id === id) ?? null;
}

function withTimeout<T>(p: Promise<T>, ms = 4000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

export const getProducts = async () =>
  (await list<Product>("products", PRODUCTS)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
export const getProduct = (id: string) => one<Product>("products", id, PRODUCTS);
export const getPatterns = () => list<Pattern>("patterns", PATTERNS);
export const getMaterials = () => list<Material>("materials", MATERIALS);
export const getArtisans = () => list<Artisan>("artisans", ARTISANS);
export const getRecyclePoints = async () => (await list<RecyclePoint>("recyclePoints", RECYCLE_POINTS)).filter((p) => p.active !== false);

// Apparel first, then accessories, then gifts & paper goods.
const CATEGORY_RANK = ["hoodies", "tshirts", "caps", "kuffiyeh", "kids", "bags", "packages", "drinkware", "posters", "planners", "charms", "magnets", "coasters"];
const rank = (id: string) => (CATEGORY_RANK.indexOf(id) + 1 || 99);
// Category names for languages the catalogue doesn't carry yet (stored names win when present).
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
const withNames = (c: Category): Category => {
  const extra = CATEGORY_NAMES[c.id];
  if (!extra) return c;
  const name = { ...c.name };
  for (const [l, v] of Object.entries(extra)) if (!name[l] || (l === "es" && name.es === name.en)) name[l] = v;
  return { ...c, name };
};
export const getCategories = async () =>
  (await list<Category>("categories", CATEGORIES)).map(withNames).sort((a, b) => rank(a.id) - rank(b.id) || a.order - b.order);

export async function getCatalog() {
  const [products, patterns, materials, artisans, categories] = await Promise.all([getProducts(), getPatterns(), getMaterials(), getArtisans(), getCategories()]);
  return { products, patterns, materials, artisans, categories };
}
