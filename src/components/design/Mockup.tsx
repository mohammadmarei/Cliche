"use client";

import { useId } from "react";
import { isDark, type Garment } from "@/lib/design-art";

/**
 * Photo-like garment mockups drawn in SVG: fabric colour + knit texture + soft folds,
 * edge shading, rib cuffs, seams and stitching. The artwork is placed *under* the
 * shading layers so folds and light pass over the print like on a real piece.
 * Every garment has several views (front, back, sides); side views can be mirrored.
 */

export type View = "front" | "back" | "left" | "right" | "side";
export const VIEWS: Record<Garment, View[]> = {
  hoodie: ["front", "back", "left", "right"],
  tee: ["front", "back", "left", "right"],
  tote: ["front", "back"],
  cap: ["front", "side", "back"],
};

type Part = { d: string; rib?: boolean; inner?: boolean };
type Spec = {
  parts: Part[];
  seams: string[];
  stitches: string[];
  dark: string[]; // fold shadows
  light: string[]; // fold highlights
  glow: [number, number, number, number]; // big soft highlight ellipse
  area: [number, number, number, number]; // print area x, y, w, h (unmirrored drawing)
  ground: [number, number];
  mirror?: boolean;
  stretch?: number; // horizontal widening around x=255 (profile views)
  extra?: "hoodieFront" | "hoodieSide" | "teeFront" | "capFront" | "capBack";
};

// ---------- hoodie ----------
const HOODIE_ARMS: Part[] = [
  { d: "M112 142 C84 148 64 170 58 205 L42 452 L94 458 L114 240 Z" },
  { d: "M388 142 C416 148 436 170 442 205 L458 452 L406 458 L386 240 Z" },
  { d: "M42 452 L94 458 L92 494 C76 496 58 494 44 490 Z", rib: true },
  { d: "M458 452 L406 458 L408 494 C424 496 442 494 456 490 Z", rib: true },
  { d: "M112 142 C150 124 200 116 250 116 C300 116 350 124 388 142 L386 240 L386 500 L114 500 L114 240 Z" },
  { d: "M114 498 L386 498 L386 532 C300 538 200 538 114 532 Z", rib: true },
];
const HOODIE_FOLDS = [
  "M120 250 C150 266 160 302 150 334", "M380 250 C350 266 340 302 350 334",
  "M60 300 C74 312 86 314 102 306", "M56 344 C70 356 86 356 100 346", "M52 400 C66 410 84 410 98 402",
  "M440 300 C426 312 414 314 398 306", "M444 344 C430 356 414 356 400 346", "M448 400 C434 410 416 410 402 402",
  "M136 488 C180 476 220 486 250 480 C290 474 330 486 366 488",
];

const HOODIE: Spec = {
  parts: [
    ...HOODIE_ARMS,
    { d: "M158 152 C148 82 194 30 250 30 C306 30 352 82 342 152 C320 172 288 182 250 188 C212 182 180 172 158 152 Z" },
    { d: "M190 142 C186 90 214 60 250 60 C286 60 314 90 310 142 C298 164 276 180 250 190 C224 180 202 164 190 142 Z", inner: true },
  ],
  seams: [
    "M114 240 L114 498", "M386 240 L386 498",
    "M168 372 L332 372 C342 402 354 432 368 462 L368 478 L132 478 L132 462 C146 432 158 402 168 372 Z",
    "M250 30 C246 50 246 56 250 60",
  ],
  stitches: ["M172 380 L328 380", "M120 506 L380 506", "M48 460 L92 466", "M452 460 L408 466", "M196 146 C208 168 228 182 250 192 C272 182 292 168 304 146"],
  dark: [...HOODIE_FOLDS, "M200 350 C196 400 204 440 198 480", "M304 350 C308 400 298 440 302 480", "M132 470 L368 470"],
  light: ["M150 206 C170 262 168 322 176 362", "M350 206 C330 262 332 322 324 362", "M74 220 C68 300 62 380 58 440", "M426 220 C432 300 438 380 442 440", "M210 40 C230 34 270 34 290 40"],
  glow: [250, 250, 110, 120],
  area: [192, 262, 116, 104],
  ground: [250, 545],
  extra: "hoodieFront",
};

