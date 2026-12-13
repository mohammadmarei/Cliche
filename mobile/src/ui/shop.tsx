// Store pieces: product card, price, skeletons and the load/error state.
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import type { Garment } from "@shared/design-art";
import type { Product } from "@shared/types";
import { useCatalog } from "@/lib/catalog";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Btn, Icon, Press, T } from "./kit";
import { Mockup } from "./mockup";
import { C, R } from "./theme";

export function Price({ value, compareAt, big }: { value: number; compareAt?: number | null; big?: boolean }) {
  const { locale, row } = useI18n();
  return (
    <View style={{ flexDirection: row, alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
      <T v={big ? "h2" : "title"} style={big ? undefined : { fontSize: 14 }}>
        {formatPrice(value, locale)}
      </T>
      {compareAt && compareAt > value ? (
        <T v="small" color={C.faint} style={{ textDecorationLine: "line-through", fontSize: big ? 15 : 12 }}>
          {formatPrice(compareAt, locale)}
        </T>
      ) : null}
    </View>
  );
}

export function ProductCard({ p, width }: { p: Product; width: number }) {
  const { locale, t, align } = useI18n();
  const sale = p.compareAt && p.compareAt > p.price;
  const out = p.stock <= 0;
  return (
    <Press onPress={() => router.push(`/product/${p.id}`)} style={{ width }}>
      <View style={[st.img, { width, height: width * 1.22 }]}>
        <Image source={p.image ? { uri: p.image } : null} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} recyclingKey={p.id} />
        {sale || out ? (
          <View style={[st.badge, align === "right" ? { right: 10 } : { left: 10 }, out && { backgroundColor: C.ink }]}>
            <T v="caption" color={out ? C.white : C.ink}>
              {out ? t("product.soldOut") : `-${Math.round((1 - p.price / (p.compareAt as number)) * 100)}%`}
            </T>
          </View>
        ) : null}
      </View>
      <View style={{ paddingTop: 10, paddingHorizontal: 2, gap: 4 }}>
        <T v="small" numberOfLines={2} style={{ fontSize: 13.5, lineHeight: 20, minHeight: 40 }}>
          {tx(p.name, locale)}
        </T>
        <Price value={p.price} compareAt={p.compareAt} />
      </View>
    </Press>
  );
}

function Pulse({ style }: { style: object }) {
  const [a] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(a, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [a]);
  return <Animated.View style={[{ backgroundColor: C.soft, borderRadius: R.lg, opacity: a }, style]} />;
}

export function CardSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width, gap: 10 }}>
      <Pulse style={{ width, height: width * 1.22 }} />
      <Pulse style={{ width: width * 0.8, height: 14, borderRadius: 7 }} />
      <Pulse style={{ width: width * 0.4, height: 14, borderRadius: 7 }} />
    </View>
  );
}

/** Shown instead of content while the catalogue is not available. Returns null once ready. */
export function CatalogGate({ width }: { width: number }) {
  const { status, reload, refreshing } = useCatalog();
  const { t } = useI18n();
  if (status === "ready") return null;
  if (status === "error")
    return (
      <View style={{ alignItems: "center", gap: 16, paddingVertical: 60, paddingHorizontal: 30 }}>
        <View style={st.errIcon}>
          <Icon name="cloud-offline-outline" size={30} />
        </View>
        <T center color={C.muted}>
          {t("common.loadError")}
        </T>
        <Btn label={t("common.retry")} icon="refresh" onPress={reload} loading={refreshing} small />
      </View>
    );
  const w = (width - 14) / 2;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
      {[0, 1, 2, 3].map((i) => (
        <CardSkeleton key={i} width={w} />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  img: { borderRadius: R.lg, overflow: "hidden", backgroundColor: C.soft },
  badge: { position: "absolute", top: 10, backgroundColor: C.yellow, paddingHorizontal: 9, paddingVertical: 3, borderRadius: R.pill },
  errIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
});

const GARMENT_OF: Record<string, Garment> = { hoodies: "hoodie", tshirts: "tee", kids: "tee", caps: "cap", bags: "tote" };

/** Product picture for small thumbnails; products without a photo get a drawn garment in their colour, like the website. */
export function ProductThumb({ p, size }: { p: Product; size: number }) {
  const src = p.image || p.images?.[0];
  if (src) return <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={p.id} />;
  const g = GARMENT_OF[p.category];
  if (g) return <Mockup garment={g} fabric={p.color || "#1a1a1a"} width={size} />;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.color || C.soft, alignItems: "center", justifyContent: "center" }]}>
      <Icon name="pricetag-outline" size={size * 0.35} color={C.white} />
    </View>
  );
}
