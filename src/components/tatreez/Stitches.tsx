// Renders a tatreez grid as SVG cross-stitches.
// Static: one <path> per thread color (tiny markup).
// Animated: cells stitch in from the center outward (CSS only, works in server components).
import type { Grid } from "@/lib/tatreez/generate";

type Props = {
  grid: Grid;
  palette: string[]; // [fabric, c1, c2, c3]
  cell?: number;
  animate?: boolean;
  duration?: number; // seconds for the whole stitch-in
  showFabric?: boolean;
  className?: string;
  title?: string;
  /** Position when nested inside another <svg> */
  box?: { x: number; y: number; width: number; height: number };
};

const r = (n: number) => Math.round(n * 10) / 10;

function cross(x: number, y: number, s: number, p: number) {
  const x0 = r(x * s + p), y0 = r(y * s + p), x1 = r((x + 1) * s - p), y1 = r((y + 1) * s - p);
  return `M${x0} ${y0}L${x1} ${y1}M${x1} ${y0}L${x0} ${y1}`;
}

export function Stitches({ grid, palette, cell = 10, animate, duration = 2.4, showFabric = false, className, title, box }: Props) {
  const { w, h, cells } = grid;
  const s = cell, p = s * 0.18;
  const common = {
    viewBox: `0 0 ${w * s} ${h * s}`,
    className,
    role: title ? "img" : undefined,
    "aria-label": title,
    "aria-hidden": title ? undefined : true,
    preserveAspectRatio: "xMidYMid meet",
    ...box,
  } as const;
  const strokeWidth = r(s * 0.24);

  if (!animate) {
    const byColor = new Map<number, string[]>();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = cells[y * w + x];
        if (!v) continue;
        if (!byColor.has(v)) byColor.set(v, []);
        byColor.get(v)!.push(cross(x, y, s, p));
      }
    return (
      <svg {...common}>
        {showFabric && <rect width={w * s} height={h * s} fill={palette[0]} />}
        {[...byColor].map(([v, parts]) => (
          <path key={v} d={parts.join("")} stroke={palette[v] ?? palette[1]} strokeWidth={strokeWidth} strokeLinecap="round" fill="none" />
        ))}
      </svg>
    );
  }

  const cx = w / 2, cy = h / 2;
  const maxD = Math.hypot(cx, cy);
  // Bucket cells into rings so each ring is one animated path.
  const RINGS = 24;
  const rings: Map<number, string[]>[] = Array.from({ length: RINGS }, () => new Map());
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = cells[y * w + x];
      if (!v) continue;
      const ring = Math.min(RINGS - 1, Math.floor((Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / maxD) * RINGS));
      const m = rings[ring];
      if (!m.has(v)) m.set(v, []);
      m.get(v)!.push(cross(x, y, s, p));
    }

  return (
    <svg {...common}>
      {showFabric && <rect width={w * s} height={h * s} fill={palette[0]} />}
      {rings.map((m, i) =>
        m.size ? (
          <g key={i} className="stitch-in" style={{ animationDelay: `${((i / RINGS) * duration).toFixed(2)}s` }}>
            {[...m].map(([v, parts]) => (
              <path key={v} d={parts.join("")} stroke={palette[v] ?? palette[1]} strokeWidth={strokeWidth} strokeLinecap="round" fill="none" />
            ))}
          </g>
        ) : null,
      )}
    </svg>
  );
}
