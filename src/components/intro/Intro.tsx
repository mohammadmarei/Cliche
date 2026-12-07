"use client";

// Opening sequence, inspired by the name: a "cliché" is a printing plate.
// 1. a yellow line draws across the dark screen, 2. the logo is pressed down onto it
// like a stamp (ink ripple), 3. a light sheen runs over the logo, 4. the tagline
// types in, 5. the screen splits open onto the site.
// Shown once per visit (sessionStorage). Skip with the button or ?nointro.
import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useTranslations } from "next-intl";
import { INTRO_KEY as KEY } from "./intro-script";

const EASE = [0.16, 1, 0.3, 1] as const;
const SPLIT = [0.76, 0, 0.24, 1] as const;
const DURATION = 3.6;
const LOGO = "/brand/logo-t.png";

export function Intro() {
  const t = useTranslations("intro");
  const [show, setShow] = useState(true);
  const progress = useMotionValue(0);
  const count = useTransform(progress, (v) => String(Math.round(v)).padStart(3, "0"));
  const bar = useTransform(progress, (v) => `${v}%`);

  useEffect(() => {
    if (sessionStorage.getItem(KEY)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from storage
      setShow(false);
      return;
    }
    document.body.style.overflow = "hidden";
    const controls = animate(progress, 100, { duration: DURATION - 0.3, ease: [0.65, 0, 0.35, 1] });
    const timer = setTimeout(close, DURATION * 1000);
    return () => { clearTimeout(timer); controls.stop(); };
  }, [progress]);

  function close() {
    sessionStorage.setItem(KEY, "1");
    document.body.style.overflow = "";
    setShow(false);
  }

  const tagline = t("tagline");

  return (
    <AnimatePresence>
      {show && (
        <motion.div className="intro fixed inset-0 z-[100]" exit={{ pointerEvents: "none" }} transition={{ duration: 1.1 }}>
          {/* the two halves that split open */}
          <motion.div className="grain absolute inset-x-0 top-0 h-1/2 bg-ink" exit={{ y: "-100%" }} transition={{ duration: 1, ease: SPLIT, delay: 0.15 }} />
          <motion.div className="grain absolute inset-x-0 bottom-0 h-1/2 bg-ink" exit={{ y: "100%" }} transition={{ duration: 1, ease: SPLIT, delay: 0.15 }} />

          <motion.div className="relative flex h-full flex-col justify-between p-6 text-paper sm:p-10" exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.35 }}>
            {/* corners */}
            <div className="flex items-start justify-between text-[11px] font-semibold uppercase tracking-[0.25em] text-paper/50" dir="ltr">
              <motion.span initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }}>Cliché®</motion.span>
              <motion.span initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }}>Ramallah — {new Date().getFullYear()}</motion.span>
            </div>

            {/* center: line → stamp → sheen → tagline */}
            <div className="relative grid place-items-center">
              <div className="relative">
                {/* ink ripple when the logo lands */}
                <motion.span
                  aria-hidden
                  className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sun sm:h-56 sm:w-56"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: [0.4, 0.4, 2.6], opacity: [0, 0.9, 0] }}
                  transition={{ delay: 1.25, duration: 1.2, times: [0, 0.05, 1], ease: "easeOut" }}
                />
                <motion.span
                  aria-hidden
                  className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sun/15 blur-2xl sm:h-56 sm:w-56"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: [0.5, 1.8, 1.6], opacity: [0, 0.9, 0.5] }}
                  transition={{ delay: 1.2, duration: 1.4, ease: EASE }}
                />

                {/* the stamp */}
                <motion.div
                  className="relative"
                  initial={{ scale: 2.2, opacity: 0, filter: "blur(14px)", rotate: -6 }}
                  animate={{ scale: [2.2, 0.92, 1.03, 1], opacity: [0, 1, 1, 1], filter: ["blur(14px)", "blur(0px)", "blur(0px)", "blur(0px)"], rotate: [-6, 0, 0, 0] }}
                  transition={{ delay: 0.75, duration: 0.95, times: [0, 0.55, 0.78, 1], ease: EASE }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={LOGO} alt="Cliché · كليشي" width={1091} height={572} className="h-28 w-auto select-none drop-shadow-[0_18px_40px_rgba(255,230,0,.25)] sm:h-44" draggable={false} />
                  {/* sheen masked to the logo shape */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{
                      WebkitMaskImage: `url(${LOGO})`,
                      maskImage: `url(${LOGO})`,
                      WebkitMaskSize: "100% 100%",
                      maskSize: "100% 100%",
                      backgroundImage: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,.85) 50%, transparent 65%)",
                      backgroundSize: "250% 100%",
                    }}
                    initial={{ backgroundPosition: "130% 0" }}
                    animate={{ backgroundPosition: "-30% 0" }}
                    transition={{ delay: 1.75, duration: 0.9, ease: "easeInOut" }}
                  />
                </motion.div>
              </div>

              {/* yellow press line, becomes the underline */}
              <motion.span
                aria-hidden
                className="mt-6 block h-[3px] rounded-full bg-sun"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: ["0px", "260px", "120px"], opacity: [0, 1, 1] }}
                transition={{ delay: 0.15, duration: 1.4, times: [0, 0.45, 1], ease: EASE }}
              />

              <p className="mt-6 flex flex-wrap justify-center text-center text-base font-medium tracking-wide text-paper/85 sm:text-xl" aria-label={tagline}>
                {tagline.split(" ").map((w, i) => (
                  <span key={i} className="overflow-hidden px-[0.18em] pb-1">
                    <motion.span className="block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 2.05 + i * 0.07, duration: 0.7, ease: EASE }}>
                      {w}
                    </motion.span>
                  </span>
                ))}
              </p>
            </div>

            {/* bottom: counter + skip */}
            <div className="flex items-end justify-between" dir="ltr">
              <motion.span className="font-mono text-xs tabular-nums text-paper/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
                {count}
              </motion.span>
              <button type="button" onClick={close} className="text-[11px] font-semibold uppercase tracking-[0.25em] text-paper/60 transition hover:text-sun">
                {t("skip")} →
              </button>
            </div>
          </motion.div>

          <motion.div className="absolute bottom-0 left-0 h-[2px] bg-sun" style={{ width: bar }} exit={{ opacity: 0 }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
