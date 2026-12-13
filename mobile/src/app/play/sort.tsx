// Quick sort: one piece falls at a time. Worn (holes, stains, faded) → recycling, still good → pass it on.
// Tap the bins. 3 lives; every 3 right in a row raise the multiplier; it speeds up.
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, type LayoutChangeEvent, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "@/lib/i18n";
import { ScreenHeader } from "@/ui/form";
import { Hearts, Overlay, PieceArt, type Piece, randomPiece, Stat, StatsRow, useBest } from "@/ui/games";
import { Btn, Icon, Press, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

type Bin = "recycle" | "pass";
const SIZE = 120;

export default function SortGame() {
  const insets = useSafeAreaInsets();
  const { t, w, row } = useI18n();
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [piece, setPiece] = useState<Piece | null>(null);
  const [score, setScore] = useState(0);
  const [sorted, setSorted] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState<{ id: number; ok: boolean; text: string } | null>(null);
  const [best, submitBest] = useBest("cliche-game-sort");
  const [record, setRecord] = useState(false);
  const [area, setArea] = useState({ w: 0, h: 460 });
  const [anim] = useState(() => ({ y: new Animated.Value(-SIZE), x: new Animated.Value(0), s: new Animated.Value(1), r: new Animated.Value(0), f: new Animated.Value(0) }));
  // Live game state for the animation callbacks (they outlive renders).
  const next = useRef<() => void>(() => {});
  const g = useRef({ lives: 3, score: 0, sorted: 0, combo: 0, piece: null as Piece | null, sortedTo: null as Bin | null });

  const showFlash = (ok: boolean, text: string) => {
    setFlash({ id: Date.now(), ok, text });
    anim.f.setValue(0);
    Animated.timing(anim.f, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  };

  const finish = useCallback(() => {
    g.current.piece = null;
    setPiece(null);
    setPhase("over");
    setRecord(submitBest(g.current.score));
  }, [submitBest]);

  const drop = useCallback(() => {
    if (g.current.lives <= 0) return finish();
    const p = randomPiece();
    g.current.piece = p;
    g.current.sortedTo = null;
    setPiece(p);
    anim.y.setValue(-SIZE);
    anim.x.setValue(0);
    anim.s.setValue(1);
    anim.r.setValue(-6);
    const fall = Math.max(1300, 3400 - g.current.sorted * 120);
    Animated.parallel([
      Animated.timing(anim.y, { toValue: area.h - SIZE - 100, duration: fall, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(anim.r, { toValue: 6, duration: fall, easing: Easing.linear, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished || g.current.sortedTo || g.current.piece !== p) return;
      // hit the floor
      g.current.lives -= 1;
      g.current.combo = 0;
      setLives(g.current.lives);
      setCombo(0);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      showFlash(false, w("game.miss"));
      next.current();
    });
  }, [anim, area.h, finish, w]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    next.current = drop;
  }, [drop]);

  const start = () => {
    g.current = { lives: 3, score: 0, sorted: 0, combo: 0, piece: null, sortedTo: null };
    setLives(3);
    setScore(0);
    setSorted(0);
    setCombo(0);
    setRecord(false);
    setPhase("playing");
    drop();
  };

  const sort = (bin: Bin) => {
    const p = g.current.piece;
    if (phase !== "playing" || !p || g.current.sortedTo) return;
    g.current.sortedTo = bin;
    anim.y.stopAnimation();
    anim.r.stopAnimation();
    const right = (bin === "recycle") === p.worn;
    if (right) {
      const c = ++g.current.combo;
      const gain = 10 * Math.min(4, 1 + Math.floor(c / 3));
      g.current.score += gain;
      g.current.sorted += 1;
      setCombo(c);
      setScore(g.current.score);
      setSorted(g.current.sorted);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      showFlash(true, `+${gain}`);
    } else {
      g.current.lives -= 1;
      g.current.combo = 0;
      setLives(g.current.lives);
      setCombo(0);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      showFlash(false, w("game.wrong"));
    }
    const dx = (bin === "recycle" ? -1 : 1) * area.w * 0.3;
    Animated.parallel([
      Animated.timing(anim.y, { toValue: area.h - SIZE - 40, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(anim.x, { toValue: dx, duration: 320, useNativeDriver: true }),
      Animated.timing(anim.s, { toValue: 0.3, duration: 320, useNativeDriver: true }),
      Animated.timing(anim.r, { toValue: bin === "recycle" ? -40 : 40, duration: 320, useNativeDriver: true }),
    ]).start(() => drop());
  };

  // stop the falling piece when leaving the screen
  useEffect(() => () => anim.y.stopAnimation(), [anim]);

  const onLayout = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const mult = Math.min(4, 1 + Math.floor(combo / 3));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("game.sortTitle")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 24, gap: 12 }} scrollEnabled={phase !== "playing"}>
        <StatsRow>
          <Stat label={w("game.score")} value={score} accent />
          <Stat label={w("game.best")} value={best ?? "—"} />
          <Stat label={w("game.combo")} value={`×${mult}`} />
        </StatsRow>
        <View style={[st.livesRow, { flexDirection: row }]}>
          <T v="label" color={C.muted}>
            {w("game.lives")}
          </T>
          <Hearts lives={lives} />
        </View>

        <View style={st.area} onLayout={onLayout}>
          {piece && area.w ? (
            <Animated.View
              style={[
                st.piece,
                {
                  left: area.w / 2 - SIZE / 2,
                  transform: [{ translateY: anim.y }, { translateX: anim.x }, { scale: anim.s }, { rotate: anim.r.interpolate({ inputRange: [-360, 360], outputRange: ["-360deg", "360deg"] }) }],
                },
              ]}
            >
              <PieceArt piece={piece} size={SIZE} />
            </Animated.View>
          ) : null}

          {flash ? (
            <Animated.View
              pointerEvents="none"
              style={[
                st.flash,
                { backgroundColor: flash.ok ? C.yellow : C.ink },
                { opacity: anim.f.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: anim.f.interpolate({ inputRange: [0, 1], outputRange: [10, -24] }) }] },
              ]}
            >
              <T v="h3" color={flash.ok ? C.ink : C.white}>
                {flash.text}
              </T>
            </Animated.View>
          ) : null}

          {/* bins: recycling on the left, pass it on on the right (as on the website) */}
          <View style={st.bins}>
            {(["recycle", "pass"] as Bin[]).map((b) => (
              <Press key={b} onPress={() => sort(b)} style={[st.bin, { backgroundColor: b === "recycle" ? C.ink : C.yellow }]}>
                <Icon name={b === "recycle" ? "sync" : "heart"} size={24} color={b === "recycle" ? C.yellow : C.ink} />
                <T v="title" color={b === "recycle" ? C.white : C.ink} center>
                  {w(`game.${b}`)}
                </T>
              </Press>
            ))}
          </View>

          {phase !== "playing" ? (
            <Overlay>
              {phase === "over" ? (
                <>
                  <T v="h2" center>
                    {w("game.overTitle")}
                  </T>
                  <T color={C.muted} center>
                    {t("game.sorted", { n: sorted })}
                  </T>
                  <T center style={{ fontFamily: F.display, fontSize: 56, lineHeight: 70 }}>
                    {score}
                  </T>
                  {record ? (
                    <View style={st.record}>
                      <T v="label">{w("game.newBest")}</T>
                    </View>
                  ) : null}
                </>
              ) : (
                <>
                  <View style={{ flexDirection: "row", gap: 16 }}>
                    {[
                      { p: { id: -1, garment: "tee" as const, fabric: "#1f2a44", worn: true }, label: `${w("game.worn")} → ${w("game.recycle")}` },
                      { p: { id: -2, garment: "hoodie" as const, fabric: "#1f2a44", worn: false }, label: `${w("game.good")} → ${w("game.pass")}` },
                    ].map((x) => (
                      <View key={x.p.id} style={{ alignItems: "center", gap: 4 }}>
                        <PieceArt piece={x.p} size={88} />
                        <T v="caption" center style={{ fontFamily: F.bodySemi }}>
                          {x.label}
                        </T>
                      </View>
                    ))}
                  </View>
                  <T v="small" color={C.muted} center>
                    {w("game.sortHow")}
                  </T>
                </>
              )}
              <Btn label={phase === "over" ? w("game.again") : w("game.start")} icon="play" kind="yellow" onPress={start} style={{ alignSelf: "stretch", marginTop: 6 }} />
            </Overlay>
          ) : null}
        </View>

        <T v="small" color={C.muted} style={st.tip}>
          {w("game.sortTip")}
        </T>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  livesRow: { alignItems: "center", justifyContent: "space-between", backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: C.line },
  area: { height: 470, borderRadius: R.xl, backgroundColor: C.soft, overflow: "hidden" },
  piece: { position: "absolute", top: 0, width: SIZE },
  flash: { position: "absolute", top: "36%", alignSelf: "center", borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 6, zIndex: 20 },
  bins: { position: "absolute", left: 12, right: 12, bottom: 12, flexDirection: "row", justifyContent: "space-between", gap: 12 },
  bin: { flex: 1, maxWidth: "44%", borderRadius: R.lg, paddingVertical: 14, alignItems: "center", gap: 4 },
  record: { backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 4 },
  tip: { backgroundColor: C.card, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.line },
});
