"use client";

import { motion } from "motion/react";

const LOGO = "/brand/logo-t.png";
const EASE = [0.16, 1, 0.3, 1] as const;

/** Decorative logo: stamps in, then floats gently while a sheen sweeps over it every few seconds. */
export function AnimatedLogo({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none select-none ${className.includes("absolute") ? "" : "relative"} ${className}`}>
      {/* glow */}
      <motion.span
        className="absolute inset-[-25%] rounded-full bg-sun/45 blur-3xl"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: [0, 0.9, 0.6], scale: [0.6, 1.1, 1] }}
        transition={{ delay: 0.35, duration: 1.4, ease: EASE }}
      />
      {/* ink ripple when it lands */}
      <motion.span
        className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink/30"
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: [0, 0.8, 0], scale: [0.5, 0.5, 2.6] }}
        transition={{ delay: 0.75, duration: 1.1, times: [0, 0.05, 1], ease: "easeOut" }}
      />
      {/* stamp in */}
      <motion.div
        className="relative h-full"
        initial={{ opacity: 0, scale: 1.8, rotate: -8, filter: "blur(10px)" }}
        animate={{ opacity: 1, scale: [1.8, 0.94, 1.02, 1], rotate: [-8, 0, 0, 0], filter: "blur(0px)" }}
        transition={{ delay: 0.3, duration: 0.9, times: [0, 0.55, 0.8, 1], ease: EASE }}
      >
        {/* idle float */}
        <motion.div animate={{ y: [0, -8, 0], rotate: [-2, 1.5, -2] }} transition={{ delay: 1.3, duration: 6, repeat: Infinity, ease: "easeInOut" }} className="relative h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="" width={1091} height={572} draggable={false} className="h-full w-auto drop-shadow-[0_14px_24px_rgba(11,11,11,.18)]" />
          <motion.span
            className="absolute inset-0"
            style={{
              WebkitMaskImage: `url(${LOGO})`,
              maskImage: `url(${LOGO})`,
              WebkitMaskSize: "100% 100%",
              maskSize: "100% 100%",
              backgroundImage: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,.9) 50%, transparent 62%)",
              backgroundSize: "260% 100%",
            }}
            initial={{ backgroundPosition: "130% 0" }}
            animate={{ backgroundPosition: ["130% 0", "-30% 0", "-30% 0"] }}
            transition={{ delay: 1.2, duration: 4, times: [0, 0.25, 1], repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}
