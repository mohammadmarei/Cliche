// Merge new translation keys into messages/*.json.
// Usage: node scripts/add-messages.mjs path/to/additions.json
// additions.json: { "ar": { "ns": { "key": "..." } }, "en": {...}, "es": {...} }
import { readFileSync, writeFileSync } from "node:fs";

const additions = JSON.parse(readFileSync(process.argv[2], "utf8"));
const merge = (a, b) => {
  for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === "object" && !Array.isArray(v) ? merge(a[k] ?? {}, v) : v;
  return a;
};
for (const [locale, add] of Object.entries(additions)) {
  const file = new URL(`../messages/${locale}.json`, import.meta.url);
  const json = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify(merge(json, add), null, 2) + "\n");
  console.log(`updated ${locale}.json`);
}
