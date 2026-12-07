// Landing page for the QR code on each product tag: the piece's digital ID card.
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Reveal } from "@/components/ui/Reveal";
import { MaterialsChart } from "@/components/product/MaterialsChart";
import { EcoBadges } from "@/components/product/EcoIcons";
import { getCatalog, getProduct } from "@/lib/data";
import { tx } from "@/lib/i18n-text";
import { hashString } from "@/lib/product-art";

export async function generateMetadata({ params }: PageProps<"/[locale]/story/[slug]">) {
  const { locale, slug } = await params;
  const product = await getProduct(slug);
  const t = await getTranslations({ locale, namespace: "story" });
  return product ? { title: `${t("kicker")} · ${tx(product.name, locale)}` } : {};
}

export default async function StoryPage({ params }: PageProps<"/[locale]/story/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [product, { materials, categories }] = await Promise.all([getProduct(slug), getCatalog()]);
  if (!product) notFound();
  const t = await getTranslations("story");
  const tp = await getTranslations("product");
  const serial = `CL-${(hashString(product.id) % 100000).toString().padStart(5, "0")}`;
  const category = categories.find((c) => c.id === product.category);
  const slices = product.materials
    .map((m) => {
      const mat = materials.find((x) => x.id === m.materialId);
      return { label: tx(mat?.name, locale) || m.materialId, percent: m.percent, color: mat?.color ?? "#999", eco: !!mat?.eco };
    })
    .sort((a, b) => b.percent - a.percent);
  const ecoLabels = Object.fromEntries((["recycled", "organic", "lowWater", "handmade", "local"] as const).map((k) => [k, tp(`ecoTags.${k}`)]));
  const description = tx(product.description, locale);

  return (
    <div className="wrap max-w-3xl py-10 sm:py-14">
      <Reveal className="always-dark overflow-hidden bg-ink text-paper">
        <div className="flex items-center justify-between gap-4 px-6 py-4 sm:px-8">
          <span className="eyebrow text-sun">{t("kicker")}</span>
          <span className="font-mono text-xs text-paper/60" dir="ltr">{serial}</span>
        </div>
        <div className="grid sm:grid-cols-2">
          <div className="relative aspect-square bg-chalk">
            {product.image && <Image src={product.image} alt={tx(product.name, locale)} fill priority sizes="(min-width:640px) 384px, 100vw" className="object-cover" />}
          </div>
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div>
              {category && <p className="text-xs text-paper/50">{tx(category.name, locale)}</p>}
              <h1 className="display mt-2 text-3xl sm:text-4xl">{tx(product.name, locale)}</h1>
            </div>
            <div className="flex items-center gap-3 bg-sun px-4 py-3 text-sm font-semibold text-ink">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-sun">✓</span>
              {t("verified")}
            </div>
          </div>
        </div>
      </Reveal>

      {description && (
        <Reveal className="mt-4 border border-ink/10 p-6 sm:p-8">
          <p className="eyebrow text-mute">{t("meaning")}</p>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-ink/75">{description}</p>
        </Reveal>
      )}

      <Reveal className="mt-4 border border-ink/10 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow text-mute">{tp("materials")}</p>
          <span className="text-[11px] text-mute">{tp("illustrative")}</span>
        </div>
        <div className="mt-6"><MaterialsChart slices={slices} ecoLabel={tp("ecoShare")} /></div>
        <div className="mt-8"><EcoBadges tags={product.ecoTags} labels={ecoLabels} /></div>
      </Reveal>

      <Reveal className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="bg-chalk p-6 sm:p-8">
          <p className="eyebrow text-mute">{t("care")}</p>
          <p className="mt-3 text-sm leading-relaxed text-ink/75">{t("careText")}</p>
        </div>
        <Link href="/recycle" className="group bg-sun p-6 sm:p-8">
          <p className="eyebrow">{t("loop")}</p>
          <p className="mt-3 text-sm leading-relaxed">{t("loopText")}</p>
          <span className="mt-4 inline-block text-sm font-semibold"><span className="ulink">{t("loopCta")}</span> →</span>
        </Link>
      </Reveal>

      <div className="mt-10 text-center">
        <Link href={`/shop/${product.id}`} className="btn">{t("shop")} <span className="rtl:-scale-x-100">→</span></Link>
      </div>
    </div>
  );
}
