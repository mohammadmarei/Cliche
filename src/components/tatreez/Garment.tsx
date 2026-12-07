// Illustrated garment mockups with an embroidered panel. Used for product images
// (when no photo exists), the cart, and the design studio preview.
import { useId } from "react";
import type { Grid } from "@/lib/tatreez/generate";
import { Stitches } from "./Stitches";

export type GarmentKind = "hoodie" | "tshirt" | "tote" | "cap" | "kuffiyeh" | "jacket" | "bag";

type Props = {
  kind: GarmentKind | string;
  color: string;
  grid: Grid;
  palette: string[];
  className?: string;
  animate?: boolean;
  title?: string;
};

const SHAPES: Record<string, { path: string; panel: { x: number; y: number; width: number; height: number }; details?: string }> = {
  hoodie: {
    path: "M150 62c12-30 88-30 100 0l42 22 62 70-22 108-36-14v156c-64 16-136 16-200 0V248l-36 14-22-108 62-70z",
    details:
      "M150 62c8 34 30 52 50 52s42-18 50-52M188 112v58M212 112v56M128 330c48 14 96 14 144 0l-10-60H138zM100 392c64 14 136 14 200 0",
    panel: { x: 148, y: 128, width: 104, height: 104 },
  },
  tshirt: {
    path: "M140 66c20 22 100 22 120 0l96 46-30 78-46-18v226c-56 14-104 14-160 0V172l-46 18-30-78z",
    details: "M140 66c18 34 102 34 120 0",
    panel: { x: 150, y: 118, width: 100, height: 100 },
  },
  jacket: {
    path: "M140 62c20 18 100 18 120 0l70 30 40 222-40 10-20-150v226h-220V174l-20 150-40-10 40-222z",
    details: "M200 80v318M140 62l60 80 60-80M88 316l40-6M312 316l-40-6",
    panel: { x: 214, y: 140, width: 70, height: 70 },
  },
  tote: {
    path: "M86 150h228l-12 260H98z",
    details: "M140 150c0-90 120-90 120 0M156 150c0-70 88-70 88 0",
    panel: { x: 130, y: 200, width: 140, height: 140 },
  },
  bag: {
    path: "M86 150h228l-12 260H98z",
    details: "M140 150c0-90 120-90 120 0M156 150c0-70 88-70 88 0",
    panel: { x: 130, y: 200, width: 140, height: 140 },
  },
  cap: {
    path: "M86 260c0-100 50-160 114-160s114 60 114 160z M60 262c40-14 240-14 280 0 10 18-4 40-30 42-72 8-148 8-220 0-26-2-40-24-30-42z",
    details: "M200 100v160M200 100c-30 40-40 100-40 160M200 100c30 40 40 100 40 160",
    panel: { x: 160, y: 160, width: 80, height: 80 },
  },
  kuffiyeh: {
    path: "M80 70h240v300l-120 50-120-50z",
    details: "M80 110h240M80 330h240",
    panel: { x: 90, y: 72, width: 220, height: 36 },
  },
};

export function Garment({ kind, color, grid, palette, className, animate, title }: Props) {
  const id = useId().replace(/:/g, "");
  const shape = SHAPES[kind] ?? SHAPES.hoodie;
  const light = isLight(color);
  const stroke = light ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.14)";

  return (
    <svg viewBox="0 0 400 440" className={className} role="img" aria-label={title}>
      <defs>
        <linearGradient id={`shade-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={light ? 0.35 : 0.14} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        {kind === "kuffiyeh" && (
          <pattern id={`net-${id}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M0 8h16M8 0v16" stroke={palette[1] ?? "#121212"} strokeWidth="1.2" opacity=".55" />
            <circle cx="8" cy="8" r="2.2" fill="none" stroke={palette[1] ?? "#121212"} strokeWidth="1.2" opacity=".55" />
          </pattern>
        )}
      </defs>
      <ellipse cx="200" cy="420" rx="130" ry="10" fill="#000" opacity=".12" />
      <path d={shape.path} fill={color} />
      {kind === "kuffiyeh" && <path d={shape.path} fill={`url(#net-${id})`} />}
      <path d={shape.path} fill={`url(#shade-${id})`} />
      {shape.details && <path d={shape.details} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />}
      <Stitches grid={grid} palette={palette} box={shape.panel} animate={animate} duration={1.6} />
    </svg>
  );
}

function isLight(hex: string) {
  const h = hex.replace("#", "");
  if (h.length < 6) return true;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}
