// Inbox: order, pickup and giveaway updates (and, for the admin, new work), newest first.
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { fmtDate } from "@/lib/community";
import { useI18n } from "@/lib/i18n";
import { type Note, useNotify } from "@/lib/notify";
import { Card, EmptyState, ScreenHeader } from "@/ui/form";
import { Btn, Icon, type IconName, Press, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const ICON: Record<Note["kind"], IconName> = { order: "bag-handle-outline", pickup: "refresh", listing: "heart-outline", request: "chatbubble-ellipses-outline", admin: "flash-outline" };

// Hermes has no Intl.RelativeTimeFormat, so relative times are spelled out here.
const AR_UNITS = { m: ["دقيقة", "دقيقتين", "دقائق", "دقيقة"], h: ["ساعة", "ساعتين", "ساعات", "ساعة"], d: ["يوم", "يومين", "أيام", "يومًا"] };
const UNITS: Record<string, [string, string, string, string]> = {
  en: ["just now", "{n} min ago", "{n} h ago", "{n} d ago"],
  es: ["ahora", "hace {n} min", "hace {n} h", "hace {n} d"],
  fr: ["à l'instant", "il y a {n} min", "il y a {n} h", "il y a {n} j"],
  ru: ["только что", "{n} мин назад", "{n} ч назад", "{n} дн назад"],
  zh: ["刚刚", "{n} 分钟前", "{n} 小时前", "{n} 天前"],
};
function arAgo(n: number, unit: "m" | "h" | "d") {
  const [one, two, few, many] = AR_UNITS[unit];
  if (n === 1) return `منذ ${one}`;
  if (n === 2) return `منذ ${two}`;
  return `منذ ${n} ${n <= 10 ? few : many}`;
}
function ago(at: number, locale: string, nowMs: number) {
  const m = Math.max(0, Math.round((nowMs - at) / 60000));
  if (m >= 60 * 24 * 7) return fmtDate(at, locale);
  const [n, unit] = m < 60 ? [m, "m" as const] : m < 1440 ? [Math.round(m / 60), "h" as const] : [Math.round(m / 1440), "d" as const];
  if (locale === "ar") return m < 1 ? "الآن" : arAgo(n, unit);
  const u = UNITS[locale] ?? UNITS.en;
  return m < 1 ? u[0] : u[unit === "m" ? 1 : unit === "h" ? 2 : 3].replace("{n}", String(n));
}
const clock = () => Date.now();

export default function Notifications() {
  const insets = useSafeAreaInsets();
  const { t, w, row, locale } = useI18n();
  const { user } = useAuth();
  const { notes, unread, device, enableDevice, markAllRead, open } = useNotify();
  const nowMs = clock();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title={t("notif.title")}
        right={
          unread ? (
            <Press haptic onPress={markAllRead} style={st.round} accessibilityLabel={t("notif.readAll")}>
              <Icon name="checkmark-done" size={20} />
            </Press>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: insets.bottom + 30, gap: 12 }}>
        {!user ? (
          <EmptyState icon="notifications-outline" title={t("notif.title")} text={t("notif.signIn")}>
            <Btn label={w("admin.signIn")} kind="yellow" onPress={() => router.push("/account")} />
          </EmptyState>
        ) : (
          <>
            <Press haptic onPress={device ? undefined : enableDevice} style={[st.device, { flexDirection: row }]}>
              <View style={[st.icon, { backgroundColor: device ? C.yellow : C.soft }]}>
                <Icon name={device ? "notifications" : "notifications-off-outline"} size={19} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="title">{t("notif.device")}</T>
                <T v="small" color={C.muted}>
                  {device ? t("notif.deviceOn") : t("notif.deviceOff")}
                </T>
              </View>
            </Press>

            {notes.length === 0 ? (
              <EmptyState icon="notifications-outline" title={t("notif.empty")} text={t("notif.emptyText")} />
            ) : (
              <Card style={{ padding: 0 }}>
                {notes.map((n, i) => (
                  <Press key={n.id} onPress={() => open(n)} style={[st.row, { flexDirection: row }, i > 0 && st.sep]}>
                    <View style={[st.icon, { backgroundColor: n.kind === "admin" ? C.ink : C.soft }]}>
                      <Icon name={ICON[n.kind]} size={18} color={n.kind === "admin" ? C.yellow : C.ink} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="title" style={!n.read ? { fontFamily: F.bodyBold } : undefined}>
                        {n.title}
                      </T>
                      <T v="small" color={C.muted}>
                        {n.body}
                      </T>
                      <T v="caption" color={C.faint}>
                        {ago(n.at, locale, nowMs)}
                      </T>
                    </View>
                    {!n.read ? <View style={st.dot} /> : null}
                  </Press>
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  device: { alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.line },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  row: { padding: 14, gap: 12, alignItems: "flex-start" },
  sep: { borderTopWidth: 1, borderTopColor: C.line },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.yellow, borderWidth: 1, borderColor: C.ink, marginTop: 6 },
});
