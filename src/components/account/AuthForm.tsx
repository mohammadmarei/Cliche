"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "@/lib/auth";
import { Field, inputClass } from "@/components/ui/Field";
import { Logo } from "@/components/layout/Logo";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Firebase error code → message key */
function errorKey(code: string) {
  if (code.includes("email-already-in-use")) return "errInUse";
  if (code.includes("weak-password")) return "errWeak";
  if (code.includes("invalid-email")) return "errEmail";
  if (code.includes("too-many-requests")) return "errMany";
  if (code.includes("network")) return "errNetwork";
  return "error";
}

/** Split card: brand panel (always dark) + sign in / create account form with a sliding tab. */
export function AuthForm() {
  const t = useTranslations("account");
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setErr(null);
    try {
      if (mode === "in") await signIn(email, password);
      else await signUp(String(f.get("name") ?? "").trim(), email, password);
    } catch (e) {
      setErr(errorKey(String((e as { code?: string }).code ?? e)));
    } finally {
      setBusy(false);
    }
  }

  const perks = [
    { icon: "✦", title: t("perk1Title"), text: t("perk1Text") },
    { icon: "♻", title: t("perk2Title"), text: t("perk2Text") },
    { icon: "♡", title: t("perk3Title"), text: t("perk3Text") },
  ];

  return (
    <section className="wrap pt-10 sm:pt-14">
      <div className="grid overflow-hidden rounded-3xl border border-ink/10 lg:grid-cols-[1.05fr_1fr]">
        {/* Brand panel */}
        <div className="always-dark relative isolate flex flex-col justify-between gap-12 overflow-hidden bg-ink p-8 text-paper sm:p-12">
          <div className="pointer-events-none absolute -start-24 -top-24 -z-10 h-80 w-80 rounded-full bg-sun/25 blur-3xl" aria-hidden />
          <span aria-hidden dir="ltr" className="display pointer-events-none absolute -bottom-8 -end-4 -z-10 select-none text-[11rem] leading-none text-paper/[0.04]">
            CLICHÉ
          </span>
          <div>
            <Logo className="h-12 w-auto" />
            <h2 className="display mt-10 text-3xl leading-tight sm:text-4xl">
              {t("panelTitle")}
              <span className="text-sun">.</span>
            </h2>
            <p className="mt-3 max-w-sm text-paper/60">{t("panelText")}</p>
          </div>
          <ul className="grid gap-3">
            {perks.map((p, i) => (
              <motion.li
                key={p.title}
                className="flex items-start gap-4 rounded-2xl border border-paper/10 bg-paper/[0.03] p-4"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.1, duration: 0.7, ease: EASE }}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun text-ink" aria-hidden>{p.icon}</span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-sm text-paper/55">{p.text}</span>
                </span>
              </motion.li>
            ))}
          </ul>
        </div>

        {/* Form */}
        <div className="flex flex-col justify-center p-6 sm:p-12">
          <div className="grid grid-cols-2 rounded-full bg-chalk p-1" role="tablist">
            {(["in", "up"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setErr(null); }}
                className={`relative isolate rounded-full py-2.5 text-sm font-semibold transition ${mode === m ? "text-paper" : "text-ink/60 hover:text-ink"}`}
              >
                {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                {m === "in" ? t("signIn") : t("signUp")}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
              <h1 className="display mt-8 text-3xl">{mode === "in" ? t("welcomeBack") : t("join")}</h1>
              <p className="mt-2 text-ink/55">{mode === "in" ? t("welcomeText") : t("joinText")}</p>

              <form onSubmit={submit} className="mt-7 grid gap-4">
                {mode === "up" && (
                  <Field label={t("name")}>
                    <input name="name" required autoComplete="name" className={inputClass} />
                  </Field>
                )}
                <Field label={t("email")}>
                  <input name="email" type="email" required autoComplete="email" dir="ltr" className={inputClass} />
                </Field>
                <Field label={t("password")}>
                  <span className="relative block">
                    <input
                      name="password"
                      type={show ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete={mode === "in" ? "current-password" : "new-password"}
                      dir="ltr"
                      className={`${inputClass} pe-12`}
                    />
                    <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("hide") : t("show")} className="absolute end-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink/50 transition hover:bg-chalk hover:text-ink">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                        {show && <path d="M4 4l16 16" />}
                      </svg>
                    </button>
                  </span>
                  {mode === "up" && <span className="mt-1.5 block text-xs text-mute">{t("passwordHint")}</span>}
                </Field>

                {err && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-ink/15 bg-chalk px-4 py-3 text-sm font-medium" role="alert">
                    ⚠ {t(err)}
                  </motion.p>
                )}

                <button type="submit" disabled={busy} className="btn mt-2 w-full disabled:opacity-60">
                  {busy ? t("wait") : mode === "in" ? t("signIn") : t("signUp")}
                  {!busy && <span className="rtl:-scale-x-100">→</span>}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-ink/60">
                <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(null); }} className="ulink font-semibold text-ink">
                  {mode === "in" ? t("noAccount") : t("haveAccount")}
                </button>
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
