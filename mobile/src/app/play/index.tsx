// Game corner: three short games about circular fashion (same games as the website's /play).
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "@/lib/i18n";
import { ScreenHeader } from "@/ui/form";
import { PieceArt, useBest } from "@/ui/games";
import { Icon, type IconName, Press, T } from "@/ui/kit";
import { C, PAD, R } from "@/ui/theme";

const GAMES: { id: "sort" | "catch" | "memory"; icon: IconName; best: string; lower?: boolean }[] = [
  { id: "sort", icon: "sync", best: "cliche-game-sort" },
  { id: "catch", icon: "bag-handle", best: "cliche-game-catch" },
  { id: "memory", icon: "grid", best: "cliche-game-memory", lower: true },
];

function Best({ k, lower }: { k: string; lower?: boolean }) {
  const { w, row } = useI18n();
  const [best] = useBest(k, lower);
  if (best === null) return null;
  return (
    <View style={[st.best, { flexDirection: row }]}>
      <Icon name="trophy" size={13} />
      <T v="caption">
        {w(lower ? "game.bestMoves" : "game.best")}: {best}
      </T>
    </View>
  );
}

export default function Play() {
  const insets = useSafeAreaInsets();
  const { w, row } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("game.title")} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: insets.bottom + 30, gap: 14 }}>
        <View style={st.hero}>
          <View style={[st.pieces, row === "row" ? { right: -10 } : { left: -10 }]}>
            <PieceArt piece={{ id: -1, garment: "hoodie", fabric: "#1f2a44", worn: false }} size={96} />
            <PieceArt piece={{ id: -2, garment: "tee", fabric: "#7a1f2b", worn: true }} size={80} />
          </View>
          <T v="label" color={C.yellow}>
            {w("game.eyebrow")}
          </T>
          <T v="h1" color={C.white} style={{ maxWidth: "62%", alignSelf: row === "row" ? "flex-start" : "flex-end" }}>
            {w("game.title")}
          </T>
          <T color="rgba(255,255,255,0.7)" style={{ maxWidth: "62%", alignSelf: row === "row" ? "flex-start" : "flex-end" }}>
            {w("game.subtitle")}
          </T>
        </View>

        {GAMES.map((g, i) => (
          <Press key={g.id} haptic onPress={() => router.push(`/play/${g.id}`)} style={[st.card, { flexDirection: row }, i === 0 && { backgroundColor: C.yellow, borderColor: C.yellow }]}>
            <View style={[st.icon, i === 0 && { backgroundColor: C.ink }]}>
              <Icon name={g.icon} size={24} color={i === 0 ? C.yellow : C.ink} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="h3">{w(`game.${g.id}Title`)}</T>
              <T v="small" color={i === 0 ? C.ink2 : C.muted}>
                {w(`game.${g.id}Sub`)}
              </T>
              <Best k={g.best} lower={g.lower} />
            </View>
            <View style={st.go}>
              <Icon name="play" size={18} color={C.yellow} />
            </View>
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.ink, borderRadius: R.xl, padding: 22, gap: 6, overflow: "hidden", minHeight: 190, justifyContent: "flex-end" },
  pieces: { position: "absolute", top: 12, flexDirection: "row", alignItems: "flex-end" },
  card: { alignItems: "center", gap: 14, backgroundColor: C.card, borderRadius: R.xl, padding: 16, borderWidth: 1, borderColor: C.line },
  icon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  go: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  best: { alignItems: "center", gap: 4, marginTop: 4, alignSelf: "flex-start", backgroundColor: "rgba(0,0,0,0.06)", borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 2 },
});
