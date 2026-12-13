// One order for the admin: progress, the next step, payment, shipping details, customer and items.
import { router, useLocalSearchParams } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Garment } from "@shared/design-art";
import { orderPoints } from "@shared/loyalty";
import { changeOrderStatus, deleteOrder, ORDER_NEXT, updateOrder } from "@/lib/admin-ops";
import { useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { fmtDate, type Order, ORDER_STEPS } from "@/lib/community";
import { countryLabel } from "@/lib/countries";
import { db } from "@/lib/firebase";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Card, EmptyState, Field, ScreenHeader, StatusChip } from "@/ui/form";
import { Btn, Icon, Press, T, useToast } from "@/ui/kit";
import { Mockup } from "@/ui/mockup";
import { ProductThumb } from "@/ui/shop";
import { C, F, PAD, R } from "@/ui/theme";

type Design = { garment: string; fabric: string; svg: string; scale?: number; views?: Record<string, string> };

export default function AdminOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { t, w, locale, row } = useI18n();
  const { isAdmin } = useAuth();
  const { product } = useCatalog();
  const toast = useToast();
  const [o, setO] = useState<Order | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [carrier, setCarrier] = useState("");
  const [trackingNo, setTrackingNo] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const load = useCallback(async () => {
    const snap = await getDoc(doc(db, "orders", id)).catch(() => null);
    const data = snap?.exists() ? ({ ...(snap.data() as Order), id: snap.id } as Order) : null;
    setO(data);
    setCarrier(data?.carrier ?? "");
    setTrackingNo(data?.trackingNo ?? "");
    setAdminNote(data?.adminNote ?? "");
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first fetch
    if (isAdmin && id) load();
  }, [isAdmin, id, load]);

  if (!isAdmin) return <Gate />;
  if (o === undefined) return <View style={{ flex: 1, backgroundColor: C.bg }}><ScreenHeader title={w("admin.sheetTitle")} /></View>;
  if (o === null)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title={w("admin.sheetTitle")} />
        <EmptyState icon="document-outline" title={w("admin.orderMissing")}>
          <Btn label={w("admin.backDashboard")} kind="yellow" onPress={() => router.back()} />
        </EmptyState>
      </View>
    );

  const price = (n: number) => formatPrice(n, locale);
  const next = ORDER_NEXT[o.status];
  const reached = ORDER_STEPS.indexOf(o.status as (typeof ORDER_STEPS)[number]);
  const when = (s: string) => o.history?.filter((h) => h.status === s).pop()?.at;
  const earned = orderPoints((o.subtotal ?? 0) - (o.discount ?? 0));

  const run = async (key: string, f: () => Promise<Partial<Order> | void>, done = w("admin.saved")) => {
    setBusy(key);
    try {
      const patch = await f();
      setO((x) => (x ? { ...x, ...(patch ?? {}) } : x));
      toast(done, "checkmark-circle");
    } catch {
      toast(w("admin.errSave"), "alert-circle");
    }
    setBusy(null);
  };
  const setStatus = (s: string) => run(s, () => changeOrderStatus(o.id, s));
  const cancel = () =>
    Alert.alert(w("admin.cancelOrder"), w("admin.cancelConfirm"), [
      { text: w("admin.cancel"), style: "cancel" },
      { text: w("admin.cancelOrder"), style: "destructive", onPress: () => setStatus("cancelled") },
    ]);
  const remove = () =>
    Alert.alert(w("admin.deleteOrder"), w("admin.deleteConfirm"), [
      { text: w("admin.cancel"), style: "cancel" },
      {
        text: w("admin.yesDelete"),
        style: "destructive",
        onPress: async () => {
          try {
            await deleteOrder(o);
            toast(w("admin.orderDeleted"), "trash-outline");
            router.back();
          } catch {
            toast(w("admin.errSave"), "alert-circle");
          }
        },
      },
    ]);
  const phone = (o.phone ?? "").replace(/[^\d+]/g, "");

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={`#${o.code}`} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: PAD, paddingTop: 4, paddingBottom: insets.bottom + 40, gap: 14 }}>
        {/* status + next step */}
        <View style={st.hero}>
          <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
            <T v="caption" color="rgba(255,255,255,0.6)" style={{ flex: 1 }}>
              {w("admin.orderEyebrow")} · {fmtDate(o.createdAt, locale)}
            </T>
            <StatusChip status={o.status} />
          </View>
          <T v="h1" color={C.white}>
            {price(o.total)}
          </T>
          <View style={{ flexDirection: row, gap: 6 }}>
            {ORDER_STEPS.map((s, i) => (
              <View key={s} style={{ flex: 1, gap: 6 }}>
                <View style={[st.bar, i <= reached && o.status !== "cancelled" && { backgroundColor: C.yellow }]} />
                <T v="caption" color={i <= reached && o.status !== "cancelled" ? C.white : "rgba(255,255,255,0.45)"} numberOfLines={1}>
                  {w(`admin.flow.${s}`)}
                </T>
                {when(s) ? (
                  <T v="caption" color="rgba(255,255,255,0.45)" style={{ fontSize: 9 }}>
                    {fmtDate(when(s)!, locale)}
                  </T>
                ) : null}
              </View>
            ))}
          </View>
          {next ? <Btn kind="yellow" icon="arrow-forward-circle-outline" label={w(`admin.next.${next}`)} loading={busy === next} onPress={() => setStatus(next)} /> : null}
          <View style={{ flexDirection: row, gap: 8 }}>
            {o.status === "cancelled" ? (
              <Btn small kind="light" icon="refresh" label={w("admin.reopen")} loading={busy === "new"} onPress={() => setStatus("new")} style={{ flex: 1 }} />
            ) : o.status !== "delivered" ? (
              <Btn small kind="light" icon="close-circle-outline" label={w("admin.cancelOrder")} onPress={cancel} style={{ flex: 1 }} />
            ) : null}
            <Btn small kind="light" icon="trash-outline" label={w("admin.deleteOrder")} onPress={remove} style={{ flex: 1 }} />
          </View>
        </View>

        {/* payment */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
            <Icon name={o.paid ? "checkmark-circle" : "cash-outline"} size={22} />
            <View style={{ flex: 1 }}>
              <T v="title">{o.paid ? w("admin.paid") : w("admin.unpaid")}</T>
              <T v="caption" color={C.muted}>
                {w("admin.payment")}: {w("admin.cod")}
              </T>
            </View>
            {o.status !== "cancelled" ? (
              <Btn small kind={o.paid ? "outline" : "ink"} label={o.paid ? w("admin.markUnpaid") : w("admin.markPaid")} loading={busy === "paid"} onPress={() => run("paid", async () => {
                await updateOrder(o.id, { paid: !o.paid });
                return { paid: !o.paid };
              })} />
            ) : null}
          </View>
          {o.userId ? (
            <T v="small" color={C.muted}>
              {o.pointsAwarded ? w("admin.pointsEarnedDone", { points: o.pointsAwarded }) : o.status !== "cancelled" && earned > 0 ? w("admin.pointsOnDelivery", { points: earned }) : w("admin.member")}
            </T>
          ) : (
            <T v="small" color={C.muted}>
              {w("admin.guest")}
            </T>
          )}
        </Card>

        {/* customer */}
        <Card style={{ gap: 6 }}>
          <T v="label" color={C.muted}>
            {w("admin.customer")}
          </T>
          <T v="h3">{o.name}</T>
          <T v="small" selectable>
            {o.email}
            {o.phone ? `  ·  ${o.phone}` : ""}
          </T>
          <T v="small" color={C.muted} selectable>
            {[o.address, o.city, o.country ? countryLabel(o.country, locale) : ""].filter(Boolean).join(locale === "ar" ? "، " : ", ")}
          </T>
          {o.notes ? (
            <T v="small" style={st.note}>
              “{o.notes}”
            </T>
          ) : null}
          <View style={{ flexDirection: row, gap: 8, marginTop: 6, flexWrap: "wrap" }}>
            {phone ? <Btn small kind="outline" icon="call-outline" label={w("admin.call")} onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
            {phone ? <Btn small kind="outline" icon="logo-whatsapp" label="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/^\+/, "")}`)} /> : null}
            <Btn small kind="outline" icon="mail-outline" label={w("admin.email")} onPress={() => Linking.openURL(`mailto:${o.email}?subject=Cliché ${o.code}`)} />
          </View>
        </Card>

        {/* items */}
        <Card style={{ gap: 12 }}>
          <T v="label" color={C.muted}>
            {t2(t("admin.items"), o.items.reduce((s, it) => s + it.qty, 0))}
          </T>
          {o.items.map((it, i) => {
            const d = it.design as Design | undefined;
            const p = product(it.slug);
            return (
              <View key={i} style={{ flexDirection: row, gap: 12, alignItems: "center" }}>
                <View style={st.thumb}>
                  {d?.svg ? (
                    <Mockup garment={d.garment as Garment} fabric={d.fabric} art={d.svg} scale={d.scale} width={60} />
                  ) : p ? (
                    <ProductThumb p={p} size={60} />
                  ) : (
                    <Icon name="shirt-outline" size={22} color={C.faint} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <T v="title" numberOfLines={2}>
                    {tx(it.name as never, locale) || it.slug}
                  </T>
                  <T v="caption" color={C.muted}>
                    {[it.size && `${w("admin.size")}: ${it.size}`, `${w("admin.qty")}: ${it.qty}`, d?.svg ? `✦ ${w("admin.custom")}` : ""].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <T v="title">{price(it.price * it.qty)}</T>
              </View>
            );
          })}
          <View style={st.sum}>
            <Line label={w("admin.subtotal")} value={price(o.subtotal ?? 0)} />
            <Line label={w("admin.shipping")} value={o.shipping ? price(o.shipping) : w("admin.freeShipping")} />
            {o.discount ? <Line label={`${w("admin.pointsDiscount")} (${o.pointsUsed})`} value={`− ${price(o.discount)}`} /> : null}
            <Line label={w("admin.col.total")} value={price(o.total)} bold />
          </View>
        </Card>

        {/* fulfilment */}
        <Card style={{ gap: 12 }}>
          <T v="label" color={C.muted}>
            {w("admin.fulfilment")}
          </T>
          <Field label={w("admin.carrier")} value={carrier} onChangeText={setCarrier} />
          <Field label={w("admin.trackingNo")} value={trackingNo} onChangeText={setTrackingNo} ltr autoCapitalize="characters" />
          <T v="caption" color={C.muted}>
            {w("admin.trackingHint")}
          </T>
          <Field label={w("admin.adminNote")} placeholder={w("admin.adminNotePh")} value={adminNote} onChangeText={setAdminNote} multiline />
          <Btn
            label={w("admin.save")}
            icon="save-outline"
            loading={busy === "ship"}
            disabled={carrier === (o.carrier ?? "") && trackingNo === (o.trackingNo ?? "") && adminNote === (o.adminNote ?? "")}
            onPress={() =>
              run("ship", async () => {
                const patch = { carrier: carrier.trim(), trackingNo: trackingNo.trim(), adminNote: adminNote.trim() };
                await updateOrder(o.id, patch);
                return patch;
              })
            }
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const t2 = (label: string, n: number) => `${label} (${n})`;

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, justifyContent: "space-between" }}>
      <T v={bold ? "title" : "small"} color={bold ? C.ink : C.muted}>
        {label}
      </T>
      <T v={bold ? "title" : "small"} style={bold ? { fontFamily: F.heading } : undefined}>
        {value}
      </T>
    </View>
  );
}

function Gate() {
  const { w } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("admin.title")} />
      <EmptyState icon="lock-closed-outline" title={w("admin.noAccess")} text={w("admin.noAccessText")}>
        <Press onPress={() => router.replace("/account")}>
          <T v="title">{w("admin.backAccount")}</T>
        </Press>
      </EmptyState>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.ink, borderRadius: R.xl, padding: 18, gap: 14 },
  bar: { height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.18)" },
  note: { backgroundColor: C.soft, borderRadius: R.sm, padding: 10, marginTop: 4 },
  thumb: { width: 60, height: 68, borderRadius: R.sm, backgroundColor: C.soft, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  sum: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, gap: 6 },
});
