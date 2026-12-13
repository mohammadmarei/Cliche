// Language sheet (opened from the globe button on the home screen).
import { router } from "expo-router";
import { View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { T } from "@/ui/kit";
import { LanguageList } from "@/ui/LanguageList";
import { C, PAD } from "@/ui/theme";

export default function Language() {
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: PAD, paddingTop: 28, gap: 16 }}>
      <T v="h2">{t("more.language")}</T>
      <LanguageList onPicked={() => setTimeout(() => router.back(), 180)} />
    </View>
  );
}
