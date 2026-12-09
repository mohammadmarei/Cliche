"use client";

// "Up close": one piece told in a pinned, scroll-driven story in five chapters. The stage stays in
// place while scrolling swaps the scene (crossfade + slow zoom), and the copy alternates sides.
import Image from "next/image";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { Link } from "@/i18n/navigation";

export type AnatomyMaterial = { label: string; percent: number; eco: boolean };
export type AnatomyProduct = { id: string; name: string; price: string };

const KINDS = ["xray", "views", "macro", "layers", "full", "split"] as const;
type Kind = (typeof KINDS)[number];
const N = KINDS.length;
// Scroll share of each chapter: the 360° tour gets more room (four views).
const WEIGHT: Record<Kind, number> = { xray: 1, views: 3, macro: 1, layers: 1, full: 1, split: 1 };
const TOTAL = KINDS.reduce((n, k) => n + WEIGHT[k], 0);
const BOUNDS = KINDS.map((k, i) => {
  const a = KINDS.slice(0, i).reduce((n, x) => n + WEIGHT[x], 0) / TOTAL;
  return [a, a + WEIGHT[k] / TOTAL] as const;
});
// copy side per chapter
const SIDE: Record<Kind, "center" | "start" | "end"> = { xray: "center", views: "end", macro: "start", layers: "end", full: "start", split: "end" };

// The piece alone from four sides plus close-ups, from the product sheet; see public/anatomy.
const IMG = {
  front: { src: "/anatomy/kufiya-front.webp", w: 755, h: 900 },
  back: { src: "/anatomy/kufiya-back.webp", w: 696, h: 900 },
  right: { src: "/anatomy/kufiya-right.webp", w: 354, h: 900 },
  left: { src: "/anatomy/kufiya-left.webp", w: 302, h: 900 },
  detailFront: { src: "/anatomy/kufiya-detail-front.webp", w: 728, h: 704 },
  detailBack: { src: "/anatomy/kufiya-detail-back.webp", w: 824, h: 700 },
  cuff: { src: "/anatomy/kufiya-cuff.webp", w: 564, h: 748 },
  pocket: { src: "/anatomy/kufiya-pocket.webp", w: 700, h: 712 },
} as const;
const TOUR = ["front", "back", "right", "left"] as const;
const DETAILS = [
  { key: "tassels", img: IMG.detailFront },
  { key: "cuff", img: IMG.cuff },
  { key: "pocket", img: IMG.pocket },
] as const;
// light studio backdrop so a black garment reads on the dark stage
const STUDIO = "radial-gradient(ellipse 70% 60% at 50% 42%, #f6f6f6 0%, #dedede 55%, #bdbdbd 100%)";

// Deterministic "dust" so server and client render the same particles.
const DUST = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  const k = (v: number) => Math.round(v * 100) / 100; // same string on server and client
  return { x: k(r(1) * 100), y: k(r(2) * 100), s: k(1 + r(3) * 3), d: k(4 + r(4) * 6), o: k(0.25 + r(5) * 0.6) };
});


/** Window of the scroll (0–1) that belongs to chapter i, with a short overlap for the crossfade. */
function useChapter(p: MotionValue<number>, i: number) {
  const [a, b] = BOUNDS[i];
  const f = 0.025;
  const opacity = useTransform(p, i === 0 ? [b - f, b + f] : i === N - 1 ? [a - f, a + f] : [a - f, a + f, b - f, b + f], i === 0 ? [1, 0] : i === N - 1 ? [0, 1] : [0, 1, 1, 0]);
  const local = useTransform(p, [a, b], [0, 1]);
  const scale = useTransform(p, [a - f, a + f, b + f], [1.08, 1, 0.97]);
  const textY = useTransform(p, [a - f, a + f * 1.5], [40, 0]);
  return { opacity, local, scale, textY };
}

export function Anatomy({ product }: { product: AnatomyProduct }) {
  const t = useTranslations("anatomy");
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section ref={ref} className="always-dark relative mt-20 bg-[#0a0a0a] text-white sm:mt-28" style={{ height: reduce ? "auto" : `${TOTAL * 105}vh` }} aria-label={t("title")}>
      <div className={`grain ${reduce ? "relative" : "sticky top-0 h-[100svh] overflow-hidden"}`}>
        {/* studio light */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_42%,rgba(255,255,255,0.09),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black to-transparent" />

        {/* everything on stage lives in a centred box, so wide or zoomed-out screens keep their margins */}
        <div className="relative mx-auto h-full w-full max-w-[1480px]">
        {/* top rail: label + progress */}
        <div className="absolute inset-x-0 top-0 z-30 flex items-center gap-4 px-5 pt-24 sm:px-10 sm:pt-28">
          <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-sun rtl:text-xs rtl:tracking-normal">{t("eyebrow")}</span>
          <span className="relative h-px flex-1 bg-white/15">
            <motion.span className="absolute inset-y-0 start-0 bg-sun" style={{ width: bar }} />
          </span>
        </div>

        {KINDS.map((k, i) => (
          <Chapter key={k} kind={k} i={i} p={scrollYProgress} product={product} />
        ))}

        </div>
        {/* side index */}
        <ol className="absolute end-4 top-1/2 z-30 hidden -translate-y-1/2 gap-3 lg:grid">
          {KINDS.map((k, i) => <Dot key={k} i={i} p={scrollYProgress} label={t(`${k}.kicker`)} />)}
        </ol>
      </div>
    </section>
  );
}

