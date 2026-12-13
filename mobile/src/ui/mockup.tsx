// Garment mockups as SVG strings, drawn with react-native-svg's SvgXml.
// Same garment shapes as the website (mockup-specs.ts); the shading is redrawn without SVG filters
// (blur, noise), which react-native-svg can't render reliably: soft folds are layered strokes and the
// highlight is a radial gradient. The print is nested as SVG (not an <image>), so it stays sharp.
import { memo, useMemo } from "react";
import { type StyleProp, View as RNView, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { isDark, type Garment } from "@shared/design-art";
import { SPECS, type View } from "./mockup-specs";
import { reshapeSvg } from "./arabic";
import { F } from "./theme";

export { VIEWS, type View } from "./mockup-specs";

let seq = 0;

/** Blend a colour toward grey (worn, faded pieces). */
function fade(hex: string, k = 0.5) {
  const n = parseInt(hex.replace("#", ""), 16);
  const mix = (c: number) => Math.round(c * (1 - k) + 0x9a * k);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** A soft stroke: three layered strokes stand in for a blurred one. */
const soft = (d: string, color: string, op: number, w: number) =>
  `<path d="${d}" stroke="${color}" stroke-opacity="${(op * 0.22).toFixed(3)}" stroke-width="${w * 1.7}"/>` +
  `<path d="${d}" stroke="${color}" stroke-opacity="${(op * 0.3).toFixed(3)}" stroke-width="${w}"/>` +
  `<path d="${d}" stroke="${color}" stroke-opacity="${(op * 0.35).toFixed(3)}" stroke-width="${w * 0.45}"/>`;

/** The inside of an <svg> document and its viewBox size. */
function unwrap(svg: string) {
  const open = svg.match(/<svg[^>]*>/i);
  if (!open) return null;
  const vb = open[0].match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/i);
  const start = svg.indexOf(open[0]) + open[0].length;
  const end = svg.lastIndexOf("</svg>");
  return { inner: svg.slice(start, end < 0 ? undefined : end), w: vb ? Number(vb[1]) : 400, h: vb ? Number(vb[2]) : 400 };
}

/** Desktop font stacks in a design → the fonts bundled with the app (display only; the order keeps the original). */
export function forDisplay(svg: string) {
  return reshapeSvg(
    svg.replace(/font-family="([^"]*)"(\s+font-weight="[^"]*")?/g, (_, fam: string) => {
      const f = fam.toLowerCase();
      if (f.includes("black") || f.includes("impact")) return `font-family="${F.display}"`;
      if (f.includes("georgia") || (f.includes("serif") && !f.includes("sans"))) return `font-family="serif" font-weight="700"`;
      if (f.includes("courier") || f.includes("mono")) return `font-family="monospace" font-weight="700"`;
      if (f.includes("script") || f.includes("cursive")) return `font-family="cursive"`;
      return `font-family="${F.bodyBold}"`;
    }),
  );
}

export type MockupProps = { garment: Garment; view?: View; fabric: string; art?: string; scale?: number; worn?: boolean };

const HOLES: Record<Garment, [number, number][]> = {
  tee: [[200, 300], [310, 420], [120, 200]],
  hoodie: [[190, 290], [320, 430], [70, 330]],
  tote: [[200, 330], [310, 450], [260, 260]],
  cap: [[200, 220], [320, 250], [160, 280]],
};

