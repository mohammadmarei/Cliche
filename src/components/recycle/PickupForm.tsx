"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { Field, inputClass } from "@/components/ui/Field";
import { MAX_PIECES_PER_PICKUP, pickupPoints } from "@/lib/loyalty";

/** Pickup request: writes a pending request; points are added by the team once the items are collected. */
export function PickupForm({ cities }: { cities: string[] }) {
  const t = useTranslations("recycle");
  const { user, profile } = useAuth();
  const [items, setItems] = useState(3);
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("saving");
    try {
      await addDoc(collection(db, "recycleRequests"), {
        userId: user?.uid ?? null,
        name: String(f.get("name") ?? ""),
        phone: String(f.get("phone") ?? ""),
        city: String(f.get("city") ?? ""),
        address: String(f.get("address") ?? ""),
        items,
        date: String(f.get("date") ?? ""),
        notes: String(f.get("notes") ?? ""),
        points: pickupPoints(items),
        status: "pending",
        createdAt: Date.now(),
      });
      setState("done");
    } catch {
      setState("error");
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-ink/10 p-6 sm:p-10">
      <AnimatePresence mode="wait">
        {state === "done" ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="grid min-h-[420px] place-items-center text-center">
            <div>
              <motion.span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sun text-3xl" initial={{ rotate: -120, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", damping: 12 }}>♻</motion.span>
              <p className="display mt-6 text-2xl">{t("thanks")}</p>
              <p className="mx-auto mt-2 max-w-sm text-ink/60">{t("submitted")}</p>
              <button type="button" onClick={() => setState("idle")} className="btn btn-ghost mt-6 !px-5 !py-2.5 text-sm">{t("another")}</button>
            </div>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <h3 className="display text-2xl">{t("requestTitle")}</h3>
              {!user && (
                <p className="mt-2 text-sm text-ink/60">
                  {t("loginHint")} <Link href="/account" className="font-semibold text-ink underline underline-offset-4">{t("signInLink")}</Link>
                </p>
              )}
            </div>
            <Field label={t("name")}><input name="name" required defaultValue={profile?.name ?? ""} className={inputClass} /></Field>
            <Field label={t("phone")}><input name="phone" type="tel" required dir="ltr" placeholder="+970" className={inputClass} /></Field>
            <Field label={t("city")}>
              <input name="city" required list="pickup-cities" className={inputClass} />
              <datalist id="pickup-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label={t("date")}><input name="date" type="date" min={today} className={inputClass} /></Field>
            <Field label={t("address")} className="sm:col-span-2"><input name="address" required className={inputClass} /></Field>

            {/* Items stepper + live points */}
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-ink/70">{t("items")}</span>
              <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-chalk p-3">
                <div className="flex items-center rounded-full bg-paper p-1">
                  <button type="button" onClick={() => setItems((n) => Math.max(1, n - 1))} className="grid h-10 w-10 place-items-center rounded-full text-lg transition hover:bg-chalk" aria-label="−">−</button>
                  <motion.span key={items} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-10 text-center text-lg font-semibold">{items}</motion.span>
                  <button type="button" onClick={() => setItems((n) => Math.min(MAX_PIECES_PER_PICKUP, n + 1))} className="grid h-10 w-10 place-items-center rounded-full text-lg transition hover:bg-chalk" aria-label="+">+</button>
                </div>
                <span className="ms-auto flex items-center gap-2 rounded-full bg-sun px-4 py-2 text-sm font-semibold text-ink">
                  ✦ {t("earn", { points: pickupPoints(items) })}
                </span>
              </div>
            </div>

            <Field label={t("notes")} className="sm:col-span-2"><textarea name="notes" rows={3} className={inputClass} /></Field>

            {state === "error" && <p className="rounded-xl border border-ink/15 bg-chalk px-4 py-3 text-sm font-medium sm:col-span-2">⚠ {t("error")}</p>}
            <button type="submit" disabled={state === "saving"} className="btn sm:col-span-2 disabled:opacity-60">
              {state === "saving" ? t("sending") : t("submit")} <span className="rtl:-scale-x-100">→</span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
