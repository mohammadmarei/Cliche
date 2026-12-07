// Procedural cross-stitch motifs. Each motif is a function on a centered grid
// that returns 0 (empty), 1 (primary thread) or 2 (secondary thread).
// Shapes are inspired by classic Palestinian tatreez motifs (stylised, not reproductions).

export type Cell = 0 | 1 | 2 | 3;
export type MotifFn = (dx: number, dy: number, c: number) => Cell;

export type MotifKey =
  | "star"
  | "diamond"
  | "cypress"
  | "palm"
  | "moon"
  | "amulet"
  | "blossom"
  | "feather";

const star: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const k = Math.round(c * 0.66);
  const inside = (a: number, b: number, s: number) => Math.max(a, b) <= k - s || a + b <= c - s;
  if (inside(ax, ay, 0) && !inside(ax, ay, 1)) return 1;
  if (ax + ay <= Math.max(1, Math.round(c / 3))) return 2;
  if (inside(ax, ay, 2) && !inside(ax, ay, 3)) return 2;
  return 0;
};

const diamond: MotifFn = (dx, dy, c) => {
  const d = Math.abs(dx) + Math.abs(dy);
  if (d === c || d === c - 2) return 1;
  if (d === c - 4) return 2;
  if (d === 0) return 1;
  if (d <= c - 6 && (dx + dy) % 2 === 0) return 2;
  return 0;
};

const cypress: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx);
  const t = dy + c; // 0 at top
  if (t >= 2 * c - 1) return ax <= 1 ? 2 : 0; // trunk
  if (t >= 2 * c - 2) return 0;
  const width = Math.floor(t / 3) + (t % 3);
  if (ax === width) return 1;
  if (ax < width && (t + ax) % 3 === 0) return 2;
  return 0;
};

const palm: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx);
  if (dx === 0 && dy >= -1) return 2; // trunk
  if (dy === c && ax <= 2) return 2; // base
  if (dy < 0 && ax > 0 && ax <= c) {
    const u = ax + dy; // diagonal fronds
    if (u === 1 || u === 4 || u === 7) return 1;
  }
  if (dy === 1 && (ax === 2 || ax === 3)) return 1; // dates
  return 0;
};

const moon: MotifFn = (dx, dy, c) => {
  const d = Math.abs(dx) + Math.abs(dy);
  if (d > c) return 0;
  if (d === c) return 1;
  if (d % 2 === 0) return (Math.abs(dx) % 2 === 0 ? 2 : 1);
  return 0;
};

const amulet: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx);
  const t = dy + c; // 0 at top
  const half = Math.floor(t / 2);
  if (t === 2 * c && ax <= c) return 1; // base line
  if (ax === half) return 1;
  if (t > 3 && ax < half - 1 && ax % 2 === 0 && t % 2 === 1) return 2;
  if (dy === c + 1 || (t === 2 * c - 1 && ax % 2 === 1 && ax < c)) return 2;
  return 0;
};

const blossom: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax + ay <= 1) return 2;
  if ((ax <= 1 && ay <= c && ay >= 2) || (ay <= 1 && ax <= c && ax >= 2)) return 1;
  if (ax === ay && ax >= 2 && ax <= c - 1) return 2;
  if (ax + ay === c && ax > 0 && ay > 0) return 1;
  return 0;
};

const feather: MotifFn = (dx, dy, c) => {
  const ax = Math.abs(dx);
  if (dx === 0) return 2;
  const t = dy + c;
  if (ax <= Math.min(c, Math.floor(t / 1.5)) && (t - ax) % 3 === 0) return 1;
  return 0;
};

export const MOTIFS: Record<MotifKey, MotifFn> = {
  star,
  diamond,
  cypress,
  palm,
  moon,
  amulet,
  blossom,
  feather,
};

export const MOTIF_KEYS = Object.keys(MOTIFS) as MotifKey[];
