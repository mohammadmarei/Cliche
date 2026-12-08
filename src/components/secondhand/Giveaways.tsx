"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { addDoc, collection, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { Field, inputClass } from "@/components/ui/Field";
import { StatusChip } from "@/components/ui/StatusChip";
import { tx } from "@/lib/i18n-text";
import { CONDITIONS, fetchList, fmtDate, readPhoto, type Listing } from "@/lib/community";

const EASE = [0.16, 1, 0.3, 1] as const;
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "—"];

/** Modal shell: slides up on mobile, centred card on desktop. */
function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-paper p-6 sm:rounded-3xl sm:p-8"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Giveaways() {
  const t = useTranslations("secondhand");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { user, profile } = useAuth();
  const [items, setItems] = useState<Listing[] | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [giving, setGiving] = useState(false);
  const [asking, setAsking] = useState<Listing | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await fetchList<Listing>("listings", where("status", "in", ["approved", "given"])));
    } catch {
      setItems([]);
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
  useEffect(() => { load(); }, [load]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3200); };
  const shown = useMemo(() => (items ?? []).filter((l) => filter === "all" || l.condition === filter), [items, filter]);
  const userName = profile?.name || user?.displayName || user?.email?.split("@")[0] || "";

  return (
    <section className="wrap">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {["all", ...CONDITIONS].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`relative isolate rounded-full border px-4 py-2 text-sm font-semibold transition ${filter === c ? "border-ink text-paper" : "border-ink/15 hover:border-ink/40"}`}
          >
            {filter === c && <motion.span layoutId="sh-filter" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {c === "all" ? t("all") : t(`conditions.${c}`)}
          </button>
        ))}
        <button type="button" onClick={() => setGiving(true)} className="btn btn-sun ms-auto !px-5 !py-3 text-sm">
          <span aria-hidden>＋</span> {t("post")}
        </button>
      </div>

      {/* Grid */}
      <div className="mt-8">
        {items === null ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-chalk" />)}</div>
        ) : shown.length === 0 ? (
          <div className="relative grid place-items-center overflow-hidden rounded-3xl border border-dashed border-ink/20 px-6 py-20 text-center">
            <span className="pointer-events-none absolute -top-24 h-64 w-64 rounded-full bg-sun/30 blur-3xl" aria-hidden />
            <motion.span className="relative grid h-20 w-20 place-items-center rounded-full bg-sun text-3xl" animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 2.6, repeat: Infinity }}>♡</motion.span>
            <p className="display relative mt-6 text-2xl">{t("emptyTitle")}</p>
            <p className="relative mt-2 max-w-sm text-ink/60">{t("empty")}</p>
            <button type="button" onClick={() => setGiving(true)} className="btn relative mt-6">{t("post")}</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {shown.map((l, i) => {
              const own = user?.uid === l.userId;
              const done = l.status === "given";
              return (
                <motion.article
                  key={l.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-ink/10"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: (i % 8) * 0.05, duration: 0.6, ease: EASE }}
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-chalk">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.photo ? <img src={l.photo} alt="" className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${done ? "grayscale" : ""}`} /> : <span className="grid h-full place-items-center text-5xl text-ink/20">♡</span>}
                    <span className="absolute start-3 top-3 rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-semibold">{t(`conditions.${l.condition}`)}</span>
                    {l.size && l.size !== "—" && <span className="absolute end-3 top-3 grid h-8 min-w-8 place-items-center rounded-full bg-ink px-2 text-[11px] font-bold text-paper">{l.size}</span>}
                    {done && <span className="absolute inset-0 grid place-items-center bg-ink/40"><span className="-rotate-6 rounded-full bg-sun px-4 py-2 text-sm font-bold text-ink">{t("given")}</span></span>}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-semibold leading-snug">{l.titles ? tx(l.titles, locale) : l.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-ink/60">{l.descriptions ? tx(l.descriptions, locale) : l.description}</p>
                    <p className="mt-3 text-xs text-mute">{l.cities ? tx(l.cities, locale) : l.city} · {l.userName} · {fmtDate(l.createdAt, locale)}</p>
                    <div className="mt-4">
                      {done ? null : own ? (
                        <span className="text-xs font-semibold text-ink/50">{t("mine")}</span>
                      ) : sent.has(l.id) ? (
                        <span className="inline-flex items-center gap-2 text-sm font-semibold">✓ {t("requested")}</span>
                      ) : (
                        <button type="button" onClick={() => setAsking(l)} className="w-full rounded-full bg-ink py-2.5 text-sm font-semibold text-paper transition hover:bg-sun hover:text-ink">
                          {t("request")}
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      {/* Give an item */}
      <Sheet open={giving} onClose={() => setGiving(false)}>
        {user ? (
          <GiveForm
            onDone={() => { setGiving(false); flash(t("submitted")); }}
            onCancel={() => setGiving(false)}
            userId={user.uid}
            userName={userName}
          />
        ) : (
          <LoginNeeded text={t("loginRequired")} onClose={() => setGiving(false)} />
        )}
      </Sheet>

      {/* Ask for an item */}
      <Sheet open={!!asking} onClose={() => setAsking(null)}>
        {asking && (user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await addDoc(collection(db, "listingRequests"), {
                listingId: asking.id,
                listingTitle: asking.title,
                ownerId: asking.userId,
                userId: user.uid,
                userName,
                message: String(f.get("message") ?? ""),
                contact: String(f.get("contact") ?? ""),
                status: "pending",
                createdAt: Date.now(),
              });
              setSent((s) => new Set(s).add(asking.id));
              setAsking(null);
              flash(t("requested"));
            }}
            className="grid gap-4"
          >
            <div className="flex items-center gap-4">
              <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-chalk">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {asking.photo && <img src={asking.photo} alt="" className="h-full w-full object-cover" />}
              </div>
              <div>
                <p className="eyebrow text-mute">{t("request")}</p>
                <h3 className="display text-2xl">{asking.title}</h3>
              </div>
            </div>
            <Field label={t("message")}><textarea name="message" rows={3} required placeholder={t("messagePh")} className={inputClass} /></Field>
            <Field label={t("contact")}><input name="contact" required dir="ltr" placeholder="+970 / email" className={inputClass} /></Field>
            <p className="text-xs text-mute">{t("contactHint")}</p>
            <div className="flex gap-2">
              <button type="submit" className="btn flex-1">{t("send")}</button>
              <button type="button" onClick={() => setAsking(null)} className="btn btn-ghost">{tc("cancel")}</button>
            </div>
          </form>
        ) : (
          <LoginNeeded text={t("loginRequired")} onClose={() => setAsking(null)} />
        ))}
      </Sheet>

      <AnimatePresence>
        {toast && (
          <motion.div className="fixed bottom-6 start-1/2 z-[80] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper shadow-xl rtl:translate-x-1/2" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>
            <span className="text-sun">✦</span> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function LoginNeeded({ text, onClose }: { text: string; onClose: () => void }) {
  const t = useTranslations("account");
  return (
    <div className="py-6 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-sun text-2xl">♡</span>
      <p className="display mt-5 text-2xl">{text}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/account" className="btn" onClick={onClose}>{t("signIn")}</Link>
      </div>
    </div>
  );
}

function GiveForm({ userId, userName, onDone, onCancel }: { userId: string; userName: string; onDone: () => void; onCancel: () => void }) {
  const t = useTranslations("secondhand");
  const tc = useTranslations("common");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cond, setCond] = useState<string>("likeNew");
  const [size, setSize] = useState("M");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setErr(false);
        try {
          await addDoc(collection(db, "listings"), {
            userId, userName,
            title: String(f.get("title") ?? ""),
            description: String(f.get("description") ?? ""),
            city: String(f.get("city") ?? ""),
            size, condition: cond, photo,
            status: "pending",
            createdAt: Date.now(),
          });
          onDone();
        } catch {
          setErr(true);
        } finally {
          setBusy(false);
        }
      }}
      className="grid gap-4"
    >
      <div>
        <p className="eyebrow text-mute">{t("post")}</p>
        <h3 className="display text-2xl">{t("formTitle")}</h3>
      </div>

      {/* Photo drop */}
      <label className="group relative grid aspect-[16/9] cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-ink/15 bg-chalk transition hover:border-ink/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" /> : (
          <span className="text-center text-sm text-ink/55">
            <span className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-paper text-xl">＋</span>
            {t("photo")}
          </span>
        )}
        <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setPhoto(await readPhoto(file)); }} />
      </label>

      <Field label={t("itemTitle")}><input name="title" required maxLength={60} className={inputClass} /></Field>
      <Field label={t("description")}><textarea name="description" rows={3} maxLength={300} className={inputClass} /></Field>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink/70">{t("condition")}</span>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <button key={c} type="button" onClick={() => setCond(c)} className={`rounded-full border px-3.5 py-2 text-sm transition ${cond === c ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink/40"}`}>
              {t(`conditions.${c}`)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink/70">{t("size")}</span>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button key={s} type="button" onClick={() => setSize(s)} className={`grid h-10 min-w-10 place-items-center rounded-full border px-3 text-sm font-semibold transition ${size === s ? "border-ink bg-sun text-ink" : "border-ink/15 hover:border-ink/40"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <Field label={t("city")}><input name="city" required className={inputClass} /></Field>

      {err && <p className="rounded-xl border border-ink/15 bg-chalk px-4 py-3 text-sm font-medium">⚠ {t("error")}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn flex-1 disabled:opacity-60">{busy ? "…" : t("submit")}</button>
        <button type="button" onClick={onCancel} className="btn btn-ghost">{tc("cancel")}</button>
      </div>
      <p className="flex items-center gap-2 text-xs text-mute"><StatusChip status="pending" /> {t("reviewNote")}</p>
    </form>
  );
}
