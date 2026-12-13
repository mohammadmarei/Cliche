// Try-on camera, like a selfie filter: real store pieces (cut out of their product photos) follow
// the person on camera. Body tracking is Google's MediaPipe pose model, run in a WebView page
// (src/tryon/page.ts) so it works in Expo Go. The page sends back the photo; it is saved or shared here.
import { useCameraPermissions } from "expo-camera";
import { File, Paths } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as MediaLibrary from "expo-media-library/legacy";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { type ComponentRef, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { useCatalog } from "@/lib/catalog";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { tryOnHtml } from "@/tryon/page";
import { TRY_PIECES } from "@/tryon/pieces";
import { EmptyState } from "@/ui/form";
import { HRow } from "@/ui/HRow";
import { Btn, Icon, type IconName, Press, T, useToast } from "@/ui/kit";
import { C, R } from "@/ui/theme";

type Status = "loading" | "ready" | "tracking" | "error";

let shotSeq = 0;

export default function TryOn() {
  const insets = useSafeAreaInsets();
  const { t, row, rtl, locale } = useI18n();
  const toast = useToast();
  const { product } = useCatalog();
  const params = useLocalSearchParams<{ id?: string }>();
  const [perm, requestPerm] = useCameraPermissions();

  const [pieceId, setPieceId] = useState(() => (TRY_PIECES.some((p) => p.id === params.id) ? params.id! : TRY_PIECES[0].id));
  const [status, setStatus] = useState<Status>("loading");
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const web = useRef<ComponentRef<typeof WebView>>(null);

  // Built once: later piece changes go through tryon.piece() so the camera and model keep running.
  const [first] = useState(pieceId);
  const html = useMemo(() => tryOnHtml(TRY_PIECES, first), [first]);

  const piece = TRY_PIECES.find((p) => p.id === pieceId)!;
  const prod = product(pieceId);

  function run(js: string) {
    web.current?.injectJavaScript(`try{${js}}catch(e){};true;`);
  }

  function choose(id: string) {
    setPieceId(id);
    run(`tryon.piece(${JSON.stringify(id)})`);
  }

  function keep(dataUrl: string) {
    try {
      const f = new File(Paths.cache, `cliche-tryon-${++shotSeq}-${dataUrl.length}.jpg`);
      f.write(dataUrl.slice(dataUrl.indexOf(",") + 1), { encoding: "base64" });
      setShot(f.uri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      toast(t("tryon.fail"), "alert-circle-outline");
    }
  }

  function onMessage(e: WebViewMessageEvent) {
    let m: { type: string; on?: boolean; data?: string; message?: string };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === "ready") setStatus((s) => (s === "tracking" ? s : "ready"));
    else if (m.type === "track") setStatus(m.on ? "tracking" : "ready");
    else if (m.type === "error") setStatus("error");
    else if (m.type === "photo" && m.data) keep(m.data);
  }

  async function save() {
    if (!shot) return;
    setBusy(true);
    try {
      const p = await MediaLibrary.requestPermissionsAsync(true);
      if (!p.granted) throw new Error("denied");
      await MediaLibrary.saveToLibraryAsync(shot);
      toast(t("tryon.saved"), "checkmark-circle");
    } catch {
      toast(t("tryon.saveFail"), "alert-circle-outline");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!shot) return;
    try {
      await Sharing.shareAsync(shot, { mimeType: "image/jpeg", dialogTitle: t("tryon.title") });
    } catch {
      toast(t("tryon.fail"), "alert-circle-outline");
    }
  }

  if (!perm) return <View style={{ flex: 1, backgroundColor: C.ink }} />;

  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 60 }}>
        <EmptyState icon="camera-outline" title={t("tryon.title")} text={t("tryon.permission")}>
          <Btn label={t("scan.allow")} icon="camera" kind="yellow" onPress={requestPerm} />
          <Btn label={t("common.back")} kind="outline" small onPress={() => router.back()} style={{ marginTop: 10 }} />
        </EmptyState>
      </View>
    );
  }

  const tip =
    status === "loading" ? t("tryon.loading") : status === "error" ? t("tryon.error") : status === "ready" ? t(piece.kind === "cap" ? "tryon.findFace" : "tryon.findBody") : "";

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <WebView
        ref={web}
        source={{ html, baseUrl: "https://cliche.ps/" }}
        originWhitelist={["*"]}
        onMessage={onMessage}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        style={{ flex: 1, backgroundColor: "#000" }}
        scrollEnabled={false}
        overScrollMode="never"
      />

      {shot ? <Image source={{ uri: shot }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}

      {/* Top bar */}
      <View style={[st.top, { top: insets.top + 10, flexDirection: row }]}>
        <Round icon="close" onPress={() => (shot ? setShot(null) : router.back())} />
        <View style={st.title}>
          <Icon name="sparkles" size={14} />
          <T v="label">{t("tryon.title")}</T>
        </View>
        {shot ? <View style={{ width: 46 }} /> : <Round icon="camera-reverse-outline" onPress={() => run("tryon.flip()")} />}
      </View>

      {tip && !shot ? (
        <View pointerEvents="none" style={[st.tip, { top: insets.top + 70, flexDirection: row }]}>
          {status === "loading" ? (
            <ActivityIndicator size="small" color={C.yellow} />
          ) : (
            <Icon name={status === "error" ? "cloud-offline-outline" : "body-outline"} size={16} color={C.yellow} />
          )}
          <T v="caption" color={C.white} style={{ flexShrink: 1 }}>
            {tip}
          </T>
        </View>
      ) : null}

      {shot ? (
        <View style={[st.panel, { paddingBottom: insets.bottom + 18 }]}>
          <View style={{ flexDirection: row, gap: 10, paddingHorizontal: 18 }}>
            <Btn label={t("tryon.save")} icon="download-outline" kind="yellow" onPress={save} loading={busy} style={{ flex: 1 }} />
            <Btn label={t("tryon.share")} icon="share-social-outline" kind="light" onPress={share} style={{ flex: 1 }} />
          </View>
          <Press haptic onPress={() => setShot(null)} style={[st.again, { flexDirection: row }]}>
            <Icon name="refresh" size={16} color={C.white} />
            <T v="label" color={C.white}>
              {t("tryon.retake")}
            </T>
          </Press>
        </View>
      ) : (
        <View style={[st.panel, { paddingBottom: insets.bottom + 14 }]}>
          {/* The piece on now, with a way to its page */}
          {prod ? (
            <Press onPress={() => router.push(`/product/${prod.id}`)} style={[st.now, { flexDirection: row }]}>
              <View style={{ flex: 1 }}>
                <T v="title" color={C.white} numberOfLines={1}>
                  {tx(prod.name, locale)}
                </T>
                <T v="caption" color={C.yellow}>
                  {formatPrice(prod.price, locale)}
                </T>
              </View>
              <View style={[st.view, { flexDirection: row }]}>
                <T v="caption">{t("tryon.view")}</T>
                <Icon name={rtl ? "chevron-back" : "chevron-forward"} size={14} />
              </View>
            </Press>
          ) : null}

          <HRow gap={10}>
            {TRY_PIECES.map((p) => (
              <Press key={p.id} haptic onPress={() => choose(p.id)} style={[st.piece, pieceId === p.id && st.pieceOn]}>
                <Image source={{ uri: p.src }} style={{ width: 56, height: 56 }} contentFit="contain" />
              </Press>
            ))}
          </HRow>

          <View style={{ alignItems: "center" }}>
            <Press haptic onPress={() => run("tryon.snap()")} disabled={status === "loading"} style={[st.shutter, status === "loading" && { opacity: 0.4 }]}>
              <View style={st.shutterIn} />
            </Press>
          </View>
        </View>
      )}
    </View>
  );
}

