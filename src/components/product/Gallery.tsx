"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";

/** Thumbnails rail + large image with hover zoom; on mobile a swipeable strip. */
export function Gallery({ images, alt, badge }: { images: string[]; alt: string; badge?: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const src = images[i];

  return (
    <div className="flex gap-4">
      {images.length > 1 && (
        <div className="hidden w-20 shrink-0 flex-col gap-3 md:flex">
          {images.map((img, k) => (
            <button key={img} type="button" onClick={() => setI(k)} aria-label={`${alt} ${k + 1}`} className={`relative aspect-[4/5] overflow-hidden rounded-xl bg-chalk transition ${k === i ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : "opacity-50 hover:opacity-100"}`}>
              <Image src={img} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="flex-1">
        <div
          className="relative aspect-[4/5] cursor-zoom-in overflow-hidden rounded-3xl bg-chalk"
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onPointerLeave={() => setZoom(null)}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={src}
              className="absolute inset-0"
              initial={{ clipPath: "inset(0 0 0 100%)" }}
              animate={{ clipPath: "inset(0 0 0 0%)" }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
              <Image
                src={src}
                alt={alt}
                fill
                priority={i === 0}
                sizes="(min-width:1024px) 50vw, 100vw"
                className="object-cover transition-transform duration-300"
                style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              />
            </motion.div>
          </AnimatePresence>
          {badge && <span className="absolute start-4 top-4 z-10 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-sun">{badge}</span>}
          {images.length > 1 && <span className="absolute bottom-4 end-4 z-10 hidden rounded-full bg-paper/90 px-3 py-1 text-xs font-semibold tabular-nums backdrop-blur md:block" dir="ltr">{i + 1} / {images.length}</span>}
          {images.length > 1 && (
            <div className="absolute inset-x-4 bottom-4 z-10 flex gap-1.5 md:hidden">
              {images.map((img, k) => (
                <button key={img} type="button" onClick={() => setI(k)} aria-label={`${k + 1}`} className={`h-[3px] flex-1 ${k === i ? "bg-ink" : "bg-ink/20"}`} />
              ))}
            </div>
          )}
          {images.length > 1 && (
            <div className="absolute end-4 top-4 z-10 hidden gap-2 md:flex" dir="ltr">
              <button type="button" onClick={() => setI((i - 1 + images.length) % images.length)} className="grid h-10 w-10 place-items-center rounded-full bg-paper/90 backdrop-blur hover:bg-sun" aria-label="prev">←</button>
              <button type="button" onClick={() => setI((i + 1) % images.length)} className="grid h-10 w-10 place-items-center rounded-full bg-paper/90 backdrop-blur hover:bg-sun" aria-label="next">→</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
