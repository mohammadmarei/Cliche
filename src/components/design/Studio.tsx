"use client";

// Design studio: describe the print to the AI, or build it by hand (text, shapes, your
// own images). Every side of the piece (front, back, sleeves / sides) gets its own
// print, previewed live on the garment; extra printed sides add a small charge.
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/i18n-text";
import { FABRICS, GARMENTS, svgDataUri, type Garment } from "@/lib/design-art";
import { Mockup, VIEWS, type View } from "./Mockup";
import { ManualEditor } from "./ManualEditor";
import { buildSvg, newId, type Layer } from "@/lib/manual-design";

type Result = { title: string; svg: string; ai: boolean };
const STYLES = ["minimal", "street", "retro", "cartoon", "lineart", "bold"] as const;
const EASE = [0.16, 1, 0.3, 1] as const;
const EXTRA_SIDE = 20; // ₪ per printed side beyond the first

async function toPng(svg: string, size = 1600) {
  const img = new Image();
  img.src = svgDataUri(svg);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(img, 0, 0, size, size);
  return c.toDataURL("image/png");
}

/** Loading overlay while the AI draws: stages that change over time and an estimated progress bar. */
function Working() {
  const t = useTranslations("studio");
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const stage = sec < 6 ? 0 : sec < 16 ? 1 : sec < 30 ? 2 : 3;
  const pct = Math.min(95, Math.round((1 - Math.exp(-sec / 18)) * 100));
  return (
    <div className="absolute inset-0 grid place-items-center bg-paper/70 backdrop-blur-sm">
      <div className="w-64 text-center">
        <motion.div className="mx-auto h-12 w-12 rounded-full border-2 border-ink border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} />
        <AnimatePresence mode="wait">
          <motion.p key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-4 text-sm font-semibold">
            {t(`workSteps.${stage}`)}
          </motion.p>
        </AnimatePresence>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full bg-sun transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-mute">{t("workHint")}</p>
      </div>
    </div>
  );
}

