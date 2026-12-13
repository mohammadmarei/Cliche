// Cliché memory: 12 cards, 6 pairs of real pieces from the catalogue. Flip two at a time; fewer moves is better.
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCatalog } from "@/lib/catalog";
import { tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { ScreenHeader } from "@/ui/form";
import { Overlay, Stat, StatsRow, useBest } from "@/ui/games";
import { Btn, Icon, Press, T } from "@/ui/kit";
import { C, PAD, R } from "@/ui/theme";

type Item = { id: string; image: string; name: string };
type Card = { key: number; item: Item };

function shuffle<T>(a: T[]) {
  const c = [...a];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}
const deal = (pool: Item[]): Card[] => {
  const six = shuffle(pool).slice(0, 6);
  return shuffle([...six, ...six].map((item, key) => ({ key, item })));
};

function FlipCard({ card, up, done, width, onPress }: { card: Card; up: boolean; done: boolean; width: number; onPress: () => void }) {
  const [a] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(a, { toValue: up ? 1 : 0, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
  }, [up, a]);
  const back = a.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const face = a.interpolate({ inputRange: [0, 1], outputRange: ["180deg", "360deg"] });
  const h = width * 1.25;
  return (
    <Press onPress={onPress} style={{ width, height: h }}>
      <Animated.View style={[st.side, st.back, { transform: [{ perspective: 900 }, { rotateY: back }] }]}>
        <Image source={require("../../../assets/logo.png")} style={{ width: width * 0.62, height: width * 0.3 }} contentFit="contain" />
      </Animated.View>
      <Animated.View style={[st.side, st.face, done && st.done, { transform: [{ perspective: 900 }, { rotateY: face }] }]}>
        <Image source={card.item.image} style={StyleSheet.absoluteFill} contentFit="cover" />
        {done ? (
          <View style={st.tick}>
            <Icon name="checkmark" size={14} />
          </View>
        ) : null}
      </Animated.View>
    </Press>
  );
}

export default function Memory() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, w, locale } = useI18n();
  const { products } = useCatalog();
  const pool = useMemo<Item[]>(
    () => products.filter((p) => p.image).map((p) => ({ id: p.id, image: p.image!, name: tx(p.name, locale) })),
    [products, locale],
  );
  const [cards, setCards] = useState<Card[]>(() => deal(pool));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, submitBest] = useBest("cliche-game-memory", true);
  const [record, setRecord] = useState(false);
  const lock = useRef(false);
  const won = cards.length > 0 && found.size === cards.length / 2;

  // The catalogue may arrive after the first render: deal once it is there.
  const [dealtFor, setDealtFor] = useState(pool.length);
  if (pool.length !== dealtFor) {
    setDealtFor(pool.length);
    setCards(deal(pool));
  }

  useEffect(() => {
    if (!started || won) return;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, won]);

  const flip = (i: number) => {
    if (lock.current || open.includes(i) || found.has(cards[i].item.id)) return;
    if (!started) setStarted(true);
    Haptics.selectionAsync().catch(() => {});
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (cards[a].item.id === cards[b].item.id) {
      const f = new Set(found).add(cards[a].item.id);
      setFound(f);
      setOpen([]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (f.size === cards.length / 2) setRecord(submitBest(moves + 1));
    } else {
      lock.current = true;
      setTimeout(() => {
        setOpen([]);
        lock.current = false;
      }, 850);
    }
  };

  const restart = () => {
    setCards(deal(pool));
    setOpen([]);
    setFound(new Set());
    setMoves(0);
    setSecs(0);
    setStarted(false);
    setRecord(false);
  };

  const gap = 10;
  // 4 × 3 fits one screen; floored so rounding never pushes a card onto the next row
  const cw = Math.floor((width - PAD * 2 - 24 - gap * 3) / 4);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("game.memoryTitle")} right={<Press haptic onPress={restart} style={st.restart}><Icon name="refresh" size={19} /></Press>} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 24, gap: 12 }}>
        <StatsRow>
          <Stat label={w("game.moves")} value={moves} accent />
          <Stat label={w("game.bestMoves")} value={best ?? "—"} />
          <Stat label={w("game.time")} value={t("game.sec", { n: secs })} />
          <Stat label={w("game.pairs")} value={`${found.size}/${cards.length / 2}`} />
        </StatsRow>

        <View style={st.board}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
            {cards.map((c, i) => (
              <FlipCard key={c.key} card={c} width={cw} up={open.includes(i) || found.has(c.item.id)} done={found.has(c.item.id)} onPress={() => flip(i)} />
            ))}
          </View>
          {won ? (
            <Overlay>
              <Icon name="trophy" size={40} />
              <T v="h2" center>
                {w("game.memoryWin")}
              </T>
              <T color={C.muted} center>
                {w("game.memoryResult", { moves, secs })}
              </T>
              {record ? (
                <View style={st.record}>
                  <T v="label">{w("game.newBest")}</T>
                </View>
              ) : null}
              <Btn label={w("game.again")} icon="refresh" kind="yellow" onPress={restart} style={{ alignSelf: "stretch", marginTop: 6 }} />
            </Overlay>
          ) : null}
        </View>

        <T v="small" color={C.muted} style={st.tip}>
          {w("game.memoryTip")}
        </T>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  board: { backgroundColor: C.soft, borderRadius: R.xl, padding: 12, overflow: "hidden" },
  side: { ...StyleSheet.absoluteFill, borderRadius: R.md, backfaceVisibility: "hidden", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  back: { backgroundColor: C.ink },
  face: { backgroundColor: C.card },
  done: { borderWidth: 3, borderColor: C.yellow },
  tick: { position: "absolute", bottom: 6, left: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  restart: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  record: { backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 4 },
  tip: { backgroundColor: C.card, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.line },
});
