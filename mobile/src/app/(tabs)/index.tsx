// Home: hero, categories, best sellers, the circular-fashion banner, new arrivals.
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCatalog } from "@/lib/catalog";
import { tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Btn, Icon, type IconName, Press, SectionHead, T } from "@/ui/kit";
import { CatalogGate, ProductCard } from "@/ui/shop";
import { C, PAD, R } from "@/ui/theme";
import { HomeHero, PerksMarquee } from "@/ui/HomeHero";
import { TopBar } from "@/ui/TopBar";
import { PieceArt } from "@/ui/games";
import { Mockup } from "@/ui/mockup";

// A sample print for the studio card (a yellow sun with the brand name on an arc).
const STUDIO_SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><circle cx="200" cy="200" r="176" fill="none" stroke="#ffffff" stroke-width="6" stroke-dasharray="2 12" stroke-linecap="round"/><circle cx="200" cy="210" r="70" fill="#ffe600" stroke="#ffffff" stroke-width="6"/>${Array.from({ length: 12 }, (_, i) => `<rect x="194" y="92" width="12" height="40" rx="6" fill="#ffffff" transform="rotate(${i * 30} 200 210)"/>`).join("")}<text x="200" y="372" text-anchor="middle" font-family="Arial Black" font-size="34" fill="#ffffff">CLICHÉ</text></svg>`;

export default function Home() {
  const { width } = useWindowDimensions();
  const { t, w, row, rtl, locale } = useI18n();
  const { products, categories, status, refreshing, reload } = useCatalog();

  const featured = useMemo(() => {
    const f = products.filter((p) => p.featured && p.image && p.stock > 0);
    return (f.length >= 4 ? f : products.filter((p) => p.image)).slice(0, 10);
  }, [products]);
  const fresh = useMemo(() => products.filter((p) => p.image).slice(0, 6), [products]);
  const heroSlides = useMemo(() => {
    const pick = (cat: string, k: number) => products.filter((p) => p.image && p.category === cat).slice(0, k);
    return [...pick("hoodies", 3), ...pick("tshirts", 2)].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 5);
  }, [products]);
  const catPic = useMemo(() => {
    const m: Record<string, string> = {};
    for (const p of products) if (p.image && !m[p.category]) m[p.category] = p.image;
    return m;
  }, [products]);

  const gridW = (width - PAD * 2 - 14) / 2;
  const half = (width - PAD * 2 - 44 - 10) / 2; // eco card padding 22 × 2, one 10px gap
  const artW = Math.min(150, (width - PAD * 2) * 0.4);
  const openShop = (category?: string) => router.navigate(category ? { pathname: "/shop", params: { category } } : "/shop");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: C.bg }}>
      <TopBar />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing && status === "ready"} onRefresh={reload} tintColor={C.ink} />}
      >
        {/* Hero + perks */}
        <HomeHero slides={heroSlides} width={width} onShop={() => openShop()} />
        <PerksMarquee
          items={[
            ["globe-outline", t("home.perk1")],
            ["color-wand-outline", t("home.perk2")],
            ["cash-outline", t("home.perk3")],
          ]}
        />

        {status !== "ready" ? (
          <View style={{ padding: PAD, paddingTop: 28 }}>
            <CatalogGate width={width - PAD * 2} />
          </View>
        ) : (
          <>
            {/* Categories */}
            <View style={{ paddingHorizontal: PAD, marginTop: 30 }}>
              <SectionHead title={t("home.categories")} action={t("home.seeAll")} onAction={() => openShop()} />
            </View>
            <FlatList
              horizontal
              inverted={rtl}
              data={categories}
              keyExtractor={(c) => c.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 12 }}
              renderItem={({ item }) => (
                <Press onPress={() => openShop(item.id)} style={{ width: 92, alignItems: "center", gap: 8 }}>
                  <View style={st.catPic}>
                    {catPic[item.id] ? <Image source={{ uri: catPic[item.id] }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                  </View>
                  <T v="label" center numberOfLines={2} style={{ fontSize: 12.5 }}>
                    {tx(item.name, locale)}
                  </T>
                </Press>
              )}
            />

            {/* Best sellers */}
            <View style={{ paddingHorizontal: PAD, marginTop: 30 }}>
              <SectionHead title={t("home.featured")} action={t("home.seeAll")} onAction={() => openShop()} />
            </View>
            <FlatList
              horizontal
              inverted={rtl}
              data={featured}
              keyExtractor={(p) => p.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 14 }}
              renderItem={({ item }) => <ProductCard p={item} width={160} />}
            />

            {/* Circular fashion */}
            <View style={{ paddingHorizontal: PAD, marginTop: 34 }}>
              <View style={st.eco}>
                <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                  <View style={st.ecoIcon}>
                    <Icon name="sync" size={15} color={C.yellow} />
                  </View>
                  <T v="label">{t("home.ecoEyebrow")}</T>
                </View>
                <T v="h1" style={{ marginTop: 12, fontSize: 27, lineHeight: 38 }}>
                  {t("home.ecoTitle")}
                </T>
                <T v="small" color={C.ink2} style={{ marginTop: 6 }}>
                  {t("home.ecoText")}
                </T>

                {/* the loop, 2 × 2 */}
                <View style={[st.grid, { flexDirection: row, marginTop: 18 }]}>
                  {(
                    [
                      ["hand-left-outline", "home.loop1"],
                      ["shirt-outline", "home.loop2"],
                      ["gift-outline", "home.loop3"],
                      ["refresh", "home.loop4"],
                    ] as [IconName, "home.loop1" | "home.loop2" | "home.loop3" | "home.loop4"][]
                  ).map(([ic, k], i) => (
                    <View key={k} style={[st.loop, { width: half, flexDirection: row }]}>
                      <View style={st.step}>
                        <T v="caption" color={C.yellow} center style={{ fontSize: 10 }}>
                          {i + 1}
                        </T>
                      </View>
                      <T v="label" style={{ flex: 1, fontSize: 12.5 }} numberOfLines={2}>
                        {t(k)}
                      </T>
                      <Icon name={ic} size={16} style={{ opacity: 0.55 }} />
                    </View>
                  ))}
                </View>

                {/* ways in, 2 × 2 tiles */}
                <View style={[st.grid, { flexDirection: row, marginTop: 12 }]}>
                  {(
                    [
                      ["location", w("recycle.mapTitle"), "/recycle"],
                      ["home", w("recycle.requestTitle"), "/pickup"],
                      ["heart", w("secondhand.title"), "/secondhand"],
                      ["qr-code", t("scan.title"), "/scan"],
                    ] as const
                  ).map(([icon, label, href]) => (
                    <Press key={href} haptic onPress={() => router.push(href)} style={[st.way, { width: half }]}>
                      <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "flex-start" }}>
                        <View style={st.wayIcon}>
                          <Icon name={icon} size={18} color={C.ink} />
                        </View>
                        <Icon name={rtl ? "arrow-back" : "arrow-forward"} size={16} color={C.yellow} style={{ transform: [{ rotate: rtl ? "45deg" : "-45deg" }] }} />
                      </View>
                      <T v="title" color={C.white} style={{ fontSize: 13.5, lineHeight: 19 }} numberOfLines={2}>
                        {label}
                      </T>
                    </Press>
                  ))}
                </View>
              </View>
            </View>

            {/* Create & play */}
            <View style={{ paddingHorizontal: PAD, marginTop: 34, gap: 12 }}>
              <SectionHead title={t("home.createEyebrow")} />
              <Press haptic onPress={() => router.push("/design")} style={[st.create, { backgroundColor: C.ink, flexDirection: row }]}>
                <View style={st.createArt}>
                  <Mockup garment="hoodie" fabric="#1f2a44" art={STUDIO_SAMPLE} width={artW} />
                </View>
                <View style={st.createBody}>
                  <View style={[st.tag, { backgroundColor: C.yellow }]}>
                    <Icon name="sparkles" size={12} />
                    <T v="caption">{w("studio.modeAi")}</T>
                  </View>
                  <T v="h3" color={C.white} style={{ marginTop: 8 }}>
                    {w("studio.title")}
                  </T>
                  <T v="caption" color="rgba(255,255,255,0.65)" numberOfLines={3}>
                    {t("home.studioText")}
                  </T>
                  <View style={[st.cta, { backgroundColor: C.yellow, flexDirection: row }]}>
                    <T v="label">{t("home.studioCta")}</T>
                    <Icon name={rtl ? "arrow-back" : "arrow-forward"} size={14} />
                  </View>
                </View>
              </Press>

              <Press haptic onPress={() => router.push("/tryon")} style={[st.tryon, { flexDirection: row }]}>
                <View style={st.tryonIcon}>
                  <Icon name="camera" size={22} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="title">{t("tryon.cta")}</T>
                  <T v="caption" color={C.muted} numberOfLines={2}>
                    {t("tryon.text")}
                  </T>
                </View>
                <View style={st.tryonGo}>
                  <Icon name={rtl ? "arrow-back" : "arrow-forward"} size={16} color={C.yellow} />
                </View>
              </Press>

              <Press haptic onPress={() => router.push("/play")} style={[st.create, { backgroundColor: C.yellow, flexDirection: row }]}>
                <View style={[st.createArt, { backgroundColor: "rgba(0,0,0,0.06)", flexDirection: "row", alignItems: "flex-end", justifyContent: "center" }]}>
                  <PieceArt piece={{ id: -10, garment: "tee", fabric: "#1a1a1a", worn: false }} size={artW * 0.55} />
                  <View style={{ marginLeft: -artW * 0.12 }}>
                    <PieceArt piece={{ id: -11, garment: "hoodie", fabric: "#7a1f2b", worn: true }} size={artW * 0.6} />
                  </View>
                </View>
                <View style={st.createBody}>
                  <View style={[st.tag, { backgroundColor: C.ink }]}>
                    <Icon name="game-controller" size={12} color={C.yellow} />
                    <T v="caption" color={C.yellow}>
                      3
                    </T>
                  </View>
                  <T v="h3" style={{ marginTop: 8 }}>
                    {w("game.title")}
                  </T>
                  <T v="caption" color={C.ink2} numberOfLines={3}>
                    {t("home.playText")}
                  </T>
                  <View style={[st.cta, { backgroundColor: C.ink, flexDirection: row }]}>
                    <T v="label" color={C.yellow}>
                      {t("home.playCta")}
                    </T>
                    <Icon name={rtl ? "arrow-back" : "arrow-forward"} size={14} color={C.yellow} />
                  </View>
                </View>
              </Press>
            </View>

            {/* New arrivals */}
            <View style={{ paddingHorizontal: PAD, marginTop: 34 }}>
              <SectionHead title={t("home.new")} action={t("home.seeAll")} onAction={() => openShop()} />
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: 14 }}>
                {fresh.map((p) => (
                  <ProductCard key={p.id} p={p} width={gridW} />
                ))}
              </View>
              <Btn label={t("home.seeAll")} kind="outline" onPress={() => openShop()} style={{ marginTop: 24 }} />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  catPic: { width: 84, height: 84, borderRadius: 42, overflow: "hidden", backgroundColor: C.soft, borderWidth: 2, borderColor: C.card },
  eco: { backgroundColor: C.yellow, borderRadius: R.xl, padding: 22 },
  ecoIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  grid: { flexWrap: "wrap", gap: 10 },
  loop: { alignItems: "center", gap: 8, backgroundColor: "rgba(0,0,0,0.07)", borderRadius: R.md, paddingHorizontal: 10, height: 48 },
  step: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  way: { backgroundColor: C.ink, borderRadius: R.lg, padding: 14, height: 106, justifyContent: "space-between" },
  wayIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  create: { borderRadius: 24, padding: 12, gap: 14, alignItems: "center", overflow: "hidden" },
  createArt: { borderRadius: 18, backgroundColor: "rgba(255,255,255,0.06)", padding: 6, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  createBody: { flex: 1, gap: 4, paddingVertical: 6 },
  tag: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 3, borderRadius: R.pill },
  tryon: { alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: 24, padding: 14, borderWidth: 1, borderColor: C.line },
  tryonIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  tryonGo: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  cta: { alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 10, paddingHorizontal: 14, height: 34, borderRadius: R.pill },
});
