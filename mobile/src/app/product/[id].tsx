// Product: full-bleed gallery, sizes, eco tags, materials, story, related, sticky add-to-cart bar.
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Animated, FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { EcoTag } from "@shared/types";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Btn, Icon, type IconName, Press, SectionHead, T, useToast } from "@/ui/kit";
import { TRY_PIECES } from "@/tryon/pieces";
import { Price, ProductCard } from "@/ui/shop";
import { C, PAD, R } from "@/ui/theme";

const ECO_ICON: Record<EcoTag, IconName> = { recycled: "sync", organic: "leaf-outline", lowWater: "water-outline", handmade: "hand-left-outline", local: "location-outline" };
const BAR_COLORS = [C.ink, C.yellow, "#8A877E", "#D8D5CC"];

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, row, rtl, locale } = useI18n();
  const { product, products, material, category, status } = useCatalog();
  const cart = useCart();
  const toast = useToast();
  const p = product(String(id));
  const [picked, setSize] = useState<string>("");
  const [page, setPage] = useState(0);
  const [shipOpen, setShipOpen] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(0));

  const images = useMemo(() => {
    if (!p) return [];
    const all = [...(p.images ?? []), ...(p.image ? [p.image] : [])].filter(Boolean) as string[];
    return [...new Set(all)];
  }, [p]);
  const related = useMemo(() => (p ? products.filter((x) => x.category === p.category && x.id !== p.id && x.image).slice(0, 8) : []), [p, products]);

  if (!p) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 30, backgroundColor: C.bg }}>
        <T center color={C.muted}>
          {status === "ready" ? t("product.notFound") : "…"}
        </T>
        <Btn label={t("common.back")} kind="outline" small onPress={() => router.back()} />
      </View>
    );
  }

  const imgH = width * 1.15;
  const needsSize = p.sizes?.length > 0;
  const size = picked || (p.sizes?.length === 1 ? p.sizes[0] : "");
  const out = p.stock <= 0;
  const desc = tx(p.description, locale).trim();
  const mats = (p.materials ?? []).filter((m) => m.percent > 0);

  const addToCart = () => {
    if (needsSize && !size) {
      toast(t("product.chooseSize"), "resize-outline");
      return;
    }
    cart.add({ slug: p.id, name: p.name, price: p.price, size, color: p.color, category: p.category, image: p.image ?? images[0] ?? null });
    toast(t("product.added"), "bag-check-outline");
  };

  const headerBg = scrollY.interpolate({ inputRange: [imgH - 140, imgH - 60], outputRange: [0, 1], extrapolate: "clamp" });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
      >
        {/* Gallery */}
        <View style={{ height: imgH, backgroundColor: C.soft }}>
          <FlatList
            data={images.length ? images : [""]}
            horizontal
            pagingEnabled
            inverted={rtl}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => u + i}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => <Image source={item ? { uri: item } : null} style={{ width, height: imgH }} contentFit="cover" transition={200} />}
          />
          {images.length > 1 ? (
            <View style={[st.dots, { flexDirection: row }]}>
              {images.map((_, i) => (
                <View key={i} style={[st.dot, i === page && st.dotOn]} />
              ))}
            </View>
          ) : null}
        </View>

        {/* Body */}
        <View style={st.body}>
          <T v="label" color={C.muted}>
            {tx(category(p.category)?.name, locale)}
          </T>
          <T v="h2" style={{ marginTop: 4 }}>
            {tx(p.name, locale)}
          </T>
          <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
            <Price value={p.price} compareAt={p.compareAt} big />
            <View style={[st.stock, { flexDirection: row }, out && { backgroundColor: C.ink }]}>
              <View style={[st.stockDot, { backgroundColor: out ? C.danger : p.stock <= 3 ? "#E0A100" : "#2E9E5B" }]} />
              <T v="caption" color={out ? C.white : C.ink}>
                {out ? t("product.soldOut") : p.stock <= 3 ? t("product.lowStock", { n: p.stock }) : t("product.inStock")}
              </T>
            </View>
          </View>

          {TRY_PIECES.some((x) => x.id === p.id) ? (
            <Press haptic onPress={() => router.push({ pathname: "/tryon", params: { id: p.id } })} style={[st.tryon, { flexDirection: row }]}>
              <View style={st.tryonIcon}>
                <Icon name="camera" size={18} color={C.yellow} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="title">{t("tryon.cta")}</T>
                <T v="caption" color={C.muted} numberOfLines={2}>
                  {t("tryon.text")}
                </T>
              </View>
              <Icon name={rtl ? "chevron-back" : "chevron-forward"} size={18} color={C.faint} />
            </Press>
          ) : null}

          {needsSize ? (
            <View style={{ marginTop: 24 }}>
              <T v="title" style={{ marginBottom: 10 }}>
                {t("product.size")}
              </T>
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: 8 }}>
                {p.sizes.map((sz) => (
                  <Press key={sz} haptic onPress={() => setSize(sz)} style={[st.size, size === sz && st.sizeOn]}>
                    <T v="title" color={size === sz ? C.white : C.ink} center style={{ fontSize: 14 }}>
                      {sz}
                    </T>
                  </Press>
                ))}
              </View>
            </View>
          ) : null}

          {p.ecoTags?.length ? (
            <View style={{ marginTop: 28 }}>
              <T v="title" style={{ marginBottom: 10 }}>
                {t("product.eco")}
              </T>
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: 8 }}>
                {p.ecoTags.map((tag) => (
                  <View key={tag} style={[st.eco, { flexDirection: row }]}>
                    <View style={st.ecoIc}>
                      <Icon name={ECO_ICON[tag] ?? "leaf-outline"} size={13} color={C.yellow} />
                    </View>
                    <T v="label" style={{ fontSize: 12.5 }}>
                      {t(`eco.${tag}` as "eco.local")}
                    </T>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {desc ? (
            <View style={{ marginTop: 28 }}>
              <T v="title" style={{ marginBottom: 6 }}>
                {t("product.about")}
              </T>
              <T color="#3B3A36">{desc}</T>
            </View>
          ) : null}

          {mats.length ? (
            <View style={st.card}>
              <T v="title" style={{ marginBottom: 12 }}>
                {t("product.materials")}
              </T>
              <View style={[st.matBar, { flexDirection: row }]}>
                {mats.map((m, i) => (
                  <View key={m.materialId} style={{ flex: m.percent, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                ))}
              </View>
              <View style={{ gap: 8, marginTop: 14 }}>
                {mats.map((m, i) => {
                  const mat = material(m.materialId);
                  return (
                    <View key={m.materialId} style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
                      <View style={[st.matDot, { backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }]} />
                      <T v="small" style={{ flex: 1 }}>
                        {tx(mat?.name, locale) || m.materialId}
                      </T>
                      {mat?.eco ? <Icon name="leaf" size={14} color="#2E9E5B" /> : null}
                      <T v="title" style={{ fontSize: 14 }}>
                        {m.percent}%
                      </T>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          <Pressable onPress={() => setShipOpen((o) => !o)} style={[st.card, { paddingVertical: 16 }]}>
            <View style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
              <Icon name="cube-outline" size={20} />
              <T v="title" style={{ flex: 1 }}>
                {t("product.shipping")}
              </T>
              <Icon name={shipOpen ? "remove" : "add"} size={20} />
            </View>
            {shipOpen ? (
              <T v="small" color={C.muted} style={{ marginTop: 10 }}>
                {t("product.shippingText")}
              </T>
            ) : null}
          </Pressable>
        </View>

        {related.length ? (
          <View style={{ marginTop: 18 }}>
            <View style={{ paddingHorizontal: PAD }}>
              <SectionHead title={t("product.related")} />
            </View>
            <FlatList
              horizontal
              inverted={rtl}
              data={related}
              keyExtractor={(x) => x.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 14 }}
              renderItem={({ item }) => <ProductCard p={item} width={150} />}
            />
          </View>
        ) : null}
      </Animated.ScrollView>

      {/* Header: floating buttons that gain a background on scroll */}
      <Animated.View pointerEvents="none" style={[st.headBg, { height: insets.top + 60, opacity: headerBg }]} />
      <View style={[st.head, { top: insets.top + 6, flexDirection: row }]}>
        <Press haptic onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={st.round}>
          <Icon name="arrow-back" size={21} />
        </Press>
        <Animated.View style={{ flex: 1, opacity: headerBg, paddingHorizontal: 12 }}>
          <T v="title" numberOfLines={1} center>
            {tx(p.name, locale)}
          </T>
        </Animated.View>
        <View style={{ width: 44 }} />
      </View>

      {/* Sticky buy bar */}
      <View style={[st.buy, { paddingBottom: Math.max(insets.bottom, 14), flexDirection: row }]}>
        <View style={{ flex: 0 }}>
          <T v="caption" color={C.muted}>
            {size ? `${t("product.size")}: ${size}` : " "}
          </T>
          <T v="h3">{formatPrice(p.price, locale)}</T>
        </View>
        <Btn label={out ? t("product.soldOut") : t("product.add")} icon="bag-add-outline" kind="yellow" disabled={out} onPress={addToCart} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  tryon: { marginTop: 20, alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.lg, padding: 12, borderWidth: 1, borderColor: C.line },
  tryonIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  dots: { position: "absolute", bottom: 40, alignSelf: "center", gap: 6, backgroundColor: "rgba(10,10,10,.35)", paddingHorizontal: 10, paddingVertical: 7, borderRadius: R.pill },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,.55)" },
  dotOn: { width: 18, backgroundColor: C.yellow },
  body: { backgroundColor: C.bg, marginTop: -26, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: PAD, paddingTop: 24 },
  stock: { alignItems: "center", gap: 6, backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 11, paddingVertical: 6, borderWidth: 1, borderColor: C.line },
  stockDot: { width: 7, height: 7, borderRadius: 4 },
  size: { minWidth: 54, height: 46, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  sizeOn: { backgroundColor: C.ink, borderColor: C.ink },
  eco: { alignItems: "center", gap: 8, backgroundColor: C.yellowSoft, borderRadius: R.pill, paddingVertical: 6, paddingHorizontal: 12 },
  ecoIc: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  card: { marginTop: 24, backgroundColor: C.card, borderRadius: R.lg, padding: 18, borderWidth: 1, borderColor: C.line },
  matBar: { height: 12, borderRadius: 6, overflow: "hidden", gap: 2 },
  matDot: { width: 10, height: 10, borderRadius: 5 },
  headBg: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: C.bg, borderBottomWidth: 1, borderBottomColor: C.line },
  head: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  buy: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    paddingTop: 14,
    paddingHorizontal: PAD,
    gap: 16,
    alignItems: "center",
    borderTopLeftRadius: R.xl,
    borderTopRightRadius: R.xl,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 16,
  },
});
