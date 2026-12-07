import { band, generate } from "./tatreez/generate";
import type { Pattern, Product } from "./types";
import { CITY_PATTERNS } from "./tatreez/patterns";

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Grid + palette used to draw a product's embroidered mockup. */
export function productArt(product: Pick<Product, "id" | "patternId" | "threads" | "color" | "category">, patterns?: Pattern[]) {
  const pattern = patterns?.find((p) => p.id === product.patternId) ?? CITY_PATTERNS.find((p) => p.slug === product.patternId);
  const motifs = pattern?.motifs ?? ["star"];
  const small = product.category === "cap" || product.category === "jacket";
  const grid =
    product.category === "kuffiyeh"
      ? band(motifs, 9, 9)
      : generate({ motifs, seed: hashString(product.id), density: small ? 1 : 2 });
  return { grid, palette: ["", ...product.threads] };
}
