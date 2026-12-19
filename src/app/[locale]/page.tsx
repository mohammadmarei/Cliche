import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Hero } from "@/components/home/Hero";
import { Marquee } from "@/components/home/Marquee";
import { ProductCard } from "@/components/shop/ProductCard";
import { Reveal } from "@/components/ui/Reveal";
import { getCategories, getProducts } from "@/lib/data";
import { Anatomy } from "@/components/home/Anatomy";
import { formatPrice, tx } from "@/lib/i18n-text";
import { routing } from "@/i18n/routing";
import { cutout, TRY_PIECES } from "@/lib/tryon";

function SectionHead({ n, title, sub, href, cta }: { n: string; title: string; sub?: string; href?: string; cta?: string }) {
  return (
    <Reveal className="mb-8 grid gap-5 border-b border-ink/10 pb-6 sm:mb-10 md:grid-cols-[1fr_auto] md:items-end">
      <div>
        <p className="flex items-center gap-3 text-xs font-semibold text-mute">
          <span dir="ltr" className="rounded-full border border-ink/15 px-2.5 py-0.5 tabular-nums">{n}</span>
          <span className="h-px w-10 bg-ink/20" />
        </p>
        <h2 className="display h-section mt-4">
          {title}
          <span aria-hidden className="ms-1.5 inline-block h-[0.2em] w-[0.2em] rounded-full bg-sun ring-1 ring-ink/80" />
        </h2>
        {sub && <p className="mt-3 max-w-lg text-ink/55">{sub}</p>}
      </div>
      {href && cta && (
        <Link href={href} className="group inline-flex items-center gap-3 justify-self-start rounded-full border border-ink/15 py-1.5 pe-1.5 ps-5 text-sm font-semibold transition hover:border-ink md:justify-self-end">
          {cta}
          <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-paper transition group-hover:bg-sun group-hover:text-ink">
            <span className="rtl:-scale-x-100">→</span>
          </span>
        </Link>
      )}
    </Reveal>
  );
}
const RecycleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L5.4 12.5" /><path d="m11 19 3-3-3-3" /><path d="M14 16h5.2a1.8 1.8 0 0 0 1.6-2.7l-1.4-2.4" />
    <path d="m9.6 7.6 1.6-2.7a1.8 1.8 0 0 1 3.1 0l2.6 4.5" /><path d="m13.4 9.3 3.5.9.9-3.5" /><path d="m3.6 11.6 1.8 1 1-1.8" />
  </svg>
);
const GiftIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
    <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </svg>
);