const HOODIE_BACK: Spec = {
  parts: [...HOODIE_ARMS, { d: "M164 150 C152 74 198 30 250 30 C302 30 348 74 336 150 C330 196 296 228 250 232 C204 228 170 196 164 150 Z" }],
  seams: ["M114 240 L114 498", "M386 240 L386 498", "M250 30 L250 232"],
  stitches: ["M120 506 L380 506", "M48 460 L92 466", "M452 460 L408 466"],
  dark: [...HOODIE_FOLDS, "M176 204 C210 240 290 240 324 204", "M250 250 C246 320 254 400 250 480"],
  light: ["M150 236 C170 292 168 352 176 392", "M350 236 C330 292 332 352 324 392", "M74 220 C68 300 62 380 58 440", "M426 220 C432 300 438 380 442 440", "M204 60 C192 100 192 140 202 180"],
  glow: [250, 340, 120, 130],
  area: [172, 258, 156, 156],
  ground: [250, 545],
};

const HOODIE_SIDE: Spec = {
  parts: [
    { d: "M196 156 C204 132 232 120 262 120 C292 122 312 136 318 162 L322 500 L188 500 Z" },
    { d: "M188 498 L322 498 L322 532 C280 538 228 538 188 532 Z", rib: true },
    { d: "M198 164 C176 112 186 52 236 34 C284 20 322 48 326 96 C330 128 322 152 306 170 C282 160 240 158 198 164 Z" },
    { d: "M302 64 C322 88 326 128 310 164 C298 142 294 100 302 64 Z", inner: true },
    { d: "M224 152 C252 138 292 142 302 172 L312 440 C296 450 262 452 240 446 L228 200 C224 182 222 166 224 152 Z" },
    { d: "M240 446 L312 440 L314 478 C292 484 262 484 242 480 Z", rib: true },
  ],
  seams: ["M226 156 C250 146 284 146 300 166", "M236 36 C220 80 216 120 218 158"],
  stitches: ["M192 506 L318 506", "M244 456 L310 450"],
  dark: ["M230 210 C234 300 238 380 242 440", "M232 320 C250 330 280 330 306 322", "M236 362 C256 374 284 374 308 364", "M316 180 L320 490", "M206 162 C240 152 280 154 306 170", "M194 200 L190 490"],
  light: ["M268 172 C272 250 278 340 282 430", "M236 52 C214 72 204 112 206 150"],
  glow: [262, 240, 60, 110],
  area: [236, 188, 64, 92],
  ground: [255, 545],
  stretch: 1.6,
  extra: "hoodieSide",
};

// ---------- tee ----------
const TEE_ARMS: Part[] = [
  { d: "M150 88 C120 96 96 116 80 146 L42 238 L118 268 L128 212 L130 112 C132 100 138 92 150 88 Z" },
  { d: "M350 88 C380 96 404 116 420 146 L458 238 L382 268 L372 212 L370 112 C368 100 362 92 350 88 Z" },
];
const TEE_FOLDS = [
  "M134 222 C162 250 176 290 170 330", "M366 222 C338 250 324 290 330 330",
  "M92 160 C104 190 108 216 114 246", "M408 160 C396 190 392 216 386 246",
  "M150 470 C168 442 176 412 170 382", "M350 470 C332 442 324 412 330 382",
  "M140 520 C200 508 300 510 360 520",
];
const TEE_LIGHT = ["M160 130 C180 200 176 280 186 340", "M340 130 C320 200 324 280 314 340", "M70 190 C82 214 94 232 106 248", "M430 190 C418 214 406 232 394 248"];
const TEE_SEAMS = ["M150 88 C138 92 132 100 130 112 L128 212", "M350 88 C362 92 368 100 370 112 L372 212", "M200 70 L150 88", "M300 70 L350 88"];

