// Read a { locale: text } JSON map with sensible fallbacks.
export type LocalizedText = Partial<Record<string, string>>;

export function tx(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return typeof value === "string" ? value : "";
  const map = value as LocalizedText;
  return map[locale] || map.en || map.ar || Object.values(map).find(Boolean) || "";
}

export function formatPrice(ils: number, locale: string) {
  // Prices are stored in ILS; show EUR to Spanish and French visitors (rough demo rate).
  if (locale === "es" || locale === "fr") {
    return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "es-ES", { style: "currency", currency: "EUR" }).format(ils * 0.25);
  }
  const tag = { ar: "ar-PS-u-nu-latn", ru: "ru-RU", zh: "zh-CN" }[locale] ?? "en-US";
  return new Intl.NumberFormat(tag, {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(ils);
}
