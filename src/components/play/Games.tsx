"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { SortGame } from "./SortGame";
import { CatchGame } from "./CatchGame";
import { MemoryGame, type MemoryItem } from "./MemoryGame";

const GAMES = ["sort", "catch", "memory"] as const;
type GameId = (typeof GAMES)[number];

/** Game picker (cards) + the selected game. */
export function Games({ memoryItems, initial }: { memoryItems: MemoryItem[]; initial?: string }) {
  const t = useTranslations("game");
  const [game, setGame] = useState<GameId>(GAMES.includes(initial as GameId) ? (initial as GameId) : "sort");

  return (
    <div className="wrap pb-20">
      <div className="grid gap-3 sm:grid-cols-3">
        {GAMES.map((g, i) => (
          <button
            key={g}
            type="button"
            onClick={() => setGame(g)}
            className={`relative isolate flex items-center gap-4 overflow-hidden rounded-2xl border p-4 text-start transition ${game === g ? "border-ink text-paper" : "border-ink/10 hover:border-ink/40"}`}
          >
            {game === g && <motion.span layoutId="game-tab" className="absolute inset-0 -z-10 bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg ${game === g ? "bg-sun text-ink" : "bg-chalk"}`} aria-hidden>
              {["♻", "🛍", "◰"][i]}
            </span>
            <span>
              <span className="block font-semibold">{t(`${g}Title`)}</span>
              <span className={`block text-xs ${game === g ? "text-paper/60" : "text-mute"}`}>{t(`${g}Sub`)}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        {game === "sort" && <SortGame />}
        {game === "catch" && <CatchGame />}
        {game === "memory" && <MemoryGame items={memoryItems} />}
      </div>
    </div>
  );
}
