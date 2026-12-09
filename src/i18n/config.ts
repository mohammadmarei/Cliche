// To add a language (e.g. French): add it here, then create messages/fr.json
// by copying messages/en.json and translating the values. Products, patterns and
// materials keep their text as { locale: text } maps, so admins can fill "fr" in the dashboard.
export const locales = ["ar", "en", "es", "fr", "ru", "zh"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const localeMeta: Record<string, { label: string; short: string; dir: "rtl" | "ltr" }> = {
  ar: { label: "العربية", short: "ع", dir: "rtl" },
  en: { label: "English", short: "EN", dir: "ltr" },
  es: { label: "Español", short: "ES", dir: "ltr" },
  fr: { label: "Français", short: "FR", dir: "ltr" },
  ru: { label: "Русский", short: "RU", dir: "ltr" },
  zh: { label: "中文", short: "中", dir: "ltr" },
};

export const dirOf = (locale: string) => localeMeta[locale]?.dir ?? "ltr";
