"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { doc, increment, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link, useRouter } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { fetchList, fmtDate, type Listing, type Order, type Pickup } from "@/lib/community";
import { changeOrderStatus, changePickupStatus, deleteOrder, updateOrder } from "@/lib/admin-ops";
import { pickupPoints, pointsWorth, countryName } from "@/lib/loyalty";
import type { Category, Material, Product } from "@/lib/types";
import { ProductEditor } from "./ProductEditor";
import { PickupPanel } from "./Details";
import { Icon, type IconName } from "./Icon";
import { StatusChip } from "@/components/ui/StatusChip";
import { Logo } from "@/components/layout/Logo";

type Section = "overview" | "orders" | "pickups" | "listings" | "products" | "users";
type UserRow = { id: string; name: string; email: string; points: number; createdAt?: number };

const ORDER_TABS = ["all", "new", "processing", "shipped", "delivered", "cancelled"];
const ORDER_NEXT: Record<string, string> = { new: "processing", processing: "shipped", shipped: "delivered" };
const PICKUP_TABS = ["all", "pending", "scheduled", "collected", "rejected"];
const EASE = [0.16, 1, 0.3, 1] as const;
const SECTIONS: Section[] = ["overview", "orders", "pickups", "listings", "products", "users"];

/* ---------- small building blocks ---------- */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-ink/10 bg-paper ${className}`}>{children}</div>;
}

function CardHead({ title, icon, aside }: { title: string; icon?: IconName; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-ink/10 px-5 py-4">
      {icon && <span className="grid h-8 w-8 place-items-center rounded-lg bg-chalk text-ink/70"><Icon name={icon} className="h-4 w-4" /></span>}
      <p className="text-[15px] font-semibold">{title}</p>
      {aside && <div className="ms-auto">{aside}</div>}
    </div>
  );
}

function Empty() {
  const t = useTranslations("admin");
  return (
    <div className="grid place-items-center gap-3 px-5 py-16 text-center text-sm text-mute">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-chalk"><Icon name="box" className="h-5 w-5" /></span>
      {t("empty")}
    </div>
  );
}

/** Segmented tabs with counts — the filter for every list. */
function Tabs({ id, tabs, value, onChange, count, label }: { id: string; tabs: string[]; value: string; onChange: (v: string) => void; count: (id: string) => number; label: (id: string) => string }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-chalk p-1">
      {tabs.map((tab) => {
        const on = value === tab;
        return (
          <button key={tab} type="button" onClick={() => onChange(tab)} className={`relative isolate flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition ${on ? "text-ink" : "text-ink/55 hover:text-ink"}`}>
            {on && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 -z-10 rounded-lg bg-paper shadow-sm ring-1 ring-ink/5" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
            {label(tab)}
            <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums ${on ? "bg-ink text-paper" : "bg-ink/5"}`}>{count(tab)}</span>
          </button>
        );
      })}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border border-ink/10 bg-paper px-3.5 transition focus-within:border-ink">
      <Icon name="search" className="h-4 w-4 text-mute" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-mute" />
    </label>
  );
}

const th = "px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-wider text-mute rtl:text-xs rtl:normal-case";
const td = "px-3 py-3.5 align-middle";

function Thumb({ src, svg }: { src?: string | null; svg?: string }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-paper bg-chalk">
      {svg ? <span className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        : src ? // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="h-full w-full object-cover" /> : <Icon name="box" className="h-4 w-4 text-mute" />}
    </span>
  );
}

