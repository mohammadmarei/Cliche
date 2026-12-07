// Manual design editor model: layers (text / motif / uploaded image) placed on a
// 400×400 print area, serialised to a standalone SVG that the mockup, the cart and
// the PNG download all use, exactly like an AI result.
import { icon, isDark } from "./design-art";

export const FONTS = {
  sans: { family: "Segoe UI, Tahoma, Arial, sans-serif", weight: 700 },
  bold: { family: "Arial Black, Impact, Segoe UI Black, Tahoma, sans-serif", weight: 900 },
  serif: { family: "Georgia, Times New Roman, serif", weight: 700 },
  mono: { family: "Courier New, Consolas, monospace", weight: 700 },
  script: { family: "Segoe Script, Brush Script MT, cursive", weight: 400 },
} as const;
export type FontKey = keyof typeof FONTS;

export const INK_COLORS = ["#0b0b0b", "#ffffff", "#ffe600", "#e8322f", "#ff7a1a", "#ff7ac8", "#7a4dff", "#2f5bff", "#2f9d5a"];

type Base = { id: string; x: number; y: number; size: number; rot: number };
export type TextLayer = Base & { kind: "text"; text: string; font: FontKey; color: string };
export type IconLayer = Base & { kind: "icon"; icon: string; color: string };
export type ImageLayer = Base & { kind: "image"; href: string; ratio: number };
export type Layer = TextLayer | IconLayer | ImageLayer;

export const newId = () => Math.random().toString(36).slice(2, 9);

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export const layerTransform = (l: Layer) => `translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.rot})`;

/** Inner markup of one layer, drawn around (0, 0). */
export function layerInner(l: Layer, fabric: string) {
  if (l.kind === "text") {
    const f = FONTS[l.font];
    return `<text text-anchor="middle" dominant-baseline="central" font-family="${f.family}" font-weight="${f.weight}" font-size="${l.size}" fill="${l.color}">${esc(l.text)}</text>`;
  }
  if (l.kind === "icon") {
    const line = isDark(fabric) ? "#ffffff" : "#0b0b0b";
    const second = l.color.toLowerCase() === "#ffe600" ? (isDark(fabric) ? "#ffffff" : "#0b0b0b") : "#ffe600";
    return `<g transform="scale(${(l.size / 260).toFixed(3)}) translate(-200 -200)">${icon(l.icon, l.color, second, line)}</g>`;
  }
  const h = l.size * l.ratio;
  return `<image href="${l.href}" x="${-l.size / 2}" y="${-h / 2}" width="${l.size}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
}

export function buildSvg(layers: Layer[], fabric: string) {
  const body = layers.map((l) => `<g transform="${layerTransform(l)}">${layerInner(l, fabric)}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${body}</svg>`;
}

/** Read an uploaded picture, downscaled so designs stay small enough to save. */
export async function readImage(file: File, max = 600): Promise<{ href: string; ratio: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { href: c.toDataURL("image/png"), ratio: c.height / c.width };
  } finally {
    URL.revokeObjectURL(url);
  }
}
