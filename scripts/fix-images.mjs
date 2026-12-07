// Repairs truncated image URLs in the imported catalogue and drops any that still 404.
import { readFile, writeFile } from "node:fs/promises";

const FILE = "src/data/cliche-catalog.json";
const catalog = JSON.parse(await readFile(FILE, "utf8"));
const cache = new Map();

async function ok(url) {
  if (!cache.has(url)) cache.set(url, fetch(url, { method: "HEAD" }).then((r) => r.ok).catch(() => false));
  return cache.get(url);
}
async function repair(url) {
  if (await ok(url)) return url;
  for (const ext of ["g", "eg", "ng"]) {
    const candidate = url + ext; // ".jp" / ".jpe" / ".p" truncations
    if (await ok(candidate)) return candidate;
  }
  return null;
}

let fixed = 0, dropped = 0;
for (const p of catalog.products) {
  const out = [];
  for (const url of p.images) {
    const good = await repair(url);
    if (good && good !== url) fixed++;
    if (!good) dropped++;
    if (good && !out.includes(good)) out.push(good);
  }
  p.images = out;
}
await writeFile(FILE, JSON.stringify(catalog, null, 2));
console.log({ fixed, dropped, withoutImages: catalog.products.filter((p) => !p.images.length).length });
