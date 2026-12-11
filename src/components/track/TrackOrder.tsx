"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Link } from "@/i18n/navigation";
import { formatPrice, tx } from "@/lib/i18n-text";
import { Field, inputClass } from "@/components/ui/Field";

type Tracked = {
  code: string; status: string; history: { status: string; at: number }[]; createdAt: number; name: string; country: string; city: string;
  items: { slug: string; name: unknown; qty: number; size: string; price: number; custom: boolean }[];
  subtotal: number; shipping: number; discount: number; total: number; paid: boolean; carrier: string; trackingNo: string;
};

const STEPS = ["new", "processing", "shipped", "delivered"];

export function TrackOrder({ initialCode, initialContact }: { initialCode: string; initialContact: string }) {
  const t = useTranslations("track");
  const ts = useTranslations("status");
  const tf = useTranslations("footer");
  const locale = useLocale();
  const [code, setCode] = useState(initialCode);
  const [contact, setContact] = useState(initialContact);
  const [state, setState] = useState<"idle" | "loading" | "notFound" | "error">("idle");
  const [order, setOrder] = useState<Tracked | null>(null);

  const fmt = (ms: number) => new Intl.DateTimeFormat(locale === "ar" ? "ar-PS-u-nu-latn" : locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(ms);

  const lookup = useCallback(async (c: string, k: string) => {
    setState("loading");
    try {
      const res = await fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c, contact: k }) });
      if (res.status === 404 || res.status === 400) { setOrder(null); setState("notFound"); return; }
      if (!res.ok) throw new Error();
      setOrder(await res.json());
      setState("idle");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- arriving from the confirmation link
    if (initialCode && initialContact) lookup(initialCode, initialContact);
  }, [initialCode, initialContact, lookup]);

  if (order) {
    const cancelled = order.status === "cancelled";
    const at = STEPS.indexOf(order.status);
    const when = (s: string) => order.history.find((h) => h.status === s)?.at;
    return (
      <section className="wrap max-w-4xl pb-10">
        <div className="grid gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-ink/10 p-6 sm:p-8">
            <div>
              <p className="text-sm text-mute">{t("hello", { name: order.name })}</p>
              <p className="display mt-1 text-3xl tracking-wide sm:text-4xl" dir="ltr">{order.code}</p>
              <p className="mt-1 text-sm text-mute">{t("placed")}: {fmt(order.createdAt)}</p>
            </div>
            <span className={`rounded-full px-4 py-2 text-sm font-bold ${cancelled ? "bg-chalk" : "bg-sun text-ink"}`}>{ts(order.status)}</span>
          </div>

          {/* timeline */}
          <div className="rounded-3xl border border-ink/10 p-6 sm:p-8">
            {cancelled ? (
              <p className="font-medium">{t("cancelled")}</p>
            ) : (
              <>
                <ol className="grid gap-4 sm:grid-cols-4">
                  {STEPS.map((s, i) => {
                    const done = i <= at;
                    const now = i === at;
                    return (
                      <li key={s} className="relative">
                        <motion.span className={`block h-1.5 rounded-full ${now ? "bg-sun" : done ? "bg-ink" : "bg-ink/10"}`} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: i * 0.12, duration: 0.5 }} style={{ transformOrigin: "var(--origin, left)" }} />
                        <p className={`mt-3 flex items-center gap-2 text-sm ${done ? "font-semibold" : "text-mute"}`}>
                          <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${now ? "bg-sun text-ink" : done ? "bg-ink text-paper" : "bg-chalk text-mute"}`}>{done && !now ? "✓" : i + 1}</span>
                          {ts(s)}
                        </p>
                        {when(s) && <p className="mt-1 ps-8 text-xs text-mute">{fmt(when(s)!)}</p>}
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-6 rounded-2xl bg-chalk px-4 py-3 text-sm">{t(`hint.${order.status}`)}</p>
                {(order.carrier || order.trackingNo) && (
                  <p className="mt-3 text-sm">
                    {order.carrier && <><span className="text-mute">{t("carrier")}:</span> <b>{order.carrier}</b></>}
                    {order.trackingNo && <> · <span className="text-mute">{t("trackingNo")}:</span> <b dir="ltr">{order.trackingNo}</b></>}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <div className="rounded-3xl border border-ink/10 p-6">
              <p className="eyebrow mb-3 text-mute">{t("items")}</p>
              <ul className="divide-y divide-ink/10">
                {order.items.map((it, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span>
                      <span className="block font-medium">{tx(it.name, locale)}</span>
                      <span className="text-mute">{[it.size, it.custom ? t("custom") : ""].filter(Boolean).join(" · ")} × {it.qty}</span>
                    </span>
                    <span className="font-semibold">{formatPrice(it.price * it.qty, locale)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="h-fit rounded-3xl border border-ink/10 p-6 text-sm">
              <p className="eyebrow mb-3 text-mute">{t("summary")}</p>
              <dl className="space-y-2">
                <div className="flex justify-between"><dt className="text-mute">{t("subtotal")}</dt><dd>{formatPrice(order.subtotal, locale)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">{t("shipping")}</dt><dd>{order.shipping ? formatPrice(order.shipping, locale) : t("free")}</dd></div>
                {order.discount > 0 && <div className="flex justify-between"><dt className="text-mute">{t("discount")}</dt><dd>−{formatPrice(order.discount, locale)}</dd></div>}
                <div className="flex justify-between border-t border-ink/10 pt-2 text-base font-semibold"><dt>{t("total")}</dt><dd>{formatPrice(order.total, locale)}</dd></div>
              </dl>
              <p className="mt-4 flex items-center justify-between rounded-xl bg-chalk px-3 py-2 text-xs">
                <span>{t("cod")}</span>
                <b>{order.paid ? t("paid") : t("unpaid")}</b>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => { setOrder(null); setCode(""); setContact(""); }} className="btn btn-ghost">{t("another")}</button>
            <a href="https://wa.me/970592122542" target="_blank" rel="noreferrer" className="text-sm font-semibold underline underline-offset-4">{t("help")} ↗</a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="wrap max-w-xl pb-10">
      <form
        onSubmit={(e) => { e.preventDefault(); lookup(code, contact); }}
        className="grid gap-4 rounded-3xl border border-ink/10 p-6 sm:p-8"
      >
        <Field label={t("code")}><input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="CL-XXXXXX" className={`${inputClass} uppercase`} dir="ltr" /></Field>
        <Field label={t("contact")}><input value={contact} onChange={(e) => setContact(e.target.value)} required className={inputClass} dir="ltr" /></Field>
        {state === "notFound" && <p className="rounded-2xl bg-chalk p-4 text-sm">{t("notFound")}</p>}
        {state === "error" && <p className="rounded-2xl bg-chalk p-4 text-sm">{t("error")}</p>}
        <button type="submit" disabled={state === "loading"} className="btn w-full disabled:opacity-60">{state === "loading" ? t("searching") : t("submit")}</button>
        <Link href="/policies" className="text-center text-xs text-mute underline underline-offset-2">{tf("policies")}</Link>
      </form>
    </section>
  );
}
