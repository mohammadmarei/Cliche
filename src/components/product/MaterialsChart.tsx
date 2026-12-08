"use client";

import { motion } from "motion/react";

// Brand palette only: black, yellow and greys.
const PALETTE = ["#0b0b0b", "#ffe600", "#9b9b9b", "#d6d6d6", "#555555"];

export type MaterialSlice = { label: string; percent: number; color: string; eco: boolean };

export function MaterialsChart({ slices, ecoLabel }: { slices: MaterialSlice[]; ecoLabel: string }) {
  const R = 52, C = 2 * Math.PI * R;
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((n, s) => n + (s.percent / 100) * C, 0));
  const ecoShare = slices.filter((s) => s.eco).reduce((n, s) => n + s.percent, 0);

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="relative mx-auto h-44 w-44 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(0,0,0,.06)" strokeWidth="20" />
          {slices.map((s, i) => {
            const len = (s.percent / 100) * C;
            const offset = -starts[i];
            return (
              <motion.circle
                key={s.label}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={PALETTE[i % PALETTE.length]}
                strokeWidth="20"
                strokeDasharray={`${len} ${C}`}
                strokeDashoffset={offset}
                initial={{ strokeDasharray: `0 ${C}` }}
                whileInView={{ strokeDasharray: `${len} ${C}` }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: i * 0.15 }}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div className="max-w-[5.75rem]">
            <div className="font-display text-3xl leading-none text-ink" dir="ltr">{ecoShare}%</div>
            <div className="mt-1 text-[10px] font-semibold leading-tight text-ink/55 text-balance">{ecoLabel}</div>
          </div>
        </div>
      </div>
      <ul className="flex-1 space-y-3">
        {slices.map((s, i) => (
          <li key={s.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className="h-3 w-3 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                {s.label}
                {s.eco && <span className="rounded-full bg-sun px-2 py-0.5 text-[10px] font-semibold text-ink">ECO</span>}
              </span>
              <span className="font-bold" dir="ltr">{s.percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden bg-ink/10">
              <motion.div
                className="h-full"
                style={{ background: PALETTE[i % PALETTE.length] }}
                initial={{ width: 0 }}
                whileInView={{ width: `${s.percent}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: i * 0.15 }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
