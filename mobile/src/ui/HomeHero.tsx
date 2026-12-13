// The first thing on the home screen: a full-bleed slideshow of real pieces (slow zoom, crossfade,
// story-style progress bars) under the brand line, with the copy sliding in on open; then a
// yellow strip of perks that scrolls on its own.
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, type LayoutChangeEvent, StyleSheet, View } from "react-native";
import type { Product } from "@shared/types";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Btn, Icon, type IconName, Press, T } from "./kit";
import { C, PAD } from "./theme";

const SLIDE_MS = 5200;
const FADE_MS = 800;

export function HomeHero({ slides, width, onShop }: { slides: Product[]; width: number; onShop: () => void }) {
  const { t, row, rtl, locale } = useI18n();
  const [index, setIndex] = useState(0);
  const n = slides.length;
  const cur = n ? slides[index % n] : null;
  const w = width - PAD * 2;
  const h = Math.round(w * 1.3);

  // per-slide opacity and zoom
  const [fx] = useState(() => Array.from({ length: 8 }, (_, i) => ({ o: new Animated.Value(i === 0 ? 1 : 0), z: new Animated.Value(1) })));
  const [bar] = useState(() => new Animated.Value(0));
  const [tag] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!n) return;
    const i = index % n;
    const prev = (i - 1 + n) % n;
    const a = fx[i];
    a.z.setValue(1);
    bar.setValue(0);
    tag.setValue(0);
    const run = Animated.parallel([
      Animated.timing(a.o, { toValue: 1, duration: FADE_MS, useNativeDriver: true }),
      n > 1 && prev !== i ? Animated.timing(fx[prev].o, { toValue: 0, duration: FADE_MS, useNativeDriver: true }) : Animated.delay(0),
      Animated.timing(a.z, { toValue: 1.12, duration: SLIDE_MS + FADE_MS, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(tag, { toValue: 1, duration: 500, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(bar, { toValue: 1, duration: SLIDE_MS, easing: Easing.linear, useNativeDriver: true }),
    ]);
    run.start(({ finished }) => {
      if (finished && n > 1) setIndex((k) => (k + 1) % n);
    });
    return () => run.stop();
  }, [index, n, fx, bar, tag]);

  // copy slides in once
  const [enter] = useState(() => Array.from({ length: 4 }, () => new Animated.Value(0)));
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.stagger(
      110,
      enter.map((v) => Animated.spring(v, { toValue: 1, damping: 16, stiffness: 120, mass: 0.9, useNativeDriver: true })),
    ).start();
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [enter, pulse]);
  const rise = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] });

  const segW = n ? (w - 28 - 5 * (n - 1)) / n : 0;

  return (
    <View style={{ paddingHorizontal: PAD, paddingTop: 6 }}>
      <View style={[st.card, { height: h }]}>
        {/* slides */}
        {slides.slice(0, fx.length).map((p, i) => (
          <Animated.View key={p.id} style={[StyleSheet.absoluteFill, { opacity: fx[i].o, transform: [{ scale: fx[i].z }] }]}>
            <Image source={{ uri: p.image! }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={0} />
          </Animated.View>
        ))}
        <LinearGradient colors={["rgba(10,10,10,0.55)", "rgba(10,10,10,0)", "rgba(10,10,10,0.35)", "rgba(10,10,10,0.96)"]} locations={[0, 0.22, 0.5, 0.86]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {cur ? <Press style={StyleSheet.absoluteFill} onPress={() => router.push(`/product/${cur.id}`)} /> : null}

        {/* progress bars */}
        {n > 1 ? (
          <View style={[st.bars, { flexDirection: row }]} pointerEvents="none">
            {slides.slice(0, fx.length).map((p, i) => (
              <View key={p.id} style={[st.seg, { width: segW }]}>
                {i === index % n ? (
                  <Animated.View
                    style={[st.segFill, { width: segW, transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [rtl ? segW : -segW, 0] }) }] }]}
                  />
                ) : i < index % n ? (
                  <View style={[st.segFill, { width: segW }]} />
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* brand line */}
        <Animated.View style={[st.brand, { flexDirection: row }, rtl ? { right: 14 } : { left: 14 }, rise(enter[0])]} pointerEvents="none">
          <View style={st.dotWrap}>
            <Animated.View style={[st.dotRing, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]} />
            <View style={st.dot} />
          </View>
          <T v="label" color={C.white} style={{ fontSize: 12.5 }}>
            {t("home.eyebrow")}
          </T>
        </Animated.View>

        {/* bottom copy */}
        <View style={st.bottom} pointerEvents="box-none">
          {cur ? (
            <Animated.View style={{ opacity: tag, transform: [{ translateY: tag.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }], alignSelf: rtl ? "flex-end" : "flex-start" }}>
              <Press onPress={() => router.push(`/product/${cur.id}`)} style={[st.tag, { flexDirection: row }]}>
                <T v="caption" color={C.white} numberOfLines={1} style={{ maxWidth: w * 0.5 }}>
                  {tx(cur.name, locale)}
                </T>
                <View style={st.tagPrice}>
                  <T v="caption" style={{ fontSize: 11 }}>
                    {formatPrice(cur.price, locale)}
                  </T>
                </View>
              </Press>
            </Animated.View>
          ) : null}

          <Animated.View style={rise(enter[1])} pointerEvents="none">
            <T v="display" color={C.white} style={{ marginTop: 12, fontSize: 40, lineHeight: 52 }}>
              {t("home.heroTitle")}
            </T>
          </Animated.View>
          <Animated.View style={rise(enter[2])} pointerEvents="none">
            <T v="small" color="rgba(255,255,255,0.78)" style={{ marginTop: 4 }}>
              {t("home.heroText")}
            </T>
          </Animated.View>
          <Animated.View style={[{ flexDirection: row, gap: 10, marginTop: 16 }, rise(enter[3])]}>
            <Btn label={t("home.heroCta")} kind="yellow" icon={rtl ? "arrow-back" : "arrow-forward"} onPress={onShop} style={{ flex: 1 }} />
            <Press haptic onPress={() => router.push("/tryon")} style={st.cam}>
              <Icon name="camera" size={22} color={C.white} />
            </Press>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

/** A yellow strip of perks that scrolls forever (towards the reading end). */
export function PerksMarquee({ items }: { items: [IconName, string][] }) {
  const { row, rtl } = useI18n();
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: w * 28, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [w, x]);

  const onLayout = (e: LayoutChangeEvent) => {
    const v = Math.round(e.nativeEvent.layout.width);
    if (v && v !== w) setW(v);
  };
  const copy = (key: string, measure?: boolean) => (
    <View key={key} onLayout={measure ? onLayout : undefined} style={{ flexDirection: row, alignItems: "center" }}>
      {items.map(([ic, label], i) => (
        <View key={i} style={{ flexDirection: row, alignItems: "center", gap: 7, paddingHorizontal: 14 }}>
          <Icon name={ic} size={16} />
          <T v="label" style={{ fontSize: 13 }}>
            {label}
          </T>
          <T v="label" style={{ marginStart: 14, opacity: 0.5 }}>
            ✦
          </T>
        </View>
      ))}
    </View>
  );

  return (
    <View style={st.marquee}>
      <Animated.View
        style={{
          flexDirection: row,
          alignSelf: rtl ? "flex-end" : "flex-start",
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, rtl ? w : -w] }) }],
        }}
      >
        {copy("a", true)}
        {copy("b")}
        {copy("c")}
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 30, overflow: "hidden", backgroundColor: C.ink },
  bars: { position: "absolute", top: 12, left: 14, right: 14, gap: 5 },
  seg: { height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", overflow: "hidden" },
  segFill: { height: 3, borderRadius: 2, backgroundColor: C.yellow },
  brand: { position: "absolute", top: 28, alignItems: "center", gap: 8, backgroundColor: "rgba(10,10,10,0.45)", paddingHorizontal: 12, height: 32, borderRadius: 16 },
  dotWrap: { width: 10, height: 10, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.yellow },
  dotRing: { position: "absolute", width: 8, height: 8, borderRadius: 4, backgroundColor: C.yellow },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 20 },
  tag: { alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", paddingStart: 12, paddingEnd: 4, height: 30, borderRadius: 15 },
  tagPrice: { backgroundColor: C.yellow, paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: "center" },
  cam: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.5)", backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  marquee: { marginTop: 14, backgroundColor: C.yellow, height: 44, justifyContent: "center", overflow: "hidden", transform: [{ rotate: "-1.2deg" }], marginHorizontal: -20 },
});
