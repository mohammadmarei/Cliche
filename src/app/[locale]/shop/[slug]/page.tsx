import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Garment } from "@/components/tatreez/Garment";
import { Gallery } from "@/components/product/Gallery";
import { Purchase, ProductQr } from "@/components/product/Purchase";
import { MaterialsChart } from "@/components/product/MaterialsChart";
import { EcoBadges } from "@/components/product/EcoIcons";
import { ProductCard } from "@/components/shop/ProductCard";
import { Marquee } from "@/components/home/Marquee";
import { Reveal } from "@/components/ui/Reveal";
import { getCatalog, getProduct } from "@/lib/data";
import { formatPrice, tx } from "@/lib/i18n-text";
import { productArt } from "@/lib/product-art";
import { TRY_PIECES } from "@/lib/tryon";

export async function generateMetadata({ params }: PageProps<"/[locale]/shop/[slug]">) {
  const { locale, slug } = await params;
  const product = await getProduct(slug);
  return product ? { title: tx(product.name, locale), description: tx(product.description, locale) } : {};
}

function Fold({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-ink/10 last:border-0 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold">
        {title}
        <span className="relative h-3 w-3">
          <span className="absolute inset-x-0 top-1/2 h-px bg-ink" />
          <span className="absolute inset-y-0 left-1/2 w-px bg-ink transition-transform duration-300 group-open:rotate-90 group-open:opacity-0" />
        </span>
      </summary>
      <div className="px-5 pb-5 text-sm leading-relaxed text-ink/70">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: PageProps<"/[locale]/shop/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [product, catalog] = await Promise.all([getProduct(slug), getCatalog()]);
  if (!product) notFound();

  const t = await getTranslations("product");
  const ts = await getTranslations("shop");
  const tt = await getTranslations("tryon");
  const { materials, products, categories, patterns } = catalog;
  const category = categories.find((c) => c.id === product.category);
  const name = tx(product.name, locale);
  const description = tx(product.description, locale);
  const images = product.images?.length ? product.images : product.image ? [product.image] : [];
  const related = products.filter((p) => p.id !== product.id && p.category === product.category && p.image).slice(0, 4);
  const slices = product.materials
    .map((m) => {
      const mat = materials.find((x) => x.id === m.materialId);
      return { label: tx(mat?.name, locale) || m.materialId, percent: m.percent, color: mat?.color ?? "#999", eco: !!mat?.eco };
    })
    .sort((a, b) => b.percent - a.percent);
  const ecoLabels = Object.fromEntries((["recycled", "organic", "lowWater", "handmade", "local"] as const).map((k) => [k, t(`ecoTags.${k}`)]));
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;

  return (
    <>
      <div className="wrap py-6">
        <nav className="flex flex-wrap items-center gap-2 text-xs text-mute">
          <Link href="/" className="ulink">Cliché</Link>
          <span>/</span>
          <Link href="/shop" className="ulink">{ts("title")}</Link>
          {category && (
            <>
              <span>/</span>
              <Link href={{ pathname: "/shop", query: { category: category.id } }} className="ulink">{tx(category.name, locale)}</Link>
            </>
          )}
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <Reveal y={20}>
            {images.length ? (
              <Gallery images={images} alt={name} badge={off ? `${ts("sale")} −${off}%` : undefined} />
            ) : (
              <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-chalk">
                <Garment kind={product.category} color={product.color} {...productArt(product, patterns)} title={name} className="absolute inset-0 m-auto h-[88%] w-[88%]" />
              </div>
            )}
          </Reveal>

          <div className="lg:sticky lg:top-28 lg:self-start">
            {category && (
              <Link href={{ pathname: "/shop", query: { category: category.id } }} className="inline-flex items-center gap-2 rounded-full bg-chalk px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:bg-sun hover:text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-sun ring-1 ring-ink" />
                {tx(category.name, locale)}
              </Link>
            )}
            <h1 className="display mt-4 text-3xl leading-tight sm:text-[2.6rem]">{name}</h1>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-3xl font-semibold tracking-tight">{formatPrice(product.price, locale)}</span>
              {product.compareAt ? <span className="text-lg text-mute line-through">{formatPrice(product.compareAt, locale)}</span> : null}
              {off > 0 && <span className="rounded-full bg-sun px-2.5 py-1 text-xs font-bold">−{off}%</span>}
            </div>

            <div className="mt-7 border-t border-ink/10 pt-7">
              <Purchase product={product} />
            </div>

            {TRY_PIECES.some((x) => x.id === product.id) && (
              <Link href={{ pathname: "/tryon", query: { piece: product.id } }} className="group mt-4 flex items-center gap-4 rounded-2xl bg-sun p-4 text-ink transition hover:-translate-y-0.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-sun">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><circle cx="12" cy="9.5" r="2" /><path d="M8 16.5a4 4 0 0 1 8 0" /></svg>
                </span>
                <span className="flex-1 text-sm">
                  <span className="block font-semibold">{tt("cta")}</span>
                  <span className="block opacity-70">{tt("ctaText")}</span>
                </span>
                <span className="rtl:-scale-x-100">→</span>
              </Link>
            )}

            <Link href="/design?mode=manual" className="group mt-4 flex items-center gap-4 rounded-2xl border border-ink/10 bg-chalk/60 p-4 transition hover:border-ink">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-sun transition group-hover:rotate-90">✦</span>
              <span className="flex-1 text-sm font-semibold">{t("customize")}</span>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-paper transition group-hover:bg-sun"><span className="rtl:-scale-x-100">→</span></span>
            </Link>

            <ul className="mt-6 grid grid-cols-3 gap-2 text-center text-xs font-semibold">
              {[
                { icon: "M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18", label: t("perkShip") },
                { icon: "M8 13V5.5a1.5 1.5 0 0 1 3 0V12 M11 11.5v-7a1.5 1.5 0 0 1 3 0V12 M14 7.5a1.5 1.5 0 0 1 3 0V13 M17 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-5.2-3L4.5 14a1.5 1.5 0 0 1 2.6-1.5L8 14", label: t("perkHand") },
                { icon: "M4 12a8 8 0 0 1 14-5.3L20 9 M20 4v5h-5 M20 12a8 8 0 0 1-14 5.3L4 15 M4 20v-5h5", label: t("perkReturn") },
              ].map((p) => (
                <li key={p.label} className="flex flex-col items-center gap-2 rounded-2xl border border-ink/10 px-2 py-4">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p.icon} /></svg>
                  {p.label}
                </li>
              ))}
            </ul>

            <div className="mt-6 overflow-hidden rounded-2xl border border-ink/10">
              {description && <Fold title={t("story")} open><p className="whitespace-pre-line">{description}</p></Fold>}
              <Fold title={t("shipping")}>
                <p>{t("shippingText")}</p>
              </Fold>
            </div>
          </div>
        </div>
        <section className="mt-20 grid gap-5 lg:grid-cols-2">
          <Reveal>
            <ProductQr product={product} locale={locale} title={name} />
          </Reveal>
          <Reveal delay={0.1} className="flex flex-col justify-between gap-8 rounded-3xl border border-ink/10 bg-chalk/50 p-8 sm:p-10">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow text-mute">{t("materials")}</p>
                <span className="text-[11px] text-mute">{t("illustrative")}</span>
              </div>
              <div className="mt-6"><MaterialsChart slices={slices} ecoLabel={t("ecoShare")} /></div>
            </div>
            <EcoBadges tags={product.ecoTags} labels={ecoLabels} />
          </Reveal>
        </section>
      </div>

      {related.length > 0 && (
        <section className="mt-28">
          <Marquee text={`${tx(category?.name, locale)} ✦ ${t("related")} ✦`} tone="paper" />
          <div className="wrap pt-10">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {related.map((p, i) => (
                <Reveal key={p.id} delay={i * 0.08}>
                  <ProductCard product={p} index={i} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
