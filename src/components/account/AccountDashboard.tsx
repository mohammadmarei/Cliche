"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { fetchList, fmtDate, mine, type Listing, type ListingRequest, type Order, type Pickup } from "@/lib/community";
import { StatusChip } from "@/components/ui/StatusChip";
import { POINTS_PER_10_ILS } from "@/components/shop/Checkout";

type Tab = "orders" | "pickups" | "listings" | "requests";
const EASE = [0.16, 1, 0.3, 1] as const;

function Empty({ cta, href }: { cta: string; href: "/shop" | "/recycle" | "/secondhand" }) {
  const t = useTranslations("account");
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-ink/15 px-6 py-14 text-center">
      <p className="text-ink/55">{t("none")}</p>
      <Link href={href} className="btn btn-ghost mt-5 !px-5 !py-2.5 text-sm">{cta}</Link>
    </div>
  );
}
function StatusLabel({ s }: { s: string }) {
  const t = useTranslations("status");
  return <>{t(s)}</>;
}
const Loading = () => <div className="h-40 animate-pulse rounded-2xl bg-chalk" />;

export function AccountDashboard() {
  const t = useTranslations("account");
  const locale = useLocale();
  const { user, profile, isAdmin, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("orders");
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [pickups, setPickups] = useState<Pickup[] | null>(null);
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [requests, setRequests] = useState<ListingRequest[] | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
    const [o, p, l, r] = await Promise.all([
      safe(fetchList<Order>("orders", mine("userId", user.uid))),
      safe(fetchList<Pickup>("recycleRequests", mine("userId", user.uid))),
      safe(fetchList<Listing>("listings", mine("userId", user.uid))),
      safe(fetchList<ListingRequest>("listingRequests", mine("ownerId", user.uid))),
    ]);
    setOrders(o); setPickups(p); setListings(l); setRequests(r);
  }, [user]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on sign-in
  useEffect(() => { load(); }, [load]);

  const points = profile?.points ?? 0;
  const toNext = POINTS_PER_10_ILS - (points % POINTS_PER_10_ILS);
  const worth = Math.floor(points / POINTS_PER_10_ILS) * 10;
  const name = profile?.name || user?.displayName || user?.email?.split("@")[0] || "";

  const acceptRequest = async (r: ListingRequest) => {
    await updateDoc(doc(db, "listingRequests", r.id), { status: "accepted" });
    load();
  };
  const markGiven = async (l: Listing) => {
    await updateDoc(doc(db, "listings", l.id), { status: "given" });
    load();
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "orders", label: t("orders"), count: orders?.length },
    { id: "pickups", label: t("pickups"), count: pickups?.length },
    { id: "listings", label: t("listings"), count: listings?.length },
    { id: "requests", label: t("requestsOnMine"), count: requests?.filter((r) => r.status === "pending").length },
  ];

  return (
    <section className="wrap pt-10 sm:pt-14">
      {/* Top: greeting + points */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <motion.div
          className="relative overflow-hidden rounded-3xl bg-chalk p-7 sm:p-10"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <span className="pointer-events-none absolute -end-16 -top-20 h-60 w-60 rounded-full bg-sun/35 blur-3xl" aria-hidden />
          <div className="relative flex items-start gap-5">
            <span className="display grid h-16 w-16 shrink-0 place-items-center rounded-full bg-ink text-2xl text-sun">{name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0">
              <p className="text-sm text-ink/55">{t("hello")}</p>
              <h1 className="display truncate text-3xl sm:text-4xl">
                {name}
                <span className="text-sun [text-shadow:0_0_1px_#0b0b0b]">.</span>
              </h1>
              <p className="mt-1 truncate text-sm text-mute" dir="ltr">{user?.email}</p>
            </div>
          </div>
          <div className="relative mt-8 flex flex-wrap gap-2">
            <Link href="/shop" className="btn !px-5 !py-2.5 text-sm">{t("goShop")}</Link>
            <Link href="/recycle" className="btn btn-ghost !px-5 !py-2.5 text-sm">{t("goRecycle")}</Link>
            {isAdmin && <Link href="/admin" className="btn btn-sun !px-5 !py-2.5 text-sm">✦ {t("goAdmin")}</Link>}
            <button type="button" onClick={() => signOut()} className="ms-auto rounded-full px-4 py-2.5 text-sm font-semibold text-ink/55 transition hover:bg-paper hover:text-ink">
              {t("signOut")}
            </button>
          </div>
        </motion.div>

        {/* Points card */}
        <motion.div
          className="relative overflow-hidden rounded-3xl bg-sun p-7 text-ink sm:p-10"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, duration: 0.7, ease: EASE }}
        >
          <svg viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-16 -end-16 h-56 w-56 animate-spin-slow opacity-15" aria-hidden>
            <path d="M100 10 L118 82 L190 100 L118 118 L100 190 L82 118 L10 100 L82 82 Z" fill="#0b0b0b" />
          </svg>
          <p className="eyebrow text-ink/60">{t("points")}</p>
          <p className="display mt-2 text-6xl leading-none" dir="ltr">{points}</p>
          <p className="mt-3 text-sm font-medium text-ink/70">{t("pointsWorth", { worth: formatPrice(worth, locale) })}</p>
          <div className="mt-6">
            <div className="h-2 overflow-hidden rounded-full bg-ink/15">
              <motion.div className="h-full rounded-full bg-ink" initial={{ width: 0 }} animate={{ width: `${((POINTS_PER_10_ILS - toNext) / POINTS_PER_10_ILS) * 100}%` }} transition={{ delay: 0.4, duration: 1, ease: EASE }} />
            </div>
            <p className="mt-2 text-xs text-ink/60">{t("pointsNext", { left: toNext })}</p>
          </div>
        </motion.div>
      </div>

      {/* Quick actions */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: "/design" as const, icon: "✦", title: t("qaDesign"), text: t("qaDesignText") },
          { href: "/recycle" as const, icon: "♻", title: t("qaRecycle"), text: t("qaRecycleText") },
          { href: "/secondhand" as const, icon: "♡", title: t("qaGive"), text: t("qaGiveText") },
          { href: "/play" as const, icon: "◉", title: t("qaPlay"), text: t("qaPlayText") },
        ].map((q, i) => (
          <motion.div key={q.href} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.5 }}>
            <Link href={q.href} className="group flex h-full items-center gap-3 rounded-2xl border border-ink/10 p-4 transition hover:border-ink hover:bg-ink hover:text-paper">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun text-ink" aria-hidden>{q.icon}</span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{q.title}</span>
                <span className="block truncate text-xs opacity-60">{q.text}</span>
              </span>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-10 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setTab(x.id)}
            className={`relative isolate flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${tab === x.id ? "border-ink text-paper" : "border-ink/15 hover:border-ink/40"}`}
          >
            {tab === x.id && <motion.span layoutId="acc-tab" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {x.label}
            {!!x.count && <span className={`rounded-full px-1.5 text-[11px] ${tab === x.id ? "bg-sun text-ink" : "bg-chalk"}`}>{x.count}</span>}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "orders" &&
          (orders === null ? <Loading /> : orders.length === 0 ? <Empty cta={t("goShop")} href="/shop" /> : (
            <ul className="grid gap-3">
              {orders.map((o) => (
                <li key={o.id} className="rounded-2xl border border-ink/10 p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => setOpenOrder(openOrder === o.id ? null : o.id)} className="flex items-center gap-2 font-mono text-sm font-semibold" dir="ltr" aria-expanded={openOrder === o.id}>
                      <span className={`grid h-6 w-6 place-items-center rounded-full bg-chalk text-xs transition ${openOrder === o.id ? "rotate-90 bg-sun" : ""}`}>›</span>
                      {o.code}
                    </button>
                    <StatusChip status={o.status} />
                    <span className="text-sm text-mute">{fmtDate(o.createdAt, locale)}</span>
                    <span className="ms-auto display text-xl">{formatPrice(o.total, locale)}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {o.items.map((it, i) => (
                      <span key={i} className="rounded-full bg-chalk px-3 py-1.5 text-xs">
                        {tx(it.name, locale)}{it.size ? ` · ${it.size}` : ""} × {it.qty}
                      </span>
                    ))}
                  </div>
                  {openOrder === o.id && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden">
                      {/* progress */}
                      <ol className="mt-5 grid grid-cols-4 gap-1" dir="ltr">
                        {["new", "processing", "shipped", "delivered"].map((st, i, arr) => {
                          const at = arr.indexOf(o.status);
                          const done = o.status !== "cancelled" && i <= at;
                          return (
                            <li key={st} className="grid gap-1.5">
                              <span className={`h-1.5 rounded-full ${done ? (i === at ? "bg-sun" : "bg-ink") : "bg-ink/10"}`} />
                              <span className={`text-[11px] ${done ? "font-semibold" : "text-mute"}`}><StatusLabel s={st} /></span>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="mt-4 grid gap-3 rounded-xl bg-chalk p-4 text-sm sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-mute">{t("shipTo")}</p>
                          <p className="font-medium">{o.name}</p>
                          <p className="text-ink/70">{o.address} · {o.country}</p>
                        </div>
                        <div className="grid content-start gap-1">
                          <p className="flex justify-between"><span className="text-mute">{t("subtotal")}</span>{formatPrice(o.subtotal, locale)}</p>
                          {o.discount > 0 && <p className="flex justify-between"><span className="text-mute">{t("pointsUsed", { points: o.pointsUsed })}</span>−{formatPrice(o.discount, locale)}</p>}
                          <p className="flex justify-between font-semibold"><span>{t("total")}</span>{formatPrice(o.total, locale)}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </li>
              ))}
            </ul>
          ))}

        {tab === "pickups" &&
          (pickups === null ? <Loading /> : pickups.length === 0 ? <Empty cta={t("goRecycle")} href="/recycle" /> : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {pickups.map((p) => (
                <li key={p.id} className="rounded-2xl border border-ink/10 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{t("pickupItems", { count: p.items })}</span>
                    <StatusChip status={p.status} />
                  </div>
                  <p className="mt-2 text-sm text-ink/60">{p.city} · {p.address}</p>
                  <p className="mt-3 text-xs text-mute">
                    {fmtDate(p.createdAt, locale)}
                    {p.status === "collected" && p.points ? <span className="ms-2 rounded-full bg-sun px-2 py-0.5 font-semibold text-ink">+{p.points}</span> : null}
                  </p>
                </li>
              ))}
            </ul>
          ))}

        {tab === "listings" &&
          (listings === null ? <Loading /> : listings.length === 0 ? <Empty cta={t("goGive")} href="/secondhand" /> : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((l) => (
                <li key={l.id} className="flex gap-4 rounded-2xl border border-ink/10 p-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-chalk">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.photo && <img src={l.photo} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{l.title}</p>
                    <div className="mt-2"><StatusChip status={l.status} /></div>
                    {l.status === "approved" && (
                      <button type="button" onClick={() => markGiven(l)} className="mt-3 text-xs font-semibold underline underline-offset-4">{t("markGiven")}</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ))}

        {tab === "requests" &&
          (requests === null ? <Loading /> : requests.length === 0 ? <Empty cta={t("goGive")} href="/secondhand" /> : (
            <ul className="grid gap-3">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink/10 p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-chalk font-semibold">{r.userName.slice(0, 1)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{r.userName} <span className="font-normal text-mute">· {r.listingTitle}</span></p>
                    {r.message && <p className="mt-1 text-sm text-ink/65">“{r.message}”</p>}
                    {r.status === "accepted" && r.contact && <p className="mt-1 text-sm font-medium" dir="ltr">{r.contact}</p>}
                  </div>
                  {r.status === "pending" ? (
                    <button type="button" onClick={() => acceptRequest(r)} className="btn btn-sun !px-5 !py-2.5 text-sm">{t("accept")}</button>
                  ) : (
                    <StatusChip status={r.status} />
                  )}
                </li>
              ))}
            </ul>
          ))}
      </div>
    </section>
  );
}
