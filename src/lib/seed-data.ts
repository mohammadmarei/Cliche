// Sample catalogue for the hackathon demo. Product names and prices follow the
// real Cliché catalogue (cliche.ps, Dec 2026); materials, artisans and stories are
// illustrative sample data — replace them with the team's real data before launch.
import { CITY_PATTERNS } from "./tatreez/patterns";
import type { Artisan, Category, EcoTag, Material, Pattern, Product, RecyclePoint } from "./types";

export const MATERIALS: Material[] = [
  { id: "organic-cotton", eco: true, color: "#e2d3b2", name: { ar: "قطن عضوي", en: "Organic cotton", es: "Algodón orgánico" } },
  { id: "cotton", eco: false, color: "#cdbd9a", name: { ar: "قطن", en: "Cotton", es: "Algodón" } },
  { id: "recycled-polyester", eco: true, color: "#5f6b2f", name: { ar: "بوليستر معاد تدويره", en: "Recycled polyester", es: "Poliéster reciclado" } },
  { id: "polyester", eco: false, color: "#8a8a8a", name: { ar: "بوليستر", en: "Polyester", es: "Poliéster" } },
  { id: "linen", eco: true, color: "#b9a77a", name: { ar: "كتان", en: "Linen", es: "Lino" } },
  { id: "cotton-thread", eco: true, color: "#b3202a", name: { ar: "خيط تطريز قطني", en: "Cotton embroidery thread", es: "Hilo de bordar de algodón" } },
  { id: "canvas", eco: true, color: "#7a6a4a", name: { ar: "قماش كانفاس", en: "Canvas", es: "Lona" } },
  { id: "ceramic", eco: false, color: "#d9d4c7", name: { ar: "سيراميك", en: "Ceramic", es: "Cerámica" } },
  { id: "paper", eco: true, color: "#e9e2cf", name: { ar: "ورق", en: "Paper", es: "Papel" } },
  { id: "cardboard", eco: true, color: "#b08b5a", name: { ar: "كرتون", en: "Cardboard", es: "Cartón" } },
  { id: "cork", eco: true, color: "#a9744f", name: { ar: "فلين", en: "Cork", es: "Corcho" } },
  { id: "acrylic", eco: false, color: "#3d6bff", name: { ar: "أكريليك", en: "Acrylic", es: "Acrílico" } },
];

export const ARTISANS: Artisan[] = [
  {
    id: "huda",
    name: "Huda",
    village: { ar: "بيرزيت", en: "Birzeit", es: "Birzeit" },
    bio: {
      ar: "تعلّمت التطريز من ستّها وهي بعمر عشر سنين، وصار إلها أكثر من ٢٠ سنة بتطرّز.",
      en: "Learned tatreez from her grandmother at ten, and has been stitching for over 20 years.",
      es: "Aprendió tatreez de su abuela a los diez años y lleva más de 20 años bordando.",
    },
  },
  {
    id: "rana",
    name: "Rana",
    village: { ar: "رام الله", en: "Ramallah", es: "Ramala" },
    bio: {
      ar: "طالبة جامعية بتطرّز بعد الدوام، وبتحب تمزج النقشات القديمة بألوان جديدة.",
      en: "A university student who stitches after class and loves mixing old motifs with new colors.",
      es: "Estudiante universitaria que borda después de clase y mezcla motivos antiguos con colores nuevos.",
    },
  },
  {
    id: "samira",
    name: "Samira",
    village: { ar: "الخليل", en: "Hebron", es: "Hebrón" },
    bio: {
      ar: "أم لأربعة، والتطريز مصدر دخلها الأساسي. متخصصة بالغرز الكثيفة.",
      en: "Mother of four; embroidery is her main income. She specialises in dense stitch work.",
      es: "Madre de cuatro hijos; el bordado es su principal ingreso. Experta en puntadas densas.",
    },
  },
  {
    id: "ola",
    name: "Ola",
    village: { ar: "بيت لحم", en: "Bethlehem", es: "Belén" },
    bio: {
      ar: "بتشتغل بالتحريري والخيوط الذهبية، وبتعلّم بنات الحارة.",
      en: "Works in couching and gold thread, and teaches the girls in her neighbourhood.",
      es: "Trabaja el couching con hilo dorado y enseña a las chicas de su barrio.",
    },
  },
];

export const PATTERNS: Pattern[] = CITY_PATTERNS.map(({ slug, ...p }) => ({ id: slug, ...p }));

// ---- Real catalogue imported from cliche.ps (scripts/import-cliche.mjs) ----
import catalog from "@/data/cliche-catalog.json";

// cliche.ps category id -> our category key
const CATEGORY_KEYS: Record<string, string> = {
  "1": "bags", "3": "posters", "28": "gowns", "29": "planners", "30": "drinkware", "32": "tshirts",
  "33": "kids", "34": "packages", "35": "kuffiyeh", "37": "hoodies", "38": "caps", "39": "coasters", "40": "magnets", "41": "charms",
};

