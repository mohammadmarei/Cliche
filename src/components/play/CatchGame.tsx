"use client";

// Catch the pieces: move the Cliché bag (mouse / finger / ← →) to catch new pieces
// (+10) and dodge the worn ones (−1 life). 45 seconds, it speeds up.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Hearts, PieceArt, Stat, randomPiece, useBest, type Piece } from "./shared";

const SIZE = 72; // piece size px
const BAG_W = 120;
const BAG_H = 96;
const DURATION = 45;

type Drop = Piece & { x: number; y: number; v: number };

function Bag() {
  return (
    <svg viewBox="0 0 120 96" className="h-full w-full drop-shadow-[0_10px_14px_rgba(11,11,11,.25)]" aria-hidden>
      <path d="M38 30 C38 8 82 8 82 30" fill="none" stroke="#0b0b0b" strokeWidth="6" strokeLinecap="round" />
      <path d="M12 28 H108 L102 92 H18 Z" fill="#ffe600" stroke="#0b0b0b" strokeWidth="4" strokeLinejoin="round" />
      <text x="60" y="70" textAnchor="middle" fontFamily="Arial Black, Segoe UI, sans-serif" fontWeight="900" fontSize="17" fill="#0b0b0b">CLICHÉ</text>
    </svg>
  );
}

export function CatchGame() {
  const t = useTranslations("game");
  const area = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [drops, setDrops] = useState<Drop[]>([]);
  const [bagX, setBagX] = useState(0.5); // 0..1
  const [w, setW] = useState(0); // play area width, px
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [left, setLeft] = useState(DURATION);
  const [best, submitBest] = useBest("cliche-game-catch");
  const [record, setRecord] = useState(false);
  const st = useRef({ drops: [] as Drop[], bag: 0.5, keys: 0, score: 0, lives: 3, start: 0, lastSpawn: 0, last: 0 });

  const end = useCallback(() => {
    setPhase("over");
    setRecord(submitBest(st.current.score));
  }, [submitBest]);

  const start = () => {
    const now = performance.now();
    st.current = { drops: [], bag: 0.5, keys: 0, score: 0, lives: 3, start: now, lastSpawn: 0, last: now };
    setDrops([]);
    setScore(0);
    setLives(3);
    setLeft(DURATION);
    setBagX(0.5);
    setRecord(false);
    setPhase("playing");
  };

  // game loop
  useEffect(() => {
    if (phase !== "playing") return;
    let raf = 0;
    const tick = (now: number) => {
      const s = st.current;
      const el = area.current;
      if (!el) return;
      const W = el.clientWidth, H = el.clientHeight;
      const dt = Math.min(0.05, (now - s.last) / 1000);
      s.last = now;
      const elapsed = (now - s.start) / 1000;
      const level = 1 + elapsed / 15;

      // keyboard movement
      if (s.keys) s.bag = Math.max(0, Math.min(1, s.bag + s.keys * dt * 1.1));

      // spawn
      if (now - s.lastSpawn > Math.max(380, 950 - elapsed * 14)) {
        s.lastSpawn = now;
        s.drops.push({ ...randomPiece(0.35), x: 0.08 + Math.random() * 0.84, y: -SIZE, v: (150 + Math.random() * 90) * level });
      }

      // move + collide
      const bagLeft = s.bag * W - BAG_W / 2;
      const kept: Drop[] = [];
      for (const d of s.drops) {
        d.y += d.v * dt;
        const cx = d.x * W;
        const inBag = d.y + SIZE * 0.75 >= H - BAG_H && d.y < H - BAG_H * 0.4 && cx > bagLeft && cx < bagLeft + BAG_W;
        if (inBag) {
          if (d.worn) s.lives -= 1;
          else s.score += 10;
          continue;
        }
        if (d.y < H) kept.push(d);
      }
      s.drops = kept;

      setW(W);
      setDrops([...kept]);
      setBagX(s.bag);
      setScore(s.score);
      setLives(s.lives);
      const remain = Math.max(0, DURATION - elapsed);
      setLeft(Math.ceil(remain));
      if (s.lives <= 0 || remain <= 0) {
        end();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, end]);

  // measure the play area before the first round (bag starts centred)
  useEffect(() => {
    const measure = () => setW(area.current?.clientWidth ?? 0);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // keyboard
  useEffect(() => {
    if (phase !== "playing") return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); st.current.keys = -1; }
      if (e.key === "ArrowRight") { e.preventDefault(); st.current.keys = 1; }
    };
    const up = (e: KeyboardEvent) => {
      if ((e.key === "ArrowLeft" && st.current.keys < 0) || (e.key === "ArrowRight" && st.current.keys > 0)) st.current.keys = 0;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [phase]);

  const onPointer = (e: React.PointerEvent) => {
    if (phase !== "playing" || !area.current) return;
    const r = area.current.getBoundingClientRect();
    st.current.bag = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div ref={area} dir="ltr" onPointerMove={onPointer} onPointerDown={onPointer} className="relative h-[460px] touch-none select-none overflow-hidden rounded-3xl bg-chalk">
        {drops.map((d) => (
          <div key={d.id} className="absolute left-0 top-0" style={{ width: SIZE, height: SIZE, transform: `translate(${d.x * w - SIZE / 2}px, ${d.y}px)` }}>
            <PieceArt piece={d} className="h-full w-full" />
          </div>
        ))}
        <div className="absolute bottom-2 left-0" style={{ width: BAG_W, height: BAG_H, transform: `translateX(${bagX * w - BAG_W / 2}px)` }}>
          <Bag />
        </div>

        {phase !== "playing" && (
          <div className="absolute inset-0 z-30 grid place-items-center bg-paper/70 p-6 backdrop-blur-sm">
            <div className="max-w-sm text-center" dir="auto">
              {phase === "over" ? (
                <>
                  <p className="display text-3xl">{t("overTitle")}</p>
                  <p className="display mt-4 text-6xl" dir="ltr">{score}</p>
                  {record && <p className="mt-2 inline-block rounded-full bg-sun px-3 py-1 text-sm font-semibold">{t("newBest")}</p>}
                </>
              ) : (
                <>
                  <div className="mx-auto h-24 w-28"><Bag /></div>
                  <p className="mt-4 text-sm text-ink/65">{t("catchHow")}</p>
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
          <Stat label={t("time")} value={`${left}s`} />
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-chalk px-4 py-3">
          <span className="text-[11px] font-semibold text-ink/55">{t("lives")}</span>
          <Hearts lives={lives} />
        </div>
        <p className="rounded-2xl border border-ink/10 p-4 text-sm leading-relaxed text-ink/65">{t("catchTip")}</p>
      </aside>
    </div>
  );
}