const TEE: Spec = {
  parts: [
    ...TEE_ARMS,
    { d: "M200 70 C214 100 230 108 250 108 C270 108 286 100 300 70 L350 88 C362 92 368 100 370 112 L372 212 L370 528 C290 536 210 536 130 528 L128 212 L130 112 C132 100 138 92 150 88 Z" },
    { d: "M200 70 C216 62 232 58 250 58 C268 58 284 62 300 70 C286 100 270 108 250 108 C230 108 214 100 200 70 Z", inner: true },
  ],
  seams: TEE_SEAMS,
  stitches: ["M50 226 L122 256", "M450 226 L378 256", "M134 516 C210 524 290 524 366 516", "M208 76 C220 98 234 104 250 104 C266 104 280 98 292 76"],
  dark: TEE_FOLDS,
  light: TEE_LIGHT,
  glow: [250, 230, 110, 140],
  area: [175, 150, 150, 160],
  ground: [250, 545],
  extra: "teeFront",
};

const TEE_BACK: Spec = {
  parts: [
    ...TEE_ARMS,
    { d: "M200 70 C218 80 234 84 250 84 C266 84 282 80 300 70 L350 88 C362 92 368 100 370 112 L372 212 L370 528 C290 536 210 536 130 528 L128 212 L130 112 C132 100 138 92 150 88 Z" },
  ],
  seams: TEE_SEAMS,
  stitches: ["M50 226 L122 256", "M450 226 L378 256", "M134 516 C210 524 290 524 366 516", "M204 76 C220 88 236 92 250 92 C264 92 280 88 296 76"],
  dark: TEE_FOLDS,
  light: TEE_LIGHT,
  glow: [250, 260, 110, 150],
  area: [168, 134, 164, 184],
  ground: [250, 545],
};

const TEE_SIDE: Spec = {
  parts: [
    { d: "M196 96 C212 84 242 80 268 84 C292 88 306 100 310 116 L316 528 C280 534 226 534 190 528 Z" },
    { d: "M210 90 C226 78 252 74 276 80 C266 90 238 94 210 90 Z", inner: true },
    { d: "M214 100 C246 86 292 94 308 124 L330 238 C300 254 262 258 236 248 L222 160 C218 132 214 114 214 100 Z" },
  ],
  seams: ["M220 104 C250 94 290 100 306 124"],
  stitches: ["M240 238 C266 246 300 244 326 228", "M194 516 C230 522 280 522 312 516"],
  dark: ["M228 170 C232 200 236 226 240 246", "M312 140 L326 232", "M314 280 L316 520", "M200 130 L196 520", "M206 460 C230 440 280 440 310 456"],
  light: ["M262 110 C270 150 280 190 290 240", "M252 300 C254 380 258 450 256 520"],
  glow: [258, 300, 60, 140],
  area: [246, 130, 58, 72],
  ground: [252, 545],
  stretch: 1.6,
};

// ---------- tote ----------
const TOTE: Spec = {
  parts: [{ d: "M100 190 L400 190 L410 530 C330 538 170 538 90 530 Z" }],
  seams: ["M100 222 L400 222"],
  stitches: ["M102 212 L398 212", "M94 520 C170 528 330 528 406 520", "M162 194 L184 194 L184 230 L162 230 Z M162 194 L184 230 M184 194 L162 230", "M316 194 L338 194 L338 230 L316 230 Z M316 194 L338 230 M338 194 L316 230"],
  dark: ["M180 240 C176 330 184 430 178 520", "M330 240 C334 340 326 440 332 520", "M96 500 C160 516 340 516 404 500", "M108 200 L392 200"],
  light: ["M140 240 C136 340 142 440 136 520", "M260 236 C256 330 266 430 258 520"],
  glow: [240, 330, 120, 150],
  area: [150, 262, 200, 200],
  ground: [250, 545],
};
const TOTE_BACK: Spec = { ...TOTE, dark: ["M200 240 C196 330 204 430 198 520", "M320 240 C324 340 316 440 322 520", "M96 500 C160 516 340 516 404 500", "M108 200 L392 200"], light: ["M160 240 C156 340 162 440 156 520", "M290 236 C286 330 296 430 288 520"] };

