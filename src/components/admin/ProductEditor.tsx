"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatPrice, tx } from "@/lib/i18n-text";
import { readPhoto } from "@/lib/community";
import type { Category, EcoTag, Material, Product } from "@/lib/types";
import { inputClass } from "@/components/ui/Field";

const LANGS = ["ar", "en", "es", "fr", "ru", "zh"] as const;
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "One size"];
const ECO: EcoTag[] = ["handmade", "local", "organic", "recycled", "lowWater"];
const EASE = [0.16, 1, 0.3, 1] as const;

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "product";

type Draft = {
  name: Record<string, string>;
  description: Record<string, string>;
  category: string;
  price: number;
  compareAt: number | null;
  stock: number;
  sizes: string[];
  ecoTags: EcoTag[];
  materials: string[];
  images: string[];
  featured: boolean;
};

const fromProduct = (p: Product | null, cat: string): Draft => ({
  name: { ar: "", en: "", es: "", ...(p?.name ?? {}) },
  description: { ar: "", en: "", es: "", ...(p?.description ?? {}) },
  category: p?.category ?? cat,
  price: p?.price ?? 100,
  compareAt: p?.compareAt ?? null,
  stock: p?.stock ?? 10,
  sizes: p?.sizes ?? ["S", "M", "L", "XL"],
  ecoTags: p?.ecoTags ?? ["handmade", "local"],
  materials: p?.materials.map((m) => m.materialId) ?? ["cotton"],
  images: p?.images?.length ? p.images : p?.image ? [p.image] : [],
  featured: p?.featured ?? false,
});

