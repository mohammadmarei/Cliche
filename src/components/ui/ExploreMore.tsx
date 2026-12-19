"use client";

import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Link } from "@/i18n/navigation";

export type ExploreKey = "shop" | "design" | "tryon" | "recycle" | "secondhand" | "play" | "account";

const ICONS: Record<ExploreKey, React.ReactNode> = {
  shop: <><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  design: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  tryon: <><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><circle cx="12" cy="9.5" r="2" /><path d="M8 16.5a4 4 0 0 1 8 0" /></>,
  recycle: <><path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L5.4 12.5" /><path d="m11 19 3-3-3-3" /><path d="M14 16h5.2a1.8 1.8 0 0 0 1.6-2.7l-1.4-2.4" /><path d="m9.6 7.6 1.6-2.7a1.8 1.8 0 0 1 3.1 0l2.6 4.5" /></>,
  secondhand: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  play: <><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="16" cy="12.5" r="1" /></>,
  account: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
};
const HREF: Record<ExploreKey, "/shop" | "/design" | "/tryon" | "/recycle" | "/secondhand" | "/play" | "/account"> = {
  shop: "/shop", design: "/design", tryon: "/tryon", recycle: "/recycle", secondhand: "/secondhand", play: "/play", account: "/account",
};
export const EXPLORE: ExploreKey[] = ["shop", "design", "tryon", "recycle", "secondhand", "play", "account"];

/** "Keep exploring" strip at the bottom of a page: the other sections of the site, one tap away. */
export function ExploreMore({ current, className = "" }: { current?: ExploreKey; className?: string }) {
  const t = useTranslations("explore");
  const items = EXPLORE.filter((k) => k !== current).slice(0, 4);
  return (
    <section className={`wrap pb-6 pt-16 ${className}`}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-mute">{t("eyebrow")}</p>
          <h2 className="display mt-1 text-2xl sm:text-3xl">{t("title")}<span className="text-sun [text-shadow:0_0_1px_#0b0b0b]">.</span></h2>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((k, i) => (
          <motion.div key={k} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6 }}>
            <Link
              href={HREF[k]}
              className={`group flex h-full flex-col justify-between gap-8 rounded-2xl p-5 transition duration-500 hover:-translate-y-1 ${i === 0 ? "always-dark bg-ink text-paper" : i === 1 ? "bg-sun text-ink" : "border border-ink/10 bg-chalk hover:border-ink/30"}`}
            >
              <span className="flex items-center justify-between">
                <span className={`grid h-11 w-11 place-items-center rounded-full ${i === 1 ? "bg-ink text-sun" : "bg-sun text-ink"}`}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[k]}</svg>
                </span>
                <span className="text-lg transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" aria-hidden>→</span>
              </span>
              <span>
                <span className="block font-semibold">{t(`${k}.title`)}</span>
                <span className="mt-1 block text-sm opacity-60">{t(`${k}.text`)}</span>
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
