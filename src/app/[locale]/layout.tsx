import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alexandria, Instrument_Serif, Montserrat, Readex_Pro } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { dirOf } from "@/i18n/config";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HideOn } from "@/components/layout/HideOn";
import { Intro } from "@/components/intro/Intro";
import { introScript, themeScript } from "@/components/intro/intro-script";
import { getCategories, getProducts } from "@/lib/data";
import "../globals.css";

// Body text (Arabic + Latin): Readex Pro.
const body = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-body", display: "swap" });
// Headings: modern geometric Arabic + Latin, for a more editorial look.
const display = Alexandria({ subsets: ["arabic", "latin"], variable: "--font-head", display: "swap" });
// Editorial accent for Latin scripts only (italic words in big titles). Arabic keeps Alexandria.
const accent = Instrument_Serif({ subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"], variable: "--font-accent", display: "swap" });

// Cyrillic fallback (Russian): Readex/Alexandria have no Cyrillic glyphs. Chinese uses system CJK fonts (see globals.css).
const cyrillic = Montserrat({ subsets: ["cyrillic", "cyrillic-ext"], variable: "--font-cyr", display: "swap", preload: false });

// Catalogue pages re-read Firestore at most once a minute, so products added in the dashboard show up.
export const revalidate = 60;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const SITE_NAME = "Cliché — Embroidery & Printing";

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    // One official English name in the browser tab on every page and language.
    title: { default: SITE_NAME, template: SITE_NAME },
    applicationName: SITE_NAME,
    openGraph: { siteName: SITE_NAME, title: SITE_NAME, description: t("description") },
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const navCategories = categories.map((c) => ({ ...c, cover: products.find((p) => p.category === c.id && p.image)?.image }));

  return (
    <html
      suppressHydrationWarning
      lang={locale}
      dir={dirOf(locale)}
      className={`${body.variable} ${display.variable} ${accent.variable} ${cyrillic.variable} antialiased`}
    >
      <body className="min-h-dvh flex flex-col font-sans">
        <script dangerouslySetInnerHTML={{ __html: themeScript + introScript }} />
        <NextIntlClientProvider>
          <Providers>
            <Intro />
            <Header categories={navCategories} />
            <main className="flex-1">{children}</main>
            <HideOn segment="admin"><Footer /></HideOn>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
