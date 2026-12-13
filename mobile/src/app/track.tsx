// Order tracking through the website's /api/track: order code + the phone or email used at checkout.
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { api, fmtDate, ORDER_STEPS, type Tracked } from "@/lib/community";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Card, Field, ScreenHeader, StatusChip } from "@/ui/form";
import { Btn, Icon, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

export default function Track() {
  const params = useLocalSearchParams<{ code?: string; contact?: string }>();
  const { w, locale, row } = useI18n();
  const [code, setCode] = useState(params.code ?? "");
  const [contact, setContact] = useState(params.contact ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Tracked | null>(null);

  async function search(c = code, k = contact) {
    if (c.trim().length < 4 || k.trim().length < 4) return;
    setBusy(true);
    setError("");
    try {
      setOrder(await api<Tracked>("/api/track", { code: c.trim(), contact: k.trim() }));
    } catch (e) {
      setError(w((e as Error).message === "notFound" ? "track.notFound" : "track.error"));
    } finally {
      setBusy(false);
    }
  }

  // Opened from checkout or "my orders": look it up straight away.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- look the order up once, on open
    if (params.code && params.contact) search(params.code, params.contact);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on open
  }, []);

  const reached = order ? ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]) : -1;
  const at = (s: string) => order?.history.find((h) => h.status === s)?.at;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("track.eyebrow")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60, gap: 16 }} keyboardShouldPersistTaps="handled">
          {!order ? (
            <>
              <View style={{ gap: 6 }}>
                <T v="h1">{w("track.title")}</T>
                <T color={C.muted}>{w("track.subtitle")}</T>
              </View>
              <Card style={{ gap: 14 }}>
                <Field label={w("track.code")} value={code} onChangeText={setCode} ltr autoCapitalize="characters" placeholder="CL-XXXXXX" icon="pricetag-outline" />
                <Field label={w("track.contact")} value={contact} onChangeText={setContact} ltr autoCapitalize="none" keyboardType="email-address" icon="call-outline" />
                {error ? (
                  <View style={[st.err, { flexDirection: row }]}>
                    <Icon name="alert-circle" size={17} color={C.danger} />
                    <T v="small" color={C.danger} style={{ flex: 1 }}>
                      {error}
                    </T>
                  </View>
                ) : null}
                <Btn label={busy ? w("track.searching") : w("track.submit")} icon="search" loading={busy} disabled={code.trim().length < 4 || contact.trim().length < 4} onPress={() => search()} />
              </Card>
            </>
          ) : (
            <>
              {/* Header card */}
              <View style={st.hero}>
                <T v="label" color={C.yellow}>
                  {w("track.hello", { name: order.name })}
                </T>
                <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <T v="h1" color={C.white} selectable style={{ letterSpacing: 1.5 }}>
                    {order.code}
                  </T>
                  <StatusChip status={order.status} />
                </View>
                <T v="small" color="rgba(255,255,255,0.65)">
                  {w("track.placed")}: {fmtDate(order.createdAt, locale)}
                </T>
                {order.status !== "cancelled" && w(`track.hint.${order.status}`) !== `track.hint.${order.status}` ? (
                  <T color={C.white} style={{ marginTop: 6 }}>
                    {w(`track.hint.${order.status}`)}
                  </T>
                ) : null}
              </View>

              {/* Timeline */}
              {order.status === "cancelled" ? (
                <Card>
                  <T>{w("track.cancelled")}</T>
                </Card>
              ) : (
                <Card style={{ gap: 0 }}>
                  {ORDER_STEPS.map((s, i) => {
                    const on = i <= reached;
                    const last = i === ORDER_STEPS.length - 1;
                    const when = at(s);
                    return (
                      <View key={s} style={{ flexDirection: row, gap: 14 }}>
                        <View style={{ alignItems: "center" }}>
                          <View style={[st.dot, on && st.dotOn, i === reached && st.dotNow]}>{on ? <Icon name="checkmark" size={14} color={i === reached ? C.ink : C.yellow} /> : null}</View>
                          {!last ? <View style={[st.rail, i < reached && { backgroundColor: C.ink }]} /> : null}
                        </View>
                        <View style={{ flex: 1, paddingBottom: last ? 0 : 22 }}>
                          <T v="title" color={on ? C.ink : C.faint}>
                            {w(`status.${s}`)}
                          </T>
                          {when ? (
                            <T v="caption" color={C.muted}>
                              {fmtDate(when, locale)}
                            </T>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </Card>
              )}

              {order.carrier || order.trackingNo ? (
                <Card style={{ gap: 6 }}>
                  {order.carrier ? <Row label={w("track.carrier")} value={order.carrier} /> : null}
                  {order.trackingNo ? <Row label={w("track.trackingNo")} value={order.trackingNo} /> : null}
                </Card>
              ) : null}

              {/* Items + money */}
              <Card style={{ gap: 10 }}>
                <T v="h3">{w("track.items")}</T>
                {order.items.map((i, n) => (
                  <View key={n} style={{ flexDirection: row, gap: 8 }}>
                    <T v="small" style={{ flex: 1 }} numberOfLines={2}>
                      {i.qty} × {i.custom ? w("track.custom") : tx(i.name as Record<string, string>, locale)}
                      {i.size ? ` · ${i.size}` : ""}
                    </T>
                    <T v="small">{formatPrice(i.price * i.qty, locale)}</T>
                  </View>
                ))}
                <View style={st.hr} />
                <Row label={w("track.subtotal")} value={formatPrice(order.subtotal, locale)} />
                {order.discount ? <Row label={w("track.discount")} value={`− ${formatPrice(order.discount, locale)}`} /> : null}
                <Row label={w("track.shipping")} value={order.shipping ? formatPrice(order.shipping, locale) : w("track.free")} />
                <View style={st.hr} />
                <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center" }}>
                  <T v="h3">{w("track.total")}</T>
                  <T v="h2">{formatPrice(order.total, locale)}</T>
                </View>
                <T v="caption" color={C.muted}>
                  {w("track.cod")} · {order.paid ? w("track.paid") : w("track.unpaid")}
                </T>
              </Card>

              <Btn label={w("track.another")} kind="outline" icon="refresh" onPress={() => setOrder(null)} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, justifyContent: "space-between", gap: 10 }}>
      <T color={C.muted}>{label}</T>
      <T style={{ fontFamily: F.bodySemi }} selectable>
        {value}
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  err: { alignItems: "center", gap: 8, backgroundColor: "#FBEAEA", borderRadius: R.md, padding: 10 },
  hero: { backgroundColor: C.ink, borderRadius: R.xl, padding: 22, gap: 6 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: C.ink, borderColor: C.ink },
  dotNow: { backgroundColor: C.yellow, borderColor: C.ink },
  rail: { width: 2, flex: 1, backgroundColor: C.line, marginVertical: 2 },
  hr: { height: 1, backgroundColor: C.line, marginVertical: 4 },
});
