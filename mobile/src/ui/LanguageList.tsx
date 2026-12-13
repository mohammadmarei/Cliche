import { StyleSheet, View } from "react-native";
import { LOCALE_NAMES, LOCALES, useI18n } from "@/lib/i18n";
import { Icon, Press, T } from "./kit";
import { C, R } from "./theme";

export function LanguageList({ onPicked }: { onPicked?: () => void }) {
  const { locale, setLocale, row, rtl } = useI18n();
  return (
    <View style={st.box}>
      {LOCALES.map((l, i) => {
        const on = l === locale;
        return (
          <Press
            key={l}
            haptic
            onPress={() => {
              setLocale(l);
              onPicked?.();
            }}
            style={[st.item, { flexDirection: row }, i > 0 && st.sep]}
          >
            <View style={[st.code, on && st.codeOn]}>
              <T v="caption" color={on ? C.ink : C.muted} center>
                {l.toUpperCase()}
              </T>
            </View>
            <T v="title" style={{ flex: 1, textAlign: rtl ? "right" : "left", writingDirection: l === "ar" ? "rtl" : "ltr" }}>
              {LOCALE_NAMES[l]}
            </T>
            {on ? <Icon name="checkmark-circle" size={22} /> : <View style={{ width: 22 }} />}
          </Press>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  item: { alignItems: "center", gap: 14, paddingHorizontal: 16, height: 58 },
  sep: { borderTopWidth: 1, borderTopColor: C.soft },
  code: { width: 36, height: 28, borderRadius: 8, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  codeOn: { backgroundColor: C.yellow },
});