export function mockupSvg({ garment, view = "front", fabric: fabric0, art, scale = 1, worn }: MockupProps): string {
  const u = `m${++seq}`;
  const s = SPECS[garment][view] ?? SPECS[garment].front!;
  const fabric = worn ? fade(fabric0) : fabric0;
  const dark = isDark(fabric);
  const shadeOp = dark ? 0.55 : 0.14;
  const lightOp = dark ? 0.14 : 0.45;
  const stitchCol = dark ? "#ffffff" : "#000000";
  const stitchOp = 0.22;
  const k = s.stretch ?? 1;
  const [ax0, y, w0, h] = s.area;
  const ax = 255 + (ax0 - 255) * k, w = w0 * k;
  const x = s.mirror ? 500 - ax - w : ax;
  const flip = [s.mirror ? "translate(500 0) scale(-1 1)" : "", k !== 1 ? `translate(255 0) scale(${k} 1) translate(-255 0)` : ""].join(" ").trim();
  const T = flip ? ` transform="${flip}"` : "";
  const ground = s.mirror ? 500 - s.ground[0] : s.ground[0];
  const side = view === "left" || view === "right";

  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 560">`;
  out += `<defs>`;
  out += `<clipPath id="${u}c">${s.parts.map((p) => `<path d="${p.d}"/>`).join("")}</clipPath>`;
  out += `<radialGradient id="${u}i" cx="0.5" cy="0.35" r="0.7"><stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="1" stop-color="#000" stop-opacity="0.25"/></radialGradient>`;
  out += `<radialGradient id="${u}g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="${(lightOp * 0.7).toFixed(2)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  out += `<radialGradient id="${u}s" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="0.22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
  out += `</defs>`;

  // ground shadow
  out += `<ellipse cx="${ground}" cy="${s.ground[1]}" rx="${side ? 160 : 200}" ry="20" fill="url(#${u}s)"/>`;

  // tote handles
  if (garment === "tote") {
    const hd = "M186 192 C184 104 214 70 250 70 C286 70 316 104 314 192";
    const hf = "M170 192 C166 90 200 48 250 48 C300 48 334 90 330 192";
    out += `<g fill="none" stroke-linecap="round"><path d="${hd}" stroke="${fabric}" stroke-width="17"/><path d="${hd}" stroke="#000" stroke-opacity="${dark ? 0.5 : 0.28}" stroke-width="17"/><path d="${hf}" stroke="#000" stroke-opacity="0.25" stroke-width="20"/><path d="${hf}" stroke="${fabric}" stroke-width="17"/><path d="${hf}" stroke="${stitchCol}" stroke-opacity="${stitchOp}" stroke-width="1.2" stroke-dasharray="4 4"/></g>`;
  }

  // fabric
  out += `<g${T}>`;
  for (const p of s.parts) {
    out += `<path d="${p.d}" fill="${fabric}"/>`;
    // ribbing as a flat shade (an SVG <pattern> is costly to draw on Android)
    if (p.rib) out += `<path d="${p.d}" fill="#000" fill-opacity="${dark ? 0.22 : 0.07}"/>`;
    if (p.inner) out += `<path d="${p.d}" fill="url(#${u}i)"/>`;
  }
  out += `</g>`;

  // print (never mirrored), fitted inside the print area
  const a = art ? unwrap(art) : null;
  if (a) {
    const sw = w * scale, sh = h * scale;
    const f = Math.min(sw / a.w, sh / a.h);
    const px = x + (w - a.w * f) / 2, py = y + (h - a.h * f) / 2;
    out += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${f.toFixed(4)})" opacity="0.96">${forDisplay(a.inner)}</g>`;
  }

  // light & shadow over fabric and print
  out += `<g${T}><g clip-path="url(#${u}c)">`;
  out += `<ellipse cx="${s.glow[0]}" cy="${s.glow[1]}" rx="${s.glow[2] * 1.5}" ry="${s.glow[3] * 1.5}" fill="url(#${u}g)"/>`;
  out += `<g fill="none" stroke-linecap="round">`;
  out += s.dark.map((d) => soft(d, "#000", shadeOp, 18)).join("");
  out += s.light.map((d) => soft(d, "#fff", lightOp, 20)).join("");
  out += `</g>`;
  out += `<g fill="none">${s.parts.map((p) => soft(p.d, "#000", dark ? 0.75 : 0.22, 30)).join("")}</g>`;
  out += `</g>`;

  // construction details
  out += `<g fill="none" stroke-linecap="round" stroke-linejoin="round">`;
  out += s.seams.map((d) => `<path d="${d}" stroke="#000" stroke-opacity="${dark ? 0.6 : 0.18}" stroke-width="1.6"/>`).join("");
  out += s.stitches.map((d) => `<path d="${d}" stroke="${stitchCol}" stroke-opacity="${stitchOp}" stroke-width="1.2" stroke-dasharray="4 4"/>`).join("");
  out += s.parts.map((p) => `<path d="${p.d}" stroke="#000" stroke-opacity="${dark ? 0.5 : 0.14}" stroke-width="1.2"/>`).join("");
  out += `</g>`;

  const cord = (d: string) =>
    `<path d="${d}" stroke="#000" stroke-opacity="0.25" stroke-width="7" transform="translate(2 3)"/><path d="${d}" stroke="${dark ? "#2a2a2a" : fabric}" stroke-width="5"/><path d="${d}" stroke="#000" stroke-opacity="${dark ? 0.2 : 0.12}" stroke-width="5"/><path d="${d}" stroke="#fff" stroke-opacity="${dark ? 0.12 : 0.35}" stroke-width="1.5" transform="translate(-1 0)"/>`;
  const tip = dark ? "#555" : "#cfcfcf";
  if (s.extra === "hoodieFront") {
    out += `<g stroke-linecap="round" fill="none">`;
    out += `<circle cx="230" cy="186" r="4" fill="#000" fill-opacity="0.5" stroke="${dark ? "#777" : "#bbb"}" stroke-width="1.5"/><circle cx="270" cy="186" r="4" fill="#000" fill-opacity="0.5" stroke="${dark ? "#777" : "#bbb"}" stroke-width="1.5"/>`;
    out += cord("M230 186 C229 206 227 224 228 244") + cord("M270 186 C271 208 273 228 272 250");
    out += `<rect x="224.5" y="240" width="7" height="13" rx="2" fill="${tip}"/><rect x="268.5" y="246" width="7" height="13" rx="2" fill="${tip}"/>`;
    out += soft("M168 374 C158 402 146 432 132 462", "#000", shadeOp, 8) + soft("M332 374 C342 402 354 432 368 462", "#000", shadeOp, 8);
    out += `<rect x="241" y="64" width="18" height="9" rx="1" fill="${dark ? "#ddd" : "#222"}" opacity="0.75"/></g>`;
  }
  if (s.extra === "hoodieSide") out += `<g stroke-linecap="round" fill="none">${cord("M314 164 C318 200 320 232 318 262")}<rect x="314.5" y="258" width="7" height="13" rx="2" fill="${tip}"/></g>`;
  if (s.extra === "teeFront") out += `<rect x="241" y="62" width="18" height="9" rx="1" fill="${dark ? "#ddd" : "#222"}" opacity="0.75"/>`;
  if (s.extra === "capFront" || s.extra === "capBack") {
    const top = s.extra === "capFront" ? [268, 119] : [250, 137];
    out += `<ellipse cx="${top[0]}" cy="${top[1]}" rx="13" ry="6" fill="${fabric}"/><ellipse cx="${top[0]}" cy="${top[1]}" rx="13" ry="6" fill="#000" fill-opacity="${dark ? 0.3 : 0.15}" stroke="#000" stroke-opacity="0.3"/>`;
    const eyelets = s.extra === "capFront" ? [[226, 168], [352, 176]] : [[176, 186], [324, 186]];
    out += eyelets.map(([cx, cy]) => `<ellipse cx="${cx}" cy="${cy}" rx="5" ry="4" fill="#000" fill-opacity="0.55"/>`).join("");
    if (s.extra === "capBack")
      out += `<rect x="194" y="300" width="112" height="14" rx="4" fill="${fabric}"/><rect x="194" y="300" width="112" height="14" rx="4" fill="#000" fill-opacity="${dark ? 0.35 : 0.18}" stroke="#000" stroke-opacity="0.3"/><rect x="238" y="295" width="24" height="24" rx="4" fill="none" stroke="${dark ? "#9a9a9a" : "#8a8a8a"}" stroke-width="3"/>`;
  }
  out += `</g>`;

  // wear and tear (games)
  if (worn) {
    const [h1, h2, h3] = HOLES[garment];
    out += `<ellipse cx="${h2[0]}" cy="${h2[1]}" rx="46" ry="30" fill="#7a5a2b" opacity="0.38" transform="rotate(-18 ${h2[0]} ${h2[1]})"/><ellipse cx="${h2[0] + 30}" cy="${h2[1] - 26}" rx="16" ry="12" fill="#7a5a2b" opacity="0.3"/>`;
    [h1, h3].forEach(([hx, hy], i) => {
      const k2 = i ? 0.7 : 1;
      out += `<path d="M${hx - 26} ${hy} l14 -18 l18 6 l16 -10 l8 20 l-10 18 l-20 4 l-16 -6 Z" fill="#f3f3f3" stroke="#3b2f22" stroke-width="3" stroke-linejoin="round" transform="translate(${hx} ${hy}) scale(${k2}) translate(${-hx} ${-hy})"/>`;
    });
    out += `<path d="M${h1[0] + 40} ${h1[1] + 60} l14 -10 l-6 18 l16 -8 l-4 20" fill="none" stroke="#3b2f22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    out += `<path d="M${h3[0]} ${h3[1] + 24} q6 18 -4 30 M${h3[0] + 8} ${h3[1] + 22} q10 14 4 28" fill="none" stroke="#3b2f22" stroke-width="2" stroke-linecap="round"/>`;
  }
  return out + `</svg>`;
}

/** A garment mockup sized by width (height follows the 500×560 frame). */
export const Mockup = memo(function Mockup({ width, style, ...p }: MockupProps & { width: number; style?: StyleProp<ViewStyle> }) {
  const xml = useMemo(() => mockupSvg(p), [p.garment, p.view, p.fabric, p.art, p.scale, p.worn]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <RNView renderToHardwareTextureAndroid style={[{ width, height: (width * 560) / 500 }, style]}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </RNView>
  );
});

/** A print on its own (a square design), e.g. in the history strip or the cart. */
export const Print = memo(function Print({ svg, size }: { svg: string; size: number }) {
  const xml = useMemo(() => forDisplay(svg), [svg]);
  return <SvgXml xml={xml} width={size} height={size} />;
});
