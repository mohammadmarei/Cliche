import { getTranslations, setRequestLocale } from "next-intl/server";
import { Faq } from "@/components/ui/Faq";
import { ExploreMore } from "@/components/ui/ExploreMore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { DropMap } from "@/components/recycle/DropMap";
import { PickupForm } from "@/components/recycle/PickupForm";
import { getProducts, getRecyclePoints } from "@/lib/data";
import Image from "next/image";
import { tx } from "@/lib/i18n-text";
import { MAX_PIECES_PER_PICKUP, pickupPoints, pointsWorth } from "@/lib/loyalty";

export async function generateMetadata({ params }: PageProps<"/[locale]/recycle">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "recycle" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function RecyclePage({ params }: PageProps<"/[locale]/recycle">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("recycle");
  const points = (await getRecyclePoints()).map((p) => ({ id: p.id, name: tx(p.name, locale), city: p.city, address: p.address, hours: p.hours, lat: p.lat, lng: p.lng }));
  const cities = [...new Set(points.map((p) => p.city))];

  // Example pieces from the real catalogue: two routes — recycled into new fibre, or passed on as-is.
  const products = (await getProducts()).filter((p) => p.image);
  const from = (cat: string, n: number) => products.filter((p) => p.category === cat)[n];
  const examples = [
    { p: from("hoodies", 4), route: "recycle" as const, items: 3 },
    { p: from("tshirts", 4), route: "pass" as const, items: 1 },
    { p: from("kuffiyeh", 0) ?? from("caps", 2), route: "recycle" as const, items: 2 },
    { p: from("kids", 1) ?? from("tshirts", 6), route: "pass" as const, items: 1 },
  ].filter((e) => e.p);

  const steps = [1, 2, 3, 4].map((n) => t(`how${n}`));
  const accept = ["accept1", "accept2", "accept3", "accept4"].map((k) => t(k));

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />

      {/* How it works: four steps on a line */}
      <section className="wrap">
        <ol className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <Reveal key={i} delay={i * 0.07} className="h-full">
              <li className={`relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-2xl p-6 ${i === 3 ? "bg-sun text-ink" : i === 0 ? "always-dark bg-ink text-paper" : "border border-ink/10 bg-chalk"}`}>
                <div className="flex items-center justify-between">
                  <span className="display text-5xl leading-none" dir="ltr">0{i + 1}</span>
                  <span className={`grid h-10 w-10 place-items-center rounded-full text-lg ${i === 3 ? "bg-ink text-sun" : "bg-sun text-ink"}`} aria-hidden>{["♲", "⇄", "✦", "₪"][i]}</span>
                </div>
                <p className="text-[15px] font-medium leading-relaxed">{s}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>


      {/* Examples from the catalogue */}
      <section className="wrap pt-20">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-mute">{t("examplesEyebrow")}</p>
            <h2 className="display h-section mt-2">{t("examplesTitle")}<span className="ms-1.5 inline-block h-[0.2em] w-[0.2em] rounded-full bg-sun ring-1 ring-ink/80" aria-hidden /></h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="always-dark inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-paper"><span className="text-sun">♻</span>{t("routeRecycle")}</span>
            <span className="inline-flex items-center gap-2 rounded-full bg-sun px-3 py-1.5 text-ink">⇄ {t("routePass")}</span>
          </div>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {examples.map(({ p, route, items }, i) => (
            <Reveal key={p!.id} delay={i * 0.07} className="h-full">
              <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10">
                <div className="relative aspect-[4/5] overflow-hidden bg-chalk">
                  <Image src={p!.image!} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" className={`object-cover transition duration-700 group-hover:scale-105 ${route === "recycle" ? "grayscale group-hover:grayscale-0" : ""}`} />
                  <span className={`absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${route === "recycle" ? "always-dark bg-ink text-paper" : "bg-sun text-ink"}`}>
                    {route === "recycle" ? <span className="text-sun">♻</span> : "⇄"} {route === "recycle" ? t("routeRecycle") : t("routePass")}
                  </span>
                  <span className="absolute bottom-3 end-3 rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-bold">+{pickupPoints(items)} ✦</span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="font-semibold leading-snug">{tx(p!.name, locale)}</h3>
                  <p className="mt-1.5 text-sm text-ink/60">{route === "recycle" ? t("routeRecycleText") : t("routePassText")}</p>
                  <p className="mt-auto pt-3 text-xs text-mute">{t("exampleItems", { count: items, points: pickupPoints(items) })}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Map */}
      <section className="wrap pt-20">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-mute">{t("mapEyebrow", { count: points.length })}</p>
            <h2 className="display h-section mt-2">{t("mapTitle")}<span className="ms-1.5 inline-block h-[0.2em] w-[0.2em] rounded-full bg-sun ring-1 ring-ink/80" aria-hidden /></h2>
          </div>
          <p className="max-w-sm text-ink/60">{t("mapText")}</p>
        </Reveal>
        <Reveal><DropMap points={points} /></Reveal>
      </section>

      {/* Pickup + what we take */}
      <section className="wrap grid gap-4 pt-20 lg:grid-cols-[1.5fr_1fr]">
        <Reveal><PickupForm cities={cities} /></Reveal>
        <Reveal delay={0.08} className="h-full">
          <div className="always-dark relative flex h-full flex-col overflow-hidden rounded-3xl bg-ink p-8 text-paper sm:p-10">
            <span className="pointer-events-none absolute -end-20 -top-20 h-64 w-64 rounded-full bg-sun/20 blur-3xl" aria-hidden />
            <p className="eyebrow text-sun">{t("acceptEyebrow")}</p>
            <h3 className="display mt-3 text-2xl">{t("acceptTitle")}</h3>
            <ul className="mt-6 grid gap-3">
              {accept.map((a) => (
                <li key={a} className="flex items-start gap-3 text-paper/80">
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sun text-[11px] font-bold text-ink">✓</span>
                  {a}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-10">
              <div className="grid grid-cols-3 divide-x divide-paper/10 overflow-hidden rounded-2xl border border-paper/10 text-center">
                {[
                  { v: String(MAX_PIECES_PER_PICKUP), l: t("mathItem") },
                  { v: String(pickupPoints(MAX_PIECES_PER_PICKUP)), l: t("mathPoints") },
                  { v: `₪${pointsWorth(pickupPoints(MAX_PIECES_PER_PICKUP))}`, l: t("mathOff") },
                ].map((m) => (
                  <div key={m.l} className="px-2 py-4">
                    <p className="display text-2xl text-sun" dir="ltr">{m.v}</p>
                    <p className="mt-1 text-[11px] text-paper/55">{m.l}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <Faq eyebrow={t("faqEyebrow")} title={t("faqTitle")} items={[1, 2, 3, 4, 5].map((n) => ({ q: t(`faq${n}q`), a: t(`faq${n}a`) }))} />
      <ExploreMore current="recycle" className="pb-20" />
    </>
  );
}