// ---------- cap ----------
const CAP: Spec = {
  parts: [
    // crown, three-quarter view (front panels facing the viewer, back to the left)
    { d: "M112 304 C100 192 172 118 268 118 C352 120 404 180 408 262 C410 288 404 302 396 308 C300 322 196 320 112 304 Z" },
    // visor sticking out forward-right
    { d: "M240 306 C310 318 372 314 398 298 C444 302 478 320 482 342 C484 362 452 372 398 368 C334 364 274 344 240 318 Z" },
  ],
  seams: ["M268 119 C300 170 322 240 334 312", "M268 119 C232 170 212 240 204 312", "M268 119 C196 130 146 192 128 262", "M240 306 C310 318 372 314 398 298"],
  stitches: ["M254 318 C316 334 380 334 410 316", "M290 342 C350 358 424 362 466 350", "M122 296 C200 310 300 312 390 300"],
  dark: ["M246 314 C316 332 384 330 404 306", "M140 200 C118 240 120 280 126 300", "M300 356 C360 370 430 372 476 352", "M380 170 C400 210 406 250 404 290"],
  light: ["M236 142 C206 172 194 222 194 272", "M320 324 C374 338 428 344 462 340"],
  glow: [250, 196, 72, 56],
  area: [222, 190, 98, 90],
  ground: [290, 388],
  extra: "capFront",
};
const CAP_SIDE: Spec = { ...CAP, area: [136, 196, 66, 66], mirror: true };
const CAP_BACK: Spec = {
  parts: [
    { d: "M112 320 C104 210 170 140 250 136 C330 140 396 210 388 320 C330 334 170 334 112 320 Z" },
    { d: "M198 326 C200 290 222 266 250 266 C278 266 300 290 302 326 C268 330 232 330 198 326 Z", inner: true },
  ],
  seams: ["M250 137 L250 266", "M250 137 C200 160 170 230 162 322", "M250 137 C300 160 330 230 338 322", "M112 320 C170 334 330 334 388 320"],
  stitches: ["M124 310 C180 322 320 322 376 310", "M208 318 C210 292 228 276 250 276 C272 276 290 292 292 318"],
  dark: ["M140 200 C120 240 116 280 118 316", "M360 200 C380 240 384 280 382 316", "M196 326 C230 336 270 336 304 326"],
  light: ["M210 160 C190 200 180 250 182 300"],
  glow: [250, 200, 80, 60],
  area: [206, 170, 88, 80],
  ground: [250, 350],
  extra: "capBack",
};

const SPECS: Record<Garment, Partial<Record<View, Spec>>> = {
  hoodie: { front: HOODIE, back: HOODIE_BACK, left: { ...HOODIE_SIDE, mirror: true }, right: HOODIE_SIDE },
  tee: { front: TEE, back: TEE_BACK, left: { ...TEE_SIDE, mirror: true }, right: TEE_SIDE },
  tote: { front: TOTE, back: TOTE_BACK },
  cap: { front: CAP, side: CAP_SIDE, back: CAP_BACK },
};

