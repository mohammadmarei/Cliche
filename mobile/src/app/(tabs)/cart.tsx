// The cart: lines with quantity steppers, a free-delivery meter and a checkout bar above the tab bar.
import { Image } from "expo-image";
import { router } from "expo-router";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Garment } from "@shared/design-art";
import { SHIPPING } from "@shared/loyalty";
import { piecesLabel } from "@/i18n/strings";
import { useCart } from "@/lib/cart";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { EmptyState, Stepper } from "@/ui/form";
import { Btn, Icon, Press, T } from "@/ui/kit";
import { Mockup } from "@/ui/mockup";
import { C, F, PAD, R, TAB_SPACE } from "@/ui/theme";

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { t, w, locale, row } = useI18n();
  const cart = useCart();
  const left = Math.max(0, SHIPPING.freeLocalFrom - cart.subtotal);
  const bottom = Math.max(insets.bottom, 12) + TAB_SPACE - 20;

  return (
    <View style={{ flex: 1, paddingTop: insets.top + 12 }}>
      <View style={[st.head, { flexDirection: row }]}>
        <T v="h1">{w("cart.title")}</T>
        {cart.count ? (
          <T v="small" color={C.muted} style={{ marginBottom: 6 }}>
            {piecesLabel(cart.count, locale)}
          </T>
        ) : null}
      </View>

      {cart.items.length === 0 ? (
        <EmptyState icon="bag-handle-outline" title={w("cart.empty")} text={t("home.heroText")}>
          <Btn label={w("cart.continue")} icon="arrow-forward" onPress={() => router.navigate("/shop")} />
        </EmptyState>
      ) : (
        <>
          <FlatList
            data={cart.items}
            keyExtractor={(i) => i.key}
            contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: bottom + 190, gap: 12 }}
            ListHeaderComponent={
              <View style={st.meter}>
                <View style={[{ flexDirection: row, alignItems: "center", gap: 8 }]}>
                  <Icon name={left ? "cube-outline" : "sparkles"} size={18} />
                  <T v="small" style={{ flex: 1, fontFamily: F.bodySemi }}>
                    {left ? w("cart.freeShipLeft", { amount: formatPrice(left, locale) }) : w("cart.freeShipDone").replace("✦", "").trim()}
                  </T>
                </View>
                <View style={[st.track, { flexDirection: row }]}>
                  <View style={[st.fill, { width: `${Math.min(100, (cart.subtotal / SHIPPING.freeLocalFrom) * 100)}%` }]} />
                </View>
              </View>
            }
            renderItem={({ item }) => (
              <View style={[st.line, { flexDirection: row }]}>
                {item.design ? (
                  <View style={[st.img, { alignItems: "center", justifyContent: "center" }]}>
                    <Mockup garment={item.design.garment as Garment} fabric={item.design.fabric} art={item.design.svg} scale={item.design.scale} width={80} />
                  </View>
                ) : (
                  <Press onPress={() => router.push(`/product/${item.slug}`)}>
                    <Image source={item.image ?? undefined} style={st.img} contentFit="cover" transition={200} />
                  </Press>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="title" numberOfLines={2}>
                    {tx(item.name, locale)}
                  </T>
                  {item.design ? (
                    <T v="caption" color={C.muted}>
                      ✦ {t("studio.custom")}
                    </T>
                  ) : null}
                  {item.size ? (
                    <T v="caption" color={C.muted}>
                      {t("product.size")}: {item.size}
                    </T>
                  ) : null}
                  <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
                    <T v="title" style={{ fontFamily: F.bodyBold }}>
                      {formatPrice(item.price * item.qty, locale)}
                    </T>
                    <Stepper small value={item.qty} onChange={(n) => cart.setQty(item.key, n)} />
                  </View>
                </View>
                <Press haptic onPress={() => cart.remove(item.key)} style={st.remove} accessibilityLabel={w("cart.remove")}>
                  <Icon name="close" size={16} color={C.muted} />
                </Press>
              </View>
            )}
          />

          <View style={[st.bar, { bottom }]}>
            <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center" }}>
              <T color={C.muted}>{w("cart.subtotal")}</T>
              <T v="h2">{formatPrice(cart.subtotal, locale)}</T>
            </View>
            <T v="caption" color={C.muted}>
              {w("checkout.codText")}
            </T>
            <Btn label={w("cart.checkout")} kind="yellow" icon="lock-closed" onPress={() => router.push("/checkout")} style={{ marginTop: 4 }} />
          </View>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { paddingHorizontal: PAD, alignItems: "flex-end", justifyContent: "space-between", marginBottom: 14 },
  meter: { backgroundColor: C.yellowSoft, borderRadius: R.lg, padding: 14, gap: 10, marginBottom: 4 },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.08)", overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.ink },
  line: { backgroundColor: C.card, borderRadius: R.lg, padding: 10, gap: 12, borderWidth: 1, borderColor: C.line },
  img: { width: 86, height: 104, borderRadius: R.md, backgroundColor: C.soft },
  remove: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  bar: {
    position: "absolute",
    left: 12,
    right: 12,
    backgroundColor: C.card,
    borderRadius: R.xl,
    padding: 16,
    gap: 6,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
