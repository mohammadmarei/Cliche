"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { doc, increment, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { fetchList, fmtDate, type Listing, type Order, type Pickup } from "@/lib/community";
import type { Category, Material, Product } from "@/lib/types";
import { ProductEditor } from "./ProductEditor";
import { PickupPanel } from "./Details";
import { StatusChip } from "@/components/ui/StatusChip";
import { Logo } from "@/components/layout/Logo";

type Section = "overview" | "orders" | "pickups" | "listings" | "products" | "users";
type UserRow = { id: string; name: string; email: string; points: number; createdAt?: number };

const ORDER_FLOW = ["new", "processing", "shipped", "delivered", "cancelled"];
const ORDER_NEXT: Record<string, string> = { new: "processing", processing: "shipped", shipped: "delivered" };
const PICKUP_FLOW = ["pending", "scheduled", "collected"];
const EASE = [0.16, 1, 0.3, 1] as const;

const ICONS: Record<Section, React.ReactNode> = {
  overview: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z" />,
  orders: <><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></>,
  pickups: <><path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L5.4 12.5" /><path d="m11 19 3-3-3-3" /><path d="M14 16h5.2a1.8 1.8 0 0 0 1.6-2.7l-1.4-2.4" /><path d="m9.6 7.6 1.6-2.7a1.8 1.8 0 0 1 3.1 0l2.6 4.5" /></>,
  listings: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  products: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 10h16M10 10v10" /></>,
  users: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
};

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-ink/10 bg-paper ${className}`}>{children}</div>;
}
function EmptyRow() {
  const t = useTranslations("admin");
  return <p className="px-5 py-12 text-center text-sm text-mute">{t("empty")}</p>;
}

/** The steps of a process as connected, clickable cards: shows where things stand and filters the list. */
function Stages({ stages, extra, value, onChange, total, ns }: {
  stages: { id: string; count: number }[];
  extra: { id: string; count: number };
  value: string;
  onChange: (v: string) => void;
  total: number;
  ns: "flow" | "pflow";
}) {
  const t = useTranslations("admin");
  return (
    <div className="rounded-2xl border border-ink/10 p-3">
      <div className="flex items-stretch gap-1.5 overflow-x-auto">
        <button type="button" onClick={() => onChange("all")} className={`shrink-0 rounded-xl px-4 py-3 text-start transition ${value === "all" ? "always-dark bg-ink text-paper" : "hover:bg-chalk"}`}>
          <span className="display block text-2xl leading-none">{total}</span>
          <span className="mt-1 block text-xs opacity-70">{t("all")}</span>
        </button>
        <span className="mx-1 w-px shrink-0 bg-ink/10" />
        {stages.map((st, i) => (
          <Fragment key={st.id}>
            <button type="button" onClick={() => onChange(st.id)} className={`group min-w-[140px] flex-1 rounded-xl px-4 py-3 text-start transition ${value === st.id ? "bg-sun text-ink" : "bg-chalk/60 hover:bg-chalk"}`}>
              <span className="flex items-center gap-2">
                <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${value === st.id ? "bg-ink text-sun" : "bg-paper"}`} dir="ltr">{i + 1}</span>
                <span className="text-sm font-semibold">{t(`${ns}.${st.id}`)}</span>
                <span className="display ms-auto text-xl leading-none">{st.count}</span>
              </span>
              <span className="mt-1.5 block text-[11px] leading-snug text-ink/55">{t(`${ns}Hint.${st.id}`)}</span>
            </button>
            {i < stages.length - 1 && <span className="grid shrink-0 place-items-center text-ink/25 rtl:-scale-x-100" aria-hidden>→</span>}
          </Fragment>
        ))}
        <span className="mx-1 w-px shrink-0 bg-ink/10" />
        <button type="button" onClick={() => onChange(extra.id)} className={`shrink-0 rounded-xl px-4 py-3 text-start transition ${value === extra.id ? "always-dark bg-ink text-paper" : "text-ink/50 hover:bg-chalk"}`}>
          <span className="display block text-xl leading-none">{extra.count}</span>
          <span className="mt-1 block text-xs">{t(`${ns}.${extra.id}`)}</span>
        </button>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const { user, isAdmin, ready } = useAuth();
  const [sec, setSec] = useState<Section>("overview");
  const [orders, setOrders] = useState<Order[]>([]);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [openPickup, setOpenPickup] = useState<Pickup | null>(null);
  const [orderFilter, setOrderFilter] = useState("all");
  const [pickupFilter, setPickupFilter] = useState("all");
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
    const [o, p, l, pr, u] = await Promise.all([
      safe(fetchList<Order>("orders")),
      safe(fetchList<Pickup>("recycleRequests")),
      safe(fetchList<Listing>("listings")),
      safe(fetchList<Product>("products")),
      safe(fetchList<UserRow>("users")),
    ]);
    const [cs, ms] = await Promise.all([safe(fetchList<Category>("categories")), safe(fetchList<Material>("materials"))]);
    setCategories(cs.sort((a, b) => a.order - b.order)); setMaterials(ms);
    setOrders(o); setPickups(p); setListings(l); setProducts(pr); setUsers(u); setLoaded(true);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch once the admin is known
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };

  const stats = useMemo(() => {
    const live = orders.filter((o) => o.status !== "cancelled");
    return {
      revenue: live.reduce((s, o) => s + (o.total ?? 0), 0),
      orders: orders.length,
      newOrders: orders.filter((o) => o.status === "new").length,
      pickups: pickups.filter((p) => p.status === "pending" || p.status === "scheduled").length,
      listings: listings.filter((l) => l.status === "pending").length,
      items: pickups.filter((p) => p.status === "collected").reduce((s, p) => s + (p.items ?? 0), 0),
      lowStock: products.filter((p) => p.stock <= 5).length,
    };
  }, [orders, pickups, listings, products]);

  // last 14 days of orders, for the bar chart
  const days = useMemo(() => {
    const out: { label: string; total: number }[] = [];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const d0 = start.getTime() - i * 864e5;
      const total = orders.filter((o) => o.createdAt >= d0 && o.createdAt < d0 + 864e5 && o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
      out.push({ label: new Intl.DateTimeFormat(locale, { day: "numeric" }).format(d0), total });
    }
    return out;
  }, [orders, locale]);
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  /* ---- actions ---- */
  const setOrderStatus = async (o: Order, status: string) => {
    await updateDoc(doc(db, "orders", o.id), { status });
    setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, status } : x)));
    flash(t("saved"));
  };
  const setPickupStatus = async (p: Pickup, status: string) => {
    await updateDoc(doc(db, "recycleRequests", p.id), { status });
    if (status === "collected" && p.userId) {
      await updateDoc(doc(db, "users", p.userId), { points: increment(p.points ?? p.items * 10) }).catch(() => {});
      flash(t("pointsAdded", { points: p.points ?? p.items * 10 }));
    } else flash(t("saved"));
    setPickups((xs) => xs.map((x) => (x.id === p.id ? { ...x, status } : x)));
    setOpenPickup((x) => (x && x.id === p.id ? { ...x, status } : x));
  };
  const setListingStatus = async (l: Listing, status: string) => {
    await updateDoc(doc(db, "listings", l.id), { status });
    setListings((xs) => xs.map((x) => (x.id === l.id ? { ...x, status } : x)));
    flash(t("saved"));
  };
  const saveProduct = async (p: Product, patch: Partial<Product>) => {
    await updateDoc(doc(db, "products", p.id), patch);
    setProducts((xs) => xs.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    flash(t("saved"));
  };

  /* ---- gates ---- */
  if (!ready) return <div className="wrap py-14"><div className="h-[560px] animate-pulse rounded-3xl bg-chalk" /></div>;
  if (!user || !isAdmin)
    return (
      <div className="wrap grid min-h-[60vh] place-items-center py-20 text-center">
        <div>
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ink text-3xl text-sun">⌘</span>
          <h1 className="display mt-6 text-3xl">{user ? t("noAccess") : t("signInFirst")}</h1>
          <p className="mx-auto mt-2 max-w-sm text-ink/60">{user ? t("noAccessText") : t("signInText")}</p>
          <Link href="/account" className="btn mt-6">{user ? t("backAccount") : t("signIn")}</Link>
        </div>
      </div>
    );

  const nav: { id: Section; badge?: number }[] = [
    { id: "overview" },
    { id: "orders", badge: stats.newOrders },
    { id: "pickups", badge: stats.pickups },
    { id: "listings", badge: stats.listings },
    { id: "products", badge: stats.lowStock },
    { id: "users" },
  ];


  return (
    <section className="wrap pb-20 pt-8">
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <aside className="always-dark h-fit overflow-hidden rounded-3xl bg-ink p-3 text-paper lg:sticky lg:top-24">
          <div className="flex items-center gap-3 px-3 pb-4 pt-3">
            <Logo className="h-8 w-auto" />
            <span className="rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold text-ink">ADMIN</span>
          </div>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col">
            {nav.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSec(n.id)}
                className={`relative isolate flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${sec === n.id ? "text-ink" : "text-paper/65 hover:text-paper"}`}
              >
                {sec === n.id && <motion.span layoutId="adm-nav" className="absolute inset-0 -z-10 rounded-xl bg-sun" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[n.id]}</svg>
                <span className="min-w-0 text-start">
                  <span className="block leading-tight">{t(`nav.${n.id}`)}</span>
                  <span className={`hidden truncate text-[11px] font-normal lg:block ${sec === n.id ? "text-ink/60" : "text-paper/40"}`}>{t(`navSub.${n.id}`)}</span>
                </span>
                {!!n.badge && <span title={t(`badge.${n.id}`)} className={`ms-auto rounded-full px-1.5 text-[11px] font-bold ${sec === n.id ? "bg-ink text-sun" : "bg-sun text-ink"}`}>{n.badge}</span>}
              </button>
            ))}
          </nav>
          <button type="button" onClick={load} className="mt-3 w-full rounded-xl border border-paper/10 px-3 py-2.5 text-xs font-semibold text-paper/60 transition hover:border-paper/30 hover:text-paper">↻ {t("refresh")}</button>
        </aside>

        {/* Main */}
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow text-mute">{t("eyebrow")}</p>
              <h1 className="display text-3xl sm:text-4xl">{t(`nav.${sec}`)}<span className="text-sun [text-shadow:0_0_1px_#0b0b0b]">.</span></h1>
              <p className="mt-1.5 max-w-2xl text-sm text-ink/60">{t(`about.${sec}`)}</p>
            </div>
            {!loaded && <span className="text-sm text-mute">{t("loading")}</span>}
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={sec} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: EASE }}>
              {sec === "overview" && (
                <div className="grid gap-4">
                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {[
                      { k: "revenue", v: formatPrice(stats.revenue, locale), tone: "bg-sun text-ink" },
                      { k: "orders", v: stats.orders, tone: "always-dark bg-ink text-paper" },
                      { k: "openPickups", v: stats.pickups, tone: "bg-chalk" },
                      { k: "recycledItems", v: stats.items, tone: "bg-chalk" },
                    ].map((s, i) => (
                      <motion.div key={s.k} className={`rounded-2xl p-5 ${s.tone}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                        <p className="text-xs font-medium opacity-60">{t(`stat.${s.k}`)}</p>
                        <p className="display mt-3 text-3xl" dir="ltr">{s.v}</p>
                      </motion.div>
                    ))}
                  </div>

                  <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
                    <Card className="p-5">
                      <p className="font-semibold">{t("sales14")}</p>
                      <div className="mt-6 flex h-44 items-end gap-1.5" dir="ltr">
                        {days.map((d, i) => (
                          <div key={i} className="group flex flex-1 flex-col items-center gap-2">
                            <motion.div
                              className={`w-full rounded-md ${i === days.length - 1 ? "bg-sun" : "bg-ink/80"}`}
                              initial={{ height: 0 }}
                              animate={{ height: `${Math.max(3, (d.total / maxDay) * 100)}%` }}
                              transition={{ delay: i * 0.03, duration: 0.6, ease: EASE }}
                              title={formatPrice(d.total, locale)}
                            />
                            <span className="text-[10px] text-mute">{d.label}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Card className="p-5">
                      <p className="font-semibold">{t("todo")}</p>
                      <ul className="mt-4 grid gap-2">
                        {[
                          { s: "orders" as Section, n: stats.newOrders, l: t("todoOrders") },
                          { s: "pickups" as Section, n: stats.pickups, l: t("todoPickups") },
                          { s: "listings" as Section, n: stats.listings, l: t("todoListings") },
                          { s: "products" as Section, n: stats.lowStock, l: t("todoStock") },
                        ].map((x) => (
                          <li key={x.s}>
                            <button type="button" onClick={() => setSec(x.s)} className="flex w-full items-center gap-3 rounded-xl bg-chalk px-4 py-3 text-start text-sm transition hover:bg-ink hover:text-paper">
                              <span className={`grid h-8 min-w-8 place-items-center rounded-full px-2 text-xs font-bold ${x.n ? "bg-sun text-ink" : "bg-paper"}`}>{x.n}</span>
                              {x.l}
                              <span className="ms-auto rtl:-scale-x-100">→</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>
                </div>
              )}

              {sec === "orders" && (
                <div className="grid gap-4">
                  <Stages
                    stages={ORDER_FLOW.filter((x) => x !== "cancelled").map((x) => ({ id: x, count: orders.filter((o) => o.status === x).length }))}
                    extra={{ id: "cancelled", count: orders.filter((o) => o.status === "cancelled").length }}
                    value={orderFilter}
                    onChange={setOrderFilter}
                    total={orders.length}
                    ns="flow"
                  />
                  {orders.filter((o) => orderFilter === "all" || o.status === orderFilter).length === 0 ? <Card><EmptyRow /></Card> : (
                    <ul className="grid gap-3">
                      {orders.filter((o) => orderFilter === "all" || o.status === orderFilter).map((o) => {
                        const next = ORDER_NEXT[o.status];
                        const customN = o.items.filter((it) => it.design?.svg).length;
                        return (
                          <li key={o.id}>
                            <Card className="overflow-hidden">
                              <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                                {/* thumbs */}
                                <div className="flex -space-x-3 rtl:space-x-reverse">
                                  {o.items.slice(0, 3).map((it, i) => {
                                    const img = products.find((x) => x.id === it.slug)?.image;
                                    return (
                                      <span key={i} className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl border-2 border-paper bg-chalk">
                                        {it.design?.svg ? <span className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: it.design.svg }} />
                                          : img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-full w-full object-cover" /> : <span>▢</span>}
                                      </span>
                                    );
                                  })}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-sm font-bold" dir="ltr">{o.code}</span>
                                    <StatusChip status={o.status} />
                                    {customN > 0 && <span className="rounded-full bg-sun px-2.5 py-0.5 text-[11px] font-bold text-ink">✦ {t("customBadge", { count: customN })}</span>}
                                  </div>
                                  <p className="mt-1 truncate text-sm"><span className="font-medium">{o.name}</span> <span className="text-mute">· {o.country} · {fmtDate(o.createdAt, locale)} · {t("itemsCount", { count: o.items.reduce((n, it) => n + it.qty, 0) })}</span></p>
                                </div>
                                <span className="display text-xl">{formatPrice(o.total, locale)}</span>
                                <div className="flex items-center gap-1.5">
                                  {next && (
                                    <button type="button" onClick={() => setOrderStatus(o, next)} className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink">
                                      {t(`next.${next}`)} <span className="rtl:-scale-x-100 inline-block">→</span>
                                    </button>
                                  )}
                                  <Link href={`/admin/orders/${o.id}`} className="rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold transition hover:border-ink hover:bg-chalk">
                                    {t("openSheet")}
                                  </Link>
                                </div>
                              </div>
                            </Card>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {sec === "pickups" && (
                <div className="grid gap-4">
                  <Stages
                    stages={PICKUP_FLOW.map((x) => ({ id: x, count: pickups.filter((p) => p.status === x).length }))}
                    extra={{ id: "rejected", count: pickups.filter((p) => p.status === "rejected").length }}
                    value={pickupFilter}
                    onChange={setPickupFilter}
                    total={pickups.length}
                    ns="pflow"
                  />
                  {pickups.filter((p) => pickupFilter === "all" || p.status === pickupFilter).length === 0 ? <Card><EmptyRow /></Card> : (
                    <div className="grid gap-3 xl:grid-cols-2">
                      {pickups.filter((p) => pickupFilter === "all" || p.status === pickupFilter).map((p) => {
                        const pts = p.points ?? p.items * 10;
                        const open = p.status === "pending" || p.status === "scheduled";
                        return (
                          <Card key={p.id} className="flex flex-col overflow-hidden">
                            <div className="flex items-center gap-4 border-b border-ink/10 p-4">
                              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-chalk text-center leading-none">
                                <span><span className="display block text-xl">{p.items}</span><span className="text-[10px] text-mute">{t("pieces")}</span></span>
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">{p.name}</p>
                                <p className="truncate text-xs text-mute">{p.city} · {p.address}</p>
                                <p className="text-xs text-mute"><span dir="ltr">{p.phone}</span> · {fmtDate(p.createdAt, locale)}{p.date ? ` · ${t("preferred")} ${p.date}` : ""}</p>
                              </div>
                              <StatusChip status={p.status} />
                            </div>
                            {p.notes && <p className="mx-4 mt-3 rounded-xl bg-chalk px-3 py-2 text-sm">“{p.notes}”</p>}
                            <div className="mt-auto flex flex-wrap items-center gap-2 p-4">
                              <button type="button" onClick={() => setOpenPickup(p)} className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink">{t("details")}</button>
                              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!p.userId ? "bg-chalk text-ink/60" : p.status === "collected" ? "bg-ink text-sun" : "bg-sun text-ink"}`}>
                                {!p.userId ? t("guest") : p.status === "collected" ? t("pointsGiven", { points: pts }) : t("pointsToGive", { points: pts })}
                              </span>
                              {open && (
                                <span className="ms-auto flex gap-1.5">
                                  {p.status === "pending" && (
                                    <button type="button" onClick={() => setPickupStatus(p, "scheduled")} className="rounded-full border border-ink/15 px-3.5 py-2 text-xs font-semibold transition hover:border-ink">{t("pnext.scheduled")}</button>
                                  )}
                                  <button type="button" onClick={() => setPickupStatus(p, "collected")} className="rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink">
                                    {t("pnext.collected")}{p.userId ? ` · +${pts}` : ""}
                                  </button>
                                  <button type="button" onClick={() => setPickupStatus(p, "rejected")} className="rounded-full px-3 py-2 text-xs font-semibold text-ink/50 transition hover:text-ink">{t("reject")}</button>
                                </span>
                              )}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {sec === "listings" && (
                listings.length === 0 ? <Card><EmptyRow /></Card> : (
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
                    {listings.map((l) => (
                      <Card key={l.id} className="overflow-hidden">
                        <div className="relative aspect-[4/3] bg-chalk">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {l.photo && <img src={l.photo} alt="" className="h-full w-full object-cover" />}
                          <span className="absolute start-2 top-2"><StatusChip status={l.status} /></span>
                        </div>
                        <div className="p-4">
                          <p className="font-semibold">{l.title}</p>
                          <p className="mt-0.5 text-xs text-mute">{l.userName} · {l.city} · {l.size}</p>
                          {l.status === "pending" && (
                            <div className="mt-3 flex gap-1.5">
                              <button type="button" onClick={() => setListingStatus(l, "approved")} className="flex-1 rounded-full bg-ink py-2 text-xs font-semibold text-paper hover:bg-sun hover:text-ink">{t("approve")}</button>
                              <button type="button" onClick={() => setListingStatus(l, "rejected")} className="rounded-full border border-ink/15 px-3 py-2 text-xs font-semibold hover:border-ink">{t("reject")}</button>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )
              )}

              {sec === "products" && (
                <ProductsTable
                  products={products}
                  categories={categories}
                  onSave={saveProduct}
                  onAdd={() => { setEditing(null); setEditorOpen(true); }}
                  onEdit={(p) => { setEditing(p); setEditorOpen(true); }}
                />
              )}

              {sec === "users" && (
                <Card className="overflow-hidden">
                  {users.length === 0 ? <EmptyRow /> : (
                    <ul>
                      {[...users].sort((a, b) => b.points - a.points).map((u, i) => (
                        <li key={u.id} className="flex items-center gap-4 border-t border-ink/10 px-5 py-4 first:border-t-0">
                          <span className="w-6 text-xs text-mute" dir="ltr">{i + 1}</span>
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-chalk font-semibold">{(u.name || u.email || "?").slice(0, 1).toUpperCase()}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{u.name}</span>
                            <span className="block truncate text-xs text-mute" dir="ltr">{u.email}</span>
                          </span>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${i === 0 && u.points > 0 ? "bg-sun text-ink" : "bg-chalk"}`}>{u.points} ✦</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <PickupPanel pickup={openPickup} onClose={() => setOpenPickup(null)} onStatus={setPickupStatus} />

      <ProductEditor
        open={editorOpen}
        product={editing}
        categories={categories}
        materials={materials}
        onClose={() => setEditorOpen(false)}
        onSaved={(p) => {
          setProducts((xs) => (xs.some((x) => x.id === p.id) ? xs.map((x) => (x.id === p.id ? p : x)) : [p, ...xs]));
          setEditorOpen(false);
          flash(editing ? t("saved") : t("published"));
        }}
        onDeleted={(id) => { setProducts((xs) => xs.filter((x) => x.id !== id)); setEditorOpen(false); flash(t("deleted")); }}
      />

      <AnimatePresence>
        {toast && (
          <motion.div className="fixed bottom-6 start-1/2 z-[80] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper shadow-xl rtl:translate-x-1/2" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>
            <span className="text-sun">✓</span> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function ProductsTable({ products, categories, onSave, onAdd, onEdit }: { products: Product[]; categories: Category[]; onSave: (p: Product, patch: Partial<Product>) => Promise<void>; onAdd: () => void; onEdit: (p: Product) => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [cat, setCat] = useState("all");
  const rows = products.filter((p) => (!lowOnly || p.stock <= 5) && (cat === "all" || p.category === cat) && tx(p.name, locale).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="rounded-2xl border border-ink/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 p-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="min-w-0 flex-1 rounded-full bg-chalk px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-sun" />
        <button type="button" onClick={() => setLowOnly((v) => !v)} className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition ${lowOnly ? "border-ink bg-ink text-paper" : "border-ink/15"}`}>{t("lowStock")}</button>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-full border border-ink/15 bg-paper px-3 py-2.5 text-xs font-semibold outline-none">
          <option value="all">{t("allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{tx(c.name, locale)}</option>)}
        </select>
        <span className="text-xs text-mute">{rows.length}</span>
        <button type="button" onClick={onAdd} className="btn btn-sun !px-5 !py-2.5 text-sm">＋ {t("addProduct")}</button>
      </div>
      <ul className="max-h-[640px] overflow-y-auto">
        {rows.map((p) => (
          <ProductRow key={p.id} p={p} onSave={onSave} onEdit={() => onEdit(p)} />
        ))}
      </ul>
    </div>
  );
}

function ProductRow({ p, onSave, onEdit }: { p: Product; onSave: (p: Product, patch: Partial<Product>) => Promise<void>; onEdit: () => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [price, setPrice] = useState(p.price);
  const [stock, setStock] = useState(p.stock);
  const dirty = price !== p.price || stock !== p.stock;
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-ink/10 px-4 py-3 first:border-t-0">
      <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-chalk">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{tx(p.name, locale)}</p>
        <p className="text-xs text-mute">{p.category}</p>
      </div>
      <label className="flex items-center gap-1.5 text-xs text-mute">
        ₪
        <input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="w-20 rounded-lg border border-ink/15 bg-paper px-2 py-1.5 text-sm text-ink outline-none focus:border-ink" />
      </label>
      <label className="flex items-center gap-1.5 text-xs text-mute">
        {t("stock")}
        <input type="number" min={0} value={stock} onChange={(e) => setStock(Number(e.target.value))} className={`w-16 rounded-lg border px-2 py-1.5 text-sm text-ink outline-none focus:border-ink ${stock <= 5 ? "border-ink bg-sun/40" : "border-ink/15 bg-paper"}`} />
      </label>
      <button type="button" onClick={() => onSave(p, { featured: !p.featured })} title={t("featured")} className={`grid h-8 w-8 place-items-center rounded-full text-sm transition ${p.featured ? "bg-sun text-ink" : "bg-chalk text-ink/40 hover:text-ink"}`}>★</button>
      <button type="button" onClick={onEdit} className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink">{t("edit")}</button>
      <button type="button" disabled={!dirty} onClick={() => onSave(p, { price, stock })} className="rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-paper transition disabled:opacity-25">{t("save")}</button>
    </li>
  );
}
