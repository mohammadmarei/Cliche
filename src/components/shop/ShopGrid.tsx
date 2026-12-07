"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ProductCard } from "./ProductCard";
import { EcoIcon } from "@/components/product/EcoIcons";
import { tx } from "@/lib/i18n-text";
import type { Category, EcoTag, Product } from "@/lib/types";

type Sort = "new" | "low" | "high";
const PAGE = 24;
const ECO: EcoTag[] = ["organic", "recycled", "lowWater", "handmade", "local"];
const COLS = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" } as const;

export function ShopGrid({ products, categories, initialCategory }: { products: Product[]; categories: Category[]; initialCategory?: string }) {
  const t = useTranslations("shop");
  const tp = useTranslations("product");
  const locale = useLocale();
  const [category, setCategory] = useState(initialCategory ?? "all");
  const [eco, setEco] = useState<EcoTag[]>([]);
  const [sort, setSort] = useState<Sort>("new");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [cols, setCols] = useState<2 | 3 | 4>(4);
  const [panel, setPanel] = useState(false);

  const counts = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, products.filter((p) => p.category === c.id).length])), [categories, products]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = products.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        eco.every((e) => p.ecoTags.includes(e)) &&
        (!q || Object.values(p.name).some((n) => n.toLowerCase().includes(q))),
    );
    if (sort === "low") out.sort((a, b) => a.price - b.price);
    if (sort === "high") out.sort((a, b) => b.price - a.price);
    return out;
  }, [products, category, eco, sort, query]);

  const pickCategory = (id: string) => { setCategory(id); setShown(PAGE); };
  const tab = (on: boolean) => `relative isolate flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${on ? "border-ink text-paper" : "border-ink/12 text-ink/70 hover:border-ink/40 hover:text-ink"}`;

  return (
    <div>
      {/* Category tabs: pill chips, the active one slides */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8">
        {[{ id: "all", label: t("all"), n: products.length }, ...categories.filter((c) => counts[c.id]).map((c) => ({ id: c.id, label: tx(c.name, locale), n: counts[c.id] }))].map((c) => {
          const on = category === c.id;
          return (
            <button key={c.id} type="button" onClick={() => pickCategory(c.id)} className={tab(on)}>
              {on && <motion.span layoutId="shop-tab" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <span className="font-medium">{c.label}</span>
              <span dir="ltr" className={`rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums ${on ? "bg-sun text-ink" : "bg-chalk text-mute"}`}>{c.n}</span>
            </button>
          );
        })}
      </div>
      {/* Toolbar */}
      <div className="sticky top-16 z-30 -mx-5 mt-4 flex items-center gap-4 border-y border-ink/10 bg-paper/90 px-5 py-3 backdrop-blur-xl sm:top-[72px] sm:-mx-8 sm:px-8">
        <label className="flex flex-1 items-center gap-2">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="w-full bg-transparent text-sm outline-none placeholder:text-mute" />
        </label>
        <span className="hidden text-xs text-mute sm:block">{t("results", { count: list.length })}</span>
        <button type="button" onClick={() => setPanel((p) => !p)} className="flex items-center gap-2 text-sm font-semibold" aria-expanded={panel}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
          {t("filters")}{eco.length ? ` (${eco.length})` : ""}
        </button>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-transparent text-sm font-semibold outline-none" aria-label={t("sort")}>
          <option value="new">{t("sortNew")}</option>
          <option value="low">{t("sortLow")}</option>
          <option value="high">{t("sortHigh")}</option>
        </select>
        <div className="hidden items-center gap-1 lg:flex" dir="ltr">
          {([2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setCols(n)} aria-label={`${n}`} className={`flex h-7 items-center gap-[2px] px-1 ${cols === n ? "opacity-100" : "opacity-30 hover:opacity-70"}`}>
              {Array.from({ length: n }).map((_, i) => <span key={i} className="h-3.5 w-1 bg-ink" />)}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {panel && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex flex-wrap gap-2 py-5">
              <span className="eyebrow me-3 self-center text-mute">{t("eco")}</span>
              {ECO.map((e) => {
                const on = eco.includes(e);
                return (
                  <button
                    key={e}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setEco((prev) => (on ? prev.filter((x) => x !== e) : [...prev, e]))}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${on ? "border-ink bg-ink text-paper" : "border-ink/20 hover:border-ink"}`}
                  >
                    <EcoIcon tag={e} className="h-4 w-4" />
                    {tp(`ecoTags.${e}`)}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {list.length === 0 ? (
        <div className="py-32 text-center">
          <p className="display text-4xl">{t("empty")}</p>
          <button type="button" onClick={() => { setCategory("all"); setEco([]); setQuery(""); }} className="btn mt-8">{t("clear")}</button>
        </div>
      ) : (
        <>
          <motion.div layout className={`mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${COLS[cols]}`}>
            <AnimatePresence mode="popLayout">
              {list.slice(0, shown).map((p, i) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: (i % PAGE) * 0.02 }}
                >
                  <ProductCard product={p} index={i} large={cols === 2} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
          {shown < list.length && (
            <div className="mt-20 flex flex-col items-center gap-4">
              <div className="h-px w-48 bg-ink/10"><div className="h-full bg-ink" style={{ width: `${(shown / list.length) * 100}%` }} /></div>
              <p className="text-xs text-mute">{shown} / {list.length}</p>
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn btn-ghost">{t("more")}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
