// Floating black tab bar; tabs run right-to-left in Arabic.
import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { StringKey } from "@/i18n/strings";
import { useCart } from "@/lib/cart";
import { useI18n } from "@/lib/i18n";
import { Icon, type IconName, Press, T } from "@/ui/kit";
import { C, R } from "@/ui/theme";

const META: Record<string, { label: StringKey; icon: IconName; on: IconName }> = {
  index: { label: "tabs.home", icon: "home-outline", on: "home" },
  shop: { label: "tabs.shop", icon: "grid-outline", on: "grid" },
  cart: { label: "tabs.cart", icon: "bag-handle-outline", on: "bag-handle" },
  account: { label: "tabs.account", icon: "person-outline", on: "person" },
  more: { label: "tabs.more", icon: "ellipsis-horizontal-circle-outline", on: "ellipsis-horizontal-circle" },
};

function Bar({ state, navigateToTab }: BottomTabBarProps) {
  const { t, row } = useI18n();
  const { count } = useCart();
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={[st.bar, { flexDirection: row }]}>
        {state.routes.map((route, i) => {
          const m = META[route.name];
          if (!m) return null;
          const on = state.index === i;
          return (
            <Press
              key={route.key}
              haptic
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) navigateToTab(route.key);
              }}
              style={[st.tab, on && st.tabOn]}
            >
              <View>
                <Icon name={on ? m.on : m.icon} size={21} color={on ? C.ink : C.white} />
                {route.name === "cart" && count > 0 ? (
                  <View style={[st.badge, on && { backgroundColor: C.ink }]}>
                    <T v="caption" center color={on ? C.yellow : C.ink} style={{ fontSize: 10, lineHeight: 14 }}>
                      {count > 9 ? "9+" : count}
                    </T>
                  </View>
                ) : null}
              </View>
              {on ? (
                <T v="label" color={C.ink} style={{ fontSize: 13 }}>
                  {t(m.label)}
                </T>
              ) : null}
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="shop" />
      <Tabs.Screen name="cart" />
      <Tabs.Screen name="account" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}

const st = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  bar: {
    backgroundColor: C.ink,
    borderRadius: R.pill,
    padding: 6,
    gap: 4,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  badge: { position: "absolute", top: -6, right: -10, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.yellow, paddingHorizontal: 3, justifyContent: "center" },
  tab: { height: 50, minWidth: 54, borderRadius: R.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 13 },
  tabOn: { backgroundColor: C.yellow, paddingHorizontal: 18 },
});
