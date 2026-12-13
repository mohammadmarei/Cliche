import { Image } from "expo-image";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useNotify } from "@/lib/notify";
import { Icon, Press, T } from "./kit";
import { C } from "./theme";

/** Logo bar for the home tab, with the language and QR-scan buttons. */
export function TopBar() {
  const { row, locale } = useI18n();
  const { unread } = useNotify();
  return (
    <View style={[st.bar, { flexDirection: row }]}>
      <Image source={require("../../assets/logo.png")} style={{ width: 104, height: 40 }} contentFit="contain" />
      <View style={{ flexDirection: row, gap: 8 }}>
        <Press haptic onPress={() => router.push("/language")} style={[st.lang, { flexDirection: row }]}>
          <Icon name="globe-outline" size={17} />
          <T v="label" style={{ fontSize: 13 }}>
            {locale.toUpperCase()}
          </T>
        </Press>
        <Press haptic onPress={() => router.push("/notifications")} style={st.bell} accessibilityLabel="notifications">
          <Icon name={unread ? "notifications" : "notifications-outline"} size={19} />
          {unread ? (
            <View style={st.badge}>
              <T v="caption" style={{ fontSize: 10, lineHeight: 13 }}>
                {unread > 9 ? "9+" : unread}
              </T>
            </View>
          ) : null}
        </Press>
        <Press haptic onPress={() => router.push("/scan")} style={st.scan} accessibilityLabel="QR">
          <Icon name="scan" size={19} color={C.yellow} />
        </Press>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 8 },
  scan: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  bell: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, backgroundColor: C.yellow, borderWidth: 1.5, borderColor: C.ink, alignItems: "center", justifyContent: "center" },
  lang: { alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
});
