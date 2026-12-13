// Form fields, page header and status chips used by the cart, account and sustainability screens.
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, TextInput, type TextInputProps, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "@/lib/i18n";
import { Icon, type IconName, Press, T } from "./kit";
import { C, F, PAD, R } from "./theme";

/** Labelled text input. `ltr` keeps phone numbers, emails and codes left-to-right in every language. */
export function Field({ label, ltr, icon, error, style, multiline, ...rest }: TextInputProps & { label: string; ltr?: boolean; icon?: IconName; error?: boolean; style?: ViewStyle }) {
    const { align, rtl, row } = useI18n();
    const [focus, setFocus] = useState(false);
    const dirLtr = ltr || !rtl;
    return (
      <View style={[{ gap: 7 }, style]}>
        <T v="label" color={C.muted}>
          {label}
        </T>
        <View style={[f.box, { flexDirection: row }, multiline && { height: 96, alignItems: "flex-start", paddingTop: 12 }, focus && f.focus, error && f.error]}>
          {icon ? <Icon name={icon} size={18} color={C.muted} /> : null}
          <TextInput
            {...rest}
            multiline={multiline}
            placeholderTextColor={C.faint}
            onFocus={(e) => {
              setFocus(true);
              rest.onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocus(false);
              rest.onBlur?.(e);
            }}
            style={[f.input, { textAlign: ltr ? (rtl ? "right" : "left") : align, writingDirection: dirLtr ? "ltr" : "rtl" }, multiline && { height: 78, textAlignVertical: "top" }]}
          />
        </View>
      </View>
    );
}

/** Top bar of a pushed screen: round back button and a title. */
export function ScreenHeader({ title, right, onBack }: { title?: string; right?: React.ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  const { row } = useI18n();
  return (
    <View style={[f.header, { paddingTop: insets.top + 8, flexDirection: row }]}>
      <Press haptic onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/")))} style={f.back}>
        <Icon name="arrow-back" size={21} />
      </Press>
      <T v="h3" numberOfLines={1} center style={{ flex: 1 }}>
        {title ?? ""}
      </T>
      <View style={{ width: 44, alignItems: "center" }}>{right}</View>
    </View>
  );
}

const TONE: Record<string, { bg: string; fg: string }> = {
  new: { bg: C.yellow, fg: C.ink },
  pending: { bg: C.yellow, fg: C.ink },
  processing: { bg: C.ink, fg: C.white },
  scheduled: { bg: C.ink, fg: C.white },
  shipped: { bg: C.ink, fg: C.yellow },
  delivered: { bg: "#E3F4E8", fg: "#1E7A44" },
  collected: { bg: "#E3F4E8", fg: "#1E7A44" },
  approved: { bg: "#E3F4E8", fg: "#1E7A44" },
  accepted: { bg: "#E3F4E8", fg: "#1E7A44" },
  given: { bg: C.soft, fg: C.muted },
  cancelled: { bg: C.soft, fg: C.muted },
  rejected: { bg: C.soft, fg: C.muted },
  declined: { bg: C.soft, fg: C.muted },
};

export function StatusChip({ status }: { status: string }) {
  const { w } = useI18n();
  const tone = TONE[status] ?? { bg: C.soft, fg: C.ink };
  return (
    <View style={[f.chip, { backgroundColor: tone.bg }]}>
      <T v="caption" color={tone.fg} style={{ fontFamily: F.bodySemi }}>
        {w(`status.${status}`)}
      </T>
    </View>
  );
}

/** − n + stepper. */
export function Stepper({ value, onChange, min = 1, max = 20, small }: { value: number; onChange: (n: number) => void; min?: number; max?: number; small?: boolean }) {
  const { row } = useI18n();
  const size = small ? 32 : 42;
  return (
    <View style={[f.stepper, { flexDirection: row }]}>
      <Press haptic onPress={() => onChange(Math.max(min, value - 1))} style={[f.stepBtn, { width: size, height: size, opacity: value <= min ? 0.35 : 1 }]}>
        <Icon name="remove" size={small ? 16 : 19} />
      </Press>
      <T v="title" center style={{ minWidth: small ? 26 : 36, fontSize: small ? 14 : 17 }}>
        {value}
      </T>
      <Press haptic onPress={() => onChange(Math.min(max, value + 1))} style={[f.stepBtn, { width: size, height: size, opacity: value >= max ? 0.35 : 1 }]}>
        <Icon name="add" size={small ? 16 : 19} />
      </Press>
    </View>
  );
}

/** White rounded card. */
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[f.card, style]}>{children}</View>;
}

/** Big centred empty / info state. */
export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, paddingHorizontal: PAD, gap: 10 }}>
      <View style={f.emptyIcon}>
        <Icon name={icon} size={34} />
      </View>
      <T v="h2" center style={{ marginTop: 8 }}>
        {title}
      </T>
      {text ? (
        <T center color={C.muted} style={{ maxWidth: 300 }}>
          {text}
        </T>
      ) : null}
      {children ? <View style={{ marginTop: 14, alignSelf: "stretch", alignItems: "center" }}>{children}</View> : null}
    </View>
  );
}

const f = StyleSheet.create({
  box: { height: 52, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, alignItems: "center", paddingHorizontal: 14, gap: 10 },
  focus: { borderColor: C.ink },
  error: { borderColor: C.danger },
  input: { flex: 1, fontFamily: F.body, fontSize: 15, color: C.ink, paddingVertical: 0 },
  header: { paddingHorizontal: PAD - 4, paddingBottom: 10, alignItems: "center", gap: 10, backgroundColor: C.bg },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, alignSelf: "flex-start" },
  stepper: { alignItems: "center", backgroundColor: C.soft, borderRadius: R.pill, padding: 3 },
  stepBtn: { borderRadius: R.pill, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 18, borderWidth: 1, borderColor: C.line },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
});