export function Mockup({ garment, view = "front", fabric, art, scale = 1, className = "" }: { garment: Garment; view?: View; fabric: string; art?: string; scale?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const s = SPECS[garment][view] ?? SPECS[garment].front!;
  const dark = isDark(fabric);
  const shadeOp = dark ? 0.55 : 0.12;
  const lightOp = dark ? 0.14 : 0.45;
  const stitchCol = dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.22)";
  const k = s.stretch ?? 1;
  const [ax0, y, w0, h] = s.area;
  const ax = 255 + (ax0 - 255) * k, w = w0 * k;
  const x = s.mirror ? 500 - ax - w : ax; // the print itself is never mirrored
  const sw = w * scale, sh = h * scale;
  const id = (k: string) => `${k}-${uid}`;
  const flip = [s.mirror ? "translate(500 0) scale(-1 1)" : "", k !== 1 ? `translate(255 0) scale(${k} 1) translate(-255 0)` : ""].join(" ").trim() || undefined;
  const ground = s.mirror ? 500 - s.ground[0] : s.ground[0];

  return (
    <svg viewBox="0 0 500 560" className={className} role="img" aria-label={`${garment} ${view}`}>
      <defs>
        <clipPath id={id("clip")}>
          {s.parts.map((p, i) => <path key={i} d={p.d} />)}
        </clipPath>
        <filter id={id("blur")} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id={id("blur2")} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id={id("edge")} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="11" /></filter>
        <filter id={id("knit")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <pattern id={id("rib")} width="5" height="10" patternUnits="userSpaceOnUse">
          <rect width="2" height="10" fill="#000" opacity={dark ? 0.35 : 0.1} />
          <rect x="2" width="1" height="10" fill="#fff" opacity={dark ? 0.06 : 0.25} />
        </pattern>
        <radialGradient id={id("inner")} cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx={ground} cy={s.ground[1]} rx={view === "left" || view === "right" ? 140 : 175} ry="12" fill="#000" opacity="0.18" filter={`url(#${id("blur")})`} />

      {/* tote handles sit behind/above the bag */}
      {garment === "tote" && (
        <g fill="none" strokeLinecap="round">
          <path d="M186 192 C184 104 214 70 250 70 C286 70 316 104 314 192" stroke={fabric} strokeWidth="17" />
          <path d="M186 192 C184 104 214 70 250 70 C286 70 316 104 314 192" stroke="#000" strokeOpacity={dark ? 0.5 : 0.28} strokeWidth="17" />
          <path d="M170 192 C166 90 200 48 250 48 C300 48 334 90 330 192" stroke="#000" strokeOpacity="0.25" strokeWidth="20" />
          <path d="M170 192 C166 90 200 48 250 48 C300 48 334 90 330 192" stroke={fabric} strokeWidth="17" />
          <path d="M170 192 C166 90 200 48 250 48 C300 48 334 90 330 192" stroke={stitchCol} strokeWidth="1.2" strokeDasharray="4 4" />
        </g>
      )}

      {/* fabric */}
      <g transform={flip}>
        {s.parts.map((p, i) => (
          <g key={i}>
            <path d={p.d} fill={fabric} />
            {p.rib && <path d={p.d} fill={`url(#${id("rib")})`} />}
            {p.inner && <path d={p.d} fill={`url(#${id("inner")})`} />}
          </g>
        ))}
      </g>

      {/* print */}
      {art && <image href={art} x={x + (w - sw) / 2} y={y + (h - sh) / 2} width={sw} height={sh} preserveAspectRatio="xMidYMid meet" opacity="0.96" />}

      <g transform={flip}>
        {/* light & shadow, clipped to the garment so they also pass over the print */}
        <g clipPath={`url(#${id("clip")})`}>
          <rect width="500" height="560" filter={`url(#${id("knit")})`} opacity={dark ? 0.08 : 0.06} style={{ mixBlendMode: "overlay" }} />
          <ellipse cx={s.glow[0]} cy={s.glow[1]} rx={s.glow[2]} ry={s.glow[3]} fill="#fff" opacity={lightOp * 0.6} filter={`url(#${id("blur2")})`} />
          <g fill="none" strokeLinecap="round" filter={`url(#${id("blur")})`}>
            {s.dark.map((d, i) => <path key={i} d={d} stroke="#000" strokeOpacity={shadeOp} strokeWidth="14" />)}
            {s.light.map((d, i) => <path key={i} d={d} stroke="#fff" strokeOpacity={lightOp} strokeWidth="16" />)}
          </g>
          {/* rounded volume at the edges */}
          <g fill="none" stroke="#000" strokeOpacity={dark ? 0.6 : 0.16} strokeWidth="26" filter={`url(#${id("edge")})`}>
            {s.parts.map((p, i) => <path key={i} d={p.d} />)}
          </g>
        </g>

        {/* construction details */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {s.seams.map((d, i) => <path key={i} d={d} stroke="#000" strokeOpacity={dark ? 0.6 : 0.18} strokeWidth="1.6" />)}
          {s.stitches.map((d, i) => <path key={i} d={d} stroke={stitchCol} strokeWidth="1.2" strokeDasharray="4 4" />)}
          {s.parts.map((p, i) => <path key={i} d={p.d} stroke="#000" strokeOpacity={dark ? 0.5 : 0.14} strokeWidth="1.2" />)}
        </g>

        {s.extra === "hoodieFront" && (
          <g strokeLinecap="round" fill="none">
            <circle cx="230" cy="186" r="4" fill="#000" fillOpacity="0.5" stroke={dark ? "#777" : "#bbb"} strokeWidth="1.5" />
            <circle cx="270" cy="186" r="4" fill="#000" fillOpacity="0.5" stroke={dark ? "#777" : "#bbb"} strokeWidth="1.5" />
            {["M230 186 C229 206 227 224 228 244", "M270 186 C271 208 273 228 272 250"].map((d) => (
              <Cord key={d} d={d} dark={dark} fabric={fabric} blur={`url(#${id("blur")})`} />
            ))}
            <rect x="224.5" y="240" width="7" height="13" rx="2" fill={dark ? "#555" : "#cfcfcf"} />
            <rect x="268.5" y="246" width="7" height="13" rx="2" fill={dark ? "#555" : "#cfcfcf"} />
            <path d="M168 374 C158 402 146 432 132 462" stroke="#000" strokeOpacity={shadeOp} strokeWidth="6" filter={`url(#${id("blur")})`} />
            <path d="M332 374 C342 402 354 432 368 462" stroke="#000" strokeOpacity={shadeOp} strokeWidth="6" filter={`url(#${id("blur")})`} />
            <rect x="241" y="64" width="18" height="9" rx="1" fill={dark ? "#ddd" : "#222"} opacity="0.75" />
          </g>
        )}
        {s.extra === "hoodieSide" && (
          <g strokeLinecap="round" fill="none">
            <Cord d="M314 164 C318 200 320 232 318 262" dark={dark} fabric={fabric} blur={`url(#${id("blur")})`} />
            <rect x="314.5" y="258" width="7" height="13" rx="2" fill={dark ? "#555" : "#cfcfcf"} />
          </g>
        )}
        {s.extra === "teeFront" && <rect x="241" y="62" width="18" height="9" rx="1" fill={dark ? "#ddd" : "#222"} opacity="0.75" />}
        {s.extra === "capFront" && (
          <g>
            <ellipse cx="268" cy="119" rx="13" ry="6" fill={fabric} />
            <ellipse cx="268" cy="119" rx="13" ry="6" fill="#000" fillOpacity={dark ? 0.3 : 0.15} stroke="#000" strokeOpacity="0.3" />
            {[[226, 168], [352, 176]].map(([cx, cy]) => (
              <g key={cx}>
                <ellipse cx={cx} cy={cy} rx="5" ry="4" fill="#000" fillOpacity="0.55" />
                <ellipse cx={cx} cy={cy} rx="5" ry="4" fill="none" stroke={stitchCol} strokeWidth="1.5" />
              </g>
            ))}
          </g>
        )}
        {s.extra === "capBack" && (
          <g>
            <ellipse cx="250" cy="137" rx="13" ry="6" fill={fabric} />
            <ellipse cx="250" cy="137" rx="13" ry="6" fill="#000" fillOpacity={dark ? 0.3 : 0.15} stroke="#000" strokeOpacity="0.3" />
            {/* adjustable strap + buckle across the opening */}
            <rect x="194" y="300" width="112" height="14" rx="4" fill={fabric} />
            <rect x="194" y="300" width="112" height="14" rx="4" fill="#000" fillOpacity={dark ? 0.35 : 0.18} stroke="#000" strokeOpacity="0.3" />
            <rect x="238" y="295" width="24" height="24" rx="4" fill="none" stroke={dark ? "#9a9a9a" : "#8a8a8a"} strokeWidth="3" />
            {[[176, 186], [324, 186]].map(([cx, cy]) => (
              <ellipse key={cx} cx={cx} cy={cy} rx="5" ry="4" fill="#000" fillOpacity="0.55" />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}

function Cord({ d, dark, fabric, blur }: { d: string; dark: boolean; fabric: string; blur: string }) {
  return (
    <g>
      <path d={d} stroke="#000" strokeOpacity="0.35" strokeWidth="6.5" transform="translate(2 3)" filter={blur} />
      <path d={d} stroke={dark ? "#2a2a2a" : fabric} strokeWidth="5" />
      <path d={d} stroke="#000" strokeOpacity={dark ? 0.2 : 0.12} strokeWidth="5" />
      <path d={d} stroke="#fff" strokeOpacity={dark ? 0.12 : 0.35} strokeWidth="1.5" transform="translate(-1 0)" />
    </g>
  );
}