function Dot({ i, p, label }: { i: number; p: MotionValue<number>; label: string }) {
  const [a, b] = BOUNDS[i];
  const on = useTransform(p, (v): number => (v >= a - 0.001 && (v < b || i === N - 1) ? 1 : 0));
  const w = useTransform(on, [0, 1], [8, 28]);
  const o = useTransform(on, [0, 1], [0.35, 1]);
  return (
    <li className="flex items-center justify-end gap-2">
      <motion.span className="text-[10px] font-semibold uppercase tracking-widest rtl:text-xs rtl:tracking-normal" style={{ opacity: o }}>{label}</motion.span>
      <motion.span className="h-[2px] rounded-full bg-sun" style={{ width: w, opacity: o }} />
    </li>
  );
}

function Dust() {
  return (
    <div className="pointer-events-none absolute inset-0">
      {DUST.map((d, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-sun"
          style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, boxShadow: "0 0 8px 2px rgba(255,230,0,.55)" }}
          animate={{ y: [0, -24, 0], opacity: [d.o * 0.4, d.o, d.o * 0.4] }}
          transition={{ duration: d.d, repeat: Infinity, ease: "easeInOut", delay: (i % 7) * 0.4 }}
        />
      ))}
    </div>
  );
}

function Chapter({ kind, i, p, product }: { kind: Kind; i: number; p: MotionValue<number>; product: AnatomyProduct }) {
  const t = useTranslations("anatomy");
  const { opacity, local, scale, textY } = useChapter(p, i);
  const zoom = useTransform(local, [0, 1], [1, 1.12]);
  const settle = useTransform(local, [0, 1], [1.12, 1]);
  // 360° tour: which of the four views the scroll is on
  const [view, setView] = useState(0);
  useMotionValueEvent(local, "change", (v) => {
    if (kind !== "views") return;
    const k = Math.min(TOUR.length - 1, Math.max(0, Math.floor(v * TOUR.length)));
    setView((x) => (x === k ? x : k));
  });
  const side = SIDE[kind];

  const copy = (
    <motion.div style={{ y: textY }} className={`relative z-20 max-w-md ${side === "center" ? "mx-auto text-center" : ""}`}>
      <p className={`flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-sun rtl:tracking-normal rtl:text-xs ${side === "center" ? "justify-center" : ""}`}>
        <span className="h-px w-8 bg-sun/60" />{t(`${kind}.kicker`)}
      </p>
      <h2 className={`display mt-3 leading-[1] rtl:leading-[1.35] ${side === "center" ? "text-5xl sm:text-6xl lg:text-7xl" : "text-4xl sm:text-6xl"}`}>
        {t(`${kind}.title`)} <em className="title-accent text-sun ltr:text-[1.12em]">{t(`${kind}.em`)}</em>
      </h2>
      <p className="mt-4 text-sm leading-relaxed text-white/70 sm:text-base">{t(`${kind}.text`)}</p>
      {kind === "xray" && (
        <Link href={`/shop/${product.id}`} className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-xs font-semibold backdrop-blur transition hover:border-sun hover:text-sun">
          <span className="h-1.5 w-1.5 rounded-full bg-sun" /> {product.name}
        </Link>
      )}
      {kind === "views" && (
        <div className="mt-6">
          <AnimatePresence mode="wait">
            <motion.div key={view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}>
              <p className="display text-2xl text-sun">{t(`views.names.${TOUR[view]}`)}</p>
              <ul className="mt-3 grid gap-2.5">
                {[0, 1, 2].map((j) => (
                  <li key={j} className="flex gap-3 text-sm text-white/80">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sun" />
                    {t(`views.specs.${TOUR[view]}.${j}`)}
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>
      )}
      {kind === "macro" && (
        <ul className="mt-6 grid gap-3">
          {(t.raw("macro.mix") as AnatomyMaterial[]).map((m) => (
            <li key={m.label}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-semibold">{m.label}{m.eco && <span className="ms-2 rounded-full bg-sun px-1.5 py-px text-[9px] font-bold text-ink">ECO</span>}</span>
                <span className="font-mono" dir="ltr">{m.percent}%</span>
              </div>
              <span className="block h-[3px] bg-white/10"><span className="block h-full bg-sun" style={{ width: `${m.percent}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
      {kind === "split" && (
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={`/shop/${product.id}`} className="rounded-full bg-sun px-6 py-3 text-sm font-semibold text-ink transition hover:bg-white">{t("ctaProduct", { price: product.price })}</Link>
          <Link href="/recycle" className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold transition hover:border-sun hover:text-sun">{t("ctaRecycle")}</Link>
        </div>
      )}
    </motion.div>
  );

  return (
    <motion.div className="absolute inset-0" style={{ opacity }} aria-hidden={false}>
      {/* ---------- visuals ---------- */}
      <motion.div className="absolute inset-0" style={{ scale }}>
        {kind === "xray" && (
          <>
            <Dust />
            <div className="absolute left-1/2 top-[47%] h-[70%] -translate-x-1/2 -translate-y-1/2" style={{ aspectRatio: `${IMG.front.w}/${IMG.front.h}` }}>
              {/* spotlight behind the piece */}
              <span className="absolute left-1/2 top-[45%] aspect-square w-[190%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.5)_0%,rgba(255,255,255,0.14)_35%,transparent_68%)]" />
              <div className="relative h-full w-full [filter:drop-shadow(0_0_1px_rgba(255,255,255,0.6))_drop-shadow(0_30px_40px_rgba(0,0,0,0.6))]">
                <Image src={IMG.front.src} alt={product.name} fill priority sizes="(min-width:1024px) 30vw, 70vw" className="object-contain" />
              </div>
              {/* callouts */}
              {([
                ["hood", 62, 5, "end"],
                ["sleeve", 14, 17, "start"],
                ["body", 56, 32, "end"],
                ["pocket", 30, 64, "start"],
              ] as const).map(([key, x, y, dir]) => (
                <span key={key} className="absolute hidden items-center gap-2 sm:flex" style={{ left: `${x}%`, top: `${y}%`, flexDirection: dir === "start" ? "row-reverse" : "row", transform: dir === "start" ? "translate(-100%,-50%)" : "translateY(-50%)" }} dir="ltr">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-sun shadow-[0_0_10px_2px_rgba(255,230,0,.7)]" />
                  <span className="h-px w-16 bg-sun/60" />
                  <span className="whitespace-nowrap rounded-full border border-white/20 bg-black/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur [&:lang(ar)]:text-xs">{t(`parts.${key}`)}</span>
                </span>
              ))}
            </div>
            {/* reflective floor */}
            <span className="absolute left-1/2 top-[81%] h-8 w-[26%] -translate-x-1/2 rounded-[50%] bg-black/70 blur-xl" />
            <div className="absolute inset-x-0 top-[82%] h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          </>
        )}

        {kind === "views" && (
          <div className="absolute inset-x-4 bottom-[44%] top-[15%] flex flex-col items-center lg:inset-x-auto lg:bottom-[7%] lg:top-[17%] lg:start-[5%] lg:w-[50%]">
            {/* studio turntable */}
            <div className="relative w-full flex-1 overflow-hidden rounded-[2rem] [perspective:1400px]" style={{ background: STUDIO }}>
              <span className="absolute bottom-[6%] left-1/2 h-6 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/30 blur-xl" />
              <AnimatePresence mode="wait">
                <motion.div
                  key={view}
                  className="absolute inset-[6%]"
                  initial={{ opacity: 0, rotateY: -35, x: -30 }}
                  animate={{ opacity: 1, rotateY: 0, x: 0 }}
                  exit={{ opacity: 0, rotateY: 35, x: 30 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Image src={IMG[TOUR[view]].src} alt={t(`views.names.${TOUR[view]}`)} fill sizes="(min-width:1024px) 40vw, 90vw" className="object-contain [filter:drop-shadow(0_18px_22px_rgba(0,0,0,0.35))]" />
                </motion.div>
              </AnimatePresence>
              <span className="absolute start-4 top-4 rounded-full bg-ink px-3 py-1 font-mono text-[10px] text-paper" dir="ltr">{view + 1} / {TOUR.length}</span>
            </div>
            {/* the views */}
            <div className="mt-3 flex gap-2">
              {TOUR.map((v, j) => (
                <span key={v} className={`grid w-20 place-items-center rounded-xl border p-1 transition ${j === view ? "border-sun" : "border-white/10 opacity-50"}`}>
                  <span className="relative block h-16 w-full overflow-hidden rounded-lg" style={{ background: STUDIO }}>
                    <Image src={IMG[v].src} alt="" fill sizes="80px" className="object-contain p-1" />
                  </span>
                  <span className={`mt-1 text-[10px] font-semibold ${j === view ? "text-sun" : ""}`}>{t(`views.names.${v}`)}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {kind === "macro" && (
          <div className="absolute inset-y-0 end-0 w-full overflow-hidden lg:w-[56%] lg:rounded-s-[2rem]">
            <motion.div className="absolute inset-0" style={{ scale: zoom }}>
              <Image src={IMG.detailBack.src} alt="" fill sizes="60vw" className="object-cover object-[50%_45%]" />
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/30 to-transparent lg:bg-gradient-to-r lg:from-[#0a0a0a] lg:via-transparent rtl:lg:bg-gradient-to-l" />
            <span className="absolute left-[52%] top-[44%] hidden h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sun/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)] lg:block" />
          </div>
        )}

        {kind === "layers" && (
          <div className="absolute inset-x-5 top-[17%] grid grid-cols-3 items-center gap-3 lg:inset-x-auto lg:top-1/2 lg:start-[5%] lg:w-[54%] lg:-translate-y-1/2 lg:gap-4">
            {DETAILS.map((d, j) => (
              <figure key={d.key} className={`relative aspect-[3/4] overflow-hidden rounded-[1.4rem] bg-white ${j === 1 ? "lg:translate-y-10" : ""}`}>
                <motion.div className="absolute inset-0" style={{ scale: zoom }}>
                  <Image src={d.img.src} alt={t(`layers.tiles.${d.key}`)} fill sizes="20vw" className="object-cover" />
                </motion.div>
                <figcaption className="absolute inset-x-2 bottom-2 rounded-full bg-black/75 px-3 py-1.5 text-center text-[11px] font-semibold text-white backdrop-blur">
                  {t(`layers.tiles.${d.key}`)}
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        {kind === "full" && (
          <div className="absolute bottom-[8%] top-[19%] end-[8%] aspect-[4/5] max-w-[84%]">
            <span className="absolute inset-0 translate-x-4 translate-y-4 rounded-[2rem] border border-sun/50" />
            <div className="relative h-full w-full overflow-hidden rounded-[2rem]" style={{ background: STUDIO }}>
              <span className="absolute bottom-[5%] left-1/2 h-6 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/30 blur-xl" />
              <motion.div className="absolute inset-[7%]" style={{ scale: settle }}>
                <Image src={IMG.back.src} alt="" fill sizes="45vw" className="object-contain [filter:drop-shadow(0_18px_22px_rgba(0,0,0,0.35))]" />
              </motion.div>
            </div>
            <span className="absolute -bottom-4 start-6 rounded-full bg-sun px-4 py-2 text-xs font-bold text-ink">{t("full.tag")}</span>
          </div>
        )}

        {kind === "split" && (
          <div className="absolute bottom-[8%] top-[19%] start-[8%] aspect-[4/5] max-w-[84%]">
            <span className="absolute inset-0 -translate-x-4 translate-y-4 rounded-[2rem] border border-sun/50" />
            <div className="relative h-full w-full overflow-hidden rounded-[2rem]" style={{ background: STUDIO }}>
              <span className="absolute bottom-[5%] left-1/2 h-6 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/30 blur-xl" />
              <motion.div className="absolute inset-[7%]" style={{ scale: settle }}>
                <Image src={IMG.front.src} alt="" fill sizes="45vw" className="object-contain [filter:drop-shadow(0_18px_22px_rgba(0,0,0,0.35))]" />
              </motion.div>
              <span className="absolute bottom-4 start-4 rounded-full bg-ink px-4 py-2 text-sm font-bold text-sun">{product.price}</span>
            </div>
          </div>
        )}
      </motion.div>


      {/* ---------- copy ---------- */}
      <div className={`absolute inset-0 z-20 flex px-6 pb-14 sm:px-12 ${side === "center" ? "items-end justify-center pb-[6vh]" : "items-end lg:items-center"} ${side === "end" ? "lg:justify-end lg:pe-48" : ""}`}>
        <div className={side === "center" ? "relative before:absolute before:-inset-x-24 before:-inset-y-10 before:-z-10 before:bg-[radial-gradient(closest-side,rgba(0,0,0,.75),transparent)]" : "rounded-3xl bg-black/80 p-5 backdrop-blur-md lg:bg-transparent lg:p-0 lg:backdrop-blur-0"}>{copy}</div>
      </div>
    </motion.div>
  );
}
