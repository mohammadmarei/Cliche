"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { addDoc, collection, doc, increment, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { formatPrice, tx } from "@/lib/i18n-text";
import { Link } from "@/i18n/navigation";
import { Field, inputClass } from "@/components/ui/Field";
import { CartThumb } from "./CartDrawer";

const COUNTRIES = ["Palestine", "Jordan", "United Arab Emirates", "Saudi Arabia", "Qatar", "Spain", "France", "Russia", "China", "Germany", "United Kingdom", "United States", "Other"];
export const POINTS_PER_10_ILS = 100;

export function Checkout() {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const locale = useLocale();
  const cart = useCart();
  const { user, profile } = useAuth();
  const [usePoints, setUsePoints] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [code, setCode] = useState("");

  const points = profile?.points ?? 0;
  const maxBlocks = Math.floor(points / POINTS_PER_10_ILS);
  const discount = usePoints ? Math.min(maxBlocks * 10, Math.floor(cart.subtotal / 10) * 10) : 0;
  const pointsUsed = (discount / 10) * POINTS_PER_10_ILS;
  const total = cart.subtotal - discount;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("saving");
    const orderCode = `CL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    try {
      await addDoc(collection(db, "orders"), {
        code: orderCode,
        userId: user?.uid ?? null,
        name: f.get("name"),
        email: f.get("email"),
        phone: f.get("phone"),
        country: f.get("country"),
        address: f.get("address"),
        locale,
        items: cart.items.map(({ slug, name, price, qty, size, design, category, color }) => ({
          slug, name, price, qty, size, category, color, design: design ?? null,
        })),
        subtotal: cart.subtotal,
        discount,
        pointsUsed,
        total,
        status: "new",
        createdAt: Date.now(),
      });
      if (user && pointsUsed > 0) await updateDoc(doc(db, "users", user.uid), { points: increment(-pointsUsed) });
      setCode(orderCode);
      cart.clear();
      setState("done");
    } catch (err) {
      console.error(err);
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="wrap flex min-h-[60vh] max-w-xl flex-col items-center justify-center py-20 text-center">
        <motion.div
          className="grid h-20 w-20 place-items-center rounded-full bg-sun text-3xl"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 14 }}
        >
          ✓
        </motion.div>
        <h1 className="display h-page mt-6">{t("success")}</h1>
        <p className="mt-3 text-ink/65">{t("successText", { code })}</p>
        <Link href="/shop" className="btn mt-8">{tc("continue")}</Link>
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
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sun px-3.5 py-1.5 text-xs font-medium">{t("note")}</p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <form onSubmit={submit} className="space-y-10">
          <fieldset className="space-y-4">
            <legend className={legend}>{t("contact")}</legend>
            <Field label={t("name")}><input name="name" required defaultValue={profile?.name ?? ""} className={inputClass} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("email")}><input name="email" type="email" required defaultValue={user?.email ?? ""} className={inputClass} /></Field>
              <Field label={t("phone")}><input name="phone" type="tel" required className={inputClass} dir="ltr" /></Field>
            </div>
          </fieldset>
          <fieldset className="space-y-4">
            <legend className={legend}>{t("shipping")}</legend>
            <Field label={t("country")}>
              <select name="country" className={inputClass} defaultValue={({ es: "Spain", fr: "France", ru: "Russia", zh: "China" } as Record<string, string>)[locale] ?? COUNTRIES[0]}>
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={t("address")}><textarea name="address" required rows={3} className={inputClass} /></Field>
          </fieldset>

          {user && maxBlocks > 0 && (
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-white p-4">
              <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-5 w-5 accent-ink" />
              <span>
                <span className="block font-semibold">{t("points")}</span>
                <span className="text-sm text-mute">{t("pointsHint", { points })}</span>
              </span>
            </label>
          )}

          {state === "error" && <p className="rounded-2xl border border-ink bg-white p-4 text-sm font-medium">⚠ {t("error")}</p>}

          <button type="submit" disabled={state === "saving"} className="btn w-full !py-5 text-base disabled:opacity-60">
            {state === "saving" ? t("placing") : `${t("place")} · ${formatPrice(total, locale)}`}
          </button>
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
            {discount > 0 && <div className="flex justify-between"><dt className="text-mute">{t("discount")}</dt><dd>−{formatPrice(discount, locale)}</dd></div>}
            <div className="flex justify-between pt-2 text-lg font-semibold"><dt>{t("total")}</dt><dd>{formatPrice(total, locale)}</dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}