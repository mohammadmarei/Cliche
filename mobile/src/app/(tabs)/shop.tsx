// Shop: search, category chips, sort, two-column grid.
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { piecesLabel } from "@/i18n/strings";
import { useCatalog } from "@/lib/catalog";
import { tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Btn, Chip, Icon, T } from "@/ui/kit";
import { HRow } from "@/ui/HRow";
import { CatalogGate, ProductCard } from "@/ui/shop";
import { C, F, PAD, R } from "@/ui/theme";

type Sort = "new" | "low" | "high";
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

export default function Shop() {
  const params = useLocalSearchParams<{ category?: string }>();
  const { width } = useWindowDimensions();
  const { t, row, rtl, align, locale } = useI18n();
  const { products, categories, status, refreshing, reload } = useCatalog();
  const [cat, setCat] = useState<string>(params.category ?? "all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("new");

  // Follow ?category= when the home screen opens the shop on a category.
  const [seenParam, setSeenParam] = useState(params.category);
  if (params.category !== seenParam) {
    setSeenParam(params.category);
    if (params.category) setCat(params.category);
  }

  const list = useMemo(() => {
    const nq = norm(q.trim());
    let l = products.filter((p) => (cat === "all" || p.category === cat) && (!nq || Object.values(p.name ?? {}).some((n) => norm(String(n)).includes(nq))));
    if (sort === "low") l = [...l].sort((a, b) => a.price - b.price);
    if (sort === "high") l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [products, cat, q, sort]);

  const colW = (width - PAD * 2 - 14) / 2;

  const header = (
    <View style={{ gap: 14, paddingBottom: 16 }}>
      <View style={{ paddingHorizontal: PAD, flexDirection: row, alignItems: "flex-end", justifyContent: "space-between" }}>
        <T v="h1">{t("tabs.shop")}</T>
        {status === "ready" ? (
          <T v="small" color={C.muted} style={{ marginBottom: 6 }}>
            {piecesLabel(list.length, locale)}
          </T>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: PAD }}>
        <View style={[st.search, { flexDirection: row }]}>
          <Icon name="search" size={19} color={C.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("shop.search")}
            placeholderTextColor={C.faint}
            style={[st.input, { textAlign: align, writingDirection: rtl ? "rtl" : "ltr" }]}
            returnKeyType="search"
          />
          {q ? (
            <Pressable onPress={() => setQ("")} hitSlop={10}>
              <Icon name="close-circle" size={19} color={C.faint} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <HRow>
        <Chip label={t("shop.all")} active={cat === "all"} onPress={() => setCat("all")} />
        {categories.map((c) => (
          <Chip key={c.id} label={tx(c.name, locale)} active={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </HRow>
      <HRow>
        {(
          [
            ["new", "shop.sortNew", "sparkles-outline"],
            ["low", "shop.sortLow", "trending-up-outline"],
            ["high", "shop.sortHigh", "trending-down-outline"],
          ] as const
        ).map(([k, label, icon]) => (
          <Pressable key={k} onPress={() => setSort(k)} style={[st.sort, { flexDirection: row }, sort === k && st.sortOn]}>
            <Icon name={icon} size={14} color={sort === k ? C.ink : C.muted} />
            <T v="caption" color={sort === k ? C.ink : C.muted} style={{ fontSize: 12 }}>
              {t(label)}
            </T>
          </Pressable>
        ))}
      </HRow>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: C.bg }}>
      {status !== "ready" ? (
        <ScrollView contentContainerStyle={{ paddingTop: 10 }}>
          {header}
          <View style={{ paddingHorizontal: PAD }}>
            <CatalogGate width={width - PAD * 2} />
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={list}
          key="grid"
          numColumns={2}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingTop: 10, paddingBottom: 130 }}
          columnWrapperStyle={{ paddingHorizontal: PAD, gap: 14, flexDirection: row }}
          ItemSeparatorComponent={() => <View style={{ height: 22 }} />}
          renderItem={({ item }) => <ProductCard p={item} width={colW} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={C.ink} />}
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
          ListEmptyComponent={
            <View style={{ alignItems: "center", gap: 14, paddingTop: 50 }}>
              <Icon name="search-outline" size={34} color={C.faint} />
              <T center color={C.muted}>
                {t("shop.empty")}
              </T>
              {q || cat !== "all" ? (
                <Btn
                  label={t("shop.clear")}
                  kind="outline"
                  small
                  onPress={() => {
                    setQ("");
                    setCat("all");
                  }}
                />
              ) : null}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  search: { height: 52, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", paddingHorizontal: 18, gap: 10 },
  input: { flex: 1, fontFamily: F.body, fontSize: 15, color: C.ink, height: "100%" },
  sort: { alignItems: "center", gap: 6, height: 32, paddingHorizontal: 12, borderRadius: R.pill },
  sortOn: { backgroundColor: C.yellow },
});
