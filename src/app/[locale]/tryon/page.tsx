import { getTranslations, setRequestLocale } from "next-intl/server";
import { TryOnStudio } from "@/components/tryon/TryOnStudio";
import { ExploreMore } from "@/components/ui/ExploreMore";
import { PageHeader } from "@/components/ui/PageHeader";
import { getProducts } from "@/lib/data";
import { formatPrice, tx } from "@/lib/i18n-text";
import { TRY_PIECES } from "@/lib/tryon";

export async function generateMetadata({ params }: PageProps<"/[locale]/tryon">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tryon" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function TryOnPage({ params, searchParams }: PageProps<"/[locale]/tryon">) {
  const { locale } = await params;
  const { piece } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("tryon");
  const products = await getProducts();
  // Only pieces still sold in the store
  const items = TRY_PIECES.flatMap(({ id }) => {
    const p = products.find((x) => x.id === id);
    return p ? [{ id, name: tx(p.name, locale), price: formatPrice(p.price, locale) }] : [];
  });
  const initial = items.find((p) => p.id === piece)?.id ?? items[0]?.id;

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      {initial && <TryOnStudio key={initial} items={items} initial={initial} />}
      <ExploreMore current="tryon" className="pb-20" />
    </>
  );
}
