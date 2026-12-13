// react-native-svg on Android draws text glyph by glyph, so Arabic letters never join.
// Swapping each letter for its contextual presentation form (U+FE70–U+FEFF) gives
// glyphs that already carry their joins; the library's own bidi pass orders them.

// Letters U+0621–U+064A in order, with how many forms each has (isolated, final, initial, medial).
const COUNTS: [number, number][] = [
  [0x621, 1], [0x622, 2], [0x623, 2], [0x624, 2], [0x625, 2], [0x626, 4], [0x627, 2], [0x628, 4], [0x629, 2],
  [0x62a, 4], [0x62b, 4], [0x62c, 4], [0x62d, 4], [0x62e, 4], [0x62f, 2], [0x630, 2], [0x631, 2], [0x632, 2],
  [0x633, 4], [0x634, 4], [0x635, 4], [0x636, 4], [0x637, 4], [0x638, 4], [0x639, 4], [0x63a, 4],
  [0x641, 4], [0x642, 4], [0x643, 4], [0x644, 4], [0x645, 4], [0x646, 4], [0x647, 4], [0x648, 2], [0x649, 2], [0x64a, 4],
];

const FORMS = new Map<number, { base: number; n: number }>();
{
  let at = 0xfe80;
  for (const [cp, n] of COUNTS) {
    FORMS.set(cp, { base: at, n });
    at += n;
  }
}

const TATWEEL = 0x640;
// lam + alef variants → [isolated, final]
const LAM_ALEF: Record<number, [number, number]> = { 0x622: [0xfef5, 0xfef6], 0x623: [0xfef7, 0xfef8], 0x625: [0xfef9, 0xfefa], 0x627: [0xfefb, 0xfefc] };

const isMark = (cp: number) => (cp >= 0x64b && cp <= 0x65f) || cp === 0x670;
const joinsNext = (cp?: number) => cp === TATWEEL || (cp !== undefined && FORMS.get(cp)?.n === 4);
const joinsPrev = (cp?: number) => cp === TATWEEL || (cp !== undefined && (FORMS.get(cp)?.n ?? 0) >= 2);

export const hasArabic = (s: string) => /[ء-ي]/.test(s);

export function reshape(text: string): string {
  const cps = Array.from(text, (c) => c.codePointAt(0)!);
  // nearest letter on each side, skipping diacritics
  const near = (i: number, step: 1 | -1) => {
    for (let j = i + step; j >= 0 && j < cps.length; j += step) if (!isMark(cps[j])) return cps[j];
    return undefined;
  };
  const nextIndex = (i: number) => {
    for (let j = i + 1; j < cps.length; j++) if (!isMark(cps[j])) return j;
    return -1;
  };

  let out = "";
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    const f = FORMS.get(cp);
    if (!f) {
      out += String.fromCodePoint(cp);
      continue;
    }
    const prev = joinsNext(near(i, -1));
    if (cp === 0x644) {
      const k = nextIndex(i);
      const lig = k >= 0 ? LAM_ALEF[cps[k]] : undefined;
      if (lig) {
        // keep any diacritics that sat between the lam and the alef
        out += String.fromCodePoint(lig[prev ? 1 : 0]) + String.fromCodePoint(...cps.slice(i + 1, k));
        i = k;
        continue;
      }
    }
    const next = f.n === 4 && joinsPrev(near(i, 1));
    const p = prev && f.n >= 2;
    const form = p && next ? 3 : p ? 1 : next ? 2 : 0;
    out += String.fromCodePoint(f.base + Math.min(form, f.n - 1));
  }
  return out;
}

/** Reshape the Arabic in every text node of an SVG string. */
export function reshapeSvg(svg: string): string {
  return svg.replace(/>([^<]+)</g, (whole, body: string) => (hasArabic(body) ? `>${reshape(body)}<` : whole));
}