export function Studio() {
  const t = useTranslations("studio");
  const locale = useLocale();
  const cart = useCart();
  const [prompt, setPrompt] = useState("");
  const [text, setText] = useState("");
  const [style, setStyle] = useState<string>("");
  const [garment, setGarment] = useState<Garment>("hoodie");
  const [view, setView] = useState<View>("front");
  const [fabric, setFabric] = useState(FABRICS[0]);
  const [scale, setScale] = useState(1);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [aiOn, setAiOn] = useState<boolean | null>(null);
  const [ordered, setOrdered] = useState(false);
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [aiByView, setAiByView] = useState<Partial<Record<View, Result>>>({});
  const [layersByView, setLayersByView] = useState<Partial<Record<View, Layer[]>>>(() => ({
    front: [{ id: newId(), kind: "text", text: t("manualSample"), font: "bold", color: "#ffffff", x: 200, y: 200, size: 56, rot: 0 }],
  }));

  const views = VIEWS[garment];
  const side: View = views.includes(view) ? view : "front";

  // The print of every side, for the current mode.
  const arts = useMemo(() => {
    const out: Partial<Record<View, Result>> = {};
    for (const v of views) {
      if (mode === "ai") {
        if (aiByView[v]) out[v] = aiByView[v];
      } else {
        const ls = layersByView[v];
        if (ls?.length) out[v] = { title: t("manualTitle"), svg: buildSvg(ls, fabric), ai: false };
      }
    }
    return out;
  }, [views, mode, aiByView, layersByView, fabric, t]);

  const current = arts[side];
  const printed = views.filter((v) => arts[v]);
  const base = GARMENTS.find((g) => g.id === garment)!.price;
  const price = base + Math.max(0, printed.length - 1) * EXTRA_SIDE;
  const examples = [t("ex1"), t("ex2"), t("ex3"), t("ex4")];

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep link: /design?mode=manual
    if (new URLSearchParams(window.location.search).get("mode") === "manual") setMode("manual");
    fetch("/api/design/ai").then((r) => r.json()).then((j) => setAiOn(!!j.ai)).catch(() => setAiOn(false));
  }, []);

  const pickGarment = (g: Garment) => {
    setGarment(g);
    if (!VIEWS[g].includes(view)) setView("front");
  };

  async function generate() {
    if (prompt.trim().length < 2 || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/design/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, text, style: style ? t(`styles.${style}`) : "", garment, fabric, locale }),
      });
      const j = await res.json();
      if (j.svg) {
        const r: Result = { title: j.title, svg: j.svg, ai: !!j.ai };
        setResults((rs) => [r, ...rs].slice(0, 8));
        setAiByView((m) => ({ ...m, [side]: r }));
      }
    } finally {
      setBusy(false);
    }
  }

  const clearSide = () => {
    if (mode === "ai") setAiByView((m) => ({ ...m, [side]: undefined }));
    else setLayersByView((m) => ({ ...m, [side]: [] }));
  };

  async function download() {
    if (!current) return;
    const a = document.createElement("a");
    a.href = await toPng(current.svg);
    a.download = `cliche-${garment}-${side}-${Date.now()}.png`;
    a.click();
  }

  async function order() {
    if (!printed.length) return;
    const main = arts.front ?? arts[printed[0]]!;
    const sides = Object.fromEntries(printed.map((v) => [v, arts[v]!.svg]));
    const promptText =
      mode === "manual"
        ? printed.flatMap((v) => (layersByView[v] ?? []).map((l) => (l.kind === "text" ? l.text : l.kind))).join(" · ")
        : prompt;
    const design = { garment, fabric, svg: main.svg, views: sides, prompt: promptText, title: main.title, scale };
    let designId: string | undefined;
    try {
      const ref = await addDoc(collection(db, "designs"), { ...design, text, style, mode, ai: main.ai, createdAt: Date.now() });
      designId = ref.id;
    } catch {
      /* offline: still allow ordering */
    }
    const label = `${t(`garments.${garment}`)} — ${main.title}${printed.length > 1 ? ` (${printed.length})` : ""}`;
    cart.add({
      slug: `custom-${garment}`,
      name: { ar: label, en: label, es: label },
      price,
      size: garment === "cap" || garment === "tote" ? "One size" : "M",
      color: fabric,
      category: garment,
      design: { ...design, designId },
    });
    setOrdered(true);
    setTimeout(() => setOrdered(false), 1800);
  }

  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm transition ${on ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink"}`;

  return (
    <div className="wrap py-10 sm:py-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-8">
        <div>
          <p className="eyebrow flex items-center gap-2 text-mute">
            <span className={`h-2 w-2 rounded-full ${aiOn ? "bg-sun ring-1 ring-ink" : "bg-ink/30"}`} />
            {aiOn ? t("aiOn") : t("aiOff")}
          </p>
          <h1 className="display h-page mt-3">{t("title")}</h1>
          <p className="mt-3 max-w-xl text-ink/60">{t("subtitle")}</p>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        {/* Preview */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative grid aspect-square place-items-center overflow-hidden rounded-3xl bg-chalk">
            <AnimatePresence mode="wait">
              <motion.div key={`${garment}-${side}`} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }} className="h-[86%] w-[86%]">
                <Mockup garment={garment} view={side} fabric={fabric} art={current ? svgDataUri(current.svg) : undefined} scale={scale} className="h-full w-full" />
              </motion.div>
            </AnimatePresence>
            {!current && !busy && <p className="absolute bottom-6 rounded-full bg-paper/80 px-4 py-1.5 text-sm text-mute backdrop-blur">{t("sideEmpty")}</p>}
            {busy && <Working />}
            <span className="absolute start-4 top-4 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold shadow-sm">
              {t(`views.${side}`)}
              {current && <span className="text-mute"> · {current.ai ? "✦ AI" : mode === "manual" ? t("modeManual") : t("local")}</span>}
            </span>
            {current && (
              <button type="button" onClick={clearSide} className="absolute end-4 top-4 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold shadow-sm transition hover:bg-ink hover:text-paper">
                {t("clearSide")}
              </button>
            )}
          </div>

          {/* Sides of the piece */}
          <div className={`mt-3 grid gap-2 ${views.length === 4 ? "grid-cols-4" : views.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {views.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`group relative overflow-hidden rounded-2xl border bg-chalk/60 p-1.5 transition ${v === side ? "border-ink ring-1 ring-ink" : "border-ink/10 hover:border-ink/40"}`}
              >
                <Mockup garment={garment} view={v} fabric={fabric} art={arts[v] ? svgDataUri(arts[v]!.svg) : undefined} scale={scale} className="mx-auto h-20 w-full" />
                <span className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold">
                  {arts[v] && <span className="h-1.5 w-1.5 rounded-full bg-sun ring-1 ring-ink" />}
                  {t(`views.${v}`)}
                </span>
              </button>
            ))}
          </div>

          {/* Garment + fabric */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {GARMENTS.map((g) => (
              <button key={g.id} type="button" onClick={() => pickGarment(g.id)} className={`rounded-2xl border py-3 text-center text-xs font-semibold transition ${garment === g.id ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink"}`}>
                {t(`garments.${g.id}`)}
                <span className="mt-0.5 block font-normal opacity-60">{formatPrice(g.price, locale)}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="me-2 text-xs text-mute">{t("fabric")}</span>
            {FABRICS.map((c) => (
              <button key={c} type="button" onClick={() => setFabric(c)} aria-label={c} className={`h-8 w-8 rounded-full border transition ${fabric === c ? "scale-110 ring-2 ring-ink ring-offset-2 ring-offset-paper" : "border-ink/20"}`} style={{ background: c }} />
            ))}
          </div>

          {mode === "ai" && results.length > 1 && (
            <div className="mt-5">
              <p className="mb-2 text-xs text-mute">{t("history")}</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {results.map((r, i) => (
                  <button key={i} type="button" onClick={() => setAiByView((m) => ({ ...m, [side]: r }))} className={`grid h-16 w-16 shrink-0 place-items-center rounded-xl border p-1 ${aiByView[side] === r ? "border-ink ring-1 ring-ink" : "border-ink/15"}`} style={{ background: fabric }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={svgDataUri(r.svg)} alt={r.title} className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-8">
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full bg-chalk p-1">
            {(["ai", "manual"] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-full py-3 text-sm font-semibold transition ${mode === m ? "bg-ink text-paper shadow" : "text-ink/60 hover:text-ink"}`}>
                {m === "ai" ? `✦ ${t("modeAi")}` : `✎ ${t("modeManual")}`}
              </button>
            ))}
          </div>

          <p className="flex items-center gap-2 rounded-2xl bg-chalk px-4 py-3 text-sm">
            <span className="h-2 w-2 rounded-full bg-sun ring-1 ring-ink" />
            {t("editingSide", { side: t(`views.${side}`) })}
          </p>

          {mode === "manual" ? (
            <ManualEditor
              key={`${garment}-${side}`}
              layers={layersByView[side] ?? []}
              setLayers={(fn) => setLayersByView((m) => ({ ...m, [side]: fn(m[side] ?? []) }))}
              fabric={fabric}
            />
          ) : (
            <>
              <section>
                <label htmlFor="prompt" className="text-sm font-semibold">1. {t("promptLabel")}</label>
                <textarea
                  id="prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) generate(); }}
                  rows={4}
                  maxLength={400}
                  placeholder={t("promptPlaceholder")}
                  className="mt-3 w-full resize-none rounded-2xl border border-ink/20 bg-transparent p-4 text-base outline-none transition focus:border-ink"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {examples.map((ex) => (
                    <button key={ex} type="button" onClick={() => setPrompt(ex)} className="rounded-full bg-chalk px-3 py-1.5 text-xs transition hover:bg-sun">
                      {ex}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <p className="text-sm font-semibold">2. {t("styleLabel")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <button key={s} type="button" onClick={() => setStyle(style === s ? "" : s)} className={chip(style === s)}>
                      {t(`styles.${s}`)}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <label htmlFor="text" className="text-sm font-semibold">3. {t("textLabel")}</label>
                <input id="text" value={text} onChange={(e) => setText(e.target.value)} maxLength={28} placeholder={t("textPlaceholder")} className="mt-3 w-full rounded-full border border-ink/20 bg-transparent px-5 py-3 outline-none transition focus:border-ink" />
              </section>

              <button type="button" onClick={generate} disabled={busy || prompt.trim().length < 2} className="btn w-full !py-5 text-base disabled:opacity-40">
                {busy ? t("working") : current ? `↻ ${t("again")}` : `✦ ${t("generate")}`}
              </button>
            </>
          )}

          {printed.length > 0 && (
            <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 border-t border-ink/10 pt-8">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{t("size")}</span>
                  <span className="text-mute" dir="ltr">{Math.round(scale * 100)}%</span>
                </div>
                <input type="range" min={0.5} max={1.3} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="mt-3 w-full accent-ink" />
              </div>
              <div className="rounded-2xl bg-chalk p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-mute">{t(`garments.${garment}`)}</span>
                  <span>{formatPrice(base, locale)}</span>
                </div>
                {printed.length > 1 && (
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-mute">{t("extraSides", { count: printed.length - 1 })}</span>
                    <span>+{formatPrice((printed.length - 1) * EXTRA_SIDE, locale)}</span>
                  </div>
                )}
                <div className="mt-3 flex items-baseline justify-between border-t border-ink/10 pt-3">
                  <span className="font-semibold">{t("printedSides", { count: printed.length })}</span>
                  <span className="display text-3xl">{formatPrice(price, locale)}</span>
                </div>
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <button type="button" onClick={order} className="btn btn-sun !py-4">
                  {ordered ? `✓ ${t("added")}` : t("order")}
                </button>
                <button type="button" onClick={download} disabled={!current} className="btn btn-ghost !px-5 !py-4 disabled:opacity-40" title={t("download")}>
                  ⤓ PNG
                </button>
              </div>
            </motion.section>
          )}
        </div>
      </div>
    </div>
  );
}
