"use client";

// Manual mode of the studio: the customer builds the print themselves from text,
// motifs and their own pictures, dragging each element into place on the print area.
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ICON_KINDS, icon, isDark, svgDataUri } from "@/lib/design-art";
import { FONTS, INK_COLORS, layerInner, layerTransform, newId, readImage, type FontKey, type Layer } from "@/lib/manual-design";

type Props = { layers: Layer[]; setLayers: (fn: (l: Layer[]) => Layer[]) => void; fabric: string };

const iconPreview = (k: string) =>
  svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 40 320 320">${icon(k, "#0b0b0b", "#ffe600", "#0b0b0b")}</svg>`);

export function ManualEditor({ layers, setLayers, fabric }: Props) {
  const t = useTranslations("studio");
  const svgRef = useRef<SVGSVGElement>(null);
  const nodes = useRef(new Map<string, SVGGElement>());
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string | null>(layers[0]?.id ?? null);
  const [shapes, setShapes] = useState(false);
  const [box, setBox] = useState<DOMRect | null>(null);
  const sel = layers.find((l) => l.id === selected) ?? null;
  const ink = isDark(fabric) ? "#ffffff" : "#0b0b0b";

  // Selection outline follows the real size of the selected element.
  useLayoutEffect(() => {
    const n = selected ? nodes.current.get(selected) : null;
    setBox(n ? n.getBBox() : null);
  }, [layers, selected]);

  const update = (patch: Partial<Layer>) => sel && setLayers((ls) => ls.map((l) => (l.id === sel.id ? ({ ...l, ...patch } as Layer) : l)));
  const add = (l: Layer) => {
    setLayers((ls) => [...ls, l]);
    setSelected(l.id);
  };
  const remove = () => {
    if (!sel) return;
    setLayers((ls) => ls.filter((l) => l.id !== sel.id));
    setSelected(null);
  };
  const duplicate = () => sel && add({ ...sel, id: newId(), x: Math.min(380, sel.x + 24), y: Math.min(380, sel.y + 24) });
  const move = (dir: 1 | -1) =>
    sel &&
    setLayers((ls) => {
      const i = ls.findIndex((l) => l.id === sel.id), j = i + dir;
      if (j < 0 || j >= ls.length) return ls;
      const c = [...ls];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const toSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM()!.inverse());
  };
  const onDown = (e: React.PointerEvent, l: Layer) => {
    e.stopPropagation();
    setSelected(l.id);
    const p = toSvg(e);
    drag.current = { id: l.id, dx: p.x - l.x, dy: p.y - l.y };
    svgRef.current!.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toSvg(e);
    const x = Math.max(0, Math.min(400, p.x - d.dx)), y = Math.max(0, Math.min(400, p.y - d.dy));
    setLayers((ls) => ls.map((l) => (l.id === d.id ? { ...l, x, y } : l)));
  };
  const onUp = () => (drag.current = null);

  async function upload(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    const { href, ratio } = await readImage(file);
    add({ id: newId(), kind: "image", href, ratio, x: 200, y: 200, size: 200, rot: 0 });
  }

  const tool = "flex flex-1 items-center justify-center gap-2 rounded-xl border border-ink/15 py-3 text-sm font-semibold transition hover:border-ink";
  const label = "text-xs font-semibold text-mute";

  return (
    <div className="space-y-5">
      {/* Add */}
      <div className="flex gap-2">
        <button type="button" className={tool} onClick={() => add({ id: newId(), kind: "text", text: t("manualSample"), font: "bold", color: ink, x: 200, y: 200, size: 48, rot: 0 })}>
          <span className="text-base font-black">T</span> {t("addText")}
        </button>
        <button type="button" className={`${tool} ${shapes ? "border-ink bg-ink text-paper" : ""}`} onClick={() => setShapes((s) => !s)}>
          <span aria-hidden>✦</span> {t("addShape")}
        </button>
        <button type="button" className={tool} onClick={() => fileRef.current?.click()}>
          <span aria-hidden>▣</span> {t("addImage")}
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      </div>

      {shapes && (
        <div className="grid grid-cols-6 gap-2 rounded-xl bg-chalk p-2 sm:grid-cols-11">
          {ICON_KINDS.map((k) => (
            <button key={k} type="button" aria-label={k} onClick={() => { add({ id: newId(), kind: "icon", icon: k, color: "#ffe600", x: 200, y: 200, size: 160, rot: 0 }); setShapes(false); }} className="grid aspect-square place-items-center rounded-lg bg-paper p-1.5 transition hover:ring-2 hover:ring-ink">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconPreview(k)} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}

      {/* Canvas = the print area */}
      <div>
        <div className="relative overflow-hidden rounded-xl border border-ink/10" style={{ background: fabric }}>
          <svg
            ref={svgRef}
            viewBox="0 0 400 400"
            className="block aspect-square w-full touch-none select-none"
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerDown={() => setSelected(null)}
          >
            <rect x="8" y="8" width="384" height="384" rx="10" fill="none" stroke={ink} strokeOpacity="0.25" strokeDasharray="6 8" />
            {layers.map((l) => (
              <g key={l.id} transform={layerTransform(l)} className="cursor-move">
                <g ref={(n) => { if (n) nodes.current.set(l.id, n); else nodes.current.delete(l.id); }} onPointerDown={(e) => onDown(e, l)} dangerouslySetInnerHTML={{ __html: layerInner(l, fabric) }} />
                {l.id === selected && box && (
                  <rect x={box.x - 6} y={box.y - 6} width={box.width + 12} height={box.height + 12} rx="6" fill="none" stroke="#ffe600" strokeWidth="2.5" strokeDasharray="6 5" pointerEvents="none" style={{ filter: "drop-shadow(0 0 1px #000)" }} />
                )}
              </g>
            ))}
          </svg>
          {!layers.length && <p className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-sm" style={{ color: ink, opacity: 0.6 }}>{t("manualEmpty")}</p>}
        </div>
        <p className="mt-2 text-xs text-mute">{t("manualHint")}</p>
      </div>

      {/* Selected element */}
      {sel && (
        <div className="space-y-4 rounded-xl border border-ink/10 p-4">
          {sel.kind === "text" && (
            <>
              <input value={sel.text} onChange={(e) => update({ text: e.target.value })} maxLength={40} dir="auto" className="w-full rounded-lg border border-ink/15 px-3 py-2.5 outline-none focus:border-ink" aria-label={t("layerText")} />
              <div>
                <p className={label}>{t("font")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(FONTS) as FontKey[]).map((f) => (
                    <button key={f} type="button" onClick={() => update({ font: f })} className={`rounded-full border px-3 py-1.5 text-sm transition ${sel.font === f ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink"}`} style={{ fontFamily: FONTS[f].family, fontWeight: FONTS[f].weight }}>
                      {t(`fonts.${f}`)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {sel.kind !== "image" && (
            <div>
              <p className={label}>{t("color")}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {INK_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={c} onClick={() => update({ color: c })} className={`h-7 w-7 rounded-full border transition ${sel.color === c ? "ring-2 ring-ink ring-offset-2" : "border-ink/20"}`} style={{ background: c }} />
                ))}
                <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-ink/20" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }} title={t("color")}>
                  <input type="color" value={sel.color} onChange={(e) => update({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                </label>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={`${label} flex justify-between`}>{t("layerSize")} <span dir="ltr">{Math.round(sel.size)}</span></span>
              <input type="range" min={sel.kind === "text" ? 14 : 40} max={sel.kind === "text" ? 140 : 400} value={sel.size} onChange={(e) => update({ size: Number(e.target.value) })} className="mt-2 w-full accent-ink" />
            </label>
            <label className="block">
              <span className={`${label} flex justify-between`}>{t("rotate")} <span dir="ltr">{sel.rot}°</span></span>
              <input type="range" min={-180} max={180} value={sel.rot} onChange={(e) => update({ rot: Number(e.target.value) })} className="mt-2 w-full accent-ink" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-4 text-sm">
            <button type="button" onClick={() => update({ x: 200, y: 200 })} className="rounded-full border border-ink/15 px-3 py-1.5 hover:border-ink">{t("center")}</button>
            <button type="button" onClick={() => move(1)} className="rounded-full border border-ink/15 px-3 py-1.5 hover:border-ink">{t("forward")}</button>
            <button type="button" onClick={() => move(-1)} className="rounded-full border border-ink/15 px-3 py-1.5 hover:border-ink">{t("backward")}</button>
            <button type="button" onClick={duplicate} className="rounded-full border border-ink/15 px-3 py-1.5 hover:border-ink">{t("duplicate")}</button>
            <button type="button" onClick={remove} className="ms-auto rounded-full bg-ink px-3 py-1.5 font-semibold text-paper hover:bg-ink/80">{t("remove")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
