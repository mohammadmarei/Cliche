"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { THEME_KEY } from "@/components/intro/intro-script";

/** Sun/moon switch. The theme lives on <html data-theme>, set before paint by themeScript. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");
  const [dark, setDark] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the head script applied
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem(THEME_KEY, next ? "dark" : "light"); } catch {}
    setTimeout(() => root.classList.remove("theme-switching"), 400);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? t("lightMode") : t("darkMode")}
      title={dark ? t("lightMode") : t("darkMode")}
      className={`relative grid h-10 w-10 place-items-center overflow-hidden rounded-full transition hover:bg-chalk ${className}`}
    >
      <motion.svg
        key={dark ? "moon" : "sun"}
        initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" fill="#ffe600" stroke="#ffe600" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        )}
      </motion.svg>
    </button>
  );
}
