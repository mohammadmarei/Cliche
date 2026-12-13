// Checkout: contact + shipping details, optional points, cash on delivery.
// The website's /api/orders prices the order, checks stock and spends the points in one transaction.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COUNTRIES, MIN_ORDER_FOR_POINTS, orderPoints, redeemable, shippingFee } from "@shared/loyalty";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { api } from "@/lib/community";
import { countryLabel } from "@/lib/countries";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Card, EmptyState, Field, ScreenHeader } from "@/ui/form";
import { Btn, Icon, Press, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const SAVED = "cliche-checkout";
type Form = { name: string; email: string; phone: string; country: string; city: string; address: string; notes: string };
const EMPTY: Form = { name: "", email: "", phone: "", country: "Palestine", city: "", address: "", notes: "" };

export default function Checkout() {
  const insets = useSafeAreaInsets();
  const { t, w, locale, row } = useI18n();
  const cart = useCart();
  const { user, profile, name } = useAuth();
  const [form, setForm] = useState<Form>(EMPTY);
  const [usePoints, setUsePoints] = useState(false);
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ code: string; total: number; contact: string } | null>(null);

  // Prefill from the last order on this device, then from the account.
  useEffect(() => {
    AsyncStorage.getItem(SAVED)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Partial<Form>) : {};
        setForm((f) => ({ ...f, ...saved, notes: "", name: saved.name || f.name || name, email: saved.email || f.email || user?.email || "" }));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on open
  }, []);

  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const points = profile?.points ?? 0;
  const r = redeemable(points, cart.subtotal);
  const discount = usePoints && user ? r.discount : 0;
  const shipping = shippingFee(form.country, cart.subtotal);
  const total = cart.subtotal - discount + shipping;

  const bad = useMemo(
    () => ({
      name: form.name.trim().length < 2,
      email: !/^\S+@\S+\.\S+$/.test(form.email.trim()),
      phone: !/^[+\d\s()-]{6,25}$/.test(form.phone.trim()),
      city: form.city.trim().length < 2,
      address: form.address.trim().length < 5,
    }),
    [form],
  );
  const invalid = Object.values(bad).some(Boolean);

  async function place() {
    setTried(true);
    setError("");
    if (invalid) {
      setError(w("checkout.errInvalid"));
      return;
    }
    setBusy(true);
    try {
      const idToken = user ? await user.getIdToken() : undefined;
      const res = await api<{ code: string; total: number }>("/api/orders", {
        ...form,
        locale,
        usePoints: usePoints && !!user && r.pointsUsed > 0,
        idToken,
        items: cart.items.map((i) =>
          i.design ? { slug: i.slug, qty: i.qty, size: i.size, name: i.name, color: i.color, category: i.category, design: i.design } : { slug: i.slug, qty: i.qty, size: i.size },
        ),
      });
      const { notes: _n, ...keep } = form;
      AsyncStorage.setItem(SAVED, JSON.stringify(keep)).catch(() => {});
      cart.clear();
      setDone({ code: res.code, total: res.total, contact: form.email.trim() });
    } catch (e) {
      const code = (e as Error).message;
      setError(w(code === "stock" || code === "unavailable" ? "checkout.errStock" : code === "invalid" ? "checkout.errInvalid" : code === "network" ? "account.errNetwork" : "checkout.error"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 40 }}>
        <EmptyState icon="checkmark-done" title={w("checkout.success")} text={w("checkout.successText")}>
          <View style={st.codeBox}>
            <T v="label" color={C.muted} center>
              {w("checkout.orderNumber")}
            </T>
            <T v="h1" center selectable style={{ letterSpacing: 2 }}>
              {done.code}
            </T>
            <T v="title" center>
              {w("checkout.total")}: {formatPrice(done.total, locale)}
            </T>
          </View>
          <View style={{ gap: 10, alignSelf: "stretch", paddingHorizontal: PAD, marginTop: 20 }}>
            <Btn label={w("checkout.trackCta")} icon="navigate" kind="yellow" onPress={() => router.replace({ pathname: "/track", params: { code: done.code, contact: done.contact } })} />
            <Btn label={w("cart.continue")} kind="outline" onPress={() => router.dismissTo("/")} />
          </View>
        </EmptyState>
      </View>
    );
  }

  if (!cart.items.length) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title={w("checkout.title")} />
        <EmptyState icon="bag-handle-outline" title={w("cart.empty")}>
          <Btn label={w("cart.continue")} onPress={() => router.dismissTo("/shop")} />
        </EmptyState>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("checkout.title")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 160, gap: 16 }} keyboardShouldPersistTaps="handled">
          {/* Contact */}
          <Card style={{ gap: 14 }}>
            <Section icon="person-outline" title={w("checkout.contact")} />
            <Field label={w("checkout.name")} value={form.name} onChangeText={set("name")} autoComplete="name" error={tried && bad.name} />
            <Field label={w("checkout.email")} value={form.email} onChangeText={set("email")} ltr keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={tried && bad.email} />
            <Field label={w("checkout.phone")} value={form.phone} onChangeText={set("phone")} ltr keyboardType="phone-pad" placeholder="+970 59 000 0000" autoComplete="tel" error={tried && bad.phone} />
          </Card>

          {/* Shipping */}
          <Card style={{ gap: 14 }}>
            <Section icon="cube-outline" title={w("checkout.shipping")} />
            <View style={{ gap: 7 }}>
              <T v="label" color={C.muted}>
                {w("checkout.country")}
              </T>
              <Press onPress={() => setPicking(true)} style={[st.select, { flexDirection: row }]}>
                <Icon name="globe-outline" size={18} color={C.muted} />
                <T style={{ flex: 1 }}>{form.country === "Other" ? w("checkout.otherCountry") : countryLabel(form.country, locale)}</T>
                <Icon name="chevron-down" size={18} color={C.muted} />
              </Press>
            </View>
            <Field label={w("checkout.city")} value={form.city} onChangeText={set("city")} error={tried && bad.city} />
            <Field label={w("checkout.address")} value={form.address} onChangeText={set("address")} error={tried && bad.address} />
            <Field label={w("checkout.notes")} value={form.notes} onChangeText={set("notes")} placeholder={w("checkout.notesPh")} multiline />
          </Card>

          {/* Payment */}
          <Card style={{ gap: 12 }}>
            <Section icon="cash-outline" title={w("checkout.payment")} />
            <View style={[st.cod, { flexDirection: row }]}>
              <View style={st.radio}>
                <View style={st.radioDot} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="title">{w("checkout.cod")}</T>
                <T v="small" color={C.muted}>
                  {w("checkout.codText")}
                </T>
              </View>
            </View>
          </Card>

          {/* Points */}
          <Card style={{ gap: 10, backgroundColor: C.yellowSoft, borderColor: C.yellowSoft }}>
            {user ? (
              <>
                <View style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
                  <Icon name="sparkles" size={20} />
                  <T v="title" style={{ flex: 1 }}>
                    {w("checkout.points")}
                  </T>
                  <Switch
                    value={usePoints && r.pointsUsed > 0}
                    disabled={r.pointsUsed === 0}
                    onValueChange={setUsePoints}
                    trackColor={{ true: C.ink, false: "#D9D6CC" }}
                    thumbColor={C.yellow}
                  />
                </View>
                <T v="small" color={C.ink2}>
                  {cart.subtotal < MIN_ORDER_FOR_POINTS || r.pointsUsed === 0
                    ? w("checkout.pointsNotYet", { points, min: formatPrice(MIN_ORDER_FOR_POINTS, locale) })
                    : w("checkout.pointsHint", { points, used: r.pointsUsed, amount: formatPrice(r.discount, locale) })}
                </T>
              </>
            ) : (
              <Pressable onPress={() => router.navigate("/account")} style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
                <Icon name="sparkles" size={20} />
                <T v="small" style={{ flex: 1, fontFamily: F.bodySemi }}>
                  {t("checkout.signInPoints")}
                </T>
                <Icon name="chevron-forward" size={16} />
              </Pressable>
            )}
          </Card>

          {/* Summary */}
          <Card style={{ gap: 10 }}>
            <Section icon="receipt-outline" title={t("checkout.summary")} />
            {cart.items.map((i) => (
              <View key={i.key} style={{ flexDirection: row, gap: 8 }}>
                <T v="small" color={C.muted} style={{ flex: 1 }} numberOfLines={1}>
                  {i.qty} × {tx(i.name, locale)}
                  {i.size ? ` · ${i.size}` : ""}
                </T>
                <T v="small">{formatPrice(i.price * i.qty, locale)}</T>
              </View>
            ))}
            <View style={st.hr} />
            <Line label={w("account.subtotal")} value={formatPrice(cart.subtotal, locale)} />
            {discount ? <Line label={w("checkout.discount")} value={`− ${formatPrice(discount, locale)}`} /> : null}
            <Line label={w("checkout.shippingFee")} value={shipping ? formatPrice(shipping, locale) : w("checkout.free")} />
            <View style={st.hr} />
            <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center" }}>
              <T v="h3">{w("checkout.total")}</T>
              <T v="h2">{formatPrice(total, locale)}</T>
            </View>
            {user ? (
              <T v="caption" color={C.muted}>
                ✦ {w("checkout.earnHint", { points: orderPoints(cart.subtotal - discount) })}
              </T>
            ) : null}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {error ? (
          <View style={[st.err, { flexDirection: row }]}>
            <Icon name="alert-circle" size={17} color={C.danger} />
            <T v="small" color={C.danger} style={{ flex: 1 }}>
              {error}
            </T>
          </View>
        ) : null}
        <Btn label={busy ? w("checkout.placing") : `${w("checkout.place")} · ${formatPrice(total, locale)}`} kind="yellow" icon="checkmark-circle" loading={busy} onPress={place} />
      </View>

      <Modal visible={picking} animationType="slide" transparent onRequestClose={() => setPicking(false)}>
        <Pressable style={st.scrim} onPress={() => setPicking(false)} />
        <View style={[st.sheet, { paddingBottom: insets.bottom + 10 }]}>
          <View style={st.grab} />
          <T v="h3" center style={{ marginBottom: 8 }}>
            {t("checkout.choose")}
          </T>
          <FlatList
            data={COUNTRIES}
            keyExtractor={(c) => c}
            renderItem={({ item }) => {
              const on = item === form.country;
              return (
                <Press
                  haptic
                  onPress={() => {
                    set("country")(item);
                    setPicking(false);
                  }}
                  style={[st.country, { flexDirection: row }, on && { backgroundColor: C.yellow }]}
                >
                  <T style={{ flex: 1, fontFamily: on ? F.bodySemi : F.body }}>{item === "Other" ? w("checkout.otherCountry") : countryLabel(item, locale)}</T>
                  <T v="caption" color={C.muted}>
                    {formatPrice(shippingFee(item, 0), locale)}
                  </T>
                  {on ? <Icon name="checkmark-circle" size={20} /> : null}
                </Press>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function Section({ icon, title }: { icon: React.ComponentProps<typeof Icon>["name"]; title: string }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
      <View style={st.secIcon}>
        <Icon name={icon} size={17} />
      </View>
      <T v="h3">{title}</T>
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, justifyContent: "space-between" }}>
      <T color={C.muted}>{label}</T>
      <T style={{ fontFamily: F.bodySemi }}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  secIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  select: { height: 52, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, alignItems: "center", paddingHorizontal: 14, gap: 10 },
  cod: { borderWidth: 1.5, borderColor: C.ink, borderRadius: R.md, padding: 14, gap: 12, alignItems: "center" },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
  hr: { height: 1, backgroundColor: C.line, marginVertical: 4 },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, paddingHorizontal: PAD, paddingTop: 12, gap: 10, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, elevation: 16, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 16 },
  err: { alignItems: "center", gap: 8, backgroundColor: "#FBEAEA", borderRadius: R.md, padding: 10 },
  codeBox: { backgroundColor: C.yellow, borderRadius: R.xl, paddingVertical: 20, paddingHorizontal: 30, gap: 4, marginTop: 10 },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { maxHeight: "72%", backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: PAD, paddingTop: 10 },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: "center", marginBottom: 12 },
  country: { alignItems: "center", gap: 10, paddingVertical: 14, paddingHorizontal: 14, borderRadius: R.md },
});
