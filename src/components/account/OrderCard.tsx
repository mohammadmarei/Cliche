"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { fmtDate, type Order, type OrderItem } from "@/lib/community";
import { countryName, orderPoints } from "@/lib/loyalty";
import { PRODUCTS } from "@/lib/seed-data";
import { Icon } from "@/components/admin/Icon";

const STEPS = ["new", "processing", "shipped", "delivered"] as const;
const isCustom = (it: OrderItem) => it.slug.startsWith("custom-") || !!it.design;

function ItemThumb({ it, size = "h-14 w-14" }: { it: OrderItem; size?: string }) {
  const img = PRODUCTS.find((p) => p.id === it.slug)?.image;
  return (
    <span className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-paper bg-chalk`}>
      {it.design?.svg ? (
        <span className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: it.design.svg }} />
      ) : img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="h-full w-full object-cover" />
      ) : (
        <Icon name={isCustom(it) ? "sparkle" : "box"} className="h-5 w-5 text-mute" />
      )}
    </span>
  );
}

export function OrderCard({ o, open, onToggle }: { o: Order; open: boolean; onToggle: () => void }) {
  const t = useTranslations("account");
  const tt = useTranslations("track");
  const ts = useTranslations("status");
  const locale = useLocale();
  const cancelled = o.status === "cancelled";
  const at = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  const when = (s: string) => o.history?.find((h) => h.status === s)?.at;
  const pieces = o.items.reduce((n, it) => n + it.qty, 0);
  const earn = o.pointsAwarded ?? orderPoints(o.subtotal - o.discount);
  const trackHref = { pathname: "/track" as const, query: { code: o.code, contact: o.email } };

  return (
    <li className={`overflow-hidden rounded-3xl border transition ${open ? "border-ink shadow-[0_18px_50px_-30px_rgba(0,0,0,.45)]" : "border-ink/10 hover:border-ink/30"}`}>
      {/* Summary row */}
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-4 p-5 text-start sm:p-6">
        <span className="flex -space-x-3 rtl:space-x-reverse">
          {o.items.slice(0, 3).map((it, i) => <ItemThumb key={i} it={it} />)}
          {o.items.length > 3 && (
            <span className="grid h-14 w-14 place-items-center rounded-xl border-2 border-paper bg-ink text-sm font-bold text-paper">+{o.items.length - 3}</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-bold tracking-wide" dir="ltr">{o.code}</span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${cancelled ? "bg-chalk text-mute line-through decoration-1" : o.status === "delivered" ? "bg-ink text-paper" : "bg-sun text-ink"}`}>
              {ts(o.status)}
            </span>
          </span>
          <span className="mt-1 block text-sm text-mute">
            {fmtDate(o.createdAt, locale)} · {t("itemsCount", { count: pieces })}
          </span>
        </span>
        <span className="text-end">
          <span className="display block text-2xl leading-none">{formatPrice(o.total, locale)}</span>
          <span className="mt-1 block text-xs text-mute">{o.paid ? tt("paid") : tt("cod")}</span>
        </span>
        <span className={`grid h-9 w-9 place-items-center rounded-full transition ${open ? "rotate-180 bg-ink text-paper" : "bg-chalk"}`} aria-hidden>
          <Icon name="chevron" className="h-4 w-4 rotate-90" />
        </span>
      </button>

      {/* Progress — always visible */}
      <div className="px-5 pb-5 sm:px-6">
        {cancelled ? (
          <p className="flex items-center gap-2 rounded-2xl bg-chalk px-4 py-3 text-sm">
            <Icon name="alert" className="h-4 w-4 shrink-0" />
            {tt("cancelled")}
          </p>
        ) : (
          <>
            <ol className="grid grid-cols-4 gap-1.5">
              {STEPS.map((s, i) => {
                const done = i <= at;
                const now = i === at;
                return (
                  <li key={s} className="min-w-0">
                    <span className={`block h-1.5 rounded-full ${now ? "bg-sun" : done ? "bg-ink" : "bg-ink/10"}`} />
                    <span className={`mt-2 flex items-center gap-1.5 truncate text-[11px] sm:text-xs ${done ? "font-semibold" : "text-mute"}`}>
                      {done && !now && <Icon name="check" className="h-3 w-3 shrink-0" />}
                      {ts(s)}
                    </span>
                    {when(s) && <span className="hidden text-[11px] text-mute sm:block">{fmtDate(when(s)!, locale)}</span>}
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 flex items-start gap-2 text-sm text-ink/75">
              <Icon name={o.status === "shipped" ? "truck" : o.status === "delivered" ? "check" : "box"} className="mt-0.5 h-4 w-4 shrink-0" />
              {tt(`hint.${o.status}`)}
            </p>
          </>
        )}
      </div>

      {/* Details */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-ink/10"
          >
            <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.4fr_1fr]">
              {/* Items */}
              <div>
                <p className="eyebrow mb-2 text-mute">{tt("items")}</p>
                <ul className="divide-y divide-ink/10">
                  {o.items.map((it, i) => (
                    <li key={i} className="flex items-center gap-3 py-3">
                      <ItemThumb it={it} size="h-12 w-12" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{it.design?.title || tx(it.name, locale)}</span>
                        <span className="block text-xs text-mute">
                          {[it.size, isCustom(it) ? tt("custom") : ""].filter(Boolean).join(" · ")}
                          {" · "}
                          {formatPrice(it.price, locale)} × {it.qty}
                        </span>
                      </span>
                      <span className="text-sm font-semibold">{formatPrice(it.price * it.qty, locale)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid content-start gap-3">
                {/* Payment */}
                <div className="rounded-2xl bg-chalk p-4 text-sm">
                  <p className="eyebrow mb-2 text-mute">{tt("summary")}</p>
                  <dl className="grid gap-1.5">
                    <div className="flex justify-between"><dt className="text-mute">{tt("subtotal")}</dt><dd>{formatPrice(o.subtotal, locale)}</dd></div>
                    <div className="flex justify-between"><dt className="text-mute">{tt("shipping")}</dt><dd>{o.shipping ? formatPrice(o.shipping, locale) : tt("free")}</dd></div>
                    {o.discount > 0 && (
                      <div className="flex justify-between"><dt className="text-mute">{t("pointsUsed", { points: o.pointsUsed })}</dt><dd>−{formatPrice(o.discount, locale)}</dd></div>
                    )}
                    <div className="mt-1 flex justify-between border-t border-ink/10 pt-2 text-base font-semibold"><dt>{tt("total")}</dt><dd>{formatPrice(o.total, locale)}</dd></div>
                  </dl>
                  <p className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5"><Icon name="money" className="h-3.5 w-3.5" />{tt("cod")}</span>
                    <b className={o.paid ? "" : "text-ink/70"}>{o.paid ? tt("paid") : tt("unpaid")}</b>
                  </p>
                  {!cancelled && earn > 0 && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-ink/70">
                      <Icon name="star" className="h-3.5 w-3.5" />
                      {o.status === "delivered" ? t("pointsEarned", { points: earn }) : t("pointsOnDelivery", { points: earn })}
                    </p>
                  )}
                </div>

                {/* Shipping */}
                <div className="rounded-2xl border border-ink/10 p-4 text-sm">
                  <p className="eyebrow mb-2 flex items-center gap-1.5 text-mute"><Icon name="map" className="h-3.5 w-3.5" />{t("shipTo")}</p>
                  <p className="font-semibold">{o.name}</p>
                  <p className="text-ink/70">{[o.city, countryName(o.country, locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ")}</p>
                  {o.address && <p className="text-ink/70">{o.address}</p>}
                  {o.phone && <p className="mt-1 text-xs text-mute" dir="ltr">{o.phone}</p>}
                  {(o.carrier || o.trackingNo) && (
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 border-t border-ink/10 pt-3 text-xs">
                      <Icon name="truck" className="h-3.5 w-3.5" />
                      {o.carrier && <span><span className="text-mute">{tt("carrier")}:</span> <b>{o.carrier}</b></span>}
                      {o.trackingNo && <span><span className="text-mute">{tt("trackingNo")}:</span> <b dir="ltr">{o.trackingNo}</b></span>}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 bg-chalk/50 px-5 py-4 sm:px-6">
              <Link href={trackHref} className="btn !px-5 !py-2.5 text-sm">
                <Icon name="truck" className="h-4 w-4" />
                {t("trackOrder")}
              </Link>
              <a
                href={`https://wa.me/970592122542?text=${encodeURIComponent(o.code)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost !px-5 !py-2.5 text-sm"
              >
                <Icon name="phone" className="h-4 w-4" />
                {t("needHelp")}
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
