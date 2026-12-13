// Small UI kit: direction-aware text, buttons, chips, icons and a toast.
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "@/lib/i18n";
import { C, F, R } from "./theme";

type Variant = "display" | "h1" | "h2" | "h3" | "title" | "body" | "small" | "label" | "caption";
const V: Record<Variant, TextStyle> = {
  display: { fontFamily: F.display, fontSize: 38, lineHeight: 50 },
  h1: { fontFamily: F.display, fontSize: 30, lineHeight: 42 },
  h2: { fontFamily: F.heading, fontSize: 22, lineHeight: 32 },
  h3: { fontFamily: F.heading, fontSize: 18, lineHeight: 27 },
  title: { fontFamily: F.bodySemi, fontSize: 15, lineHeight: 22 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 25 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 20 },
  label: { fontFamily: F.bodySemi, fontSize: 12, lineHeight: 17, letterSpacing: 0.3 },
  caption: { fontFamily: F.bodyMed, fontSize: 11, lineHeight: 16 },
};

export function T({ v = "body", color = C.ink, center, style, ...rest }: TextProps & { v?: Variant; color?: string; center?: boolean }) {
  const { align, rtl } = useI18n();
  return (
    <Text
      {...rest}
      style={[V[v], { color, textAlign: center ? "center" : align, writingDirection: rtl ? "rtl" : "ltr" }, style]}
    />
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** Scales down a little while pressed. The style sits on the pressable itself, so flex and absolute layout work. */
export function Press({ style, children, haptic, onPress, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean }) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return (
    <APressable
      {...rest}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      onPressIn={() => to(0.96)}
      onPressOut={() => to(1)}
      style={[style, { transform: [{ scale: s }] }]}
    >
      {children as React.ReactNode}
    </APressable>
  );
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];
const FLIP = new Set<string>(["chevron-forward", "chevron-back", "arrow-forward", "arrow-back"]);
/** Ionicons; directional icons flip in Arabic. */
export function Icon({ name, size = 22, color = C.ink, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const { rtl } = useI18n();
  return <Ionicons name={name} size={size} color={color} style={[rtl && FLIP.has(name) ? { transform: [{ scaleX: -1 }] } : null, style]} />;
}
export type { IconName };

export function Btn({
  label,
  onPress,
  kind = "ink",
  icon,
  loading,
  disabled,
  style,
  small,
}: {
  label: string;
  onPress?: () => void;
  kind?: "ink" | "yellow" | "outline" | "light";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const { row } = useI18n();
  const bg = { ink: C.ink, yellow: C.yellow, outline: "transparent", light: C.white }[kind];
  const fg = kind === "ink" ? C.white : C.ink;
  return (
    <Press
      haptic
      onPress={disabled || loading ? undefined : onPress}
      style={[
        s.btn,
        { backgroundColor: bg, flexDirection: row, opacity: disabled ? 0.45 : 1, height: small ? 42 : 54, paddingHorizontal: small ? 16 : 22 },
        kind === "outline" && { borderWidth: 1.5, borderColor: C.ink },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 17 : 19} color={kind === "yellow" ? C.ink : fg} /> : null}
          <T v="title" color={fg} style={{ fontSize: small ? 14 : 16 }}>
            {label}
          </T>
        </>
      )}
    </Press>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const { row } = useI18n();
  return (
    <Press haptic onPress={onPress} style={[s.chip, { flexDirection: row }, active ? s.chipOn : null]}>
      {icon ? <Icon name={icon} size={15} color={active ? C.white : C.ink} /> : null}
      <T v="label" color={active ? C.white : C.ink} style={{ fontSize: 13 }}>
        {label}
      </T>
    </Press>
  );
}

export function SectionHead({ title, action, onAction, eyebrow }: { title: string; action?: string; onAction?: () => void; eyebrow?: string }) {
  const { row } = useI18n();
  return (
    <View style={[s.head, { flexDirection: row }]}>
      <View style={{ flex: 1 }}>
        {eyebrow ? (
          <T v="label" color={C.muted}>
            {eyebrow}
          </T>
        ) : null}
        <T v="h2">{title}</T>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} style={{ flexDirection: row, alignItems: "center", gap: 2 }}>
          <T v="label" style={{ fontSize: 13 }}>
            {action}
          </T>
          <Icon name="chevron-forward" size={15} />
        </Pressable>
      ) : null}
    </View>
  );
}

// ---- toast ----
const ToastCtx = createContext<(msg: string, icon?: IconName) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; icon?: IconName } | null>(null);
  const [a] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const show = useCallback(
    (text: string, icon?: IconName) => {
      setMsg({ text, icon });
      if (timer.current) clearTimeout(timer.current);
      Animated.spring(a, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 8 }).start();
      timer.current = setTimeout(() => Animated.timing(a, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 2000);
    },
    [a],
  );
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <Animated.View
          pointerEvents="none"
          style={[
            s.toast,
            { top: insets.top + 10, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] },
          ]}
        >
          <View style={s.toastDot}>
            <Ionicons name={msg.icon ?? "checkmark"} size={15} color={C.ink} />
          </View>
          <Text style={{ fontFamily: F.bodySemi, color: C.white, fontSize: 14 }}>{msg.text}</Text>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const s = StyleSheet.create({
  btn: { borderRadius: R.pill, alignItems: "center", justifyContent: "center", gap: 10 },
  chip: { height: 38, paddingHorizontal: 16, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: "center", gap: 6 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  head: { alignItems: "flex-end", justifyContent: "space-between", marginBottom: 14, gap: 12 },
  toast: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.ink,
    paddingVertical: 11,
    paddingLeft: 12,
    paddingRight: 18,
    borderRadius: R.pill,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  toastDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
});