const APPAREL =["hoodies", "tshirts", "caps", "kids", "bags", "kuffiyeh"];

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tg = await getTranslations("game");
  const tt = await getTranslations("tryon");
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const withPhoto = products.filter((p) => p.image);
  const pick = (cat: string, skip = 0) => withPhoto.filter((p) => p.category === cat)[skip];
  const hero = [pick("hoodies"), pick("tshirts"), pick("caps")].filter(Boolean) as typeof products;
  const catName = (id: string) => tx(categories.find((c) => c.id === id)?.name, locale);
  const heroShots = hero.map((p) => ({ id: p.id, image: p.image!, category: p.category, label: catName(p.category) }));
  const heroStats = [
    { value: String(products.length), label: t("stat1") },
    { value: String(categories.filter((c) => products.some((p) => p.category === c.id)).length), label: t("stat2") },
    { value: String(routing.locales.length), label: t("stat3") },
  ];
  const used = new Set(hero.map((p) => p.id));
  const featured = withPhoto.filter((p) => APPAREL.includes(p.category) && !used.has(p.id)).slice(0, 8);
  featured.forEach((p) => used.add(p.id));
  const sale = withPhoto.filter((p) => p.compareAt && !used.has(p.id)).slice(0, 4);
  const gifts = withPhoto.filter((p) => !APPAREL.includes(p.category) && !used.has(p.id)).slice(0, 4);
  const tiles = categories
    .map((c) => ({ ...c, cover: pick(c.id)?.image, count: products.filter((p) => p.category === c.id).length }))
    .filter((c) => c.count && c.cover)
    .slice(0, 8);
  const designShots = [pick("tshirts", 1), pick("hoodies", 1), pick("tshirts", 2)].filter(Boolean) as typeof products;
  const storyShot = pick("kuffiyeh") ?? pick("hoodies", 2);
  const storySecond = pick("hoodies", 3) ?? pick("tshirts", 3);
  // "Anatomy of a hoodie": one piece told through its own five photos.
  // (its cut-out images live in public/anatomy, so the section only shows when that product exists)
  const anatomyPiece = withPhoto.find((p) => p.id === "71344a775cdd178d77990a0b7d47baaa");
  const strip =withPhoto.filter((p) => (p.images?.length ?? 0) > 1).slice(0, 12);

  return (
    <>
      <Hero shots={heroShots} stats={heroStats} />
      <Marquee text={t("marquee")} tone="ink" />

      {/* Categories */}
      <section className="wrap pt-20 sm:pt-24">
        <SectionHead n="01" title={t("categoriesTitle")} sub={t("categoriesSub")} href="/shop" cta={t("viewAll")} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {tiles.map((c, i) => (
            <Reveal key={c.id} delay={(i % 4) * 0.06}>
              <Link href={{ pathname: "/shop", query: { category: c.id } }} className="card group relative aspect-[4/5]">
                <Image src={c.cover!} alt="" fill loading={i < 4 ? "eager" : "lazy"} sizes="(min-width:768px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-paper">
                  <div>
                    <span className="block text-lg font-semibold leading-tight">{tx(c.name, locale)}</span>
                    <span className="text-xs text-paper/70">{t("pieces", { count: c.count })}</span>
                  </div>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-ink transition group-hover:bg-sun">
                    <span className="text-sm rtl:-scale-x-100">→</span>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Featured apparel */}
      <section className="wrap pt-20 sm:pt-24">
        <SectionHead n="02" title={t("featured")} sub={t("featuredSub")} href="/shop" cta={t("viewAll")} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {featured.map((p, i) => (
            <Reveal key={p.id} delay={(i % 4) * 0.06}>
              <ProductCard product={p} index={i} />
            </Reveal>
          ))}
        </div>
      </section>

      {anatomyPiece && <Anatomy product={{ id: anatomyPiece.id, name: tx(anatomyPiece.name, locale), price: formatPrice(anatomyPiece.price, locale) }} />}

      {/* Design your own */}
      <section className="wrap pt-20 sm:pt-24">
        <div className="always-dark grid overflow-hidden rounded-3xl bg-ink text-paper lg:grid-cols-2">
          <Reveal className="flex flex-col justify-center p-8 sm:p-12 lg:p-16">
            <p className="eyebrow text-sun">Custom studio</p>
            <h2 className="display h-section mt-4">{t("designTitle")}</h2>
            <p className="mt-5 max-w-md leading-relaxed text-paper/70">{t("designText")}</p>
            <div className="mt-8">
              <Link href="/design" className="btn btn-sun">{t("designCta")} <span className="rtl:-scale-x-100">→</span></Link>
            </div>
          </Reveal>
          <div className="grid grid-cols-3 gap-1 p-1">
            {designShots.map((p) => (
              <div key={p.id} className="relative aspect-[3/4] overflow-hidden bg-chalk lg:aspect-auto lg:h-full">
                <Image src={p.image!} alt="" fill sizes="(min-width:1024px) 17vw, 33vw" className="object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Try-on filter */}
      <section className="wrap pt-4">
        <Reveal className="grid items-center gap-8 overflow-hidden rounded-3xl bg-sun p-8 text-ink sm:p-12 lg:grid-cols-2 lg:px-16">
          <div>
            <p className="eyebrow text-ink/60">{tt("eyebrow")}</p>
            <h2 className="display h-section mt-4">{tt("title")}</h2>
            <p className="mt-5 max-w-md leading-relaxed text-ink/75">{tt("subtitle")}</p>
            <Link href="/tryon" className="btn mt-8">{tt("cta")} <span className="rtl:-scale-x-100">→</span></Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[TRY_PIECES[0], TRY_PIECES[2], TRY_PIECES[4]].map((p) => (
              <Link key={p.id} href={{ pathname: "/tryon", query: { piece: p.id } }} aria-label={tx(products.find((x) => x.id === p.id)?.name, locale) || tt("cta")} className="group grid aspect-[3/4] place-items-center rounded-2xl bg-white p-3">
                <Image src={cutout(p.id)} alt="" width={240} height={300} className="h-full max-h-56 w-full object-contain transition duration-500 group-hover:scale-105" />
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Gifts & accessories */}
      {gifts.length > 0 && (
        <section className="wrap pt-20 sm:pt-24">
          <SectionHead n="03" title={t("giftsTitle")} sub={t("giftsSub")} href="/shop" cta={t("viewAll")} />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {gifts.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}>
                <ProductCard product={p} index={i} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Sale */}
      {sale.length > 0 && (
        <section className="wrap pt-20 sm:pt-24">
          <SectionHead n="04" title={t("saleTitle")} sub={t("saleSub")} />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {sale.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}>
                <ProductCard product={p} index={i} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* About: dark editorial block — stacked photos, spinning seal, big pillars */}
      <section className="wrap pt-20 sm:pt-24">
        <SectionHead n="05" title={t("storyTitle")} sub={t("kicker")} href="/shop" cta={t("ctaShop")} />
        <div className="always-dark relative isolate overflow-hidden rounded-3xl bg-ink text-paper">
          {/* giant watermark */}
          <span aria-hidden dir="ltr" className="display pointer-events-none absolute -bottom-6 start-1/2 -z-10 -translate-x-1/2 select-none whitespace-nowrap text-[18vw] leading-none text-paper/[0.04] rtl:translate-x-1/2 lg:text-[13rem]">
            RAMALLAH
          </span>
          <div className="pointer-events-none absolute -top-32 end-0 -z-10 h-80 w-80 rounded-full bg-sun/20 blur-3xl" aria-hidden />

          <div className="grid gap-12 p-6 sm:p-10 lg:grid-cols-12 lg:gap-14 lg:p-14">
            {/* Photos */}
            {storyShot && (
              <Reveal className="relative lg:col-span-5">
                <div className="relative mx-auto max-w-md pb-10 pe-10 lg:max-w-none">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-paper/5">
                    <Image src={storyShot.image!} alt="" fill sizes="(min-width:1024px) 34vw, 90vw" className="object-cover" />
                  </div>
                  {storySecond && (
                    <div className="absolute bottom-0 end-0 aspect-square w-[42%] -rotate-3 overflow-hidden rounded-2xl border-4 border-ink bg-paper/5 shadow-2xl">
                      <Image src={storySecond.image!} alt="" fill sizes="200px" className="object-cover" />
                    </div>
                  )}
                  {/* rotating seal */}
                  <div className="absolute -top-6 -start-4 h-28 w-28 sm:h-32 sm:w-32" aria-hidden>
                    <svg viewBox="0 0 120 120" className="h-full w-full animate-spin-slow">
                      <defs><path id="seal-ring" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" /></defs>
                      <circle cx="60" cy="60" r="58" fill="#ffe600" />
                      <text fontSize="9.6" fontWeight="700" letterSpacing="1.2" fill="#0b0b0b" fontFamily="Arial, sans-serif">
                        <textPath href="#seal-ring">CLICHÉ · MADE IN PALESTINE · WORN EVERYWHERE ·</textPath>
                      </text>
                    </svg>
                    <span className="absolute inset-0 grid place-items-center text-2xl text-ink">✦</span>
                  </div>
                </div>
              </Reveal>
            )}

            {/* Story */}
            <div className="flex flex-col justify-center lg:col-span-7">
              <Reveal>
                <p className="eyebrow flex items-center gap-3 text-sun">
                  <span className="h-px w-8 bg-sun" />
                  {t("storyEyebrow")}
                </p>
                <p className="display mt-5 max-w-2xl text-2xl leading-snug sm:text-[1.9rem]">
                  <span className="text-sun">“</span>{t("storyText")}<span className="text-sun">”</span>
                </p>
              </Reveal>

              <ol className="mt-10 grid gap-3 sm:grid-cols-3">
                {[1, 2, 3].map((n, i) => (
                  <Reveal key={n} delay={i * 0.08} className="h-full">
                    <li className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-paper/10 bg-paper/[0.03] p-5 transition duration-500 hover:-translate-y-1 hover:border-sun/60">
                      <span className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-sun transition duration-500 group-hover:scale-x-100 rtl:origin-right" aria-hidden />
                      <span className="display text-4xl text-sun" dir="ltr">0{n}</span>
                      <h3 className="mt-4 text-lg font-semibold">{t(`pillar${n}Title`)}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-paper/60">{t(`pillar${n}Text`)}</p>
                    </li>
                  </Reveal>
                ))}
              </ol>

              <Reveal delay={0.2}>
                <div className="mt-8">
                  <Link href="/shop" className="btn btn-sun">{t("ctaShop")} <span className="rtl:-scale-x-100">→</span></Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Recycle + pass it on */}
      <section className="wrap pt-20 sm:pt-28">
        <SectionHead n="06" title={t("loopTitle")} sub={t("loopSub")} />
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { href: "/recycle", tag: t("recycleTag"), title: t("recycleTitle"), text: t("recycleText"), icon: <RecycleIcon />, dark: true },
            { href: "/secondhand", tag: t("secondTag"), title: t("secondTitle"), text: t("secondText"), icon: <GiftIcon />, dark: false },
          ].map((c, i) => (
            <Reveal key={c.href} delay={i * 0.08} className="h-full">
              <Link
                href={c.href}
                className={`group relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl p-8 transition duration-500 hover:-translate-y-1 sm:p-10 ${c.dark ? "always-dark bg-ink text-paper" : "bg-sun text-ink"}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-full ${c.dark ? "bg-sun text-ink" : "bg-ink text-sun"}`}>{c.icon}</span>
                  <span className={`eyebrow ${c.dark ? "text-paper/50" : "text-ink/50"}`} dir="ltr">0{i + 1}</span>
                </div>
                <div className="mt-12">
                  <p className={`eyebrow ${c.dark ? "text-sun" : "text-ink/60"}`}>{c.tag}</p>
                  <h3 className="display mt-2 text-2xl sm:text-3xl">{c.title}</h3>
                  <p className={`mt-3 max-w-md leading-relaxed ${c.dark ? "text-paper/70" : "text-ink/70"}`}>{c.text}</p>
                  <span className="mt-6 inline-flex items-center gap-3 text-sm font-semibold">
                    {t("learnMore")}
                    <span className={`grid h-9 w-9 place-items-center rounded-full transition group-hover:scale-110 ${c.dark ? "bg-paper text-ink group-hover:bg-sun" : "bg-ink text-paper"}`}>
                      <span className="rtl:-scale-x-100">→</span>
                    </span>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>

      </section>

      {/* Games */}
      <section className="wrap pt-20 sm:pt-24">
        <SectionHead n="07" title={tg("title")} sub={tg("subtitle")} href="/play" cta={tg("start")} />
        <div className="grid gap-3 sm:grid-cols-3">
          {(["sort", "catch", "memory"] as const).map((g, i) => (
            <Reveal key={g} delay={i * 0.08} className="h-full">
              <Link
                href={{ pathname: "/play", query: { game: g } }}
                className={`group relative flex h-full min-h-[190px] flex-col justify-between overflow-hidden rounded-2xl p-6 transition duration-500 hover:-translate-y-1 ${i === 1 ? "bg-sun text-ink" : i === 0 ? "always-dark bg-ink text-paper" : "border border-ink/10 bg-chalk"}`}
              >
                <span aria-hidden className="pointer-events-none absolute -bottom-6 -end-2 text-[8rem] leading-none opacity-[0.08] transition duration-700 group-hover:-rotate-12 group-hover:scale-110">{["♻", "🛍", "◰"][i]}</span>
                <div className="flex items-center justify-between">
                  <span className={`grid h-11 w-11 place-items-center rounded-full text-lg ${i === 1 ? "bg-ink text-sun" : "bg-sun text-ink"}`} aria-hidden>{["♻", "🛍", "◰"][i]}</span>
                  <span className="eyebrow opacity-50" dir="ltr">0{i + 1}</span>
                </div>
                <div className="mt-8">
                  <h3 className="display text-2xl">{tg(`${g}Title`)}</h3>
                  <p className="mt-1 text-sm opacity-65">{tg(`${g}Sub`)}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold">
                    {tg("start")} <span className="transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1">→</span>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Instagram */}
      <section className="pt-20 sm:pt-24">
        <div className="wrap">
          <SectionHead n="08" title={t("instaTitle")} sub={t("instaText")} href="https://www.instagram.com/cliche_ps/" cta="@cliche_ps" />
        </div>
        <div className="overflow-hidden" dir="ltr">
          <div className="flex w-max gap-3 animate-marquee hover:[animation-play-state:paused]">
            {[...strip, ...strip].map((p, i) => (
              <Link key={`${p.id}-${i}`} href={`/shop/${p.id}`} className="group relative h-56 w-56 shrink-0 overflow-hidden bg-chalk">
                <Image src={p.images![1]} alt={tx(p.name, locale)} fill sizes="224px" className="object-cover transition duration-700 group-hover:scale-105" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
