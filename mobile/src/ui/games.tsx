// Shared bits of the three games (same rules as the website's /play): pieces drawn with the studio
// mockups (worn ones faded, stained and torn), best scores kept on the device, stats and hearts.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { memo, useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { FABRICS, type Garment } from "@shared/design-art";
import { useI18n } from "@/lib/i18n";
import { Icon, T } from "./kit";
import { Mockup } from "./mockup";
import { C, F, R } from "./theme";

export const KINDS: Garment[] = ["tee", "hoodie", "cap", "tote"];
export type Piece = { id: number; garment: Garment; fabric: string; worn: boolean };

let seq = 0;
export function randomPiece(wornChance = 0.5): Piece {
  return {
    id: ++seq,
    garment: KINDS[Math.floor(Math.random() * KINDS.length)],
    fabric: FABRICS[Math.floor(Math.random() * (FABRICS.length - 1))], // skip yellow for contrast
    worn: Math.random() < wornChance,
  };
}

export const PieceArt = memo(function PieceArt({ piece, size }: { piece: Piece; size: number }) {
  return <Mockup garment={piece.garment} fabric={piece.fabric} worn={piece.worn} width={size} />;
});

/** Best score saved on the device. `lower` = lower is better (moves). */
export function useBest(key: string, lower = false) {
  const [best, setBest] = useState<number | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((v) => v && setBest(Number(v)))
      .catch(() => {});
  }, [key]);
  const submit = useCallback(
    (score: number) => {
      const better = best === null || (lower ? score < best : score > best);
      if (better) {
        AsyncStorage.setItem(key, String(score)).catch(() => {});
        setBest(score);
      }
      return better;
    },
    [best, key, lower],
  );
  return [best, submit] as const;
}

export function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <View style={[st.stat, accent && { backgroundColor: C.yellow }]}>
      <T v="caption" color={accent ? C.ink : C.muted} center>
        {label}
      </T>
      <T center style={{ fontFamily: F.display, fontSize: 22, lineHeight: 30 }}>
        {value}
      </T>
    </View>
  );
}

export function Hearts({ lives, max = 3 }: { lives: number; max?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name="heart" size={20} color={i < lives ? C.ink : "rgba(0,0,0,0.15)"} />
      ))}
    </View>
  );
}

const BAG = `<svg viewBox="0 0 120 96" xmlns="http://www.w3.org/2000/svg"><path d="M38 30 C38 8 82 8 82 30" fill="none" stroke="#0b0b0b" stroke-width="6" stroke-linecap="round"/><path d="M12 28 H108 L102 92 H18 Z" fill="#ffe600" stroke="#0b0b0b" stroke-width="4" stroke-linejoin="round"/><text x="60" y="70" text-anchor="middle" font-family="${F.display}" font-size="16" fill="#0b0b0b">CLICHÉ</text></svg>`;
export const Bag = memo(function Bag({ width }: { width: number }) {
  return <SvgXml xml={BAG} width={width} height={width * 0.8} />;
});

/** "Ready" / "game over" card laid over the play area. */
export function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <View style={st.overlay}>
      <View style={st.overlayCard}>{children}</View>
    </View>
  );
}

/** Score row above a game. */
export function StatsRow({ children }: { children: React.ReactNode }) {
  const { row } = useI18n();
  return <View style={{ flexDirection: row, gap: 8 }}>{children}</View>;
}

const st = StyleSheet.create({
  stat: { flex: 1, backgroundColor: C.card, borderRadius: R.md, paddingVertical: 8, borderWidth: 1, borderColor: C.line },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(246,245,241,0.78)", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 30 },
  overlayCard: { backgroundColor: C.card, borderRadius: R.xl, padding: 22, alignItems: "center", gap: 10, maxWidth: 340, width: "100%", elevation: 8, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 18 },
});