/** Side drawer to add a new product or edit / delete an existing one. Writes straight to Firestore. */
export function ProductEditor({
  open, product, categories, materials, onClose, onSaved, onDeleted,
}: {
  open: boolean;
  product: Product | null;
  categories: Category[];
  materials: Material[];
  onClose: () => void;
  onSaved: (p: Product) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useTranslations("admin");
  const te = useTranslations("product");
  const locale = useLocale();
  const [d, setD] = useState<Draft>(() => fromProduct(product, categories[0]?.id ?? "hoodies"));
  const [lang, setLang] = useState<(typeof LANGS)[number]>("ar");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  // reset the form each time the drawer opens
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on open
    setD(fromProduct(product, categories[0]?.id ?? "hoodies"));
    setLang("ar"); setErr(null); setConfirmDel(false); setUrl("");
  }, [open, product, categories]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const out: string[] = [];
    for (const f of Array.from(files).slice(0, 4)) out.push(await readPhoto(f, 1000, 0.8));
    set("images", [...d.images, ...out].slice(0, 6));
  }

  async function save() {
    if (!d.name.ar.trim() && !d.name.en.trim()) return setErr(t("errName"));
    if (!d.images.length) return setErr(t("errPhoto"));
    setBusy(true);
    setErr(null);
    const id = product?.id ?? `${slugify(d.name.en || d.name.ar)}-${Date.now().toString(36).slice(-4)}`;
    const fill = (m: Record<string, string>) => ({ ar: m.ar || m.en, en: m.en || m.ar, es: m.es || m.en || m.ar });
    const share = Math.floor(100 / Math.max(1, d.materials.length));
    const data: Omit<Product, "id"> = {
      category: d.category,
      price: Number(d.price) || 0,
      compareAt: d.compareAt ? Number(d.compareAt) : null,
      color: product?.color ?? "#111111",
      threads: product?.threads ?? ["#ffe600", "#111111", "#ffffff"],
      image: d.images[0],
      images: d.images,
      sizes: d.sizes.length ? d.sizes : ["One size"],
      ecoTags: d.ecoTags,
      featured: d.featured,
      stock: Number(d.stock) || 0,
      name: fill(d.name),
      description: fill(d.description),
      story: product?.story ?? fill(d.description),
      artisanId: product?.artisanId,
      patternId: product?.patternId,
      materials: d.materials.map((m, i) => ({ materialId: m, percent: i === 0 ? 100 - share * (d.materials.length - 1) : share })),
      createdAt: product?.createdAt ?? Date.now(),
    };
    // Firestore rejects undefined fields
    const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
    try {
      await setDoc(doc(db, "products", id), clean);
      onSaved({ ...(clean as Omit<Product, "id">), id });
    } catch (e) {
      setErr(String((e as Error).message ?? e).includes("exceeds") ? t("errSize") : t("errSave"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!product) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, "products", product.id));
      onDeleted(product.id);
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean) => `rounded-full border px-3.5 py-2 text-sm transition ${on ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink/40"}`;
  const label = "mb-2 block text-sm font-semibold";

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            className="flex h-full w-full max-w-3xl flex-col bg-paper"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.5, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
          >
            {/* Head */}
            <div className="flex items-center justify-between gap-4 border-b border-ink/10 px-6 py-4">
              <div>
                <p className="eyebrow text-mute">{t("nav.products")}</p>
                <h2 className="display text-2xl">{product ? t("editProduct") : t("addProduct")}</h2>
              </div>
              <button type="button" onClick={onClose} aria-label="×" className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-chalk">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>

            <div className="grid flex-1 gap-8 overflow-y-auto px-6 py-6 md:grid-cols-[1fr_220px]">
              <div className="grid content-start gap-7">
                {/* Photos */}
                <section>
                  <span className={label}>{t("photos")} <span className="font-normal text-mute">· {t("photosHint")}</span></span>
                  <div className="grid grid-cols-4 gap-2">
                    {d.images.map((src, i) => (
                      <div key={i} className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-chalk">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="h-full w-full object-cover" />
                        {i === 0 && <span className="absolute start-1.5 top-1.5 rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold text-ink">{t("main")}</span>}
                        <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-0 transition group-hover:opacity-100">
                          {i > 0 ? (
                            <button type="button" onClick={() => set("images", [src, ...d.images.filter((_, j) => j !== i)])} className="rounded-full bg-paper px-2 py-1 text-[10px] font-semibold">{t("makeMain")}</button>
                          ) : <span />}
                          <button type="button" onClick={() => set("images", d.images.filter((_, j) => j !== i))} className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper" aria-label={t("remove")}>×</button>
                        </div>
                      </div>
                    ))}
                    {d.images.length < 6 && (
                      <label className="grid aspect-[4/5] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-ink/15 text-center text-xs text-ink/55 transition hover:border-ink/40">
                        <span><span className="mx-auto mb-1 grid h-9 w-9 place-items-center rounded-full bg-chalk text-lg">＋</span>{t("upload")}</span>
                        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                      </label>
                    )}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.cliche.ps/…" dir="ltr" className={`${inputClass} !py-2 text-sm`} />
                    <button type="button" disabled={!/^https:\/\/www\.cliche\.ps\//.test(url)} onClick={() => { set("images", [...d.images, url.trim()]); setUrl(""); }} className="shrink-0 rounded-xl border border-ink/15 px-4 text-sm font-semibold disabled:opacity-30">{t("addUrl")}</button>
                  </div>
                </section>

                {/* Name + description per language */}
                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-semibold">{t("texts")}</span>
                    <div className="flex rounded-full bg-chalk p-1">
                      {LANGS.map((l) => (
                        <button key={l} type="button" onClick={() => setLang(l)} className={`relative isolate rounded-full px-3 py-1 text-xs font-bold uppercase ${lang === l ? "text-paper" : "text-ink/55"}`}>
                          {lang === l && <motion.span layoutId="pe-lang" className="absolute inset-0 -z-10 rounded-full bg-ink" />}
                          {l}
                          {d.name[l] ? <span className="ms-1 text-sun">•</span> : null}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-3" dir={lang === "ar" ? "rtl" : "ltr"}>
                    <input value={d.name[lang]} onChange={(e) => set("name", { ...d.name, [lang]: e.target.value })} placeholder={t("namePh")} className={inputClass} />
                    <textarea value={d.description[lang]} onChange={(e) => set("description", { ...d.description, [lang]: e.target.value })} rows={4} placeholder={t("descPh")} className={inputClass} />
                  </div>
                  <p className="mt-1.5 text-xs text-mute">{t("langHint")}</p>
                </section>

                {/* Category */}
                <section>
                  <span className={label}>{t("category")}</span>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c) => (
                      <button key={c.id} type="button" onClick={() => set("category", c.id)} className={chip(d.category === c.id)}>{tx(c.name, locale)}</button>
                    ))}
                  </div>
                </section>

                {/* Price / stock */}
                <section className="grid grid-cols-3 gap-3">
                  <label><span className={label}>{t("price")} ₪</span><input type="number" min={0} value={d.price} onChange={(e) => set("price", Number(e.target.value))} className={inputClass} /></label>
                  <label><span className={label}>{t("compareAt")} ₪</span><input type="number" min={0} value={d.compareAt ?? ""} onChange={(e) => set("compareAt", e.target.value ? Number(e.target.value) : null)} placeholder="—" className={inputClass} /></label>
                  <label><span className={label}>{t("stock")}</span><input type="number" min={0} value={d.stock} onChange={(e) => set("stock", Number(e.target.value))} className={inputClass} /></label>
                </section>

                {/* Sizes */}
                <section>
                  <span className={label}>{t("sizes")}</span>
                  <div className="flex flex-wrap gap-2">
                    {SIZES.map((s) => <button key={s} type="button" onClick={() => set("sizes", toggle(d.sizes, s))} className={chip(d.sizes.includes(s))}>{s}</button>)}
                  </div>
                </section>

                {/* Materials + eco */}
                <section>
                  <span className={label}>{t("materials")}</span>
                  <div className="flex flex-wrap gap-2">
                    {materials.map((m) => (
                      <button key={m.id} type="button" onClick={() => set("materials", toggle(d.materials, m.id))} className={chip(d.materials.includes(m.id))}>
                        {tx(m.name, locale)}{m.eco && <span className="ms-1 text-sun">✦</span>}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <span className={label}>{t("ecoTags")}</span>
                  <div className="flex flex-wrap gap-2">
                    {ECO.map((e) => <button key={e} type="button" onClick={() => set("ecoTags", toggle(d.ecoTags, e))} className={chip(d.ecoTags.includes(e))}>{te(`ecoTags.${e}`)}</button>)}
                  </div>
                </section>

                <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-chalk px-4 py-3">
                  <span><span className="block text-sm font-semibold">{t("featured")}</span><span className="text-xs text-mute">{t("featuredHint")}</span></span>
                  <input type="checkbox" checked={d.featured} onChange={(e) => set("featured", e.target.checked)} className="h-5 w-5 accent-[#ffe600]" />
                </label>
              </div>

              {/* Live preview */}
              <div className="hidden md:block">
                <div className="sticky top-0">
                  <p className="eyebrow mb-2 text-mute">{t("preview")}</p>
                  <div className="overflow-hidden rounded-2xl border border-ink/10">
                    <div className="relative aspect-[4/5] bg-chalk">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {d.images[0] && <img src={d.images[0]} alt="" className="h-full w-full object-cover" />}
                      {d.compareAt && d.compareAt > d.price && (
                        <span className="absolute start-2 top-2 rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-ink">−{Math.round((1 - d.price / d.compareAt) * 100)}%</span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 text-sm font-semibold">{tx(d.name, locale) || "—"}</p>
                      <p className="mt-1 text-sm">
                        {formatPrice(d.price, locale)}
                        {d.compareAt ? <span className="ms-2 text-xs text-mute line-through">{formatPrice(d.compareAt, locale)}</span> : null}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-mute">{d.stock <= 5 ? t("lowStock") : `${t("stock")}: ${d.stock}`}</p>
                </div>
              </div>
            </div>

            {/* Foot */}
            <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 px-6 py-4">
              {err && <p className="w-full text-sm font-medium">⚠ {err}</p>}
              <button type="button" disabled={busy} onClick={save} className="btn !px-6 !py-3 disabled:opacity-60">{busy ? "…" : product ? t("save") : t("publish")}</button>
              <button type="button" onClick={onClose} className="btn btn-ghost !px-5 !py-3">{t("cancel")}</button>
              {product && (
                confirmDel ? (
                  <span className="ms-auto flex items-center gap-2 text-sm">
                    {t("confirmDelete")}
                    <button type="button" onClick={remove} className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper">{t("yesDelete")}</button>
                    <button type="button" onClick={() => setConfirmDel(false)} className="text-xs font-semibold text-mute">{t("cancel")}</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmDel(true)} className="ms-auto rounded-full px-4 py-2 text-sm font-semibold text-ink/50 transition hover:bg-chalk hover:text-ink">{t("delete")}</button>
                )
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
