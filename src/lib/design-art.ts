// Print-design helpers for the AI studio: an offline generator (used when no
// ANTHROPIC_API_KEY is set), SVG sanitising and data-URI conversion.

export type Garment = "tee" | "hoodie" | "tote" | "cap";

export const EXTRA_SIDE = 20; // ₪ per printed side beyond the first
export const GARMENTS: { id: Garment; price: number }[] = [
  { id: "tee", price: 90 },
  { id: "hoodie", price: 150 },
  { id: "tote", price: 45 },
  { id: "cap", price: 60 },
];

// Real garment dye colours (black, white, heather grey, charcoal, navy, forest, olive, sand, burgundy, pink, yellow).
export const FABRICS = ["#1a1a1a", "#f5f5f2", "#bdbdba", "#3d3d3f", "#1f2a44", "#1f4a36", "#6b6a3c", "#d8c3a0", "#7a1f2b", "#e8a3b5", "#ffe600"];

export function isDark(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** Strip anything executable or external from an SVG string. Rendered via <img> anyway. */
export function sanitizeSvg(svg: string): string | null {
  const start = svg.indexOf("<svg");
  const end = svg.lastIndexOf("</svg>");
  if (start < 0 || end < 0) return null;
  let s = svg.slice(start, end + 6);
  s = s
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, "")
    .replace(/<image[^>]*>/gi, "");
  if (!/\sxmlns=/.test(s)) s = s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return s.length > 60_000 ? null : s;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// ---------- offline generator ----------

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
}

const COLOR_WORDS: [RegExp, string][] = [
  [/red|أحمر|احمر|rojo|rouge/i, "#e8322f"],
  [/blue|أزرق|ازرق|azul|bleu/i, "#2f5bff"],
  [/green|أخضر|اخضر|verde|vert/i, "#2f9d5a"],
  [/yellow|أصفر|اصفر|amarillo|jaune/i, "#ffd400"],
  [/pink|زهري|وردي|rosa|rose/i, "#ff7ac8"],
  [/orange|برتقالي|naranja/i, "#ff7a1a"],
  [/purple|بنفسجي|morado|violet/i, "#7a4dff"],
  [/black|أسود|اسود|negro|noir/i, "#0b0b0b"],
  [/white|أبيض|ابيض|blanco|blanc/i, "#ffffff"],
];

const ICONS: [RegExp, string][] = [
  [/sun|شمس|sol|soleil/i, "sun"],
  [/moon|قمر|هلال|luna|lune/i, "moon"],
  [/heart|قلب|حب|love|amor|coeur/i, "heart"],
  [/flower|ورد|زهر|flor|fleur/i, "flower"],
  [/wave|sea|موج|بحر|ola|mar|mer/i, "wave"],
  [/mountain|جبل|جبال|montaña|montagne/i, "mountain"],
  [/bolt|lightning|برق|صاعق|rayo|éclair/i, "bolt"],
  [/eye|عين|ojo|oeil/i, "eye"],
  [/smile|happy|ضحك|سعيد|sonrisa|sourire/i, "smile"],
  [/planet|space|كوكب|فضاء|planeta|espace/i, "planet"],
  [/star|نجم|estrella|étoile/i, "star"],
];

export const ICON_KINDS = ["star", "heart", "sun", "moon", "flower", "wave", "mountain", "bolt", "eye", "smile", "planet"] as const;

