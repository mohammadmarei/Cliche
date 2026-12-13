// Give a piece away: photo (camera or gallery, shrunk to a small JPEG that fits in the document),
// title, condition, size and city. Saved as "pending" until the team approves it.
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { addDoc, collection } from "firebase/firestore";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { CONDITIONS } from "@/lib/community";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { HRow } from "@/ui/HRow";
import { EmptyState, Field, ScreenHeader, StatusChip } from "@/ui/form";
import { Btn, Chip, Icon, Press, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "—"];

async function shrink(uri: string, width: number, height: number) {
  const max = 520;
  const k = Math.min(1, max / Math.max(width || max, height || max));
  const out = await manipulateAsync(uri, k < 1 ? [{ resize: { width: Math.round((width || max) * k) } }] : [], { compress: 0.72, format: SaveFormat.JPEG, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}

export default function Give() {
  const insets = useSafeAreaInsets();
  const { t, w, row } = useI18n();
  const { user, name } = useAuth();
  const [photo, setPhoto] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [cond, setCond] = useState<string>("likeNew");
  const [size, setSize] = useState("M");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");

  async function pick(camera: boolean) {
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [4, 5], quality: 0.9 };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      const a = res.canceled ? undefined : res.assets[0];
      if (a) setPhoto(await shrink(a.uri, a.width, a.height));
    } catch {
      setState("error");
    }
  }

  async function submit() {
    if (!user) return;
    setState("saving");
    try {
      await addDoc(collection(db, "listings"), {
        userId: user.uid,
        userName: name,
        title: title.trim(),
        description: description.trim(),
        city: city.trim(),
        size,
        condition: cond,
        photo,
        status: "pending",
        createdAt: Date.now(),
      });
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title={w("secondhand.post")} />
        <EmptyState icon="heart-outline" title={w("secondhand.loginRequired")}>
          <Btn label={w("account.signIn")} onPress={() => router.navigate("/account")} />
        </EmptyState>
      </View>
    );
  }

  if (state === "done") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 40 }}>
        <EmptyState icon="heart" title={w("secondhand.title")} text={w("secondhand.submitted")}>
          <StatusChip status="pending" />
          <Btn label={t("common.done")} onPress={() => router.back()} style={{ marginTop: 20, alignSelf: "stretch", marginHorizontal: PAD }} />
        </EmptyState>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("secondhand.formTitle")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingVertical: PAD, paddingBottom: 150, gap: 16 }} keyboardShouldPersistTaps="handled">
          {/* Photo */}
          <View style={[st.photo, { marginHorizontal: PAD }]}>
            {photo ? (
              <>
                <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" />
                <Press haptic onPress={() => setPhoto(null)} style={[st.clear, row === "row" ? { right: 10 } : { left: 10 }]}>
                  <Icon name="close" size={18} color={C.white} />
                </Press>
              </>
            ) : (
              <View style={{ alignItems: "center", gap: 12 }}>
                <View style={st.camIcon}>
                  <Icon name="camera-outline" size={28} />
                </View>
                <T v="title">{w("secondhand.photo")}</T>
                <View style={{ flexDirection: row, gap: 8 }}>
                  <Btn small icon="camera" label={t("sh.camera")} onPress={() => pick(true)} />
                  <Btn small kind="outline" icon="images-outline" label={t("sh.gallery")} onPress={() => pick(false)} />
                </View>
              </View>
            )}
          </View>

          <View style={{ paddingHorizontal: PAD, gap: 14 }}>
            <Field label={w("secondhand.itemTitle")} value={title} onChangeText={setTitle} maxLength={60} />
            <Field label={w("secondhand.description")} value={description} onChangeText={setDescription} maxLength={300} multiline />
          </View>

          <View style={{ gap: 8 }}>
            <T v="label" color={C.muted} style={{ paddingHorizontal: PAD }}>
              {w("secondhand.condition")}
            </T>
            <HRow>
              {CONDITIONS.map((c) => (
                <Chip key={c} label={w(`secondhand.conditions.${c}`)} active={cond === c} onPress={() => setCond(c)} />
              ))}
            </HRow>
          </View>

          <View style={{ gap: 8 }}>
            <T v="label" color={C.muted} style={{ paddingHorizontal: PAD }}>
              {w("secondhand.size")}
            </T>
            <HRow>
              {SIZES.map((s) => (
                <Press key={s} haptic onPress={() => setSize(s)} style={[st.size, size === s && st.sizeOn]}>
                  <T v="title" center style={{ fontFamily: F.bodyBold, fontSize: 14 }}>
                    {s}
                  </T>
                </Press>
              ))}
            </HRow>
          </View>

          <View style={{ paddingHorizontal: PAD, gap: 10 }}>
            <Field label={w("secondhand.city")} value={city} onChangeText={setCity} icon="business-outline" />
            <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
              <StatusChip status="pending" />
              <T v="caption" color={C.muted} style={{ flex: 1 }}>
                {w("secondhand.reviewNote")}
              </T>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {state === "error" ? (
          <T v="small" color={C.danger} center>
            {w("secondhand.error")}
          </T>
        ) : null}
        <Btn
          label={w("secondhand.submit")}
          kind="yellow"
          icon="heart"
          loading={state === "saving"}
          disabled={title.trim().length < 2 || city.trim().length < 2}
          onPress={submit}
        />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  photo: { aspectRatio: 1.25, borderRadius: R.xl, borderWidth: 2, borderStyle: "dashed", borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  camIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  clear: { position: "absolute", top: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  size: { minWidth: 52, height: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  sizeOn: { backgroundColor: C.yellow, borderColor: C.ink },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, paddingHorizontal: PAD, paddingTop: 12, gap: 8, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, elevation: 16, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 16 },
});