// Sample material compositions per category (the source site lists none) — replace with real data.
const MATERIALS_BY_CATEGORY: Record<string, { materialId: string; percent: number }[]> = {
  hoodies: [{ materialId: "organic-cotton", percent: 70 }, { materialId: "recycled-polyester", percent: 25 }, { materialId: "cotton-thread", percent: 5 }],
  tshirts: [{ materialId: "organic-cotton", percent: 95 }, { materialId: "cotton-thread", percent: 5 }],
  kids: [{ materialId: "organic-cotton", percent: 100 }],
  caps: [{ materialId: "cotton", percent: 85 }, { materialId: "polyester", percent: 10 }, { materialId: "cotton-thread", percent: 5 }],
  kuffiyeh: [{ materialId: "cotton", percent: 90 }, { materialId: "cotton-thread", percent: 10 }],
  gowns: [{ materialId: "polyester", percent: 70 }, { materialId: "recycled-polyester", percent: 30 }],
  bags: [{ materialId: "canvas", percent: 90 }, { materialId: "cotton-thread", percent: 10 }],
  posters: [{ materialId: "paper", percent: 100 }],
  planners: [{ materialId: "paper", percent: 90 }, { materialId: "cardboard", percent: 10 }],
  drinkware: [{ materialId: "ceramic", percent: 100 }],
  coasters: [{ materialId: "cork", percent: 100 }],
  magnets: [{ materialId: "acrylic", percent: 100 }],
  charms: [{ materialId: "acrylic", percent: 100 }],
  packages: [{ materialId: "paper", percent: 60 }, { materialId: "cotton", percent: 40 }],
};
const ECO_BY_CATEGORY: Record<string, EcoTag[]> = {
  hoodies: ["organic", "recycled", "handmade", "local"],
  tshirts: ["organic", "handmade", "local"],
  kids: ["organic", "local"],
  caps: ["handmade", "local"],
  kuffiyeh: ["handmade", "local"],
  bags: ["recycled", "handmade", "local"],
  gowns: ["recycled", "local"],
  coasters: ["lowWater", "local"],
};

export const CATEGORIES: Category[] = catalog.categories
  .filter((c) => catalog.products.some((p) => p.categoryId === c.id))
  .map((c, order) => ({ id: CATEGORY_KEYS[c.id] ?? c.id, name: { ...c.name, es: c.name.en }, order }));

const FEATURED_HINTS = ["Hoodie", "Cap", "Tote", "Gown", "Mug", "Poster"];

export const PRODUCTS: Product[] = catalog.products.map((p, i) => {
  const category = CATEGORY_KEYS[p.categoryId ?? ""] ?? "other";
  return {
    id: p.id,
    category,
    price: p.price,
    compareAt: p.compareAt,
    color: "#111111",
    threads: ["#ffe600", "#111111", "#ffffff"],
    image: p.images[0] ?? null,
    images: p.images,
    sizes: p.sizes,
    ecoTags: ECO_BY_CATEGORY[category] ?? ["local"],
    featured: !!p.compareAt || FEATURED_HINTS.some((h) => p.name.en.includes(h)) && i % 2 === 0,
    stock: p.stock,
    name: { ...p.name, es: p.name.en },
    description: { ...p.description, es: p.description.en },
    story: { ...p.description, es: p.description.en },
    artisanId: ARTISANS[i % ARTISANS.length].id,
    materials: MATERIALS_BY_CATEGORY[category] ?? [{ materialId: "cotton", percent: 100 }],
    createdAt: catalog.products.length - i,
  };
});
export const RECYCLE_POINTS: RecyclePoint[] = [
  { id: "icon-mall", name: { ar: "كليشي — آيكون مول", en: "Cliché — ICON Mall", es: "Cliché — ICON Mall" }, city: "Ramallah", address: "ICON Mall, 3rd floor", lat: 31.9093, lng: 35.2069, hours: "10:00–22:00", active: true },
  { id: "albajeh", name: { ar: "كليشي — مركز الباجة", en: "Cliché — Albajeh Center", es: "Cliché — Centro Albajeh" }, city: "Ramallah", address: "Alahleah St., Albajeh Center, 3rd floor", lat: 31.9022, lng: 35.2045, hours: "10:00–20:00", active: true },
  { id: "birzeit-uni", name: { ar: "جامعة بيرزيت — بوابة الطلاب", en: "Birzeit University — Student gate", es: "Universidad de Birzeit — Puerta estudiantes" }, city: "Birzeit", address: "Main campus", lat: 31.9596, lng: 35.1822, hours: "08:00–16:00", active: true },
  { id: "nablus-center", name: { ar: "دوار الشهداء — نابلس", en: "Martyrs' Square — Nablus", es: "Plaza de los Mártires — Nablus" }, city: "Nablus", address: "City center", lat: 32.2215, lng: 35.2621, hours: "09:00–19:00", active: true },
  { id: "bethlehem-manger", name: { ar: "ساحة المهد — بيت لحم", en: "Manger Square — Bethlehem", es: "Plaza del Pesebre — Belén" }, city: "Bethlehem", address: "Manger Square", lat: 31.7043, lng: 35.2075, hours: "09:00–19:00", active: true },
  { id: "hebron-ain-sara", name: { ar: "شارع عين سارة — الخليل", en: "Ein Sara St. — Hebron", es: "Calle Ein Sara — Hebrón" }, city: "Hebron", address: "Ein Sara St.", lat: 31.5457, lng: 35.1055, hours: "09:00–18:00", active: true },
  { id: "madrid-lavapies", name: { ar: "مدريد — لابابييس (شريك)", en: "Madrid — Lavapiés (partner)", es: "Madrid — Lavapiés (socio)" }, city: "Madrid", address: "Lavapiés", lat: 40.4087, lng: -3.7009, hours: "11:00–20:00", active: true },
  { id: "barcelona-raval", name: { ar: "برشلونة — الرافال (شريك)", en: "Barcelona — El Raval (partner)", es: "Barcelona — El Raval (socio)" }, city: "Barcelona", address: "El Raval", lat: 41.3797, lng: 2.1682, hours: "11:00–20:00", active: true },
];
