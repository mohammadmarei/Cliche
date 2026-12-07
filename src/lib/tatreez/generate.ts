// Procedural tatreez composer: lays motifs out on a symmetric grid
// (central medallion, four satellites, corner accents, chevron borders).
import { MOTIFS, MOTIF_KEYS, type Cell, type MotifKey } from "./motifs";

export type Grid = { w: number; h: number; cells: Uint8Array }; // values index into palette (0 = fabric)

export type DesignParams = {
  motifs: MotifKey[]; // first = medallion, then satellites/corners
  seed: number;
  density: 1 | 2 | 3;
  size?: number; // grid side, odd
};

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyGrid(w: number, h = w): Grid {
  return { w, h, cells: new Uint8Array(w * h) };
}

export function stamp(grid: Grid, key: MotifKey, cx: number, cy: number, size: number, colorA = 1, colorB = 2, flip = false) {
  const fn = MOTIFS[key];
  const c = Math.floor(size / 2);
  for (let dy = -c; dy <= c + 1; dy++) {
    for (let dx = -c; dx <= c; dx++) {
      const v: Cell = fn(dx, flip ? -dy : dy, c);
      if (!v) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) continue;
      grid.cells[y * grid.w + x] = v === 1 ? colorA : v === 2 ? colorB : 3;
    }
  }
}

function border(grid: Grid, y0: number, color: number, accent: number) {
  for (let x = 0; x < grid.w; x++) {
    const z = Math.abs(((x + 2) % 6) - 3); // zigzag 0..3
    grid.cells[(y0 + z) * grid.w + x] = color;
    if (z === 3 && x % 12 === 1) grid.cells[(y0 + 1) * grid.w + x] = accent;
  }
}

export function generate({ motifs, seed, density, size = 61 }: DesignParams): Grid {
  const r = rng(seed);
  const pick = () => motifs[Math.floor(r() * motifs.length)] ?? "star";
  const g = emptyGrid(size);
  const c = Math.floor(size / 2);

  // borders top & bottom
  border(g, 1, 2, 1);
  border(g, size - 5, 2, 1);

  // central medallion
  const main = motifs[0] ?? "star";
  stamp(g, main, c, c, 21, 1, 2);

  // satellites (N, S, E, W)
  const sat = pick();
  const off = 18;
  stamp(g, sat, c, c - off, 9, 2, 1);
  stamp(g, sat, c, c + off, 9, 2, 1, true);
  stamp(g, sat, c - off, c, 9, 2, 1);
  stamp(g, sat, c + off, c, 9, 2, 1);

  // corner accents
  const corner = pick();
  const k = 17;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    stamp(g, corner, c + sx * k, c + sy * k, 7, 1, 3, sy > 0);
  }

  if (density >= 2) {
    // ring of tiny diamonds
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      stamp(g, "diamond", Math.round(c + Math.cos(a) * 25), Math.round(c + Math.sin(a) * 25), 5, 3, 2);
    }
  }
  if (density >= 3) {
    const extra = pick();
    for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      stamp(g, extra, c + sx * 9 + sy * 9, c + sy * 9 - sx * 9, 5, 3, 1);
    }
  }
  return g;
}

/** A strip of repeated motifs — used for animated borders and product mockups. */
export function band(keys: MotifKey[], count: number, motifSize = 9, gap = 2): Grid {
  const w = count * (motifSize + gap) + gap;
  const g = emptyGrid(w, motifSize + 3);
  for (let i = 0; i < count; i++) {
    const key = keys[i % keys.length];
    stamp(g, key, gap + i * (motifSize + gap) + Math.floor(motifSize / 2), Math.floor(motifSize / 2) + 1, motifSize, i % 2 ? 2 : 1, i % 2 ? 1 : 2);
  }
  return g;
}

export function single(key: MotifKey, size = 13): Grid {
  const g = emptyGrid(size + 2, size + 3);
  stamp(g, key, Math.floor((size + 2) / 2), Math.floor(size / 2) + 1, size);
  return g;
}

export { MOTIF_KEYS };
