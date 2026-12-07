import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { ShopGrid } from "@/components/shop/ShopGrid";
import { getCategories, getProducts } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/[locale]/shop">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "shop" });
  return { title: t("title") };
}

export default async function ShopPage({ params, searchParams }: PageProps<"/[locale]/shop">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("shop");
  const [all, categories] = await Promise.all([getProducts(), getCategories()]);
  // Default order: apparel first (category order), newest first inside each category.
  const pos = new Map(categories.map((c, i) => [c.id, i]));
  const products = [...all].sort((a, b) => (pos.get(a.category) ?? 99) - (pos.get(b.category) ?? 99));

  return (
    <>
      <PageHeader eyebrow={`Cliché — ${t("eyebrow")}`} title={t("title")} subtitle={t("subtitle")} />
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <ShopGrid key={String(sp.category ?? "all")} products={products} categories={categories} initialCategory={typeof sp.category === "string" ? sp.category : undefined} />
      </div>
    </>
  );
}
