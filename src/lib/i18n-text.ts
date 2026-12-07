// Read a { locale: text } JSON map with sensible fallbacks.
export type LocalizedText = Partial<Record<string, string>>;

export function tx(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return typeof value === "string" ? value : "";
  const map = value as LocalizedText;
  return map[locale] || map.en || map.ar || Object.values(map).find(Boolean) || "";
}

export function formatPrice(ils: number, locale: string) {
  // Prices are stored in ILS; show EUR to Spanish visitors (rough demo rate).
  if (locale === "es") {
    return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(ils * 0.25);
  }
  return new Intl.NumberFormat(locale === "ar" ? "ar-PS" : "en-US", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(ils);
}
