// Recycling hub: how it works, a live map of drop-off points (OpenStreetMap, no API key),
// "nearest to me" from the phone's location, and the way into a home pickup.
import * as Location from "expo-location";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { MAX_PIECES_PER_PICKUP, pickupPoints, pointsWorth } from "@shared/loyalty";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { km, useRecyclePoints } from "@/lib/recycle";
import { HRow } from "@/ui/HRow";
import { Card, ScreenHeader } from "@/ui/form";
import { Btn, Icon, type IconName, Press, T, useToast } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const STEP_ICONS: IconName[] = ["shirt-outline", "location-outline", "sparkles-outline", "pricetag-outline"];

const mapUrl = (lat: number, lng: number, d = 0.01) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d * 1.6},${lat - d},${lng + d * 1.6},${lat + d}&layer=mapnik&marker=${lat},${lng}`;

export default function Recycle() {
  const { t, w, locale, row } = useI18n();
  const toast = useToast();
  const { points, failed, retry } = useRecyclePoints();
  const [sel, setSel] = useState<string | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const list = useMemo(() => {
    if (!points) return [];
    return me ? [...points].sort((a, b) => km(me, a) - km(me, b)) : points;
  }, [points, me]);
  const cur = list.find((p) => p.id === sel) ?? list[0];

  async function nearest() {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") throw new Error("denied");
      // A fresh fix first (the last known one can be stale); fall back to it if the fix takes too long.
      const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const timeout = new Promise<null>((r) => setTimeout(() => r(null), 8000));
      const pos = (await Promise.race([fresh, timeout])) ?? (await Location.getLastKnownPositionAsync());
      if (!pos) throw new Error("no fix");
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setMe(here);
      const best = points ? [...points].sort((a, b) => km(here, a) - km(here, b))[0] : undefined;
      if (best) setSel(best.id);
    } catch {
      toast(t("eco.noLocation"), "alert-circle");
    } finally {
      setLocating(false);
    }
  }

  const steps = [1, 2, 3, 4].map((n) => w(`recycle.how${n}`));
  const accept = [1, 2, 3, 4].map((n) => w(`recycle.accept${n}`));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("recycle.mapTitle")} />
      <ScrollView contentContainerStyle={{ paddingBottom: 50, gap: 22 }}>
        {/* Hero */}
        <View style={[st.hero, { marginHorizontal: PAD }]}>
          <View style={st.heroBlob} />
          <T v="label" color={C.yellow}>
            {w("recycle.eyebrow")}
          </T>
          <T v="h1" color={C.white}>
            {w("recycle.title")}
          </T>
          <T color="rgba(255,255,255,0.72)">{w("recycle.subtitle")}</T>
          <View style={[st.math, { flexDirection: row }]}>
            {[
              [String(MAX_PIECES_PER_PICKUP), w("recycle.mathItem")],
              [String(pickupPoints(MAX_PIECES_PER_PICKUP)), w("recycle.mathPoints")],
              [formatPrice(pointsWorth(pickupPoints(MAX_PIECES_PER_PICKUP)), locale), w("recycle.mathOff")],
            ].map(([v, l]) => (
              <View key={l} style={{ flex: 1, alignItems: "center", paddingVertical: 12 }}>
                <T v="h2" color={C.yellow} center>
                  {v}
                </T>
                <T v="caption" color="rgba(255,255,255,0.6)" center>
                  {l}
                </T>
              </View>
            ))}
          </View>
        </View>

        {/* Steps */}
        <HRow gap={10}>
          {steps.map((item, index) => (
            <View key={index} style={[st.step, index === 3 && { backgroundColor: C.yellow, borderColor: C.yellow }]}>
              <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center" }}>
                <T style={{ fontFamily: F.display, fontSize: 30, lineHeight: 38 }}>0{index + 1}</T>
                <View style={[st.stepIcon, index === 3 && { backgroundColor: C.ink }]}>
                  <Icon name={STEP_ICONS[index]} size={17} color={index === 3 ? C.yellow : C.ink} />
                </View>
              </View>
              <T v="small" style={{ fontFamily: F.bodyMed }}>
                {item}
              </T>
            </View>
          ))}
        </HRow>

        {/* Map */}
        <View style={{ paddingHorizontal: PAD, gap: 12 }}>
          <View style={{ flexDirection: row, alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T v="label" color={C.muted}>
                {w("recycle.mapEyebrow", { count: points?.length ?? 0 })}
              </T>
              <T v="h2">{w("recycle.mapTitle")}</T>
            </View>
            <Btn small kind={me ? "ink" : "outline"} icon="locate" label={locating ? t("eco.locating") : t("eco.nearest")} loading={locating} onPress={nearest} />
          </View>
          <T v="small" color={C.muted}>
            {w("recycle.mapText")}
          </T>

          {failed ? (
            <Card style={{ alignItems: "center", gap: 10 }}>
              <T color={C.muted}>{t("common.loadError")}</T>
              <Btn small label={t("common.retry")} onPress={retry} />
            </Card>
          ) : cur ? (
            <>
              <View style={st.map}>
                <WebView key={cur.id} source={{ uri: mapUrl(cur.lat, cur.lng) }} style={{ flex: 1 }} scrollEnabled={false} />
                <View style={[st.mapCard, { flexDirection: row }]}>
                  <View style={st.pin}>
                    <Icon name="sync" size={18} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="title" numberOfLines={1}>
                      {tx(cur.name, locale)}
                    </T>
                    <T v="caption" color={C.muted}>
                      {w("recycle.hours")}: {cur.hours}
                    </T>
                  </View>
                  <Press haptic onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${cur.lat},${cur.lng}`)} style={st.dir}>
                    <Icon name="navigate" size={15} color={C.yellow} />
                    <T v="caption" color={C.white} style={{ fontFamily: F.bodySemi }}>
                      {w("recycle.directions")}
                    </T>
                  </Press>
                </View>
              </View>

              <View style={{ gap: 8 }}>
                {list.map((p) => {
                  const on = p.id === cur.id;
                  return (
                    <Press key={p.id} haptic onPress={() => setSel(p.id)} style={[st.point, { flexDirection: row }, on && st.pointOn]}>
                      <View style={[st.pointIcon, on && { backgroundColor: C.yellow }]}>
                        <Icon name="location" size={17} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T v="title" color={on ? C.white : C.ink} numberOfLines={1}>
                          {tx(p.name, locale)}
                        </T>
                        <T v="caption" color={on ? "rgba(255,255,255,0.6)" : C.muted} numberOfLines={1}>
                          {p.city} · {p.address}
                        </T>
                      </View>
                      {me ? (
                        <T v="label" color={on ? C.yellow : C.ink}>
                          {t("eco.km", { n: km(me, p) < 10 ? km(me, p).toFixed(1) : Math.round(km(me, p)) })}
                        </T>
                      ) : null}
                    </Press>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={[st.map, { alignItems: "center", justifyContent: "center" }]}>
              <T color={C.muted}>{w("common.loading")}</T>
            </View>
          )}
        </View>

        {/* Pickup CTA */}
        <View style={[st.pickup, { marginHorizontal: PAD }]}>
          <View style={{ flexDirection: row, alignItems: "center", gap: 12 }}>
            <View style={st.pickupIcon}>
              <Icon name="home" size={22} color={C.yellow} />
            </View>
            <T v="h2" style={{ flex: 1 }}>
              {w("recycle.requestTitle")}
            </T>
          </View>
          <T>{t("eco.pickupText")}</T>
          <Btn label={w("recycle.submit")} icon="arrow-forward" onPress={() => router.push("/pickup")} />
        </View>

        {/* What we take */}
        <Card style={{ marginHorizontal: PAD, gap: 10 }}>
          <T v="label" color={C.muted}>
            {w("recycle.acceptEyebrow")}
          </T>
          <T v="h3">{w("recycle.acceptTitle")}</T>
          {accept.map((a) => (
            <View key={a} style={{ flexDirection: row, gap: 10, alignItems: "flex-start" }}>
              <View style={st.tick}>
                <Icon name="checkmark" size={13} />
              </View>
              <T v="small" style={{ flex: 1 }}>
                {a}
              </T>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.ink, borderRadius: R.xl, padding: 22, gap: 8, overflow: "hidden" },
  heroBlob: { position: "absolute", width: 220, height: 220, borderRadius: 110, backgroundColor: C.yellow, opacity: 0.16, top: -80, right: -70 },
  math: { marginTop: 12, borderRadius: R.lg, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  step: { width: 210, minHeight: 150, backgroundColor: C.card, borderRadius: R.lg, padding: 16, gap: 14, borderWidth: 1, borderColor: C.line, justifyContent: "space-between" },
  stepIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  map: { height: 280, borderRadius: R.xl, overflow: "hidden", backgroundColor: C.soft, borderWidth: 1, borderColor: C.line },
  mapCard: { position: "absolute", left: 10, right: 10, bottom: 10, backgroundColor: C.card, borderRadius: R.lg, padding: 10, gap: 10, alignItems: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12 },
  pin: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  dir: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.ink, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 8 },
  point: { alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.lg, padding: 12, borderWidth: 1, borderColor: C.line },
  pointOn: { backgroundColor: C.ink, borderColor: C.ink },
  pointIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  pickup: { backgroundColor: C.yellow, borderRadius: R.xl, padding: 20, gap: 12 },
  pickupIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  tick: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center", marginTop: 2 },
});
