"use client";

import { memo, useCallback, useEffect, useState } from "react";
import { Mockup } from "@/components/design/Mockup";
import { FABRICS, type Garment } from "@/lib/design-art";

export const KINDS: Garment[] = ["tee", "hoodie", "cap", "tote"];

export type Piece = { id: number; garment: Garment; fabric: string; worn: boolean };

let seq = 0;
export function randomPiece(wornChance = 0.5): Piece {
  return {
    id: ++seq,
    garment: KINDS[Math.floor(Math.random() * KINDS.length)],
    fabric: FABRICS[Math.floor(Math.random() * (FABRICS.length - 1))], // skip the last (yellow) for contrast
    worn: Math.random() < wornChance,
  };
}

// Where the damage goes on each garment (viewBox 500×560).
const HOLES: Record<Garment, [number, number][]> = {
  tee: [[200, 300], [310, 420], [120, 200]],
  hoodie: [[190, 290], [320, 430], [70, 330]],
  tote: [[200, 330], [310, 450], [260, 260]],
  cap: [[200, 220], [320, 250], [160, 280]],
};

/** A garment drawn with the studio mockups; worn pieces get holes, stains, a tear and faded colour. */
export const PieceArt = memo(function PieceArt({ piece, className = "" }: { piece: Piece; className?: string }) {
  const [a, b, c] = HOLES[piece.garment];
  return (
    <div className={`relative ${className}`} style={piece.worn ? { filter: "saturate(.45) contrast(.9) brightness(1.05)" } : undefined}>
      <Mockup garment={piece.garment} fabric={piece.fabric} className="h-full w-full" />
      {piece.worn && (
        <svg viewBox="0 0 500 560" className="absolute inset-0 h-full w-full" aria-hidden>
          {/* stains */}
          <ellipse cx={b[0]} cy={b[1]} rx="46" ry="30" fill="#7a5a2b" opacity="0.38" transform={`rotate(-18 ${b[0]} ${b[1]})`} />
          <ellipse cx={b[0] + 30} cy={b[1] - 26} rx="16" ry="12" fill="#7a5a2b" opacity="0.3" />
          {/* holes */}
          {[a, c].map(([x, y], i) => (
            <path
              key={i}
              d={`M${x - 26} ${y} l14 -18 l18 6 l16 -10 l8 20 l-10 18 l-20 4 l-16 -6 Z`}
              fill="#f3f3f3"
              stroke="#3b2f22"
              strokeWidth="3"
              strokeLinejoin="round"
              transform={`scale(${i ? 0.7 : 1})`}
              style={{ transformOrigin: `${x}px ${y}px` }}
            />
          ))}
          {/* tear + loose threads */}
          <path d={`M${a[0] + 40} ${a[1] + 60} l14 -10 l-6 18 l16 -8 l-4 20`} fill="none" stroke="#3b2f22" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${c[0]} ${c[1] + 24} q6 18 -4 30 M${c[0] + 8} ${c[1] + 22} q10 14 4 28`} fill="none" stroke="#3b2f22" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
});

/** Best score kept in localStorage. `lower` = lower is better (e.g. moves). */
export function useBest(key: string, lower = false) {
  const [best, setBest] = useState<number | null>(null);
  useEffect(() => {
    const v = localStorage.getItem(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from storage
    if (v) setBest(Number(v));
  }, [key]);
  const submit = useCallback(
    (score: number) => {
      const better = best === null || (lower ? score < best : score > best);
      if (better) {
        localStorage.setItem(key, String(score));
        setBest(score);
      }
      return better;
    },
    [best, key, lower],
  );
  return [best, submit] as const;
}

export function Stat({ label, value, accent = false }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-2xl px-4 py-2.5 ${accent ? "bg-sun" : "bg-chalk"}`}>
      <p className="text-[11px] font-semibold text-ink/55">{label}</p>
      <p className="display text-2xl leading-tight tabular-nums" dir="ltr">{value}</p>
    </div>
  );
}

export function Hearts({ lives, max = 3 }: { lives: number; max?: number }) {
  return (
    <div className="flex gap-1" dir="ltr" aria-label={`${lives}/${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`h-6 w-6 transition ${i < lives ? "text-ink" : "text-ink/15"}`} aria-hidden>
          <path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3.3 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.7 0 6.1 3.8 4.6 7.2C19.5 16.4 12 21 12 21Z" />
        </svg>
      ))}
    </div>
  );
}
