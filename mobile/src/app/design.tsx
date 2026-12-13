// Design studio: describe the print to the AI (the website's /api/design/ai), or build it by hand.
// Every side of the piece gets its own print, previewed live on the garment; extra printed sides
// add a small charge. "Add to cart" sends the full design with the order, exactly like the website.
import { router } from "expo-router";
import { addDoc, collection } from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EXTRA_SIDE, FABRICS, type Garment, GARMENTS, isDark, offlineArt } from "@shared/design-art";
import { buildSvg, type Layer, newId } from "@shared/manual-design";
import { useCart } from "@/lib/cart";
import { API_URL, db } from "@/lib/firebase";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { HRow } from "@/ui/HRow";
import { ManualEditor } from "@/ui/ManualEditor";
import { Mockup, Print, type View as Side, VIEWS } from "@/ui/mockup";
import { ScreenHeader } from "@/ui/form";
import { Btn, Chip, Icon, Press, T, useToast } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

type Result = { title: string; svg: string; ai: boolean };

/** Keep the design (shareable by id, like on the website); returns its id. */
async function saveDesign(data: Record<string, unknown>) {
  const ref = await addDoc(collection(db, "designs"), { ...data, createdAt: Date.now() });
  return ref.id;
}
const STYLES = ["minimal", "street", "retro", "cartoon", "lineart", "bold"] as const;

/** Overlay while the AI draws: stages that change over time and an estimated progress bar. */
function Working() {
  const { w } = useI18n();
  const [sec, setSec] = useState(0);
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, useNativeDriver: true }));
    loop.start();
    return () => {
      clearInterval(id);
      loop.stop();
    };
  }, [spin]);
  const stage = sec < 6 ? 0 : sec < 16 ? 1 : sec < 30 ? 2 : 3;
  const pct = Math.min(95, Math.round((1 - Math.exp(-sec / 18)) * 100));
  return (
    <View style={st.working}>
      <Animated.View style={[st.spinner, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]} />
      <T v="title" center style={{ marginTop: 14 }}>
        {w(`studio.workSteps.${stage}`)}
      </T>
      <View style={st.bar}>
        <View style={[st.barFill, { width: `${pct}%` }]} />
      </View>
      <T v="caption" color={C.muted} center>
        {w("studio.workHint")}
      </T>
    </View>
  );
}

