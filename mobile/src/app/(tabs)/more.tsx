// More: studio and games, sustainability shortcuts, language, about the brand, links.
import Constants from "expo-constants";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { API_URL } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { useNotify } from "@/lib/notify";
import { Icon, type IconName, Press, T } from "@/ui/kit";
import { LanguageList } from "@/ui/LanguageList";
import { C, PAD, R } from "@/ui/theme";

export default function More() {
  const { t, w, row, rtl } = useI18n();
  const { isAdmin } = useAuth();
  const { unread } = useNotify();
  const mine: [IconName, string, string, "/notifications" | "/admin"][] = [
    ["notifications-outline", t("notif.title"), t("notif.emptyText"), "/notifications"],
    ...(isAdmin ? [["speedometer-outline", w("admin.title"), t("admin.openText"), "/admin"] as [IconName, string, string, "/admin"]] : []),
  ];
  const create: [IconName, string, string, "/design" | "/play" | "/tryon"][] = [
    ["color-palette-outline", w("studio.title"), t("home.studioText"), "/design"],
    ["camera-outline", t("tryon.title"), t("tryon.text"), "/tryon"],
    ["game-controller-outline", w("game.title"), t("home.playText"), "/play"],
  ];
  const eco: [IconName, string, string, "/recycle" | "/pickup" | "/secondhand" | "/scan" | "/track"][] = [
    ["location-outline", w("recycle.mapTitle"), w("recycle.mapText"), "/recycle"],
    ["home-outline", w("recycle.requestTitle"), t("eco.pickupText"), "/pickup"],
    ["heart-outline", w("secondhand.title"), t("eco.secondText"), "/secondhand"],
    ["qr-code-outline", t("scan.title"), t("eco.scanText"), "/scan"],
    ["navigate-outline", t("more.track"), w("track.subtitle"), "/track"],
  ];
  const links: [IconName, string, string][] = [
    ["globe-outline", t("more.website"), API_URL],
    ["logo-instagram", t("more.instagram"), "https://www.instagram.com/cliche_ps/"],
  ];
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 10, paddingBottom: 130, gap: 26 }} showsVerticalScrollIndicator={false}>
        <T v="h1">{t("tabs.more")}</T>

        <View style={st.box}>
          {mine.map(([ic, label, sub, href], i) => (
            <Press key={href} onPress={() => router.push(href)} style={[st.eco, { flexDirection: row }, i > 0 && st.sep]}>
              <View style={[st.ecoIcon, { backgroundColor: href === "/admin" ? C.ink : C.yellow }]}>
                <Icon name={ic} size={19} color={href === "/admin" ? C.yellow : C.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="title">{label}</T>
                <T v="caption" color={C.muted} numberOfLines={1}>
                  {sub}
                </T>
              </View>
              {href === "/notifications" && unread ? (
                <View style={st.unread}>
                  <T v="caption" style={{ fontSize: 11 }}>
                    {unread > 9 ? "9+" : unread}
                  </T>
                </View>
              ) : null}
              <Icon name="chevron-forward" size={17} color={C.faint} />
            </Press>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <T v="title" color={C.muted}>
            {t("more.create")}
          </T>
          <View style={st.box}>
            {create.map(([ic, label, sub, href], i) => (
              <Press key={href} onPress={() => router.push(href)} style={[st.eco, { flexDirection: row }, i > 0 && st.sep]}>
                <View style={[st.ecoIcon, { backgroundColor: C.ink }]}>
                  <Icon name={ic} size={19} color={C.yellow} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="title">{label}</T>
                  <T v="caption" color={C.muted} numberOfLines={1}>
                    {sub}
                  </T>
                </View>
                <Icon name="chevron-forward" size={17} color={C.faint} />
              </Press>
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T v="title" color={C.muted}>
            {t("more.sustain")}
          </T>
          <View style={st.box}>
            {eco.map(([ic, label, sub, href], i) => (
              <Press key={href} onPress={() => router.push(href)} style={[st.eco, { flexDirection: row }, i > 0 && st.sep]}>
                <View style={st.ecoIcon}>
                  <Icon name={ic} size={19} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="title">{label}</T>
                  <T v="caption" color={C.muted} numberOfLines={1}>
                    {sub}
                  </T>
                </View>
                <Icon name="chevron-forward" size={17} color={C.faint} />
              </Press>
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T v="title" color={C.muted}>
            {t("more.language")}
          </T>
          <LanguageList />
        </View>

        <View style={st.about}>
          <Image source={require("../../../assets/logo.png")} style={{ width: 120, height: 46, alignSelf: rtl ? "flex-end" : "flex-start" }} contentFit="contain" />
          <T v="h3" color={C.white} style={{ marginTop: 14 }}>
            {t("more.about")}
          </T>
          <T v="small" color="#BDBBB4" style={{ marginTop: 6 }}>
            {t("more.aboutText")}
          </T>
        </View>

        <View style={{ gap: 10 }}>
          <T v="title" color={C.muted}>
            {t("more.links")}
          </T>
          <View style={st.box}>
            {links.map(([ic, label, url], i) => (
              <Press key={url} onPress={() => Linking.openURL(url)} style={[st.item, { flexDirection: row }, i > 0 && st.sep]}>
                <Icon name={ic} size={20} />
                <T v="title" style={{ flex: 1 }}>
                  {label}
                </T>
                <Icon name="chevron-forward" size={17} color={C.faint} />
              </Press>
            ))}
          </View>
        </View>

        <T v="caption" color={C.faint} center>
          {t("more.version")} {Constants.expoConfig?.version ?? "1.0.0"}
        </T>
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  unread: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  about: { backgroundColor: C.ink, borderRadius: R.xl, padding: 22 },
  box: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  item: { alignItems: "center", gap: 14, paddingHorizontal: 16, height: 56 },
  eco: { alignItems: "center", gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  ecoIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  sep: { borderTopWidth: 1, borderTopColor: C.soft },
});
