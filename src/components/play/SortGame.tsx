"use client";

// Sort it: one piece falls at a time. Worn (holes, stains, faded) → recycling bin,
// still good → "pass it on". Arrow keys or tap the bins. 3 lives, it speeds up.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Hearts, PieceArt, Stat, randomPiece, useBest, type Piece } from "./shared";

type Bin = "recycle" | "pass";
type Flying = Piece & { to?: Bin };

export function SortGame() {
  const t = useTranslations("game");
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [piece, setPiece] = useState<Flying | null>(null);
  const [score, setScore] = useState(0);
  const [sorted, setSorted] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState<{ id: number; ok: boolean; text: string } | null>(null);
  const [best, submitBest] = useBest("cliche-game-sort");
  const [record, setRecord] = useState(false);
  const livesRef = useRef(3);
  const fall = Math.max(1.3, 3.4 - sorted * 0.12); // seconds to reach the floor

  const next = useCallback(() => {
    if (livesRef.current <= 0) return;
    setPiece(randomPiece());
  }, []);

  const start = () => {
    livesRef.current = 3;
    setLives(3);
    setScore(0);
    setSorted(0);
    setCombo(0);
    setRecord(false);
    setPhase("playing");
    setPiece(randomPiece());
  };

  const loseLife = useCallback(
    (text: string) => {
      livesRef.current -= 1;
      setLives(livesRef.current);
      setCombo(0);
      setFlash({ id: Date.now(), ok: false, text });
    },
    [],
  );

  const sort = useCallback(
    (bin: Bin) => {
      if (phase !== "playing" || !piece || piece.to) return;
      const right = (bin === "recycle") === piece.worn;
      if (right) {
        const c = combo + 1;
        const gain = 10 * Math.min(4, 1 + Math.floor(c / 3));
        setCombo(c);
        setScore((s) => s + gain);
        setSorted((n) => n + 1);
        setFlash({ id: Date.now(), ok: true, text: `+${gain}` });
      } else {
        loseLife(t("wrong"));
      }
      setPiece({ ...piece, to: bin });
    },
    [phase, piece, combo, loseLife, t],
  );

  // keyboard: ← recycle, → pass it on
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); sort("recycle"); }
      if (e.key === "ArrowRight") { e.preventDefault(); sort("pass"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sort]);

  const done = (p: Flying) => {
    if (!p.to) loseLife(t("miss")); // hit the floor
    if (livesRef.current <= 0) {
      setPiece(null);
      setPhase("over");
      setRecord(submitBest(score));
      return;
    }
    next();
  };

  const binBtn = (bin: Bin, side: "left" | "right") => (
    <button
      type="button"
      onClick={() => sort(bin)}
      disabled={phase !== "playing"}
      className={`absolute bottom-4 ${side === "left" ? "left-4" : "right-4"} z-10 flex w-[38%] flex-col items-center gap-1 rounded-2xl px-3 py-3 text-sm font-semibold transition active:scale-95 ${bin === "recycle" ? "bg-ink text-paper" : "bg-sun text-ink"}`}
    >
      <span className="text-xl" aria-hidden>{bin === "recycle" ? "♻" : "♡"}</span>
      {t(bin)}
      <span className="text-[11px] font-medium opacity-60" dir="ltr">{side === "left" ? "←" : "→"}</span>
    </button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="relative h-[460px] overflow-hidden rounded-3xl bg-chalk" dir="ltr">
        {/* falling piece */}
        <AnimatePresence>
          {piece && (
            <motion.div
              key={piece.id}
              className="absolute h-32 w-32 -translate-x-1/2"
              initial={{ top: "-30%", left: "50%", rotate: -6, scale: 1 }}
              animate={
                piece.to
                  ? { top: "72%", left: piece.to === "recycle" ? "20%" : "80%", scale: 0.35, rotate: piece.to === "recycle" ? -40 : 40, transition: { duration: 0.35, ease: "easeIn" } }
                  : { top: "80%", rotate: 6, transition: { duration: fall, ease: "linear" } }
              }
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              onAnimationComplete={() => done(piece)}
            >
              <PieceArt piece={piece} className="h-full w-full" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* feedback */}
        <AnimatePresence>
          {flash && (
            <motion.span
              key={flash.id}
              className={`absolute left-1/2 top-[38%] z-20 -translate-x-1/2 rounded-full px-4 py-1.5 text-lg font-bold ${flash.ok ? "bg-sun text-ink" : "bg-ink text-paper"}`}
              initial={{ opacity: 0, y: 10, scale: 0.8 }}
              animate={{ opacity: 1, y: -20, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              onAnimationComplete={() => setTimeout(() => setFlash((f) => (f?.id === flash.id ? null : f)), 250)}
            >
              {flash.text}
            </motion.span>
          )}
        </AnimatePresence>

        {binBtn("recycle", "left")}
        {binBtn("pass", "right")}

        {/* ready / over screens */}
        {phase !== "playing" && (
          <div className="absolute inset-0 z-30 grid place-items-center bg-paper/70 p-6 backdrop-blur-sm">
            <div className="max-w-sm text-center" dir="auto">
              {phase === "over" ? (
                <>
                  <p className="display text-3xl">{t("overTitle")}</p>
                  <p className="mt-2 text-ink/65">{t("sortedCount", { count: sorted })}</p>
                  <p className="display mt-4 text-6xl" dir="ltr">{score}</p>
                  {record && <p className="mt-2 inline-block rounded-full bg-sun px-3 py-1 text-sm font-semibold">{t("newBest")}</p>}
                </>
              ) : (
                <>
                  <div className="mx-auto flex w-fit items-end gap-4">
                    <div className="text-center"><PieceArt piece={{ id: -1, garment: "tee", fabric: "#1f2a44", worn: true }} className="h-24 w-24" /><span className="text-xs font-semibold">{t("worn")} → {t("recycle")}</span></div>
                    <div className="text-center"><PieceArt piece={{ id: -2, garment: "hoodie", fabric: "#1f2a44", worn: false }} className="h-24 w-24" /><span className="text-xs font-semibold">{t("good")} → {t("pass")}</span></div>
                  </div>
                  <p className="mt-4 text-sm text-ink/65">{t("sortHow")}</p>
                </>
              )}
              <button type="button" onClick={start} className="btn mt-6">{phase === "over" ? t("again") : t("start")}</button>
            </div>
          </div>
        )}
      </div>

      <aside className="grid content-start gap-3">
        <Stat label={t("score")} value={score} accent />
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t("best")} value={best ?? "—"} />
          <Stat label={t("combo")} value={`×${Math.min(4, 1 + Math.floor(combo / 3))}`} />
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-chalk px-4 py-3">
          <span className="text-[11px] font-semibold text-ink/55">{t("lives")}</span>
          <Hearts lives={lives} />
        </div>
        <p className="rounded-2xl border border-ink/10 p-4 text-sm leading-relaxed text-ink/65">{t("sortTip")}</p>
      </aside>
    </div>
  );
}