function Round({ icon, onPress }: { icon: IconName; onPress: () => void }) {
  return (
    <Press haptic onPress={onPress} style={st.round}>
      <Icon name={icon} size={20} color={C.white} />
    </Press>
  );
}

const st = StyleSheet.create({
  top: { position: "absolute", left: 16, right: 16, alignItems: "center", justifyContent: "space-between" },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  title: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.yellow, paddingHorizontal: 14, height: 34, borderRadius: R.pill },
  tip: { position: "absolute", alignSelf: "center", maxWidth: "88%", alignItems: "center", gap: 8, backgroundColor: "rgba(0,0,0,0.62)", paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.pill },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(10,10,10,0.8)", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 14, gap: 14 },
  now: { marginHorizontal: 18, alignItems: "center", gap: 10 },
  view: { alignItems: "center", gap: 2, backgroundColor: C.yellow, paddingHorizontal: 10, height: 28, borderRadius: R.pill },
  piece: { width: 70, height: 70, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "transparent" },
  pieceOn: { borderColor: C.yellow },
  shutter: { width: 74, height: 74, borderRadius: 37, borderWidth: 4, borderColor: C.white, alignItems: "center", justifyContent: "center" },
  shutterIn: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.white },
  again: { alignSelf: "center", alignItems: "center", gap: 8, paddingVertical: 6 },
});