/** One motif drawn in a 400×400 box centred on (200, 200). Also used by the manual editor. */
export function icon(kind: string, c1: string, c2: string, line: string) {
  switch (kind) {
    case "sun":
      return `<circle cx="200" cy="200" r="70" fill="${c1}" stroke="${line}" stroke-width="6"/>` +
        Array.from({ length: 12 }, (_, i) => `<rect x="194" y="70" width="12" height="44" rx="6" fill="${c2}" transform="rotate(${i * 30} 200 200)"/>`).join("");
    case "moon":
      return `<circle cx="200" cy="200" r="90" fill="${c1}" stroke="${line}" stroke-width="6"/><circle cx="240" cy="175" r="78" fill="${c2}"/>`;
    case "heart":
      return `<path d="M200 300 C90 230 110 120 170 130 C190 133 200 150 200 160 C200 150 210 133 230 130 C290 120 310 230 200 300Z" fill="${c1}" stroke="${line}" stroke-width="6"/>`;
    case "flower":
      return Array.from({ length: 8 }, (_, i) => `<ellipse cx="200" cy="135" rx="30" ry="62" fill="${i % 2 ? c1 : c2}" stroke="${line}" stroke-width="5" transform="rotate(${i * 45} 200 200)"/>`).join("") +
        `<circle cx="200" cy="200" r="34" fill="${line}"/>`;
    case "wave":
      return [0, 1, 2].map((k) => `<path d="M80 ${170 + k * 40} q30 -30 60 0 t60 0 t60 0 t60 0" fill="none" stroke="${k === 1 ? c2 : c1}" stroke-width="16" stroke-linecap="round"/>`).join("");
    case "mountain":
      return `<path d="M70 290 L160 140 L210 215 L250 165 L330 290Z" fill="${c1}" stroke="${line}" stroke-width="6" stroke-linejoin="round"/><path d="M160 140 L185 182 L170 176 L150 190Z" fill="${c2}"/><circle cx="285" cy="120" r="24" fill="${c2}"/>`;
    case "bolt":
      return `<path d="M220 80 L130 220 L195 220 L175 320 L275 170 L210 170Z" fill="${c1}" stroke="${line}" stroke-width="6" stroke-linejoin="round"/>`;
    case "eye":
      return `<path d="M70 200 Q200 80 330 200 Q200 320 70 200Z" fill="${c2}" stroke="${line}" stroke-width="6"/><circle cx="200" cy="200" r="52" fill="${c1}" stroke="${line}" stroke-width="6"/><circle cx="200" cy="200" r="20" fill="${line}"/>`;
    case "smile":
      return `<circle cx="200" cy="200" r="100" fill="${c1}" stroke="${line}" stroke-width="6"/><circle cx="165" cy="175" r="12" fill="${line}"/><circle cx="235" cy="175" r="12" fill="${line}"/><path d="M150 225 Q200 275 250 225" fill="none" stroke="${line}" stroke-width="10" stroke-linecap="round"/>`;
    case "planet":
      return `<circle cx="200" cy="200" r="70" fill="${c1}" stroke="${line}" stroke-width="6"/><ellipse cx="200" cy="205" rx="130" ry="34" fill="none" stroke="${c2}" stroke-width="12" transform="rotate(-18 200 205)"/>`;
    default:
      return `<path d="M200 70 L228 160 L322 160 L246 214 L274 304 L200 250 L126 304 L154 214 L78 160 L172 160Z" fill="${c1}" stroke="${line}" stroke-width="6" stroke-linejoin="round"/>`;
  }
}

const PALETTES = [
  ["#ffe600", "#ffffff"],
  ["#ffe600", "#0b0b0b"],
  ["#ffffff", "#ffe600"],
];

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export function offlineArt({ prompt, text, fabric, seed }: { prompt: string; text?: string; fabric: string; seed: number }) {
  const r = rng(seed);
  const dark = isDark(fabric);
  const line = dark ? "#ffffff" : "#0b0b0b";
  const named = COLOR_WORDS.filter(([re]) => re.test(prompt)).map(([, c]) => c).filter((c) => c !== fabric);
  const base = PALETTES[Math.floor(r() * PALETTES.length)];
  const c1 = named[0] ?? base[0];
  const c2 = named[1] ?? base[1];
  const kind = ICONS.find(([re]) => re.test(prompt))?.[1] ?? ["star", "sun", "bolt", "planet", "flower"][Math.floor(r() * 5)];
  const layout = Math.floor(r() * 3);
  const words = esc((text ?? "").trim().slice(0, 28));
  const font = `font-family="Arial Black, Segoe UI, Tahoma, sans-serif" font-weight="900"`;

  let deco = "";
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, d = 150 + r() * 30;
    deco += `<path d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3Z" fill="${i % 2 ? c2 : line}" transform="translate(${200 + Math.cos(a) * d} ${200 + Math.sin(a) * d}) scale(${0.8 + r()})"/>`;
  }

  let body = "";
  if (layout === 0 && words) {
    body = `<defs><path id="arc" d="M60 200 A140 140 0 1 1 340 200"/></defs>` +
      `<circle cx="200" cy="200" r="176" fill="none" stroke="${line}" stroke-width="6" stroke-dasharray="2 12" stroke-linecap="round"/>` +
      `<g transform="translate(200 215) scale(0.72) translate(-200 -200)">${icon(kind, c1, c2, line)}</g>` +
      `<text ${font} font-size="34" fill="${line}" letter-spacing="3"><textPath href="#arc" startOffset="50%" text-anchor="middle">${words}</textPath></text>`;
  } else if (layout === 1 && words) {
    body = `<g transform="translate(200 160) scale(0.62) translate(-200 -200)">${icon(kind, c1, c2, line)}</g>` +
      `<rect x="40" y="282" width="320" height="64" rx="10" fill="${c1}" stroke="${line}" stroke-width="5"/>` +
      `<text x="200" y="326" text-anchor="middle" ${font} font-size="34" fill="${line === "#ffffff" && c1 !== "#0b0b0b" ? "#0b0b0b" : line}">${words}</text>`;
  } else {
    body = icon(kind, c1, c2, line) + deco + (words ? `<text x="200" y="372" text-anchor="middle" ${font} font-size="30" fill="${line}">${words}</text>` : "");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${body}</svg>`;
}
