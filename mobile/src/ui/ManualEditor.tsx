// Hand-made print: text, motifs and the customer's own photos placed on the 400×400 print area.
// Drag an element with a finger to move it; tap it to edit. Same layer model and SVG as the website
// (src/lib/manual-design.ts), so the order carries exactly what the customer saw.
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useMemo, useRef, useState } from "react";
import { type GestureResponderEvent, StyleSheet, TextInput, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { icon as drawIcon, ICON_KINDS, isDark } from "@shared/design-art";
import { buildSvg, FONTS, type FontKey, INK_COLORS, type Layer, newId } from "@shared/manual-design";
import { useI18n } from "@/lib/i18n";
import { HRow } from "./HRow";
import { Icon, type IconName, Press, T } from "./kit";
import { forDisplay } from "./mockup";
import { C, F, R } from "./theme";

const FONT_KEYS = Object.keys(FONTS) as FontKey[];

/** Rough size of a layer in print units, for the selection frame and hit testing. */
function box(l: Layer) {
  if (l.kind === "text") return { w: Math.max(40, l.text.length * l.size * 0.62), h: l.size * 1.2 };
  if (l.kind === "icon") return { w: l.size * 1.1, h: l.size * 1.1 };
  return { w: l.size, h: l.size * l.ratio };
}

export function ManualEditor({
  layers,
  setLayers,
  fabric,
  size,
  onDrag,
}: {
  layers: Layer[];
  setLayers: (fn: (ls: Layer[]) => Layer[]) => void;
  fabric: string;
  size: number;
  onDrag: (dragging: boolean) => void;
}) {
  const { w, row } = useI18n();
  const [sel, setSel] = useState<string | null>(layers.at(-1)?.id ?? null);
  const [shapes, setShapes] = useState(false);
  const drag = useRef<{ id: string; x: number; y: number; px: number; py: number } | null>(null);
  const k = size / 400; // px per print unit
  const dark = isDark(fabric);
  const cur = layers.find((l) => l.id === sel) ?? null;
  const xml = useMemo(() => forDisplay(buildSvg(layers, fabric)), [layers, fabric]);

  const update = (id: string, patch: Partial<Layer>) => setLayers((ls) => ls.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)));
  const add = (l: Layer) => {
    setLayers((ls) => [...ls, l]);
    setSel(l.id);
  };
  const addText = () => add({ id: newId(), kind: "text", text: w("studio.manualSample"), font: "bold", color: dark ? "#ffffff" : "#0b0b0b", x: 200, y: 200, size: 48, rot: 0 });
  const addShape = (icon: string) => {
    add({ id: newId(), kind: "icon", icon, color: "#ffe600", x: 200, y: 200, size: 150, rot: 0 });
    setShapes(false);
  };
  async function addImage() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    const a = res.canceled ? undefined : res.assets[0];
    if (!a) return;
    const max = 600;
    const f = Math.min(1, max / Math.max(a.width, a.height));
    const out = await manipulateAsync(a.uri, f < 1 ? [{ resize: { width: Math.round(a.width * f) } }] : [], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
    add({ id: newId(), kind: "image", href: `data:image/jpeg;base64,${out.base64}`, ratio: out.height / out.width, x: 200, y: 200, size: 200, rot: 0 });
  }

  // ---- drag ----
  const hit = (x: number, y: number) =>
    [...layers].reverse().find((l) => {
      const b = box(l);
      return Math.abs(x - l.x) <= b.w / 2 + 14 && Math.abs(y - l.y) <= b.h / 2 + 14;
    });
  const onGrant = (e: GestureResponderEvent) => {
    const { locationX, locationY, pageX, pageY } = e.nativeEvent;
    const l = hit(locationX / k, locationY / k);
    if (!l) {
      setSel(null);
      return false;
    }
    setSel(l.id);
    drag.current = { id: l.id, x: l.x, y: l.y, px: pageX, py: pageY };
    onDrag(true);
    return true; // true blocks the native ScrollView from taking the gesture over (Android)
  };
  const onMove = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const clamp = (v: number) => Math.max(0, Math.min(400, v));
    update(d.id, { x: clamp(d.x + (e.nativeEvent.pageX - d.px) / k), y: clamp(d.y + (e.nativeEvent.pageY - d.py) / k) });
  };
  const onEnd = () => {
    drag.current = null;
    onDrag(false);
  };

  const order = (dir: 1 | -1) =>
    setLayers((ls) => {
      const i = ls.findIndex((l) => l.id === sel);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ls.length) return ls;
      const c = [...ls];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const frame = cur ? box(cur) : null;

  return (
    <View style={{ gap: 14 }}>
      {/* Print area */}
      <View>
        <T v="label" color={C.muted} style={{ marginBottom: 8 }}>
          {w("studio.manualHint")}
        </T>
        <View
          style={[st.canvas, { width: size, height: size, backgroundColor: fabric, borderColor: dark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.2)" }]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={onGrant}
          onResponderMove={onMove}
          onResponderRelease={onEnd}
          onResponderTerminate={onEnd}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <SvgXml xml={xml} width={size} height={size} />
          </View>
          {cur && frame ? (
            <View
              pointerEvents="none"
              style={[
                st.sel,
                {
                  left: (cur.x - frame.w / 2) * k - 6,
                  top: (cur.y - frame.h / 2) * k - 6,
                  width: frame.w * k + 12,
                  height: frame.h * k + 12,
                  borderColor: dark ? C.yellow : C.ink,
                  transform: [{ rotate: `${cur.rot}deg` }],
                },
              ]}
            />
          ) : null}
          {!layers.length ? (
            <View pointerEvents="none" style={st.empty}>
              <T v="small" center color={dark ? "rgba(255,255,255,0.75)" : C.muted}>
                {w("studio.manualEmpty")}
              </T>
            </View>
          ) : null}
        </View>
      </View>

      {/* Add */}
      <View style={{ flexDirection: row, gap: 8 }}>
        {(
          [
            ["text", w("studio.addText"), addText],
            ["shapes-outline", w("studio.addShape"), () => setShapes((v) => !v)],
            ["image-outline", w("studio.addImage"), addImage],
          ] as [IconName, string, () => void][]
        ).map(([icon, label, fn]) => (
          <Press key={label} haptic onPress={fn} style={[st.add, { flexDirection: row }]}>
            <Icon name={icon} size={18} color={C.yellow} />
            <T v="title" color={C.white} style={{ fontSize: 13 }}>
              {label}
            </T>
          </Press>
        ))}
      </View>
      {shapes ? (
        <View style={[st.shapes, { flexDirection: row }]}>
          {ICON_KINDS.map((kind) => (
            <Press key={kind} haptic onPress={() => addShape(kind)} style={st.shape}>
              <SvgXml xml={`<svg viewBox="40 40 320 320" xmlns="http://www.w3.org/2000/svg">${iconPreview(kind)}</svg>`} width={34} height={34} />
            </Press>
          ))}
        </View>
      ) : null}

      {/* Selected element */}
      {cur ? (
        <View style={st.panel}>
          {cur.kind === "text" ? (
            <>
              <TextInput
                value={cur.text}
                onChangeText={(text) => update(cur.id, { text: text.slice(0, 40) })}
                style={[st.input, { textAlign: row === "row" ? "left" : "right" }]}
                placeholder={w("studio.layerText")}
                placeholderTextColor={C.faint}
              />
              <HRow gap={6}>
                {FONT_KEYS.map((f) => (
                  <Press key={f} haptic onPress={() => update(cur.id, { font: f })} style={[st.pill, cur.font === f && st.pillOn]}>
                    <T v="label" color={cur.font === f ? C.white : C.ink}>
                      {w(`studio.fonts.${f}`)}
                    </T>
                  </Press>
                ))}
              </HRow>
            </>
          ) : null}
          {cur.kind !== "image" ? (
            <View style={{ flexDirection: row, flexWrap: "wrap", gap: 8 }}>
              {INK_COLORS.map((c) => (
                <Press key={c} haptic onPress={() => update(cur.id, { color: c })} style={[st.swatch, { backgroundColor: c }, cur.color === c && st.swatchOn]} />
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: 8 }}>
            <Tool icon="remove" label={w("studio.layerSize")} onPress={() => update(cur.id, { size: Math.max(16, cur.size * 0.88) })} />
            <Tool icon="add" label={w("studio.layerSize")} onPress={() => update(cur.id, { size: Math.min(380, cur.size * 1.12) })} />
            <Tool icon="refresh" label={w("studio.rotate")} onPress={() => update(cur.id, { rot: (cur.rot + 15) % 360 })} />
            <Tool icon="locate-outline" label={w("studio.center")} onPress={() => update(cur.id, { x: 200, y: 200 })} />
            <Tool icon="arrow-up" label={w("studio.forward")} onPress={() => order(1)} />
            <Tool icon="arrow-down" label={w("studio.backward")} onPress={() => order(-1)} />
            <Tool icon="copy-outline" label={w("studio.duplicate")} onPress={() => add({ ...cur, id: newId(), x: Math.min(400, cur.x + 24), y: Math.min(400, cur.y + 24) })} />
            <Tool
              icon="trash-outline"
              label={w("studio.remove")}
              danger
              onPress={() => {
                setLayers((ls) => ls.filter((l) => l.id !== cur.id));
                setSel(null);
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Tool({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Press haptic onPress={onPress} style={[st.tool, danger && { backgroundColor: "#FBEAEA" }]} accessibilityLabel={label}>
      <Icon name={icon} size={18} color={danger ? C.danger : C.ink} />
    </Press>
  );
}

// Small black-and-yellow preview of a motif for the shape picker.
const iconPreview = (kind: string) => drawIcon(kind, "#ffe600", "#0b0b0b", "#0b0b0b");

const st = StyleSheet.create({
  canvas: { borderRadius: R.lg, borderWidth: 1.5, borderStyle: "dashed", overflow: "hidden", alignSelf: "center" },
  sel: { position: "absolute", borderWidth: 2, borderStyle: "dashed", borderRadius: 8 },
  empty: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", padding: 30 },
  add: { flex: 1, height: 46, borderRadius: R.pill, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", gap: 6 },
  shapes: { flexWrap: "wrap", gap: 8, backgroundColor: C.card, borderRadius: R.lg, padding: 10, borderWidth: 1, borderColor: C.line },
  shape: { width: 50, height: 50, borderRadius: 14, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  panel: { backgroundColor: C.card, borderRadius: R.lg, padding: 12, gap: 12, borderWidth: 1, borderColor: C.line },
  input: { height: 46, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.bodySemi, fontSize: 16, color: C.ink },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.card },
  pillOn: { backgroundColor: C.ink, borderColor: C.ink },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: "rgba(0,0,0,0.2)" },
  swatchOn: { borderWidth: 3, borderColor: C.ink, transform: [{ scale: 1.1 }] },
  tool: { width: 46, height: 42, borderRadius: 12, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
});
