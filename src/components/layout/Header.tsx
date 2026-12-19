"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Link, usePathname } from "@/i18n/navigation";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { tx } from "@/lib/i18n-text";
import type { Category } from "@/lib/types";
import { Logo } from "./Logo";
import { LangSwitcher } from "./LangSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { EXPLORE } from "@/components/ui/ExploreMore";

export type NavCategory = Category & { cover?: string | null };
const EASE = [0.16, 1, 0.3, 1] as const;

export function Header({ categories }: { categories: NavCategory[] }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const cart = useCart();
  const { user, profile, isAdmin } = useAuth();
  const initial = (profile?.name || user?.displayName || user?.email || "").slice(0, 1).toUpperCase();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mega, setMega] = useState(false);
  const [hover, setHover] = useState<NavCategory | null>(null);
  const megaTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { scrollY } = useScroll();


  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 40);
    setHidden(y > 300 && y > prev && !mega);
  });

  // eslint-disable-next-line react-hooks/set-state-in-effect -- close menus on navigation
  useEffect(() => { setMenu(false); setMega(false); }, [pathname]);

  const openMega = () => { clearTimeout(megaTimer.current); setMega(true); };
  const closeMega = () => { megaTimer.current = setTimeout(() => setMega(false), 160); };
  const preview = hover ?? categories[0];

  const [pill, setPill] = useState<string | null>(null);
  const activeKey = pathname.startsWith("/shop") ? "shop" : pathname.startsWith("/play") ? "play" : null;

  return (
    <>
      <motion.header
        className={`sticky top-0 z-40 border-b transition-colors duration-500 ${solid || mega ? "border-ink/10 bg-paper/85 backdrop-blur-xl" : "border-transparent bg-paper"}`}
        animate={{ y: hidden ? "-100%" : "0%" }}
        transition={{ duration: 0.45, ease: EASE }}
        onMouseLeave={closeMega}
      >
        <div className="wrap grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 sm:h-[76px]">
          {/* Start: nav — one capsule, a white pill slides under the hovered item */}
          <nav className="hidden items-center gap-2 lg:flex" onMouseLeave={() => setPill(null)}>
            <div className="flex items-center rounded-full border border-ink/10 bg-chalk/80 p-1">
              {[
                { key: "shop", label: t("shop"), mega: true },
                ...categories.slice(0, 2).map((c) => ({ key: c.id, label: tx(c.name, locale), href: { pathname: "/shop", query: { category: c.id } } })),
                { key: "play", label: t("play"), href: "/play", icon: true },
                ...(isAdmin ? [{ key: "admin", label: t("admin"), href: "/admin" }] : []),
              ].map((item) => {
                const on = (pill ?? (mega ? "shop" : activeKey)) === item.key;
                const inner = (
                  <>
                    {on && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-paper shadow-[0_2px_10px_-4px_rgba(11,11,11,.3)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                    {"icon" in item && (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                        <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
                        <path d="M7.5 10.5v4M5.5 12.5h4" />
                        <circle cx="15.5" cy="11.5" r=".9" fill="#ffe600" stroke="none" />
                        <circle cx="17.5" cy="13.8" r=".9" fill="currentColor" stroke="none" />
                      </svg>
                    )}
                    {item.label}
                    {"mega" in item && (
                      <motion.svg animate={{ rotate: mega ? 180 : 0 }} viewBox="0 0 12 12" className="h-2.5 w-2.5 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                        <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
                      </motion.svg>
                    )}
                  </>
                );
                const cls = `relative isolate flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${on ? "text-ink" : "text-ink/65 hover:text-ink"}`;
                return "mega" in item ? (
                  <button key={item.key} type="button" onMouseEnter={() => { setPill(item.key); openMega(); }} onFocus={openMega} onClick={() => setMega((m) => !m)} className={cls} aria-expanded={mega}>
                    {inner}
                  </button>
                ) : (
                  <Link key={item.key} href={item.href!} className={cls} onMouseEnter={() => { setPill(item.key); closeMega(); }}>
                    {inner}
                  </Link>
                );
              })}
            </div>
            <Link
              href="/design"
              onMouseEnter={closeMega}
              className={`group relative flex shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-full px-4 py-[11px] text-sm font-semibold transition ${pathname.startsWith("/design") ? "bg-sun text-ink" : "bg-ink text-paper hover:bg-sun hover:text-ink"}`}
            >
              <span className="text-sun transition group-hover:rotate-90 group-hover:text-ink" aria-hidden>✦</span>
              {t("design")}
            </Link>
          </nav>          <button type="button" onClick={() => setMenu(true)} aria-label={t("menu")} className="flex h-10 w-10 items-center lg:hidden">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M3 8h18M3 16h12" />
            </svg>
          </button>

          {/* Center: logo */}
          <Link href="/" aria-label="Cliché" className="justify-self-center transition-transform duration-500 hover:scale-105">
            <Logo className="h-9 w-auto sm:h-12" priority />
          </Link>

          {/* End: actions */}
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <LangSwitcher className="me-2 hidden sm:block" />
            <ThemeToggle />
            <Link href="/account" aria-label={t("account")} className="relative hidden h-10 w-10 place-items-center rounded-full transition hover:bg-chalk sm:grid">
              {user ? (
                <span className="display grid h-8 w-8 place-items-center rounded-full bg-sun text-sm text-ink ring-2 ring-ink/80" title={profile ? `${profile.points} ✦` : undefined}>{initial || "✦"}</span>
              ) : (
                <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
                </svg>
              )}
            </Link>
            <button type="button" onClick={() => cart.setOpen(true)} aria-label={t("cart")} className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-chalk">
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
              <AnimatePresence initial={false}>
                {cart.count > 0 && (
                  <motion.span
                    key={cart.count}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="absolute -end-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-sun px-1 text-[10px] font-bold text-ink ring-2 ring-paper"
                  >
                    {cart.count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
        {/* Mega menu */}
        <AnimatePresence>
          {mega && (
            <motion.div
              className="absolute inset-x-0 top-full hidden overflow-hidden border-b border-ink/10 bg-paper lg:block"
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              onMouseEnter={openMega}
            >
              <div className="wrap grid grid-cols-[1fr_300px] gap-10 pb-10 pt-8">
                <div>
                  <div className="flex items-end justify-between border-b border-ink/10 pb-4">
                    <p className="eyebrow text-mute">{t("collections")}</p>
                    <Link href="/shop" className="group flex items-center gap-2 text-sm font-semibold">
                      <span className="ulink">{t("shopAll")}</span>
                      <span className="rtl:-scale-x-100">→</span>
                    </Link>
                  </div>
                  <ul className="mt-4 grid grid-cols-3 gap-1">
                    {categories.map((c, i) => (
                      <motion.li key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 + i * 0.02, duration: 0.35 }}>
                        <Link
                          href={{ pathname: "/shop", query: { category: c.id } }}
                          onMouseEnter={() => setHover(c)}
                          className={`group flex items-center gap-3 rounded-xl p-2 transition ${preview?.id === c.id ? "bg-chalk" : "hover:bg-chalk"}`}
                        >
                          <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-stone">
                            {c.cover && <Image src={c.cover} alt="" fill sizes="48px" className="object-cover transition duration-500 group-hover:scale-110" />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{tx(c.name, locale)}</span>
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-[11px] text-paper opacity-0 transition group-hover:opacity-100">
                            <span className="rtl:-scale-x-100">→</span>
                          </span>
                        </Link>
                      </motion.li>
                    ))}
                  </ul>
                </div>
                <Link href={{ pathname: "/shop", query: preview ? { category: preview.id } : {} }} className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-chalk">
                  <AnimatePresence mode="popLayout">
                    {preview?.cover && (
                      <motion.div key={preview.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE }}>
                        <Image src={preview.cover} alt="" fill sizes="300px" className="object-cover" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-paper">
                    <span className="display text-2xl">{tx(preview?.name, locale)}</span>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun text-ink transition group-hover:scale-110">
                      <span className="rtl:-scale-x-100">→</span>
                    </span>
                  </div>
                </Link>
              </div>
              <div className="border-t border-ink/10 bg-chalk/50">
                <div className="wrap flex flex-wrap items-center gap-2 py-3">
                  <span className="eyebrow me-2 text-mute">{t("more")}</span>
                  {EXPLORE.filter((k) => k !== "shop").map((k) => (
                    <Link key={k} href={`/${k}` as "/design"} className="rounded-full border border-ink/10 bg-paper px-4 py-2 text-sm font-medium transition hover:border-ink hover:bg-ink hover:text-paper">
                      {t(k)}
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Mobile menu */}
      <AnimatePresence>
        {menu && (
          <motion.div
            className="always-dark fixed inset-0 z-[60] flex flex-col bg-ink text-paper lg:hidden"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div className="flex h-16 items-center justify-between px-5">
              <LangSwitcher tone="dark" />
              <button type="button" onClick={() => setMenu(false)} aria-label={t("close")} className="grid h-10 w-10 place-items-center">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <nav className="flex flex-1 flex-col justify-center gap-1 overflow-y-auto px-6">
              {[{ href: "/shop", label: t("shop") }, { href: "/design", label: t("design") }, { href: "/tryon", label: t("tryon") }, { href: "/recycle", label: t("recycle") }, { href: "/secondhand", label: t("secondhand") }, { href: "/play", label: t("play") }, { href: "/account", label: user ? t("myAccount") : t("account") }, ...(isAdmin ? [{ href: "/admin", label: t("admin") }] : [])].map((l, i) => (
                <div key={l.href} className="overflow-hidden">
                  <motion.div initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.7, ease: EASE }}>
                    <Link href={l.href as "/shop"} className="display flex items-center gap-3 py-1 text-4xl transition-colors hover:text-sun">
                      <span className="text-xs font-sans text-paper/35" dir="ltr">0{i + 1}</span>
                      {l.label}
                    </Link>
                  </motion.div>
                </div>
              ))}
              <motion.div className="mt-6 flex flex-wrap gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
                {categories.slice(0, 8).map((c) => (
                  <Link key={c.id} href={{ pathname: "/shop", query: { category: c.id } }} className="rounded-full border border-paper/15 px-3.5 py-1.5 text-sm text-paper/75 transition hover:border-sun hover:text-sun">
                    {tx(c.name, locale)}
                  </Link>
                ))}
              </motion.div>
            </nav>
            <div className="px-6 pb-8">
              <Logo className="h-12 w-auto" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <CartDrawer />
    </>
  );
}
