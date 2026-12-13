// Catch the pieces: slide the Cliché bag with a finger to catch new pieces (+10) and dodge
// the worn ones (−1 life). 45 seconds; pieces come faster as time goes on.
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import { type GestureResponderEvent, type LayoutChangeEvent, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "@/lib/i18n";
import { ScreenHeader } from "@/ui/form";
import { Bag, Hearts, Overlay, PieceArt, type Piece, randomPiece, Stat, StatsRow, useBest } from "@/ui/games";
import { Btn, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const SIZE = 64;
const BAG_W = 112;
const BAG_H = BAG_W * 0.8;
const DURATION = 45;

type Drop = Piece & { x: number; y: number; v: number };

export default function CatchGame() {
  const insets = useSafeAreaInsets();
  const { t, w, row } = useI18n();
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [drops, setDrops] = useState<Drop[]>([]);
  const [bagX, setBagX] = useState(0.5);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [left, setLeft] = useState(DURATION);
  const [best, submitBest] = useBest("cliche-game-catch");
  const [record, setRecord] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const st = useRef({ drops: [] as Drop[], bag: 0.5, score: 0, lives: 3, start: 0, lastSpawn: 0, last: 0, W: 0, H: 0 });

  const end = useCallback(() => {
    setPhase("over");
    setRecord(submitBest(st.current.score));
  }, [submitBest]);

  const start = () => {
    const now = performance.now();
    st.current = { ...st.current, drops: [], bag: 0.5, score: 0, lives: 3, start: now, lastSpawn: 0, last: now };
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
      const { W, H } = s;
      const dt = Math.min(0.05, (now - s.last) / 1000);
      s.last = now;
      const elapsed = (now - s.start) / 1000;
      const level = 1 + elapsed / 15;

      if (now - s.lastSpawn > Math.max(420, 1000 - elapsed * 14)) {
        s.lastSpawn = now;
        s.drops.push({ ...randomPiece(0.35), x: 0.1 + Math.random() * 0.8, y: -SIZE, v: (150 + Math.random() * 90) * level });
      }

      const bagLeft = s.bag * W - BAG_W / 2;
      const kept: Drop[] = [];
      for (const d of s.drops) {
        d.y += d.v * dt;
        const cx = d.x * W;
        const inBag = d.y + SIZE * 0.8 >= H - BAG_H && d.y < H - BAG_H * 0.4 && cx > bagLeft && cx < bagLeft + BAG_W;
        if (inBag) {
          if (d.worn) {
            s.lives -= 1;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          } else {
            s.score += 10;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          continue;
        }
        if (d.y < H) kept.push(d);
      }
      s.drops = kept;

      setDrops([...kept]);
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

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    st.current.W = width;
    st.current.H = height;
    setSize({ w: width, h: height });
  };
  const move = (e: GestureResponderEvent) => {
    if (phase !== "playing" || !st.current.W) return;
    const b = Math.max(0, Math.min(1, e.nativeEvent.locationX / st.current.W));
    st.current.bag = b;
    setBagX(b);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("game.catchTitle")} />
      <View style={{ flex: 1, paddingHorizontal: PAD, paddingBottom: insets.bottom + 16, gap: 12 }}>
        <StatsRow>
          <Stat label={w("game.score")} value={score} accent />
          <Stat label={w("game.best")} value={best ?? "—"} />
          <Stat label={w("game.time")} value={t("game.sec", { n: left })} />
        </StatsRow>
        <View style={[s2.livesRow, { flexDirection: row }]}>
          <T v="label" color={C.muted}>
            {w("game.lives")}
          </T>
          <Hearts lives={lives} />
        </View>

        <View
          style={s2.area}
          onLayout={onLayout}
          onStartShouldSetResponder={() => phase === "playing"}
          onMoveShouldSetResponder={() => phase === "playing"}
          onResponderGrant={move}
          onResponderMove={move}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {drops.map((d) => (
              <View key={d.id} style={{ position: "absolute", width: SIZE, transform: [{ translateX: d.x * size.w - SIZE / 2 }, { translateY: d.y }] }}>
                <PieceArt piece={d} size={SIZE} />
              </View>
            ))}
            <View style={{ position: "absolute", bottom: 6, width: BAG_W, transform: [{ translateX: bagX * size.w - BAG_W / 2 }] }}>
              <Bag width={BAG_W} />
            </View>
          </View>

          {phase !== "playing" ? (
            <Overlay>
              {phase === "over" ? (
                <>
                  <T v="h2" center>
                    {w("game.overTitle")}
                  </T>
                  <T center style={{ fontFamily: F.display, fontSize: 56, lineHeight: 70 }}>
                    {score}
                  </T>
                  {record ? (
                    <View style={s2.record}>
                      <T v="label">{w("game.newBest")}</T>
                    </View>
                  ) : null}
                </>
              ) : (
                <>
                  <Bag width={110} />
                  <T v="small" color={C.muted} center>
                    {w("game.catchHow")}
                  </T>
                </>
              )}
              <Btn label={phase === "over" ? w("game.again") : w("game.start")} icon="play" kind="yellow" onPress={start} style={{ alignSelf: "stretch", marginTop: 6 }} />
            </Overlay>
          ) : null}
        </View>

        <T v="small" color={C.muted} style={s2.tip}>
          {w("game.catchTip")}
        </T>
      </View>
    </View>
  );
}

const s2 = StyleSheet.create({
  livesRow: { alignItems: "center", justifyContent: "space-between", backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: C.line },
  area: { flex: 1, borderRadius: R.xl, backgroundColor: C.soft, overflow: "hidden" },
  record: { backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 4 },
  tip: { backgroundColor: C.card, borderRadius: R.lg, padding: 12, borderWidth: 1, borderColor: C.line },
});
