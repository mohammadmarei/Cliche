"use client";

// Memory: 12 cards, 6 pairs of real Cliché pieces. Flip two at a time; fewer moves is better.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Stat, useBest } from "./shared";

export type MemoryItem = { id: string; image: string; name: string };
type Card = { key: number; item: MemoryItem };

function shuffle<T>(a: T[]) {
  const c = [...a];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

const deal = (items: MemoryItem[]): Card[] => shuffle([...items, ...items].map((item, key) => ({ key, item })));

export function MemoryGame({ items }: { items: MemoryItem[] }) {
  const t = useTranslations("game");
  const [cards, setCards] = useState<Card[]>(() => deal(items));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, submitBest] = useBest("cliche-game-memory", true);
  const [record, setRecord] = useState(false);
  const lock = useRef(false);
  const won = found.size === items.length;

  // reshuffle on the client only (avoid a hydration mismatch from Math.random)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-side shuffle
    setCards(deal(items));
  }, [items]);

  useEffect(() => {
    if (!started || won) return;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, won]);

  const flip = (i: number) => {
    if (lock.current || open.includes(i) || found.has(cards[i].item.id)) return;
    if (!started) setStarted(true);
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (cards[a].item.id === cards[b].item.id) {
      const f = new Set(found).add(cards[a].item.id);
      setFound(f);
      setOpen([]);
      if (f.size === items.length) setRecord(submitBest(moves + 1));
    } else {
      lock.current = true;
      setTimeout(() => { setOpen([]); lock.current = false; }, 850);
    }
  };

  const restart = () => {
    setCards(deal(items));
    setOpen([]);
    setFound(new Set());
    setMoves(0);
    setSecs(0);
    setStarted(false);
    setRecord(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="relative rounded-3xl bg-chalk p-3 sm:p-4">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {cards.map((c, i) => {
            const up = open.includes(i) || found.has(c.item.id);
            const done = found.has(c.item.id);
            return (
              <button key={c.key} type="button" onClick={() => flip(i)} className="relative aspect-[4/5] [perspective:900px]" aria-label={up ? c.item.name : t("hidden")}>
                <motion.div className="absolute inset-0 [transform-style:preserve-3d]" animate={{ rotateY: up ? 180 : 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                  {/* back */}
                  <div className="absolute inset-0 grid place-items-center rounded-2xl bg-ink [backface-visibility:hidden]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/logo-t.png" alt="" className="w-[62%] opacity-90" draggable={false} />
                  </div>
                  {/* face */}
                  <div className={`absolute inset-0 overflow-hidden rounded-2xl bg-paper [backface-visibility:hidden] [transform:rotateY(180deg)] ${done ? "ring-4 ring-sun" : ""}`}>
                    <Image src={c.item.image} alt={c.item.name} fill sizes="200px" className="object-cover" />
                    {done && <span className="absolute bottom-2 start-2 grid h-7 w-7 place-items-center rounded-full bg-sun text-sm font-bold">✓</span>}
                  </div>
                </motion.div>
              </button>
            );
          })}
        </div>

        {won && (
          <div className="absolute inset-0 grid place-items-center rounded-3xl bg-paper/75 p-6 backdrop-blur-sm">
            <div className="text-center">
              <p className="display text-3xl">{t("memoryWin")}</p>
              <p className="mt-2 text-ink/65">{t("memoryResult", { moves, secs })}</p>
              {record && <p className="mt-3 inline-block rounded-full bg-sun px-3 py-1 text-sm font-semibold">{t("newBest")}</p>}
              <div><button type="button" onClick={restart} className="btn mt-6">{t("again")}</button></div>
            </div>
          </div>
        )}
      </div>

      <aside className="grid content-start gap-3">
        <Stat label={t("moves")} value={moves} accent />
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t("bestMoves")} value={best ?? "—"} />
          <Stat label={t("time")} value={`${secs}s`} />
        </div>
        <Stat label={t("pairs")} value={`${found.size}/${items.length}`} />
        <p className="rounded-2xl border border-ink/10 p-4 text-sm leading-relaxed text-ink/65">{t("memoryTip")}</p>
        <button type="button" onClick={restart} className="btn btn-ghost !py-3 text-sm">↻ {t("restart")}</button>
      </aside>
    </div>
  );
}
