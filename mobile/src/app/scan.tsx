// QR scanner: every Cliché piece carries a tag whose QR opens its story page on the website
// (…/{locale}/story/{slug}). Here the same code opens the piece inside the app.
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCatalog } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";
import { EmptyState } from "@/ui/form";
import { Btn, Icon, Press, T } from "@/ui/kit";
import { C, R } from "@/ui/theme";

/** The product slug a scanned code points to, if it is one of ours. */
function slugFrom(data: string): string | null {
  const m = data.match(/\/(?:story|shop|product)\/([a-z0-9-]+)/i) ?? data.match(/^cliche:\/\/product\/([a-z0-9-]+)/i);
  return m ? m[1] : null;
}

export default function Scan() {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { product } = useCatalog();
  const [perm, requestPerm] = useCameraPermissions();
  const [error, setError] = useState("");
  const [torch, setTorch] = useState(false);
  const busy = useRef(false);
  const [line] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(line, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(line, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [line]);

  function onScan(data: string) {
    if (busy.current) return;
    const slug = slugFrom(data);
    if (slug && product(slug)) {
      busy.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace(`/product/${slug}`);
      return;
    }
    setError(t("scan.unknown"));
  }

  const close = (
    <Press haptic onPress={() => router.back()} style={[st.close, { top: insets.top + 10 }]}>
      <Icon name="close" size={22} color={C.white} />
    </Press>
  );

  if (!perm) return <View style={{ flex: 1, backgroundColor: C.ink }} />;

  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 60 }}>
        <EmptyState icon="qr-code-outline" title={t("scan.title")} text={t("scan.permission")}>
          <Btn label={t("scan.allow")} icon="camera" kind="yellow" onPress={requestPerm} />
          <Btn label={t("common.back")} kind="outline" small onPress={() => router.back()} style={{ marginTop: 10 }} />
        </EmptyState>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={(r) => onScan(r.data)}
      />
      {/* Frame */}
      <View style={st.center} pointerEvents="none">
        <View style={st.frame}>
          {[st.tl, st.tr, st.bl, st.br].map((c, i) => (
            <View key={i} style={[st.corner, c]} />
          ))}
          <Animated.View style={[st.laser, { transform: [{ translateY: line.interpolate({ inputRange: [0, 1], outputRange: [10, 240] }) }] }]} />
        </View>
      </View>

      {close}
      <Press haptic onPress={() => setTorch((v) => !v)} style={[st.close, { top: insets.top + 10, left: undefined, right: 16 }, torch && { backgroundColor: C.yellow }]}>
        <Icon name={torch ? "flashlight" : "flashlight-outline"} size={20} color={torch ? C.ink : C.white} />
      </Press>

      <View style={[st.panel, { paddingBottom: insets.bottom + 24 }]}>
        <View style={st.badge}>
          <Icon name="qr-code" size={22} />
        </View>
        <T v="h2" color={C.white} center>
          {t("scan.title")}
        </T>
        <T color="rgba(255,255,255,0.7)" center>
          {error || t("scan.hint")}
        </T>
      </View>
    </View>
  );
}

const SIZE = 260;
const st = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingBottom: 120 },
  frame: { width: SIZE, height: SIZE },
  corner: { position: "absolute", width: 46, height: 46, borderColor: C.yellow },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 22 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 22 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 22 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 22 },
  laser: { position: "absolute", left: 16, right: 16, height: 3, borderRadius: 2, backgroundColor: C.yellow, opacity: 0.9 },
  close: { position: "absolute", left: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(10,10,10,0.92)", borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingTop: 22, paddingHorizontal: 24, gap: 8, alignItems: "center" },
  badge: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center", marginBottom: 4 },
});
