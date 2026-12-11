"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { formatPrice, tx } from "@/lib/i18n-text";
import { COUNTRIES, MIN_ORDER_FOR_POINTS, orderPoints, redeemable, shippingFee, countryName } from "@/lib/loyalty";
import { Link } from "@/i18n/navigation";
import { Field, inputClass } from "@/components/ui/Field";
import { CartThumb } from "./CartDrawer";

const DEFAULT_COUNTRY: Record<string, string> = { ar: "Palestine", es: "Spain", fr: "France", ru: "Russia", zh: "China", en: "Palestine" };

export function Checkout() {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const locale = useLocale();
  const cart = useCart();
  const { user, profile } = useAuth();
  const [usePoints, setUsePoints] = useState(false);
  const [country, setCountry] = useState(DEFAULT_COUNTRY[locale] ?? "Palestine");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [error, setError] = useState("error");
  const [placed, setPlaced] = useState<{ code: string; total: number; phone: string } | null>(null);

  const points = profile?.points ?? 0;
  const offer = redeemable(points, cart.subtotal);
  const discount = usePoints ? offer.discount : 0;
  const shipping = shippingFee(country, cart.subtotal);
  const total = cart.subtotal - discount + shipping;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("saving");
    try {
      const idToken = user ? await user.getIdToken() : undefined;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          phone: f.get("phone"),
          country,
          city: f.get("city"),
          address: f.get("address"),
          notes: f.get("notes") ?? "",
          locale,
          usePoints,
          idToken,
          items: cart.items.map(({ slug, qty, size, name, color, category, design }) => ({ slug, qty, size, name, color, category, design: design ?? null })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error === "stock" || data.error === "unavailable" ? "errStock" : data.error === "invalid" ? "errInvalid" : "error");
        setState("error");
        return;
      }
      setPlaced({ code: data.code, total: data.total, phone: String(f.get("phone")) });
      cart.clear();
      setState("done");
      window.scrollTo({ top: 0 });
    } catch {
      setError("error");
      setState("error");
    }
  }

  if (state === "done" && placed) {
    return (
      <div className="wrap flex min-h-[60vh] max-w-xl flex-col items-center justify-center py-20 text-center">
        <motion.div className="grid h-20 w-20 place-items-center rounded-full bg-sun text-3xl" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 14 }}>✓</motion.div>
        <h1 className="display h-page mt-6">{t("success")}</h1>
        <p className="mt-3 text-ink/65">{t("successText")}</p>
        <div className="mt-6 w-full rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-xs text-mute">{t("orderNumber")}</p>
          <p className="display mt-1 text-3xl tracking-wide" dir="ltr">{placed.code}</p>
          <p className="mt-2 text-sm text-mute">{t("total")}: <b className="text-ink">{formatPrice(placed.total, locale)}</b> · {t("cod")}</p>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={{ pathname: "/track", query: { code: placed.code, contact: placed.phone } }} className="btn">{t("trackCta")}</Link>
          <Link href="/shop" className="btn btn-ghost">{tc("continue")}</Link>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="wrap max-w-xl py-32 text-center">
        <p className="display text-2xl">{tc("empty")}</p>
        <Link href="/shop" className="btn mt-6">{tc("continue")}</Link>
      </div>
    );
  }

  const legend = "mb-1 text-base font-semibold";

  return (
    <div className="wrap py-10 sm:py-14">
      <div className="border-b border-ink/10 pb-8">
        <h1 className="display h-page">{t("title")}</h1>
        <p className="mt-3 text-sm text-mute">{t("note")}</p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <form onSubmit={submit} className="space-y-10">
          <fieldset className="space-y-4">
            <legend className={legend}>{t("contact")}</legend>
            <Field label={t("name")}><input name="name" required minLength={2} maxLength={80} defaultValue={profile?.name ?? ""} autoComplete="name" className={inputClass} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("email")}><input name="email" type="email" required defaultValue={user?.email ?? ""} autoComplete="email" className={inputClass} /></Field>
              <Field label={t("phone")}><input name="phone" type="tel" required minLength={6} pattern="[+\d\s()\-]{6,25}" autoComplete="tel" placeholder="+970 59 000 0000" className={inputClass} dir="ltr" /></Field>
            </div>
          </fieldset>
          <fieldset className="space-y-4">
            <legend className={legend}>{t("shipping")}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("country")}>
                <select name="country" value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass}>
                  {COUNTRIES.map((c) => <option key={c} value={c}>{c === "Other" ? t("otherCountry") : countryName(c, locale)}</option>)}
                </select>
              </Field>
              <Field label={t("city")}><input name="city" required minLength={2} maxLength={60} autoComplete="address-level2" className={inputClass} /></Field>
            </div>
            <Field label={t("address")}><textarea name="address" required minLength={5} maxLength={300} rows={3} autoComplete="street-address" className={inputClass} /></Field>
            <Field label={t("notes")}><input name="notes" maxLength={400} placeholder={t("notesPh")} className={inputClass} /></Field>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className={legend}>{t("payment")}</legend>
            <div className="flex items-start gap-3 rounded-2xl border-2 border-ink bg-white p-4">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink"><span className="h-2 w-2 rounded-full bg-sun" /></span>
              <span>
                <span className="block font-semibold">{t("cod")}</span>
                <span className="text-sm text-mute">{t("codText")}</span>
              </span>
            </div>
          </fieldset>

          {user && points > 0 && (
            offer.discount > 0 ? (
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-white p-4">
                <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-5 w-5 accent-ink" />
                <span>
                  <span className="block font-semibold">{t("points")}</span>
                  <span className="text-sm text-mute">{t("pointsHint", { points, used: offer.pointsUsed, amount: formatPrice(offer.discount, locale) })}</span>
                </span>
              </label>
            ) : (
              <p className="rounded-2xl bg-chalk p-4 text-sm text-mute">{t("pointsNotYet", { points, min: formatPrice(MIN_ORDER_FOR_POINTS, locale) })}</p>
            )
          )}

          {state === "error" && <p className="rounded-2xl border border-ink bg-white p-4 text-sm font-medium">⚠ {t(error)}</p>}

          <div className="space-y-3">
            <button type="submit" disabled={state === "saving"} className="btn w-full !py-5 text-base disabled:opacity-60">
              {state === "saving" ? t("placing") : `${t("place")} · ${formatPrice(total, locale)}`}
            </button>
            <p className="text-center text-xs text-mute">
              {t.rich("agree", { link: (chunks) => <Link href="/policies" className="underline underline-offset-2">{chunks}</Link> })}
            </p>
          </div>
        </form>

        <aside className="h-fit rounded-2xl border border-ink/10 bg-white p-6 lg:sticky lg:top-28">
          <ul className="divide-y divide-ink/10">
            {cart.items.map((item) => (
              <li key={item.key} className="flex items-center gap-4 py-3">
                <div className="relative h-16 w-14 shrink-0 rounded-xl bg-chalk">
                  <div className="absolute inset-0 overflow-hidden rounded-xl"><CartThumb item={item} /></div>
                  <span className="absolute -end-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">{item.qty}</span>
                </div>
                <div className="flex-1 text-sm">
                  <p className="font-medium">{tx(item.name, locale)}</p>
                  <p className="text-mute">{item.size}{item.design ? ` · ${tc("custom")}` : ""}</p>
                </div>
                <span className="text-sm font-semibold">{formatPrice(item.price * item.qty, locale)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-ink/10 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-mute">{tc("subtotal")}</dt><dd>{formatPrice(cart.subtotal, locale)}</dd></div>
            <div className="flex justify-between"><dt className="text-mute">{t("shippingFee")}</dt><dd>{shipping === 0 ? t("free") : formatPrice(shipping, locale)}</dd></div>
            {discount > 0 && <div className="flex justify-between"><dt className="text-mute">{t("discount")}</dt><dd>−{formatPrice(discount, locale)}</dd></div>}
            <div className="flex justify-between pt-2 text-lg font-semibold"><dt>{t("total")}</dt><dd>{formatPrice(total, locale)}</dd></div>
          </dl>
          {user && <p className="mt-4 rounded-xl bg-sun/30 px-3 py-2 text-xs">✦ {t("earnHint", { points: orderPoints(cart.subtotal - discount) })}</p>}
        </aside>
      </div>
    </div>
  );
}