export default function Design() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, w, locale, row } = useI18n();
  const cart = useCart();
  const toast = useToast();
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [garment, setGarment] = useState<Garment>("hoodie");
  const [view, setView] = useState<Side>("front");
  const [fabric, setFabric] = useState(FABRICS[0]);
  const [scale, setScale] = useState(1);
  const [prompt, setPrompt] = useState("");
  const [text, setText] = useState("");
  const [style, setStyle] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiOn, setAiOn] = useState<boolean | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [aiByView, setAiByView] = useState<Partial<Record<Side, Result>>>({});
  const [layersByView, setLayersByView] = useState<Partial<Record<Side, Layer[]>>>(() => ({
    front: [{ id: newId(), kind: "text", text: w("studio.manualSample"), font: "bold", color: "#ffffff", x: 200, y: 200, size: 56, rot: 0 }],
  }));
  const [dragging, setDragging] = useState(false);
  const [adding, setAdding] = useState(false);

  const views = VIEWS[garment];
  const side: Side = views.includes(view) ? view : "front";
  const inner = width - PAD * 2;

  useEffect(() => {
    fetch(`${API_URL}/api/design/ai`)
      .then((r) => r.json())
      .then((j) => setAiOn(!!j.ai))
      .catch(() => setAiOn(false));
  }, []);

  const arts = useMemo(() => {
    const out: Partial<Record<Side, Result>> = {};
    for (const v of views) {
      if (mode === "ai") {
        if (aiByView[v]) out[v] = aiByView[v];
      } else {
        const ls = layersByView[v];
        if (ls?.length) out[v] = { title: w("studio.manualTitle"), svg: buildSvg(ls, fabric), ai: false };
      }
    }
    return out;
  }, [views, mode, aiByView, layersByView, fabric, w]);

  const current = arts[side];
  const printed = views.filter((v) => arts[v]);
  const base = GARMENTS.find((g) => g.id === garment)!.price;
  const price = base + Math.max(0, printed.length - 1) * EXTRA_SIDE;

  const pickGarment = (g: Garment) => {
    setGarment(g);
    if (!VIEWS[g].includes(view)) setView("front");
  };

  const scroller = useRef<ScrollViewInstance>(null);

  async function generate() {
    if (prompt.trim().length < 2 || busy) return;
    setBusy(true);
    let r: Result;
    // the server answers within ~24 s; past 30 s, or on any error, the local generator steps in
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30_000);
    try {
      const res = await fetch(`${API_URL}/api/design/ai`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, text, style: style ? w(`studio.styles.${style}`) : "", garment, fabric, locale }),
        signal: ctrl.signal,
      });
      const j = await res.json();
      if (!j.svg) throw new Error("no svg");
      r = { title: j.title, svg: j.svg, ai: !!j.ai };
    } catch {
      r = { title: text || prompt.slice(0, 24), svg: offlineArt({ prompt: `${prompt} ${style}`, text, fabric, seed: Math.floor(Math.random() * 1e9) }), ai: false };
      toast(t("studio.aiLocal"), "information-circle-outline");
    } finally {
      clearTimeout(timer);
    }
    setResults((rs) => [r, ...rs].slice(0, 8));
    setAiByView((m) => ({ ...m, [side]: r }));
    setBusy(false);
    setTimeout(() => scroller.current?.scrollTo({ y: 0, animated: true }), 120); // after the new layout
  }

  const clearSide = () => {
    if (mode === "ai") setAiByView((m) => ({ ...m, [side]: undefined }));
    else setLayersByView((m) => ({ ...m, [side]: [] }));
  };

  async function order() {
    if (!printed.length || adding) return;
    setAdding(true);
    const main = arts.front ?? arts[printed[0]]!;
    const sides = Object.fromEntries(printed.map((v) => [v, arts[v]!.svg]));
    const promptText = mode === "manual" ? printed.flatMap((v) => (layersByView[v] ?? []).map((l) => (l.kind === "text" ? l.text : l.kind))).join(" · ") : prompt;
    const design = { garment, fabric, svg: main.svg, views: sides, prompt: promptText, title: main.title, scale };
    let designId: string | undefined;
    try {
      designId = await saveDesign({ ...design, text, style, mode, ai: main.ai });
    } catch {
      designId = newId(); // offline: the order still carries the whole design
    }
    const label = `${w(`studio.garments.${garment}`)} — ${main.title}${printed.length > 1 ? ` (${printed.length})` : ""}`;
    cart.add({
      slug: `custom-${garment}`,
      name: { ar: label, en: label, es: label, fr: label, ru: label, zh: label },
      price,
      size: garment === "cap" || garment === "tote" ? "One size" : "M",
      color: fabric,
      category: garment,
      image: null,
      design: { ...design, designId },
    });
    setAdding(false);
    toast(w("studio.added"), "bag-check-outline");
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("studio.title")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroller} scrollEnabled={!dragging} contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 18 }} keyboardShouldPersistTaps="handled">
          {/* AI status */}
          <View style={[st.status, { flexDirection: row, marginHorizontal: PAD }]}>
            <View style={[st.dot, { backgroundColor: aiOn ? C.yellow : C.faint }]} />
            <T v="caption" color={C.muted} style={{ flex: 1 }}>
              {aiOn === null ? w("common.loading") : aiOn ? w("studio.aiOn") : w("studio.aiOff")}
            </T>
          </View>

          {/* Preview */}
          <View style={[st.preview, { marginHorizontal: PAD, height: inner }]}>
            <Mockup garment={garment} view={side} fabric={fabric} art={current?.svg} scale={scale} width={inner * 0.82} />
            <View style={[st.badge, row === "row" ? { left: 12 } : { right: 12 }]}>
              <T v="caption" style={{ fontFamily: F.bodySemi }}>
                {w(`studio.views.${side}`)}
                {current ? ` · ${current.ai ? "✦ AI" : mode === "manual" ? w("studio.modeManual") : w("studio.local")}` : ""}
              </T>
            </View>
            {current ? (
              <Press haptic onPress={clearSide} style={[st.badge, row === "row" ? { right: 12 } : { left: 12 }]}>
                <T v="caption" style={{ fontFamily: F.bodySemi }}>
                  {w("studio.clearSide")}
                </T>
              </Press>
            ) : !busy ? (
              <View style={st.emptyNote}>
                <T v="caption" color={C.muted}>
                  {w("studio.sideEmpty")}
                </T>
              </View>
            ) : null}
            {busy ? <Working /> : null}
          </View>

          {/* Sides */}
          <View style={{ flexDirection: row, gap: 8, paddingHorizontal: PAD }}>
            {views.map((v) => (
              <Press key={v} haptic onPress={() => setView(v)} style={[st.side, v === side && st.sideOn]}>
                <Mockup garment={garment} view={v} fabric={fabric} art={arts[v]?.svg} scale={scale} width={(inner - 8 * (views.length - 1)) / views.length - 14} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  {arts[v] ? <View style={st.miniDot} /> : null}
                  <T v="caption" style={{ fontFamily: F.bodySemi }}>
                    {w(`studio.views.${v}`)}
                  </T>
                </View>
              </Press>
            ))}
          </View>

          {/* Garment + fabric */}
          <View style={{ flexDirection: row, gap: 8, paddingHorizontal: PAD }}>
            {GARMENTS.map((g) => {
              const on = garment === g.id;
              return (
                <Press key={g.id} haptic onPress={() => pickGarment(g.id)} style={[st.garment, on && st.garmentOn]}>
                  <T v="label" center color={on ? C.white : C.ink}>
                    {w(`studio.garments.${g.id}`)}
                  </T>
                  <T v="caption" center color={on ? "rgba(255,255,255,0.6)" : C.muted}>
                    {formatPrice(g.price, locale)}
                  </T>
                </Press>
              );
            })}
          </View>
          <View style={{ gap: 8 }}>
            <T v="label" color={C.muted} style={{ paddingHorizontal: PAD }}>
              {w("studio.fabric")}
            </T>
            <HRow gap={10}>
              {FABRICS.map((c) => (
                <Press key={c} haptic onPress={() => setFabric(c)} style={[st.fabric, { backgroundColor: c }, fabric === c && st.fabricOn]}>
                  {fabric === c ? <Icon name="checkmark" size={16} color={isDark(c) ? C.white : C.ink} /> : null}
                </Press>
              ))}
            </HRow>
          </View>

          {/* Mode */}
          <View style={[st.modes, { flexDirection: row, marginHorizontal: PAD }]}>
            {(["ai", "manual"] as const).map((m) => (
              <Press key={m} haptic onPress={() => setMode(m)} style={[st.mode, { flexDirection: row }, mode === m && st.modeOn]}>
                <Icon name={m === "ai" ? "sparkles" : "brush"} size={16} color={mode === m ? C.yellow : C.ink} />
                <T v="title" color={mode === m ? C.white : C.ink} style={{ fontSize: 14 }}>
                  {w(m === "ai" ? "studio.modeAi" : "studio.modeManual")}
                </T>
              </Press>
            ))}
          </View>
          <View style={[st.editing, { flexDirection: row, marginHorizontal: PAD }]}>
            <View style={st.miniDot} />
            <T v="small">{w("studio.editingSide", { side: w(`studio.views.${side}`) })}</T>
          </View>

          {mode === "manual" ? (
            <View style={{ paddingHorizontal: PAD }}>
              <ManualEditor
                key={`${garment}-${side}`}
                layers={layersByView[side] ?? []}
                setLayers={(fn) => setLayersByView((m) => ({ ...m, [side]: fn(m[side] ?? []) }))}
                fabric={fabric}
                size={inner}
                onDrag={setDragging}
              />
            </View>
          ) : (
            <View style={{ gap: 16 }}>
              <View style={{ paddingHorizontal: PAD, gap: 8 }}>
                <T v="title">1. {w("studio.promptLabel")}</T>
                <TextInput
                  value={prompt}
                  onChangeText={setPrompt}
                  multiline
                  maxLength={400}
                  placeholder={w("studio.promptPlaceholder")}
                  placeholderTextColor={C.faint}
                  style={[st.prompt, { textAlign: row === "row" ? "left" : "right" }]}
                />
              </View>
              <HRow gap={8}>
                {[1, 2, 3, 4].map((n) => (
                  <Chip key={n} label={w(`studio.ex${n}`)} onPress={() => setPrompt(w(`studio.ex${n}`))} />
                ))}
              </HRow>
              <View style={{ gap: 8 }}>
                <T v="title" style={{ paddingHorizontal: PAD }}>
                  2. {w("studio.styleLabel")}
                </T>
                <HRow gap={8}>
                  {STYLES.map((s) => (
                    <Chip key={s} label={w(`studio.styles.${s}`)} active={style === s} onPress={() => setStyle(style === s ? "" : s)} />
                  ))}
                </HRow>
              </View>
              <View style={{ paddingHorizontal: PAD, gap: 8 }}>
                <T v="title">3. {w("studio.textLabel")}</T>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  maxLength={28}
                  placeholder={w("studio.textPlaceholder")}
                  placeholderTextColor={C.faint}
                  style={[st.text, { textAlign: row === "row" ? "left" : "right" }]}
                />
              </View>
              <View style={{ paddingHorizontal: PAD }}>
                <Btn
                  label={busy ? w("studio.working") : current ? w("studio.again") : w("studio.generate")}
                  icon={current ? "refresh" : "sparkles"}
                  loading={busy}
                  disabled={prompt.trim().length < 2}
                  onPress={generate}
                />
              </View>
              {results.length > 1 ? (
                <View style={{ gap: 8 }}>
                  <T v="caption" color={C.muted} style={{ paddingHorizontal: PAD }}>
                    {w("studio.history")}
                  </T>
                  <HRow gap={8}>
                    {results.map((r, i) => (
                      <Press key={i} haptic onPress={() => setAiByView((m) => ({ ...m, [side]: r }))} style={[st.hist, { backgroundColor: fabric }, aiByView[side] === r && st.histOn]}>
                        <Print svg={r.svg} size={58} />
                      </Press>
                    ))}
                  </HRow>
                </View>
              ) : null}
            </View>
          )}

          {/* Order */}
          {printed.length ? (
            <View style={[st.order, { marginHorizontal: PAD }]}>
              <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between" }}>
                <T v="title">{w("studio.size")}</T>
                <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                  <Press haptic onPress={() => setScale((s) => Math.max(0.5, +(s - 0.05).toFixed(2)))} style={st.step}>
                    <Icon name="remove" size={18} />
                  </Press>
                  <T v="title" style={{ minWidth: 48, textAlign: "center" }}>
                    {Math.round(scale * 100)}%
                  </T>
                  <Press haptic onPress={() => setScale((s) => Math.min(1.3, +(s + 0.05).toFixed(2)))} style={st.step}>
                    <Icon name="add" size={18} />
                  </Press>
                </View>
              </View>
              <View style={st.hr} />
              <Line label={w(`studio.garments.${garment}`)} value={formatPrice(base, locale)} />
              {printed.length > 1 ? <Line label={t("studio.extra", { n: printed.length - 1 })} value={`+${formatPrice((printed.length - 1) * EXTRA_SIDE, locale)}`} /> : null}
              <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center" }}>
                <T v="title">{t("studio.printed", { n: printed.length })}</T>
                <T v="h2">{formatPrice(price, locale)}</T>
              </View>
              <Btn label={w("studio.order")} kind="yellow" icon="bag-add" loading={adding} onPress={order} />
              <Btn label={w("cart.checkout")} kind="outline" small icon="arrow-forward" onPress={() => router.push("/cart")} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, justifyContent: "space-between" }}>
      <T color={C.muted}>{label}</T>
      <T style={{ fontFamily: F.bodySemi }}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  status: { alignItems: "center", gap: 8, backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: C.line },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: C.ink },
  preview: { borderRadius: R.xl, backgroundColor: C.soft, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  badge: { position: "absolute", top: 12, backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  emptyNote: { position: "absolute", bottom: 14, backgroundColor: "rgba(255,255,255,0.85)", borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 6 },
  working: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(246,245,241,0.85)", alignItems: "center", justifyContent: "center", padding: 40, gap: 8 },
  spinner: { width: 46, height: 46, borderRadius: 23, borderWidth: 3, borderColor: C.ink, borderTopColor: "transparent" },
  bar: { width: 200, height: 5, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.1)", overflow: "hidden", marginTop: 4 },
  barFill: { height: 5, backgroundColor: C.yellow },
  side: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 8, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line },
  sideOn: { borderColor: C.ink },
  miniDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.yellow, borderWidth: 1, borderColor: C.ink },
  garment: { flex: 1, paddingVertical: 10, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, gap: 2 },
  garmentOn: { backgroundColor: C.ink, borderColor: C.ink },
  fabric: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: "rgba(0,0,0,0.2)", alignItems: "center", justifyContent: "center" },
  fabricOn: { borderWidth: 3, borderColor: C.ink },
  modes: { backgroundColor: C.soft, borderRadius: R.pill, padding: 4 },
  mode: { flex: 1, height: 46, borderRadius: R.pill, alignItems: "center", justifyContent: "center", gap: 8 },
  modeOn: { backgroundColor: C.ink },
  editing: { alignItems: "center", gap: 8, backgroundColor: C.yellowSoft, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 10 },
  prompt: { minHeight: 110, borderRadius: R.lg, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, padding: 14, fontFamily: F.body, fontSize: 15, color: C.ink, textAlignVertical: "top" },
  text: { height: 50, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 18, fontFamily: F.body, fontSize: 15, color: C.ink },
  hist: { width: 70, height: 70, borderRadius: R.md, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line },
  histOn: { borderWidth: 2.5, borderColor: C.ink },
  order: { backgroundColor: C.card, borderRadius: R.xl, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line },
  step: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  hr: { height: 1, backgroundColor: C.line },
});
