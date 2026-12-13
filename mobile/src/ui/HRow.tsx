// Horizontal scroller that starts from the reading side (right in Arabic).
import { FlatList, View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { PAD } from "./theme";

export function HRow({ children, gap = 8 }: { children: React.ReactNode; gap?: number }) {
  const { rtl } = useI18n();
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean) as React.ReactElement[];
  return (
    <FlatList
      horizontal
      inverted={rtl}
      data={items}
      keyExtractor={(_, i) => String(i)}
      renderItem={({ item }) => <View>{item}</View>}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: PAD, gap }}
    />
  );
}
