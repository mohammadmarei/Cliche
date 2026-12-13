import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/lib/auth";
import { CartProvider } from "@/lib/cart";
import { CatalogProvider } from "@/lib/catalog";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { NotifyProvider } from "@/lib/notify";
import { ToastProvider } from "@/ui/kit";
import { C, FONT_FILES } from "@/ui/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const [fonts] = useFonts(FONT_FILES);
  const { ready } = useI18n();
  const go = fonts && ready;
  useEffect(() => {
    if (go) SplashScreen.hideAsync().catch(() => {});
  }, [go]);
  if (!go) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: "slide_from_right" }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="track" />
        <Stack.Screen name="recycle" />
        <Stack.Screen name="pickup" />
        <Stack.Screen name="secondhand" />
        <Stack.Screen name="give" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="admin/index" />
        <Stack.Screen name="admin/order/[id]" />
        <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="tryon" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="language" options={{ presentation: "formSheet", sheetAllowedDetents: [0.62], sheetCornerRadius: 28, sheetGrabberVisible: true, animation: "slide_from_bottom" }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <ToastProvider>
              <NotifyProvider>
                <Root />
              </NotifyProvider>
            </ToastProvider>
          </CartProvider>
        </CatalogProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
