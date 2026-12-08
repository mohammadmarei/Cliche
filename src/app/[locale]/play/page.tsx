import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { Games } from "@/components/play/Games";
import { ExploreMore } from "@/components/ui/ExploreMore";
import { getProducts } from "@/lib/data";
import { tx } from "@/lib/i18n-text";

export async function generateMetadata({ params }: PageProps<"/[locale]/play">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "game" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function PlayPage({ params, searchParams }: PageProps<"/[locale]/play">) {
  const { locale } = await params;
  const { game } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("game");
  const products = await getProducts();

  // Memory cards: 6 real pieces, one per category where possible.
  const seen = new Set<string>();
  const memoryItems = products
    .filter((p) => p.image && !seen.has(p.category) && seen.add(p.category))
    .slice(0, 6)
    .map((p) => ({ id: p.id, image: p.image!, name: tx(p.name, locale) }));

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      <Games memoryItems={memoryItems} initial={typeof game === "string" ? game : undefined} />
      <ExploreMore current="play" className="pb-20" />
    </>
  );
}
