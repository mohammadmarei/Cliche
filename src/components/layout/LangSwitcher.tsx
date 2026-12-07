"use client";

import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { localeMeta } from "@/i18n/config";

/** Compact language dropdown: globe · code · chevron. Scales to any number of locales. */
export function LangSwitcher({ className = "", tone = "light", up = false }: { className?: string; tone?: "light" | "dark"; up?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const choose = (next: string) => {
    setOpen(false);
    if (next === locale) return;
    start(() => {
      // @ts-expect-error -- pathname + params are always valid for the current route
      router.replace({ pathname, params }, { locale: next, scroll: false });
    });
  };

  const btn =
    tone === "dark"
      ? "border-paper/20 text-paper hover:border-paper/60"
      : "border-ink/15 text-ink hover:border-ink/50";

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("language")}
        className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold uppercase transition ${btn} ${pending ? "opacity-50" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
        </svg>
        <span dir="ltr">{locale}</span>
        <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label={t("language")}
            initial={{ opacity: 0, y: up ? 6 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: up ? 6 : -6 }}
            transition={{ duration: 0.18 }}
            className={`absolute end-0 z-50 min-w-44 overflow-hidden rounded-xl border border-ink/10 bg-paper p-1.5 text-ink shadow-[0_18px_40px_-18px_rgba(11,11,11,.35)] ${up ? "bottom-full mb-2" : "top-full mt-2"}`}
          >
            {routing.locales.map((l) => (
              <li key={l}>
                <button
                  type="button"
                  role="option"
                  aria-selected={l === locale}
                  lang={l}
                  onClick={() => choose(l)}
                  className={`flex w-full items-center justify-between gap-6 rounded-lg px-3 py-2 text-start text-sm transition ${l === locale ? "bg-chalk font-semibold" : "hover:bg-chalk"}`}
                >
                  <span dir={localeMeta[l].dir}>{localeMeta[l].label}</span>
                  <span className="flex items-center gap-2 text-[11px] font-semibold uppercase text-mute" dir="ltr">
                    {l}
                    {l === locale && <span className="h-1.5 w-1.5 rounded-full bg-sun ring-1 ring-ink" />}
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
