"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Link } from "@/i18n/navigation";

const EASE = [0.16, 1, 0.3, 1] as const;

export type HeroShot = { id: string; image: string; label: string; category: string };

/** Split hero: copy on one side, an editorial photo grid (one tall + two stacked) on the other. */
export function Hero({ shots, stats }: { shots: HeroShot[]; stats: { value: string; label: string }[] }) {
  const t = useTranslations("home");

  const tile = (s: HeroShot, i: number, className: string, sizes: string) => (
    <motion.div
      key={s.id}
      className={`group relative overflow-hidden rounded-2xl bg-chalk ${className}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + i * 0.12, duration: 1, ease: EASE }}
    >
      <Link href={{ pathname: "/shop", query: { category: s.category } }} className="absolute inset-0">
        <Image src={s.image} alt={s.label} fill priority sizes={sizes} className="object-cover transition duration-[1.2s] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent opacity-80" />
        <span className="absolute bottom-3 start-3 flex items-center gap-2 rounded-full bg-white/95 py-1.5 pe-1.5 ps-3.5 text-xs font-medium shadow-sm backdrop-blur sm:bottom-4 sm:start-4">
          {s.label}
          <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[10px] text-paper transition group-hover:bg-sun group-hover:text-ink">
            <span className="rtl:-scale-x-100">→</span>
          </span>
        </span>
      </Link>
    </motion.div>
  );

  const [main, a, b] = shots;

  return (
    <section className="wrap grid items-center gap-10 pb-14 pt-8 lg:grid-cols-12 lg:gap-12 lg:pb-20 lg:pt-12">
      {/* Copy */}
      <div className="lg:col-span-5">
        <motion.p className="eyebrow flex items-center gap-3 text-mute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1, duration: 0.8 }}>
          <span className="h-px w-8 bg-ink/40" />
          {t("kicker")}
        </motion.p>
        <h1 className="display h-hero mt-6">
          <span className="block overflow-hidden pb-1">
            <motion.span className="block font-light text-ink/80" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 0.2, duration: 1, ease: EASE }}>
              {t("heroLine1")}
            </motion.span>
          </span>
          <span className="block overflow-hidden pb-1">
            <motion.span className="block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 0.3, duration: 1, ease: EASE }}>
              {t("heroLine2")}
            </motion.span>
          </span>
          <span className="block pb-3">
            <motion.span className="inline-block" initial={{ y: "40%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4, duration: 1, ease: EASE }}>
              {/* highlight as a background so it follows the text even if it wraps */}
              <motion.span
                className="hero-mark bg-no-repeat px-[0.06em] [box-decoration-break:clone] [-webkit-box-decoration-break:clone] ltr:bg-left rtl:bg-right"
                style={{ backgroundImage: "linear-gradient(transparent 58%, #ffe600 58%, #ffe600 92%, transparent 92%)" }}
                initial={{ backgroundSize: "0% 100%" }}
                animate={{ backgroundSize: "100% 100%" }}
                transition={{ delay: 1.05, duration: 0.8, ease: EASE }}
              >
                {t("heroMark")}
              </motion.span>
            </motion.span>
          </span>
        </h1>
        <motion.p className="mt-5 max-w-xl text-base leading-relaxed text-ink/65 sm:text-lg" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.9, ease: EASE }}>
          {t("heroText")}
        </motion.p>
        <motion.div className="mt-8 flex flex-wrap gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8, ease: EASE }}>
          <Link href="/shop" className="btn">{t("ctaShop")}</Link>
          <Link href="/design" className="btn btn-ghost">{t("ctaDesign")}</Link>
        </motion.div>
        <motion.dl
          className="mt-10 grid w-full grid-cols-3 divide-x divide-ink/10 overflow-hidden rounded-2xl border border-ink/10 bg-chalk/60"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.8, ease: EASE }}
        >
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col gap-1 px-4 py-4 sm:px-5">
              <dt className="order-2 text-xs text-mute">{s.label}</dt>
              <dd className="order-1 flex items-start gap-0.5 text-3xl font-semibold leading-none tracking-tight">
                <span dir="ltr">{s.value}</span>
                <span className="text-base font-bold text-sun [text-shadow:0_0_1px_#0b0b0b]">+</span>
              </dd>
            </div>
          ))}
        </motion.dl>
      </div>

      {/* Photo grid */}
      {main && (
        <div className="grid h-[440px] grid-cols-5 grid-rows-2 gap-3 sm:h-[540px] sm:gap-4 lg:col-span-7 lg:h-[620px]">
          {tile(main, 0, "col-span-3 row-span-2", "(min-width:1024px) 40vw, 60vw")}
          {a && tile(a, 1, "col-span-2", "(min-width:1024px) 26vw, 40vw")}
          {b && tile(b, 2, "col-span-2", "(min-width:1024px) 26vw, 40vw")}
        </div>
      )}
    </section>
  );
}
