"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";

export type DropPoint = { id: string; name: string; city: string; address: string; hours: string; lat: number; lng: number };

const bbox = (lat: number, lng: number, d = 0.012) => `${lng - d * 1.6},${lat - d},${lng + d * 1.6},${lat + d}`;

/** Drop-off points: list on one side, a real OpenStreetMap view of the selected point on the other. */
export function DropMap({ points }: { points: DropPoint[] }) {
  const t = useTranslations("recycle");
  const [sel, setSel] = useState<string | undefined>();
  // local points first (by distance from Ramallah), partners abroad last
  const near = (p: DropPoint) => Math.hypot(p.lat - 31.9, p.lng - 35.2);
  const cities = [...new Set([...points].sort((a, b) => near(a) - near(b)).map((p) => p.city))];
  const first = points.find((p) => p.city === cities[0]);
  const cur = points.find((p) => p.id === sel) ?? first;
  if (!cur) return null;

  return (
    <div className="grid overflow-hidden rounded-3xl border border-ink/10 lg:grid-cols-[380px_1fr]">
      <div className="max-h-[560px] overflow-y-auto p-3">
        {cities.map((city) => (
          <div key={city} className="mb-2">
            <p className="eyebrow px-3 pb-2 pt-3 text-mute">{city}</p>
            {points.filter((p) => p.city === city).map((p) => {
              const on = p.id === cur.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSel(p.id)}
                  className={`relative isolate flex w-full items-start gap-3 rounded-2xl p-3 text-start transition ${on ? "text-paper" : "hover:bg-chalk"}`}
                >
                  {on && <motion.span layoutId="drop-sel" className="absolute inset-0 -z-10 rounded-2xl bg-ink" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${on ? "bg-sun text-ink" : "bg-chalk"}`} aria-hidden>
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.4" /></svg>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{p.name}</span>
                    <span className={`block text-xs ${on ? "text-paper/60" : "text-mute"}`}>{p.address}</span>
                    <span className={`mt-1 inline-block text-xs font-medium ${on ? "text-sun" : "text-ink/60"}`} dir="ltr">{p.hours}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="relative min-h-[420px] bg-chalk">
        <iframe
          key={cur.id}
          title={cur.name}
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox(cur.lat, cur.lng)}&layer=mapnik&marker=${cur.lat},${cur.lng}`}
          className="map-frame absolute inset-0 h-full w-full"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
          <motion.div
            key={cur.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto flex max-w-full items-center gap-4 rounded-2xl bg-paper p-3 pe-4 shadow-[0_18px_40px_-18px_rgba(0,0,0,.45)]"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sun text-lg" aria-hidden>♻</span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{cur.name}</span>
              <span className="block text-xs text-mute">{t("hours")}: <span dir="ltr">{cur.hours}</span></span>
            </span>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${cur.lat},${cur.lng}`}
              target="_blank"
              rel="noreferrer"
              className="ms-2 shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink"
            >
              {t("directions")}
            </a>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
