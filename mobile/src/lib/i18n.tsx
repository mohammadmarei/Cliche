// Language + direction. The app never flips the native layout (supportsRTL: false);
// screens read `rtl`, `row` and `align` from here so Arabic lays out right-to-left
// and the other five languages left-to-right, switchable without a restart.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { STRINGS, type StringKey } from "@/i18n/strings";
import { webString } from "@/i18n/web";

export const LOCALES = ["ar", "en", "es", "fr", "ru", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  zh: "中文",
};

const KEY = "cliche-locale";

type I18n = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
  /** A string from the website's translations, by dotted path ("checkout.place"). */
  w: (path: string, vars?: Record<string, string | number>) => string;
  rtl: boolean;
  /** flexDirection for a row that follows the reading direction */
  row: "row" | "row-reverse";
  /** textAlign for the reading direction */
  align: "left" | "right";
  ready: boolean;
};

const Ctx = createContext<I18n | null>(null);

function deviceLocale(): Locale {
  const code = getLocales()[0]?.languageCode ?? "ar";
  return (LOCALES as readonly string[]).includes(code) ? (code as Locale) : "ar";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => setLocaleState(saved && (LOCALES as readonly string[]).includes(saved) ? (saved as Locale) : deviceLocale()))
      .catch(() => setLocaleState(deviceLocale()))
      .finally(() => setReady(true));
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = STRINGS[locale] ?? STRINGS.ar;
    const rtl = locale === "ar";
    return {
      locale,
      setLocale,
      rtl,
      row: rtl ? "row-reverse" : "row",
      align: rtl ? "right" : "left",
      ready,
      t: (key, vars) => {
        let s = dict[key] ?? STRINGS.en[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
        return s;
      },
      w: (path, vars) => webString(locale, path, vars),
    };
  }, [locale, setLocale, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
