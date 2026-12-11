"use client";

// Full-detail side panels for the dashboard: one store order, one recycling pickup.
import { useEffect, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Link } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { svgDataUri } from "@/lib/design-art";
import { fmtDate, type Order, type OrderItem, type Pickup } from "@/lib/community";
import { orderPoints, pickupPoints, MAX_PIECES_PER_PICKUP, countryName } from "@/lib/loyalty";
import type { Product } from "@/lib/types";
import { Mockup, VIEWS, type View } from "@/components/design/Mockup";
import { StatusChip } from "@/components/ui/StatusChip";
import { Icon } from "./Icon";

const EASE = [0.16, 1, 0.3, 1] as const;
type Garment = "tee" | "hoodie" | "tote" | "cap";

const fmtTime = (ms: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
const digits = (phone?: string) => (phone ?? "").replace(/[^\d]/g, "");

/** Right-hand panel shell with a sticky head and foot. */
function Panel({ open, onClose, head, foot, children }: { open: boolean; onClose: () => void; head: React.ReactNode; foot?: React.ReactNode; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            className="flex h-full w-full max-w-4xl flex-col bg-paper"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.5, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
          >
            <div className="flex items-start justify-between gap-4 border-b border-ink/10 px-6 py-5">
              <div className="min-w-0 flex-1">{head}</div>
              <button type="button" onClick={onClose} aria-label="×" className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-chalk">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
            {foot && <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 px-6 py-4">{foot}</div>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Horizontal progress through the steps, current one in yellow. */
function Steps({ steps, current, stopped, label }: { steps: string[]; current: string; stopped?: boolean; label: (s: string) => string }) {
  const at = steps.indexOf(current);
  return (
    <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => {
        const done = !stopped && i <= at;
        const now = !stopped && i === at;
        return (
          <li key={s} className="grid gap-2">
            <span className={`h-2 rounded-full ${now ? "bg-sun" : done ? "bg-ink" : "bg-ink/10"}`} />
            <span className="flex items-center gap-1.5 text-xs">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${now ? "bg-sun text-ink" : done ? "bg-ink text-paper" : "bg-chalk text-mute"}`}>{done && !now ? <Icon name="check" className="h-3 w-3" /> : i + 1}</span>
              <span className={done ? "font-semibold" : "text-mute"}>{label(s)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Box({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ink/10 p-5 ${className}`}>
      <p className="eyebrow mb-3 text-mute">{title}</p>
      {children}
    </section>
  );
}

function Row({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <p className={`flex items-baseline justify-between gap-4 py-1 text-sm ${strong ? "font-semibold" : ""}`}>
      <span className={strong ? "" : "text-mute"}>{k}</span>
      <span className="text-end">{v}</span>
    </p>
  );
}

function CopyBtn({ text }: { text: string }) {
  const t = useTranslations("admin");
  const [ok, setOk] = useState(false);
  return (
    <button type="button" onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); }} className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-mute transition hover:bg-chalk hover:text-ink">
      {ok ? <Icon name="check" className="h-3.5 w-3.5" /> : t("copy")}
    </button>
  );
}

function ContactLinks({ phone, email }: { phone?: string; email?: string }) {
  const t = useTranslations("admin");
  const cls = "inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink";
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {phone && <a href={`https://wa.me/${digits(phone)}`} target="_blank" rel="noreferrer" className={`${cls} !border-ink bg-ink text-paper hover:bg-sun hover:text-ink`}>WhatsApp</a>}
      {phone && <a href={`tel:${phone}`} className={cls}>{t("call")}</a>}
      {email && <a href={`mailto:${email}`} className={cls}>{t("email")}</a>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Order                                                               */
/* ------------------------------------------------------------------ */

function ItemCard({ it, product }: { it: OrderItem; product?: Product }) {
  const t = useTranslations("admin");
  const ts = useTranslations("studio");
  const locale = useLocale();
  const d = it.design;

  if (d?.svg && d.garment) {
    const g = d.garment as Garment;
    const sides = (VIEWS[g] ?? ["front"]).filter((v) => (v === "front" ? d.svg : d.views?.[v]));
    const artOf = (v: View) => (v === "front" ? d.svg! : d.views![v]!);
    const download = () => {
      for (const v of sides) {
        const a = document.createElement("a");
        a.href = svgDataUri(artOf(v));
        a.download = `${(d.title || "cliche-design").replace(/\s+/g, "-")}-${v}.svg`;
        a.click();
      }
    };
    return (
      <article className="overflow-hidden rounded-2xl border border-ink/10">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 bg-sun/90 px-4 py-2.5 text-ink">
          <span className="flex items-center gap-1.5 text-sm font-bold"><Icon name="sparkle" className="h-4 w-4" />{t("custom")}</span>
          <span className="text-xs">{ts(`garments.${g}`)} · {t("sidesCount", { count: sides.length })}</span>
          <button type="button" onClick={download} className="ms-auto rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-paper transition hover:bg-paper hover:text-ink">↓ {t("downloadSvg")}</button>
        </div>
        <div className={`grid gap-3 bg-chalk p-3 ${sides.length > 1 ? "xl:grid-cols-2" : ""}`}>
          {sides.map((v) => (
            <figure key={v} className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-2">
              <div>
                <Mockup garment={g} view={v} fabric={d.fabric ?? "#1a1a1a"} art={svgDataUri(artOf(v))} scale={d.scale} className="aspect-square w-full" />
                <figcaption className="mt-1 text-center text-[11px] font-semibold text-mute">{ts(`views.${v}`)}</figcaption>
              </div>
              <div>
                {/* the artwork alone, on the fabric colour: what goes to the printer */}
                <div className="grid aspect-square w-full place-items-center rounded-lg p-[8%]" style={{ background: d.fabric ?? "#1a1a1a" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={svgDataUri(artOf(v))} alt="" className="h-full w-full object-contain" />
                </div>
                <p className="mt-1 text-center text-[11px] font-semibold text-mute">{t("printFile")} · {ts(`views.${v}`)}</p>
              </div>
            </figure>
          ))}
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="font-semibold">{d.title || tx(it.name, locale)}</p>
            {d.prompt && <p className="mt-1 text-sm text-ink/65">“{d.prompt}”</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-chalk px-2.5 py-1">
                <span className="h-3 w-3 rounded-full ring-1 ring-ink/20" style={{ background: d.fabric }} />
                <span dir="ltr">{d.fabric}</span>
              </span>
              {it.size && <span className="rounded-full bg-chalk px-2.5 py-1">{t("size")}: <b>{it.size}</b></span>}
              <span className="rounded-full bg-chalk px-2.5 py-1">{t("qty")}: <b>{it.qty}</b></span>
            </div>
          </div>
          <div className="text-end text-sm">
            <p className="text-mute">{formatPrice(it.price, locale)} × {it.qty}</p>
            <p className="display text-xl">{formatPrice(it.price * it.qty, locale)}</p>
          </div>
        </div>
      </article>
    );
  }

  const img = product?.image;
  return (
    <article className="flex gap-4 rounded-2xl border border-ink/10 p-3">
      <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-chalk">
        {img ? <Image src={img} alt="" fill sizes="96px" className="object-cover" /> : <span className="grid h-full place-items-center text-2xl text-ink/20">▢</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-semibold leading-snug">{tx(it.name, locale)}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {it.size && <span className="rounded-full bg-chalk px-2.5 py-1">{t("size")}: <b>{it.size}</b></span>}
          <span className="rounded-full bg-chalk px-2.5 py-1">{t("qty")}: <b>{it.qty}</b></span>
          {product && <span className={`rounded-full px-2.5 py-1 ${product.stock <= 5 ? "bg-sun font-semibold" : "bg-chalk"}`}>{t("inStock", { count: product.stock })}</span>}
        </div>
        <div className="mt-auto flex items-end justify-between pt-2">
          {product ? <Link href={`/shop/${product.id}`} target="_blank" className="text-xs font-semibold underline underline-offset-4">{t("viewProduct")}</Link> : <span />}
          <span className="text-end text-sm">
            <span className="block text-mute">{formatPrice(it.price, locale)} × {it.qty}</span>
            <span className="display text-xl">{formatPrice(it.price * it.qty, locale)}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

export const ORDER_STEPS = ["new", "processing", "shipped", "delivered"];
const ORDER_NEXT: Record<string, string> = { new: "processing", processing: "shipped", shipped: "delivered" };

/** Head of an order: code, status, time. */
export function OrderHead({ o }: { o: Order }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  return (
    <>
      <p className="eyebrow text-mute">{t("orderEyebrow")}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="display font-mono text-3xl" dir="ltr">{o.code}</h1>
        <StatusChip status={o.status} />
      </div>
      <p className="mt-1 text-sm text-mute">{fmtTime(o.createdAt, locale)}</p>
    </>
  );
}

/** Status actions: accept / reject a new order, next step, reopen, print, delete. */
export function OrderActions({ o, onStatus, onDelete }: { o: Order; onStatus: (s: string) => void; onDelete?: () => void }) {
  const t = useTranslations("admin");
  const ghost = "inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition";
  return (
    <>
      {o.status === "new" ? (
        <>
          <button type="button" onClick={() => onStatus("processing")} className={`${ghost} bg-sun text-ink hover:bg-ink hover:text-sun`}><Icon name="check" className="h-4 w-4" />{t("acceptOrder")}</button>
          <button type="button" onClick={() => window.confirm(t("cancelConfirm")) && onStatus("cancelled")} className={`${ghost} border border-ink/15 hover:border-ink`}><Icon name="close" className="h-4 w-4" />{t("rejectOrder")}</button>
        </>
      ) : ORDER_NEXT[o.status] ? (
        <button type="button" onClick={() => onStatus(ORDER_NEXT[o.status])} className={`${ghost} bg-ink text-paper hover:bg-sun hover:text-ink`}>
          {t(`next.${ORDER_NEXT[o.status]}`)}<Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" />
        </button>
      ) : null}
      {o.status !== "cancelled" && o.status !== "delivered" && o.status !== "new" && (
        <button type="button" onClick={() => window.confirm(t("cancelConfirm")) && onStatus("cancelled")} className={`${ghost} text-ink/55 hover:bg-chalk hover:text-ink`}><Icon name="close" className="h-4 w-4" />{t("cancelOrder")}</button>
      )}
      {o.status === "cancelled" && <button type="button" onClick={() => onStatus("new")} className={`${ghost} border border-ink/15 hover:border-ink`}><Icon name="refresh" className="h-4 w-4" />{t("reopen")}</button>}
      <button type="button" onClick={() => window.print()} className={`${ghost} border border-ink/15 hover:border-ink print:hidden`}><Icon name="print" className="h-4 w-4" />{t("print")}</button>
      {onDelete && <button type="button" onClick={onDelete} title={t("deleteOrder")} aria-label={t("deleteOrder")} className="grid h-[46px] w-[46px] place-items-center rounded-xl text-ink/50 transition hover:bg-ink hover:text-paper"><Icon name="trash" className="h-4 w-4" /></button>}
    </>
  );
}

/** Everything about an order: progress, facts, every piece (custom designs on all sides), customer, shipping, payment. */
export function OrderBody({ o, products, onPatch }: { o: Order; products: Product[]; onPatch?: (patch: Partial<Order>) => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const pieces = o.items.reduce((n, it) => n + it.qty, 0);
  const customCount = o.items.filter((it) => it.design?.svg).length;
  const custom = o.items.filter((it) => it.design?.svg);
  const ready = o.items.filter((it) => !it.design?.svg);

  return (
    <div className="grid gap-5">
      <Box title={t("progress")}>
        <Steps steps={ORDER_STEPS} current={o.status} stopped={o.status === "cancelled"} label={(s) => t(`flow.${s}`)} />
        {o.status === "cancelled" && <p className="mt-3 flex items-center gap-2 text-sm font-semibold"><Icon name="close" className="h-4 w-4" />{t("flow.cancelled")}</p>}
        {o.history && o.history.length > 0 && (
          <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-ink/10 pt-3 text-xs text-mute">
            {o.history.map((h, i) => <li key={i}><b className="text-ink">{t(`flow.${h.status}`)}</b> · {fmtTime(h.at, locale)}</li>)}
          </ol>
        )}
      </Box>

      {o.notes && (
        <Box title={t("customerNote")}>
          <p className="text-lg leading-relaxed">“{o.notes}”</p>
        </Box>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { k: t("col.total"), v: formatPrice(o.total, locale), hi: true },
          { k: t("piecesCount"), v: pieces },
          { k: t("customCount"), v: customCount },
          { k: t("account"), v: o.userId ? t("member") : t("guestShort") },
        ].map((f) => (
          <div key={f.k} className={`rounded-2xl p-4 ${f.hi ? "bg-sun text-ink" : "bg-chalk"}`}>
            <p className="text-xs opacity-60">{f.k}</p>
            <p className="display mt-1 text-xl">{f.v}</p>
          </div>
        ))}
      </div>

      {custom.length > 0 && (
        <section>
          <p className="eyebrow mb-3 flex items-center gap-1.5 text-mute"><Icon name="sparkle" className="h-3.5 w-3.5" />{t("toProduce", { count: custom.length })}</p>
          <div className="grid gap-4">{custom.map((it, i) => <ItemCard key={i} it={it} />)}</div>
        </section>
      )}
      {ready.length > 0 && (
        <section>
          <p className="eyebrow mb-3 text-mute">{t("fromStock", { count: ready.length })}</p>
          <div className="grid gap-3 md:grid-cols-2">{ready.map((it, i) => <ItemCard key={i} it={it} product={products.find((p) => p.id === it.slug)} />)}</div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Box title={t("customer")}>
          <p className="text-lg font-semibold">{o.name}</p>
          <div className="mt-2 grid gap-1 text-sm">
            <p className="flex items-center justify-between gap-2"><span dir="ltr">{o.email}</span><CopyBtn text={o.email} /></p>
            {o.phone && <p className="flex items-center justify-between gap-2"><span dir="ltr">{o.phone}</span><CopyBtn text={o.phone} /></p>}
          </div>
          <ContactLinks phone={o.phone} email={o.email} />
        </Box>
        <Box title={t("shipTo")}>
          <p className="font-semibold">{o.name}</p>
          <p className="mt-1 text-sm text-ink/70">{o.address}</p>
          <p className="text-sm text-ink/70">{[o.city, countryName(o.country, locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyBtn text={`${o.name}
${o.address}
${[o.city, o.country].filter(Boolean).join(", ")}
${o.phone ?? ""}`} />
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([o.address, o.city, o.country].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer" className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-mute transition hover:bg-chalk hover:text-ink"><Icon name="map" className="me-1 inline h-3 w-3 align-[-2px]" />{t("onMap")}</a>
          </div>
        </Box>
      </div>

      <Box title={t("payment")}>
        {o.items.map((it, i) => <Row key={i} k={`${it.design?.title || tx(it.name, locale)} × ${it.qty}`} v={formatPrice(it.price * it.qty, locale)} />)}
        <div className="my-2 border-t border-ink/10" />
        <Row k={t("subtotal")} v={formatPrice(o.subtotal, locale)} />
        {o.discount > 0 && <Row k={t("pointsDiscountN", { points: o.pointsUsed })} v={`−${formatPrice(o.discount, locale)}`} />}
        <Row k={t("shipping")} v={o.shipping === undefined ? "—" : o.shipping === 0 ? t("freeShipping") : formatPrice(o.shipping, locale)} />
        <div className="my-2 border-t border-ink/10" />
        <Row k={t("col.total")} v={<span className="display text-xl">{formatPrice(o.total, locale)}</span>} strong />
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3 text-sm">
          <span className="text-mute">{t("cod")}</span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${o.paid ? "always-dark bg-ink text-sun" : "bg-sun text-ink"}`}>{o.paid ? t("paid") : t("unpaid")}</span>
          {onPatch && o.status !== "cancelled" && (
            <button type="button" onClick={() => onPatch({ paid: !o.paid })} className="ms-auto rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold transition hover:border-ink">{o.paid ? t("markUnpaid") : t("markPaid")}</button>
          )}
        </div>
        {o.userId && (
          <p className="mt-2 text-xs text-mute">
            <Icon name="star" className="me-1.5 inline h-3.5 w-3.5 align-[-2px]" />{o.pointsAwarded ? t("pointsEarnedDone", { points: o.pointsAwarded }) : t("pointsOnDelivery", { points: orderPoints((o.subtotal ?? 0) - (o.discount ?? 0)) })}
          </p>
        )}
      </Box>

      {onPatch && <Fulfilment o={o} onPatch={onPatch} />}
    </div>
  );
}

/** Courier + tracking number (shown to the customer on the tracking page) and an internal note. */
function Fulfilment({ o, onPatch }: { o: Order; onPatch: (patch: Partial<Order>) => void }) {
  const t = useTranslations("admin");
  const [carrier, setCarrier] = useState(o.carrier ?? "");
  const [trackingNo, setTrackingNo] = useState(o.trackingNo ?? "");
  const [adminNote, setAdminNote] = useState(o.adminNote ?? "");
  const dirty = carrier !== (o.carrier ?? "") || trackingNo !== (o.trackingNo ?? "") || adminNote !== (o.adminNote ?? "");
  const input = "w-full rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-sm outline-none focus:border-ink";
  return (
    <Box title={t("fulfilment")} className="print:hidden">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs text-mute">{t("carrier")}<input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Aramex, DHL…" className={input} /></label>
        <label className="grid gap-1 text-xs text-mute">{t("trackingNo")}<input value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} className={input} dir="ltr" /></label>
      </div>
      <label className="mt-3 grid gap-1 text-xs text-mute">{t("adminNote")}<textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)} rows={2} placeholder={t("adminNotePh")} className={input} /></label>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={!dirty} onClick={() => onPatch({ carrier: carrier.trim(), trackingNo: trackingNo.trim(), adminNote: adminNote.trim() })} className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper transition disabled:opacity-25">{t("save")}</button>
        <span className="text-xs text-mute">{t("trackingHint")}</span>
      </div>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Pickup                                                              */
/* ------------------------------------------------------------------ */

export function PickupPanel({ pickup, onClose, onStatus }: { pickup: Pickup | null; onClose: () => void; onStatus: (p: Pickup, s: string, pieces?: number) => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const p = pickup;
  const [pieces, setPieces] = useState<number | null>(null);
  const count = pieces ?? p?.collectedItems ?? p?.items ?? 0;
  const pts = p ? (p.status === "collected" ? p.points ?? pickupPoints(count) : pickupPoints(count)) : 0;
  const close = () => { setPieces(null); onClose(); };
  const open = p && (p.status === "pending" || p.status === "scheduled");

  return (
    <Panel
      open={!!p}
      onClose={close}
      head={p && (
        <>
          <p className="eyebrow text-mute">{t("pickupEyebrow")}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="display text-2xl">{p.name}</h2>
            <StatusChip status={p.status} />
          </div>
          <p className="mt-1 text-sm text-mute">{fmtTime(p.createdAt, locale)}</p>
        </>
      )}
      foot={p && open && (
        <>
          {p.status === "pending" && <button type="button" onClick={() => onStatus(p, "scheduled")} className="btn btn-ghost !px-5 !py-3">{t("pnext.scheduled")}</button>}
          <label className="flex items-center gap-2 rounded-full border border-ink/15 py-1 pe-1 ps-4 text-sm">
            {t("collectedCount")}
            <input type="number" min={0} max={200} value={count} onChange={(e) => setPieces(Math.max(0, Number(e.target.value)))} className="w-16 rounded-full bg-chalk px-3 py-2 text-center font-semibold outline-none" />
          </label>
          <button type="button" onClick={() => { onStatus(p, "collected", count); setPieces(null); }} className="btn !px-6 !py-3">{t("pnext.collected")}{p.userId ? ` · +${pts}` : ""}</button>
          <button type="button" onClick={() => onStatus(p, "rejected")} className="ms-auto rounded-full px-4 py-3 text-sm font-semibold text-ink/50 transition hover:bg-chalk hover:text-ink">{t("reject")}</button>
        </>
      )}
    >
      {p && (
        <div className="grid gap-5">
          <Box title={t("progress")}>
            <Steps steps={["pending", "scheduled", "collected"]} current={p.status} stopped={p.status === "rejected"} label={(s) => t(`pflow.${s}`)} />
            {p.status === "rejected" && <p className="mt-3 flex items-center gap-2 text-sm font-semibold"><Icon name="close" className="h-4 w-4" />{t("pflow.rejected")}</p>}
          </Box>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: t("pieces"), v: p.status === "collected" && p.collectedItems !== undefined ? `${p.collectedItems} / ${p.items}` : p.items, hi: true },
              { k: t("pointsLabel"), v: p.userId ? `+${pts}` : "—" },
              { k: t("preferredDate"), v: p.date ? fmtDate(new Date(p.date).getTime(), locale) : t("anyTime") },
              { k: t("account"), v: p.userId ? t("member") : t("guestShort") },
            ].map((f) => (
              <div key={f.k} className={`rounded-2xl p-4 ${f.hi ? "bg-sun text-ink" : "bg-chalk"}`}>
                <p className="text-xs opacity-60">{f.k}</p>
                <p className="display mt-1 text-xl">{f.v}</p>
              </div>
            ))}
          </div>

          {p.notes && (
            <Box title={t("customerNote")}>
              <p className="text-lg leading-relaxed">“{p.notes}”</p>
            </Box>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Box title={t("customer")}>
              <p className="text-lg font-semibold">{p.name}</p>
              <p className="mt-2 flex items-center justify-between gap-2 text-sm"><span dir="ltr">{p.phone}</span><CopyBtn text={p.phone} /></p>
              <ContactLinks phone={p.phone} />
            </Box>
            <Box title={t("pickupFrom")}>
              <p className="font-semibold">{p.city}</p>
              <p className="mt-1 text-sm text-ink/70">{p.address}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyBtn text={`${p.name}\n${p.address}, ${p.city}\n${p.phone}`} />
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.address}, ${p.city}`)}`} target="_blank" rel="noreferrer" className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-mute transition hover:bg-chalk hover:text-ink"><Icon name="map" className="me-1 inline h-3 w-3 align-[-2px]" />{t("onMap")}</a>
              </div>
            </Box>
          </div>

          <Box title={t("whatNext")}>
            <ol className="grid gap-2 text-sm">
              {[1, 2, 3].map((n) => (
                <li key={n} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-chalk text-xs font-bold">{n}</span>
                  <span className="text-ink/75">{t(`pickupStep${n}`, { points: pts, max: MAX_PIECES_PER_PICKUP })}</span>
                </li>
              ))}
            </ol>
          </Box>
        </div>
      )}
    </Panel>
  );
}