function PayChip({ paid }: { paid?: boolean }) {
  const t = useTranslations("admin");
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${paid ? "bg-ink/5 text-ink" : "border border-dashed border-ink/25 text-ink/60"}`}>
      <Icon name={paid ? "check" : "money"} className="h-3.5 w-3.5" />
      {paid ? t("paid") : t("unpaid")}
    </span>
  );
}

/* ---------- dashboard ---------- */

export function AdminDashboard() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const router = useRouter();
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
  const [orderTab, setOrderTab] = useState("all");
  const [orderQ, setOrderQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pickupTab, setPickupTab] = useState("all");
  const [userQ, setUserQ] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
    const [o, p, l, pr, u, cs, ms] = await Promise.all([
      safe(fetchList<Order>("orders")),
      safe(fetchList<Pickup>("recycleRequests")),
      safe(fetchList<Listing>("listings")),
      safe(fetchList<Product>("products")),
      safe(fetchList<UserRow>("users")),
      safe(fetchList<Category>("categories")),
      safe(fetchList<Material>("materials")),
    ]);
    setCategories(cs.sort((a, b) => a.order - b.order)); setMaterials(ms);
    setOrders(o); setPickups(p); setListings(l); setProducts(pr); setUsers(u); setLoaded(true); setBusy(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch once the admin is known
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };
  const catName = (id: string) => tx(categories.find((c) => c.id === id)?.name, locale) || id;

  const stats = useMemo(() => {
    const live = orders.filter((o) => o.status !== "cancelled");
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const sum = (xs: Order[]) => xs.reduce((s, o) => s + (o.total ?? 0), 0);
    return {
      revenue: sum(live),
      month: sum(live.filter((o) => o.createdAt >= monthStart.getTime())),
      avg: live.length ? Math.round(sum(live) / live.length) : 0,
      unpaid: sum(live.filter((o) => !o.paid)),
      liability: pointsWorth(users.reduce((s, u) => s + Math.max(0, u.points ?? 0), 0)),
      orders: orders.length,
      newOrders: orders.filter((o) => o.status === "new").length,
      pickups: pickups.filter((p) => p.status === "pending" || p.status === "scheduled").length,
      listings: listings.filter((l) => l.status === "pending").length,
      items: pickups.filter((p) => p.status === "collected").reduce((s, p) => s + (p.collectedItems ?? p.items ?? 0), 0),
      lowStock: products.filter((p) => p.stock <= 5).length,
    };
  }, [orders, pickups, listings, products, users]);

  const days = useMemo(() => {
    const out: { label: string; total: number }[] = [];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const d0 = start.getTime() - i * 864e5;
      const total = orders.filter((o) => o.createdAt >= d0 && o.createdAt < d0 + 864e5 && o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
      out.push({ label: String(new Date(d0).getDate()), total });
    }
    return out;
  }, [orders]);
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  const top = useMemo(() => {
    const m = new Map<string, { slug: string; name: unknown; qty: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      for (const it of o.items) {
        const cur = m.get(it.slug) ?? { slug: it.slug, name: it.name, qty: 0, revenue: 0 };
        cur.qty += it.qty; cur.revenue += it.qty * it.price;
        m.set(it.slug, cur);
      }
    }
    return [...m.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [orders]);

  /* ---- actions ---- */
  const setOrderStatus = async (o: Order, status: string) => {
    try {
      const patch = await changeOrderStatus(o.id, status);
      setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
      flash(t("saved"));
    } catch { flash(t("errSave")); }
  };
  const patchOrder = async (o: Order, patch: Partial<Order>) => {
    try {
      await updateOrder(o.id, patch);
      setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
      flash(t("saved"));
    } catch { flash(t("errSave")); }
  };
  const removeOrder = async (o: Order) => {
    if (!window.confirm(t("deleteConfirm"))) return;
    try {
      await deleteOrder(o);
      setOrders((xs) => xs.filter((x) => x.id !== o.id));
      flash(t("orderDeleted"));
    } catch { flash(t("errSave")); }
  };
  const bulk = async (action: "accept" | "paid" | "cancel" | "delete") => {
    const list = orders.filter((o) => picked.has(o.id));
    if ((action === "cancel" || action === "delete") && !window.confirm(t(action === "delete" ? "deleteConfirm" : "cancelConfirm"))) return;
    setBusy(true);
    for (const o of list) {
      try {
        if (action === "accept" && o.status === "new") { const p = await changeOrderStatus(o.id, "processing"); setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, ...p } : x))); }
        if (action === "paid" && o.status !== "cancelled") { await updateOrder(o.id, { paid: true }); setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, paid: true } : x))); }
        if (action === "cancel" && o.status !== "cancelled" && o.status !== "delivered") { const p = await changeOrderStatus(o.id, "cancelled"); setOrders((xs) => xs.map((x) => (x.id === o.id ? { ...x, ...p } : x))); }
        if (action === "delete") { await deleteOrder(o); setOrders((xs) => xs.filter((x) => x.id !== o.id)); }
      } catch { /* keep going with the rest */ }
    }
    setPicked(new Set());
    setBusy(false);
    flash(t("saved"));
  };
  const exportCsv = () => {
    const rows = [["code", "date", "status", "paid", "name", "phone", "email", "country", "city", "address", "items", "subtotal", "shipping", "discount", "total"]];
    for (const o of shownOrders) rows.push([o.code, new Date(o.createdAt).toISOString().slice(0, 16).replace("T", " "), o.status, o.paid ? "yes" : "no", o.name, o.phone ?? "", o.email, o.country ?? "", o.city ?? "", o.address ?? "",
      o.items.map((it) => `${tx(it.name, "en") || it.slug} ${it.size ?? ""} x${it.qty}`).join(" | "), String(o.subtotal ?? 0), String(o.shipping ?? 0), String(o.discount ?? 0), String(o.total ?? 0)]);
    const csv = "\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `cliche-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };
  const setPickupStatus = async (p: Pickup, status: string, pieces?: number) => {
    try {
      const patch = await changePickupStatus(p, status, pieces);
      flash(status === "collected" && patch.pointsAwarded ? t("pointsAdded", { points: patch.points ?? 0 }) : t("saved"));
      setPickups((xs) => xs.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
      setOpenPickup((x) => (x && x.id === p.id ? { ...x, ...patch } : x));
    } catch { flash(t("errSave")); }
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
  const adjustPoints = async (u: UserRow, delta: number) => {
    const next = Math.max(0, (u.points ?? 0) + delta);
    await updateDoc(doc(db, "users", u.id), { points: increment(next - (u.points ?? 0)) });
    setUsers((xs) => xs.map((x) => (x.id === u.id ? { ...x, points: next } : x)));
    flash(t("saved"));
  };

  /* ---- gates ---- */
  if (!ready) return <div className="wrap py-10"><div className="h-[560px] animate-pulse rounded-3xl bg-chalk" /></div>;
  if (!user || !isAdmin)
    return (
      <div className="wrap grid min-h-[60vh] place-items-center py-20 text-center">
        <div>
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-ink text-sun"><Icon name="overview" className="h-7 w-7" /></span>
          <h1 className="mt-6 text-2xl font-semibold">{user ? t("noAccess") : t("signInFirst")}</h1>
          <p className="mx-auto mt-2 max-w-sm text-ink/60">{user ? t("noAccessText") : t("signInText")}</p>
          <Link href="/account" className="btn mt-6">{user ? t("backAccount") : t("signIn")}</Link>
        </div>
      </div>
    );

  const badges: Partial<Record<Section, number>> = { orders: stats.newOrders, pickups: stats.pickups, listings: stats.listings, products: stats.lowStock };
  const q = orderQ.trim().toLowerCase();
  const shownOrders = orders.filter((o) => (orderTab === "all" || o.status === orderTab) && (!q || [o.code, o.name, o.email, o.phone, o.city].some((f) => String(f ?? "").toLowerCase().includes(q))));
  const shownPickups = pickups.filter((p) => pickupTab === "all" || p.status === pickupTab);
  const uq = userQ.trim().toLowerCase();
  const shownUsers = users.filter((u) => !uq || `${u.name} ${u.email}`.toLowerCase().includes(uq)).sort((a, b) => b.points - a.points);

  return (
    <section className="wrap pb-20 pt-6">
      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        {/* ---------- Sidebar ---------- */}
        <aside className="always-dark h-fit rounded-2xl bg-ink p-3 text-paper lg:sticky lg:top-24">
          <div className="flex items-center justify-between px-2 pb-4 pt-2">
            <Logo className="h-7 w-auto" />
            <span className="rounded-md bg-paper/10 px-2 py-1 text-[10px] font-semibold tracking-wider text-paper/70">ADMIN</span>
          </div>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col">
            {SECTIONS.map((id) => {
              const on = sec === id;
              const b = badges[id];
              return (
                <button key={id} type="button" onClick={() => setSec(id)} className={`relative isolate flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm transition ${on ? "text-ink" : "text-paper/60 hover:bg-paper/5 hover:text-paper"}`}>
                  {on && <motion.span layoutId="adm-nav" className="absolute inset-0 -z-10 rounded-xl bg-sun" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <Icon name={id} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-tight">{t(`nav.${id}`)}</span>
                    <span className={`hidden truncate text-[11px] lg:block ${on ? "text-ink/55" : "text-paper/35"}`}>{t(`navSub.${id}`)}</span>
                  </span>
                  {!!b && <span title={t(`badge.${id}`)} className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${on ? "bg-ink text-sun" : "bg-sun text-ink"}`}>{b}</span>}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 hidden gap-1 border-t border-paper/10 pt-3 lg:grid">
            <button type="button" onClick={load} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-paper/60 transition hover:bg-paper/5 hover:text-paper">
              <Icon name="refresh" className={`h-[18px] w-[18px] ${busy ? "animate-spin" : ""}`} />{t("refresh")}
            </button>
            <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-paper/60 transition hover:bg-paper/5 hover:text-paper">
              <Icon name="store" />{t("viewStore")}
            </Link>
          </div>
        </aside>

        {/* ---------- Main ---------- */}
        <div className="min-w-0">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-mute">
                {t("title")} <Icon name="chevron" className="h-3 w-3 rtl:-scale-x-100" /> <span className="text-ink">{t(`nav.${sec}`)}</span>
              </p>
              <h1 className="mt-1.5 font-display text-[28px] font-semibold leading-tight sm:text-[32px]">{t(`nav.${sec}`)}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/55">{t(`about.${sec}`)}</p>
            </div>
            <div className="flex items-center gap-2">
              {!loaded && <span className="text-sm text-mute">{t("loading")}</span>}
              <button type="button" onClick={load} aria-label={t("refresh")} className="grid h-10 w-10 place-items-center rounded-xl border border-ink/10 transition hover:border-ink lg:hidden">
                <Icon name="refresh" className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
              </button>
              {sec === "products" && (
                <button type="button" onClick={() => { setEditing(null); setEditorOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-sun hover:text-ink">
                  <Icon name="plus" className="h-4 w-4" />{t("addProduct")}
                </button>
              )}
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, ease: EASE }}>
              {/* ===== Overview ===== */}
              {sec === "overview" && (
                <div className="grid gap-5">
                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {([
                      { k: "month", v: formatPrice(stats.month, locale), icon: "chart", hero: true },
                      { k: "orders", v: stats.orders, icon: "orders" },
                      { k: "avg", v: formatPrice(stats.avg, locale), icon: "wallet" },
                      { k: "unpaid", v: formatPrice(stats.unpaid, locale), icon: "money" },
                    ] as { k: string; v: string | number; icon: IconName; hero?: boolean }[]).map((s, i) => (
                      <motion.div key={s.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className={`relative overflow-hidden rounded-2xl p-5 ${s.hero ? "bg-sun text-ink" : "border border-ink/10 bg-paper"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-[13px] font-medium ${s.hero ? "text-ink/70" : "text-mute"}`}>{t(`stat.${s.k}`)}</p>
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${s.hero ? "bg-ink text-sun" : "bg-chalk text-ink/70"}`}><Icon name={s.icon} className="h-4 w-4" /></span>
                        </div>
                        <p className="mt-4 text-[26px] font-semibold leading-none tabular-nums">{s.v}</p>
                      </motion.div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {([
                      { k: "revenue", v: formatPrice(stats.revenue, locale), icon: "money" },
                      { k: "openPickups", v: stats.pickups, icon: "pickups" },
                      { k: "recycledItems", v: stats.items, icon: "recycle" },
                      { k: "liability", v: formatPrice(stats.liability, locale), icon: "star" },
                    ] as { k: string; v: string | number; icon: IconName }[]).map((s) => (
                      <div key={s.k} className="flex items-center gap-3 rounded-2xl bg-chalk/70 px-4 py-3.5">
                        <Icon name={s.icon} className="h-4 w-4 text-ink/50" />
                        <span className="min-w-0 flex-1 truncate text-[13px] text-ink/60">{t(`stat.${s.k}`)}</span>
                        <span className="text-[15px] font-semibold tabular-nums">{s.v}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    <Card>
                      <CardHead title={t("sales14")} icon="chart" aside={<span className="text-sm font-semibold tabular-nums">{formatPrice(days.reduce((n, d) => n + d.total, 0), locale)}</span>} />
                      <div className="relative px-5 pb-4 pt-8">
                        {days.every((d) => d.total === 0) && <p className="absolute inset-x-0 top-20 text-center text-sm text-mute">{t("noSales")}</p>}
                        <div className="flex h-44 items-end gap-1.5 border-b border-ink/10" dir="ltr">
                          {days.map((d, i) => (
                            <div key={i} className="group relative flex h-full flex-1 items-end justify-center">
                              {d.total > 0 && <span className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] font-semibold text-paper opacity-0 transition group-hover:opacity-100">{formatPrice(d.total, locale)}</span>}
                              <motion.div className={`w-full max-w-7 rounded-t-md ${d.total === 0 ? "bg-ink/5" : i === days.length - 1 ? "bg-sun" : "bg-ink"}`}
                                initial={{ height: 0 }} animate={{ height: `${d.total === 0 ? 3 : Math.max(8, (d.total / maxDay) * 100)}%` }} transition={{ delay: i * 0.025, duration: 0.6, ease: EASE }} />
                            </div>
                          ))}
                        </div>
                        <div className="mt-2 flex gap-1.5 text-center text-[10px] tabular-nums text-mute" dir="ltr">
                          {days.map((d, i) => <span key={i} className="flex-1">{d.label}</span>)}
                        </div>
                      </div>
                    </Card>

                    <Card>
                      <CardHead title={t("todo")} icon="alert" />
                      <ul className="divide-y divide-ink/5">
                        {([
                          { s: "orders", n: stats.newOrders, l: t("todoOrders") },
                          { s: "pickups", n: stats.pickups, l: t("todoPickups") },
                          { s: "listings", n: stats.listings, l: t("todoListings") },
                          { s: "products", n: stats.lowStock, l: t("todoStock") },
                        ] as { s: Section; n: number; l: string }[]).map((x) => (
                          <li key={x.s}>
                            <button type="button" onClick={() => setSec(x.s)} className="group flex w-full items-center gap-3 px-5 py-3.5 text-start text-sm transition hover:bg-chalk/60">
                              <span className="grid h-8 w-8 place-items-center rounded-lg bg-chalk text-ink/60"><Icon name={x.s} className="h-4 w-4" /></span>
                              <span className="flex-1">{x.l}</span>
                              <span className={`grid h-6 min-w-6 place-items-center rounded-full px-2 text-xs font-semibold tabular-nums ${x.n ? "bg-sun text-ink" : "bg-chalk text-mute"}`}>{x.n}</span>
                              <Icon name="chevron" className="h-4 w-4 text-ink/30 transition group-hover:text-ink rtl:-scale-x-100" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>

                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    <Card className="overflow-hidden">
                      <CardHead title={t("recentOrders")} icon="orders" aside={<button type="button" onClick={() => setSec("orders")} className="inline-flex items-center gap-1 text-xs font-semibold text-mute transition hover:text-ink">{t("viewAll")}<Icon name="chevron" className="h-3 w-3 rtl:-scale-x-100" /></button>} />
                      {orders.length === 0 ? <Empty /> : (
                        <ul className="divide-y divide-ink/5">
                          {orders.slice(0, 5).map((o) => (
                            <li key={o.id}>
                              <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-chalk/60">
                                <span className="font-mono text-[13px] font-semibold" dir="ltr">{o.code}</span>
                                <span className="min-w-0 flex-1 truncate text-ink/60">{o.name}</span>
                                <StatusChip status={o.status} />
                                <span className="w-20 text-end font-semibold tabular-nums">{formatPrice(o.total, locale)}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Card>
                    <Card className="overflow-hidden">
                      <CardHead title={t("topSellers")} icon="star" />
                      {top.length === 0 ? <Empty /> : (
                        <ol className="divide-y divide-ink/5">
                          {top.map((x, i) => {
                            const img = products.find((p) => p.id === x.slug)?.image;
                            return (
                              <li key={x.slug} className="flex items-center gap-3 px-5 py-3 text-sm">
                                <span className="w-4 text-xs font-semibold tabular-nums text-mute">{i + 1}</span>
                                {x.slug.startsWith("custom-") ? <span className="grid h-10 w-10 place-items-center rounded-lg bg-sun text-ink"><Icon name="sparkle" className="h-4 w-4" /></span> : <Thumb src={img} />}
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">{x.slug.startsWith("custom-") ? t("custom") : tx(x.name, locale)}</span>
                                  <span className="text-xs text-mute">{t("soldCount", { count: x.qty })}</span>
                                </span>
                                <span className="font-semibold tabular-nums">{formatPrice(x.revenue, locale)}</span>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </Card>
                  </div>
                </div>
              )}

              {/* ===== Orders ===== */}
              {sec === "orders" && (
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 p-3">
                    <Tabs id="orders" tabs={ORDER_TABS} value={orderTab} onChange={setOrderTab} label={(id) => (id === "all" ? t("all") : t(`flow.${id}`))} count={(id) => (id === "all" ? orders.length : orders.filter((o) => o.status === id).length)} />
                    <SearchBox value={orderQ} onChange={setOrderQ} placeholder={t("searchOrders")} />
                    <button type="button" onClick={exportCsv} className="inline-flex items-center gap-2 rounded-xl border border-ink/10 px-3.5 py-2.5 text-sm font-medium transition hover:border-ink"><Icon name="download" className="h-4 w-4" />{t("exportCsv")}</button>
                  </div>
                  <AnimatePresence>
                    {picked.size > 0 && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="always-dark overflow-hidden bg-ink text-paper">
                        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                          <span className="font-semibold">{t("selected", { count: picked.size })}</span>
                          <span className="mx-1 h-4 w-px bg-paper/20" />
                          <button type="button" onClick={() => bulk("accept")} className="inline-flex items-center gap-1.5 rounded-lg bg-sun px-3 py-1.5 text-xs font-semibold text-ink"><Icon name="check" className="h-3.5 w-3.5" />{t("acceptOrder")}</button>
                          <button type="button" onClick={() => bulk("paid")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-paper/80 hover:bg-paper/10"><Icon name="money" className="h-3.5 w-3.5" />{t("markPaid")}</button>
                          <button type="button" onClick={() => bulk("cancel")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-paper/80 hover:bg-paper/10"><Icon name="close" className="h-3.5 w-3.5" />{t("cancelOrder")}</button>
                          <button type="button" onClick={() => bulk("delete")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-paper/80 hover:bg-paper/10"><Icon name="trash" className="h-3.5 w-3.5" />{t("deleteOrder")}</button>
                          <button type="button" onClick={() => setPicked(new Set())} className="ms-auto text-xs text-paper/60 hover:text-paper">{t("clearSelection")}</button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {shownOrders.length === 0 ? <Empty /> : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-sm">
                        <thead className="border-b border-ink/10 bg-chalk/50">
                          <tr>
                            <th className={`${th} w-10`}>
                              <input type="checkbox" aria-label={t("selectAll")} className="h-4 w-4 accent-ink" checked={shownOrders.length > 0 && shownOrders.every((o) => picked.has(o.id))}
                                onChange={(e) => setPicked(e.target.checked ? new Set(shownOrders.map((o) => o.id)) : new Set())} />
                            </th>
                            <th className={th}>{t("col.code")}</th>
                            <th className={th}>{t("col.customer")}</th>
                            <th className={th}>{t("payment")}</th>
                            <th className={th}>{t("col.status")}</th>
                            <th className={`${th} text-end`}>{t("col.total")}</th>
                            <th className={th}><span className="sr-only">{t("col.actions")}</span></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink/5">
                          {shownOrders.map((o) => {
                            const next = ORDER_NEXT[o.status];
                            const customN = o.items.filter((it) => it.design?.svg).length;
                            return (
                              <tr key={o.id} onClick={() => router.push(`/admin/orders/${o.id}`)} className={`cursor-pointer transition ${picked.has(o.id) ? "bg-sun/10" : "hover:bg-chalk/50"}`}>
                                <td className={td} onClick={(e) => e.stopPropagation()}>
                                  <input type="checkbox" aria-label={o.code} className="h-4 w-4 accent-ink" checked={picked.has(o.id)}
                                    onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(o.id); else n.delete(o.id); return n; })} />
                                </td>
                                <td className={td}>
                                  <div className="flex items-center gap-3">
                                    <div className="flex -space-x-3 rtl:space-x-reverse">
                                      {o.items.slice(0, 2).map((it, i) => <Thumb key={i} svg={it.design?.svg} src={products.find((x) => x.id === it.slug)?.image} />)}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="flex items-center gap-2 whitespace-nowrap">
                                        <span className="font-mono text-[13px] font-semibold" dir="ltr">{o.code}</span>
                                        {customN > 0 && <span className="inline-flex items-center gap-1 rounded-md bg-sun/25 px-1.5 py-0.5 text-[10px] font-semibold"><Icon name="sparkle" className="h-3 w-3" />{t("customBadge", { count: customN })}</span>}
                                      </p>
                                      <p className="mt-0.5 whitespace-nowrap text-xs text-mute">{fmtDate(o.createdAt, locale)} · {t("itemsCount", { count: o.items.reduce((n, it) => n + it.qty, 0) })}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className={td}>
                                  <p className="whitespace-nowrap font-medium">{o.name}</p>
                                  <p className="whitespace-nowrap text-xs text-mute">{[o.city, countryName(o.country, locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ")}</p>
                                </td>
                                <td className={td}>{o.status !== "cancelled" ? <PayChip paid={o.paid} /> : <span className="text-mute">—</span>}</td>
                                <td className={td}><StatusChip status={o.status} /></td>
                                <td className={`${td} whitespace-nowrap text-end font-semibold tabular-nums`}>{formatPrice(o.total, locale)}</td>
                                <td className={`${td} text-end`} onClick={(e) => e.stopPropagation()}>
                                  <span className="inline-flex items-center gap-1.5">
                                    {o.status === "new" ? (
                                      <button type="button" onClick={() => setOrderStatus(o, "processing")} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sun px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink hover:text-sun"><Icon name="check" className="h-3.5 w-3.5" />{t("acceptOrder")}</button>
                                    ) : next ? (
                                      <button type="button" onClick={() => setOrderStatus(o, next)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink">
                                        {t(`next.${next}`)}<Icon name="arrow" className="h-3.5 w-3.5 rtl:-scale-x-100" />
                                      </button>
                                    ) : null}
                                    <RowMenu items={[
                                      { icon: "orders", label: t("openSheet"), onClick: () => router.push(`/admin/orders/${o.id}`) },
                                      ...(o.phone ? [{ icon: "phone" as IconName, label: "WhatsApp", onClick: () => window.open(`https://wa.me/${o.phone!.replace(/\D/g, "")}`, "_blank") }] : []),
                                      ...(o.status !== "cancelled" ? [{ icon: "money" as IconName, label: o.paid ? t("markUnpaid") : t("markPaid"), onClick: () => patchOrder(o, { paid: !o.paid }) }] : []),
                                      ...(o.status === "cancelled" ? [{ icon: "refresh" as IconName, label: t("reopen"), onClick: () => setOrderStatus(o, "new") }] : []),
                                      ...(o.status !== "cancelled" && o.status !== "delivered" ? [{ icon: "close" as IconName, label: o.status === "new" ? t("rejectOrder") : t("cancelOrder"), onClick: () => window.confirm(t(o.status === "new" ? "rejectConfirm" : "cancelConfirm")) && setOrderStatus(o, "cancelled") }] : []),
                                      { icon: "trash", label: t("deleteOrder"), danger: true, onClick: () => removeOrder(o) },
                                    ]} />
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}

              {/* ===== Pickups ===== */}
              {sec === "pickups" && (
                <div className="grid gap-4">
                  <Tabs id="pickups" tabs={PICKUP_TABS} value={pickupTab} onChange={setPickupTab} label={(id) => (id === "all" ? t("all") : t(`pflow.${id}`))} count={(id) => (id === "all" ? pickups.length : pickups.filter((p) => p.status === id).length)} />
                  {shownPickups.length === 0 ? <Card><Empty /></Card> : (
                    <div className="grid gap-3 xl:grid-cols-2">
                      {shownPickups.map((p) => {
                        const pts = p.status === "collected" ? p.points ?? pickupPoints(p.items) : pickupPoints(p.items);
                        const open = p.status === "pending" || p.status === "scheduled";
                        return (
                          <Card key={p.id} className="flex flex-col">
                            <div className="flex items-start gap-4 p-5">
                              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-chalk text-center leading-none">
                                <span><span className="block text-lg font-semibold tabular-nums">{p.collectedItems ?? p.items}</span><span className="text-[10px] text-mute">{t("pieces")}</span></span>
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="truncate font-semibold">{p.name}</p>
                                  <StatusChip status={p.status} />
                                </div>
                                <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-mute"><Icon name="map" className="h-3.5 w-3.5" />{p.city} · {p.address}</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-mute"><Icon name="phone" className="h-3.5 w-3.5" /><span dir="ltr">{p.phone}</span> · {fmtDate(p.createdAt, locale)}</p>
                              </div>
                            </div>
                            {p.notes && <p className="mx-5 -mt-1 mb-3 rounded-lg bg-chalk px-3 py-2 text-sm text-ink/75">“{p.notes}”</p>}
                            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink/10 px-5 py-3">
                              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${!p.userId ? "bg-chalk text-ink/60" : p.status === "collected" ? "bg-ink/5" : "bg-sun text-ink"}`}>
                                <Icon name="star" className="h-3.5 w-3.5" />
                                {!p.userId ? t("guest") : p.status === "collected" ? t("pointsGiven", { points: pts }) : t("pointsToGive", { points: pts })}
                              </span>
                              <span className="ms-auto flex gap-1.5">
                                {p.status === "pending" && <button type="button" onClick={() => setPickupStatus(p, "scheduled")} className="rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink">{t("pnext.scheduled")}</button>}
                                <button type="button" onClick={() => setOpenPickup(p)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${open ? "bg-ink text-paper hover:bg-sun hover:text-ink" : "border border-ink/15 hover:border-ink"}`}>{open ? t("pnext.collected") : t("details")}</button>
                                {open && <button type="button" onClick={() => window.confirm(t("rejectConfirm")) && setPickupStatus(p, "rejected")} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink/45 transition hover:text-ink">{t("reject")}</button>}
                              </span>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ===== Listings ===== */}
              {sec === "listings" && (
                listings.length === 0 ? <Card><Empty /></Card> : (
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
                    {listings.map((l) => (
                      <Card key={l.id} className="overflow-hidden">
                        <div className="relative aspect-[4/3] bg-chalk">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {l.photo && <img src={l.photo} alt="" className="h-full w-full object-cover" />}
                          <span className="absolute start-2 top-2 rounded-full bg-paper"><StatusChip status={l.status} /></span>
                        </div>
                        <div className="p-4">
                          <p className="truncate font-semibold">{l.title}</p>
                          <p className="mt-0.5 truncate text-xs text-mute">{[l.userName, l.city, l.size].filter(Boolean).join(" · ")}</p>
                          {l.status === "pending" && (
                            <div className="mt-3 flex gap-1.5">
                              <button type="button" onClick={() => setListingStatus(l, "approved")} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink py-2 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink"><Icon name="check" className="h-3.5 w-3.5" />{t("approve")}</button>
                              <button type="button" onClick={() => setListingStatus(l, "rejected")} className="rounded-lg border border-ink/15 px-3 py-2 text-xs font-semibold transition hover:border-ink">{t("reject")}</button>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )
              )}

              {/* ===== Products ===== */}
              {sec === "products" && (
                <ProductsTable products={products} categories={categories} catName={catName} onSave={saveProduct} onEdit={(p) => { setEditing(p); setEditorOpen(true); }} />
              )}

              {/* ===== Users ===== */}
              {sec === "users" && (
                <Card className="overflow-hidden">
                  <div className="border-b border-ink/10 p-3"><SearchBox value={userQ} onChange={setUserQ} placeholder={t("searchUsers")} /></div>
                  {shownUsers.length === 0 ? <Empty /> : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] text-sm">
                        <thead className="border-b border-ink/10 bg-chalk/50">
                          <tr>
                            <th className={`${th} w-10`}>#</th>
                            <th className={th}>{t("col.customer")}</th>
                            <th className={th}>{t("col.joined")}</th>
                            <th className={th}>{t("col.points")}</th>
                            <th className={th}>{t("adjustPoints")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink/5">
                          {shownUsers.map((u, i) => (
                            <tr key={u.id}>
                              <td className={`${td} text-xs tabular-nums text-mute`}>{i + 1}</td>
                              <td className={td}>
                                <div className="flex items-center gap-3">
                                  <span className={`grid h-9 w-9 place-items-center rounded-full text-sm font-semibold ${i === 0 && u.points > 0 ? "bg-sun text-ink" : "bg-chalk"}`}>{(u.name || u.email || "?").slice(0, 1).toUpperCase()}</span>
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium">{u.name}</span>
                                    <span className="block truncate text-xs text-mute" dir="ltr">{u.email}</span>
                                  </span>
                                </div>
                              </td>
                              <td className={`${td} text-ink/70`}>{u.createdAt ? fmtDate(u.createdAt, locale) : "—"}</td>
                              <td className={td}>
                                <span className="font-semibold tabular-nums">{u.points}</span>
                                <span className="ms-2 text-xs text-mute">≈ {formatPrice(pointsWorth(u.points ?? 0), locale)}</span>
                              </td>
                              <td className={td}><PointsAdjust onApply={(d) => adjustPoints(u, d)} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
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
          <motion.div className="fixed bottom-6 start-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-paper shadow-xl rtl:translate-x-1/2" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>
            <span className="grid h-5 w-5 place-items-center rounded-full bg-sun text-ink"><Icon name="check" className="h-3 w-3" /></span>{toast}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** "More" button with a small action menu (closes on outside click / Escape). */
function RowMenu({ items }: { items: { icon: IconName; label: string; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return (
    <span ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label="⋯" aria-expanded={open} className={`grid h-8 w-8 place-items-center rounded-lg transition ${open ? "bg-ink text-paper" : "hover:bg-chalk"}`}>
        <Icon name="more" className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}
            className="absolute end-0 top-full z-30 mt-1.5 w-52 overflow-hidden rounded-xl border border-ink/10 bg-paper p-1 text-start shadow-xl">
            {items.map((it) => (
              <li key={it.label}>
                <button type="button" onClick={() => { setOpen(false); it.onClick(); }} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-[13px] font-medium transition ${it.danger ? "text-ink/70 hover:bg-ink hover:text-paper" : "hover:bg-chalk"}`}>
                  <Icon name={it.icon} className="h-4 w-4" />{it.label}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Manual correction of a customer's balance (goodwill gesture or a mistake). */
function PointsAdjust({ onApply }: { onApply: (delta: number) => void }) {
  const t = useTranslations("admin");
  const [v, setV] = useState("");
  const n = Math.round(Number(v));
  return (
    <span className="flex items-center gap-1.5">
      <input value={v} onChange={(e) => setV(e.target.value.replace(/[^\d-]/g, ""))} placeholder="±0" aria-label={t("adjustPoints")} className="w-20 rounded-lg border border-ink/15 bg-paper px-2 py-1.5 text-center text-xs tabular-nums outline-none focus:border-ink" dir="ltr" />
      <button type="button" disabled={!n} onClick={() => { onApply(n); setV(""); }} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition disabled:opacity-20">{t("adjustPoints")}</button>
    </span>
  );
}

function ProductsTable({ products, categories, catName, onSave, onEdit }: { products: Product[]; categories: Category[]; catName: (id: string) => string; onSave: (p: Product, patch: Partial<Product>) => Promise<void>; onEdit: (p: Product) => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [cat, setCat] = useState("all");
  const rows = products.filter((p) => (!lowOnly || p.stock <= 5) && (cat === "all" || p.category === cat) && tx(p.name, locale).toLowerCase().includes(q.toLowerCase()));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 p-3">
        <SearchBox value={q} onChange={setQ} placeholder={t("search")} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-xl border border-ink/10 bg-paper px-3 py-2.5 text-sm outline-none focus:border-ink">
          <option value="all">{t("allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{tx(c.name, locale)}</option>)}
        </select>
        <button type="button" onClick={() => setLowOnly((v) => !v)} className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${lowOnly ? "border-ink bg-ink text-paper" : "border-ink/10 hover:border-ink"}`}>
          <Icon name="alert" className="h-4 w-4" />{t("lowStock")}
        </button>
        <span className="px-2 text-xs tabular-nums text-mute">{rows.length}</span>
      </div>
      <div className="max-h-[680px] overflow-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="sticky top-0 z-10 border-b border-ink/10 bg-chalk">
            <tr>
              <th className={th}>{t("col.product")}</th>
              <th className={th}>{t("category")}</th>
              <th className={th}>{t("col.price")}</th>
              <th className={th}>{t("col.stock")}</th>
              <th className={th}>{t("featured")}</th>
              <th className={th}><span className="sr-only">{t("col.actions")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {rows.map((p) => <ProductRow key={p.id} p={p} catName={catName} onSave={onSave} onEdit={() => onEdit(p)} />)}
          </tbody>
        </table>
        {rows.length === 0 && <Empty />}
      </div>
    </Card>
  );
}

function ProductRow({ p, catName, onSave, onEdit }: { p: Product; catName: (id: string) => string; onSave: (p: Product, patch: Partial<Product>) => Promise<void>; onEdit: () => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [price, setPrice] = useState(p.price);
  const [stock, setStock] = useState(p.stock);
  const dirty = price !== p.price || stock !== p.stock;
  const num = "w-20 rounded-lg border bg-paper px-2.5 py-1.5 text-sm tabular-nums outline-none transition focus:border-ink";
  return (
    <tr className={dirty ? "bg-sun/10" : "transition hover:bg-chalk/40"}>
      <td className={td}>
        <div className="flex items-center gap-3">
          <span className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-chalk">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}
          </span>
          <span className="line-clamp-2 max-w-[320px] font-medium leading-snug">{tx(p.name, locale)}</span>
        </div>
      </td>
      <td className={`${td} text-ink/65`}>{catName(p.category)}</td>
      <td className={td}>
        <span className="flex items-center gap-1.5 text-xs text-mute" dir="ltr">₪<input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className={`${num} border-ink/15 text-ink`} /></span>
      </td>
      <td className={td}>
        <span className="flex items-center gap-2">
          <input type="number" min={0} value={stock} onChange={(e) => setStock(Number(e.target.value))} className={`${num} ${stock <= 5 ? "border-ink" : "border-ink/15"}`} dir="ltr" />
          {stock === 0 ? <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-paper">{t("outOfStock")}</span>
            : stock <= 5 ? <span className="rounded-full bg-sun px-2 py-0.5 text-[10px] font-semibold text-ink">{t("lowStock")}</span> : null}
        </span>
      </td>
      <td className={td}>
        <button type="button" onClick={() => onSave(p, { featured: !p.featured })} title={t("featured")} aria-pressed={p.featured} className={`grid h-8 w-8 place-items-center rounded-lg transition ${p.featured ? "bg-sun text-ink" : "bg-chalk text-ink/30 hover:text-ink"}`}>
          <Icon name="star" className="h-4 w-4" />
        </button>
      </td>
      <td className={`${td} text-end`}>
        <span className="inline-flex gap-1.5">
          {dirty && <button type="button" onClick={() => onSave(p, { price, stock })} className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition hover:bg-sun hover:text-ink"><Icon name="check" className="h-3.5 w-3.5" />{t("save")}</button>}
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink"><Icon name="edit" className="h-3.5 w-3.5" />{t("edit")}</button>
        </span>
      </td>
    </tr>
  );
}
