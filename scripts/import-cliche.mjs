// Imports the full catalogue from cliche.ps (categories, products, prices, photos,
// sizes, Arabic + English text) into src/data/cliche-catalog.json.
// Run: node scripts/import-cliche.mjs   (then `npm run seed` to push it to Firestore)
import { writeFileSync, mkdirSync } from "node:fs";

const BASE = "https://www.cliche.ps";
const decode = (s = "") =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
const num = (s) => (s ? Number(String(s).replace(/[^\d.]/g, "")) || null : null);
const fixUrl = (u) => encodeURI(decodeURI(u.trim()).replace("https://cliche.ps/", `${BASE}/`));

async function session(lang) {
  const res = await fetch(`${BASE}/${lang}/categories/1`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const html = await res.text();
  const token = html.match(/"_token":\s*"([^"]+)"/)?.[1];
  const categories = [...html.matchAll(/href="https:\/\/www\.cliche\.ps\/\w+\/categories\/(\d+)"[^>]*>\s*([^<]+?)\s*</g)].map((m) => ({ id: m[1], name: decode(m[2]) }));
  return { cookie, token, categories: categories.filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i) };
}

const cardImage = new Map();

async function listCategory(s, lang, catId) {
  const items = [];
  for (let page = 1; page < 30; page++) {
    const res = await fetch(`${BASE}/${lang}/categories_ajax?page=${page}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest", Cookie: s.cookie },
      body: new URLSearchParams({ cat_id: catId, filter_price_from: "", filter_price_to: "", sort_by: "", keyword: "", _token: s.token }),
    });
    const { body } = await res.json();
    for (const m of String(body).matchAll(/product_details\/([a-f0-9]{32})">\s*<img[^>]+src="([^"]+)"/g)) cardImage.set(m[1], fixUrl(m[2]));
    const cards = [...String(body).matchAll(/product_details\/([a-f0-9]{32})"/g)].map((m) => m[1]);
    const fresh = [...new Set(cards)].filter((t) => !items.includes(t));
    if (!fresh.length) break;
    items.push(...fresh);
  }
  return items;
}

async function detail(lang, token) {
  const html = await (await fetch(`${BASE}/${lang}/product_details/${token}`)).text();
  const start = html.indexOf('class="list-img');
  const end = html.indexOf("product-item product-infor", start);
  const slider = start > 0 && end > start ? html.slice(start, end) : "";
  const images = [...slider.matchAll(/src="([^"]*storage\/images\/[^"]+)"/g)].map((m) => fixUrl(m[1]));
  const sizeBlock = html.match(/id="size"[^>]*>([\s\S]*?)<\/select>/)?.[1] ?? "";
  return {
    name: decode(html.match(/class="product-name heading4[^"]*">([\s\S]*?)<\/div>/)?.[1]),
    category: decode(html.match(/class="product-category[^"]*">([\s\S]*?)<\/div>/)?.[1]),
    price: num(html.match(/class="product-price heading5" id="price">([\s\S]*?)<\/div>/)?.[1]),
    compareAt: num(html.match(/id="old_price">([\s\S]*?)<\/del>/)?.[1]),
    description: decode(html.match(/class='product-description[^']*'>([\s\S]*?)<\/div>/)?.[1]),
    images: [...new Set(images)],
    sizes: [...sizeBlock.matchAll(/<option value="\d+">\s*([^<]+?)\s*<\/option>/g)].map((m) => decode(m[1])),
    stock: num(html.match(/id="quantity_hid"[^>]*value="(\d+)"|value="(\d+)" id="quantity_hid"/)?.slice(1).find(Boolean)),
  };
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

const en = await session("en");
const ar = await session("ar");
const categories = en.categories.map((c) => ({ id: c.id, name: { en: c.name, ar: ar.categories.find((x) => x.id === c.id)?.name ?? c.name } }));
console.log(`${categories.length} categories`);

const byToken = new Map();
for (const c of categories) {
  const tokens = await listCategory(en, "en", c.id);
  console.log(`  ${c.name.en}: ${tokens.length}`);
  for (const t of tokens) if (!byToken.has(t)) byToken.set(t, c.id);
}
for (const t of await listCategory(en, "en", "")) if (!byToken.has(t)) byToken.set(t, null);
console.log(`${byToken.size} products — fetching details…`);

const products = (
  await pool([...byToken], 4, async ([token, categoryId]) => {
    const [e, a] = await Promise.all([detail("en", token), detail("ar", token)]);
    if (!e.name || !e.price) return null;
    const cat = categories.find((c) => c.id === categoryId);
    if (cat && !cat.name.en) cat.name = { en: e.category, ar: a.category || e.category };
    if (!e.images.length && cardImage.has(token)) e.images.push(cardImage.get(token));
    return {
      id: token,
      categoryId,
      category: e.category,
      price: e.price,
      compareAt: e.compareAt && e.compareAt > e.price ? e.compareAt : null,
      images: e.images,
      sizes: e.sizes.length ? e.sizes : ["One size"],
      stock: e.stock ?? 10,
      name: { en: e.name, ar: a.name || e.name },
      description: { en: e.description, ar: a.description || e.description },
    };
  })
).filter(Boolean);

mkdirSync(new URL("../src/data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../src/data/cliche-catalog.json", import.meta.url), JSON.stringify({ importedAt: new Date().toISOString(), source: BASE, categories, products }, null, 2));
console.log(`Saved ${products.length} products to src/data/cliche-catalog.json`);
