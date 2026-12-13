// "Pass it on": free pre-loved pieces. Approved listings are public; asking for one writes a listingRequest
// the owner can accept from their account (same collections and rules as the website).
import { Image } from "expo-image";
import { router } from "expo-router";
import { addDoc, collection, where } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { CONDITIONS, fetchList, fmtDate, type Listing } from "@/lib/community";
import { db } from "@/lib/firebase";
import { tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { HRow } from "@/ui/HRow";
import { EmptyState, Field, ScreenHeader } from "@/ui/form";
import { Btn, Chip, Icon, Press, T, useToast } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

export default function SecondHand() {
  const insets = useSafeAreaInsets();
  const { w, locale, row } = useI18n();
  const { user, name } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Listing[] | null>(null);
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [asking, setAsking] = useState<Listing | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      setItems(await fetchList<Listing>("listings", where("status", "in", ["approved", "given"])));
    } catch {
      setItems([]);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  const shown = useMemo(() => (items ?? []).filter((l) => filter === "all" || l.condition === filter), [items, filter]);
  const give = () => (user ? router.push("/give") : router.navigate("/account"));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("secondhand.title")} />
      <FlatList
        data={shown}
        keyExtractor={(l) => l.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, flexDirection: row }}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 110, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 4, marginHorizontal: -PAD }}>
            <View style={[st.hero, { marginHorizontal: PAD }]}>
              <T v="label" color={C.ink}>
                {w("secondhand.eyebrow")}
              </T>
              <T v="h1">{w("secondhand.title")}</T>
              <T color={C.ink2}>{w("secondhand.subtitle")}</T>
              <View style={{ flexDirection: row, gap: 8, marginTop: 6 }}>
                {[1, 2, 3].map((n) => (
                  <View key={n} style={st.stepPill}>
                    <T v="caption" style={{ fontFamily: F.bodySemi }} numberOfLines={1}>
                      {n}. {w(`secondhand.step${n}Title`)}
                    </T>
                  </View>
                ))}
              </View>
            </View>
            <HRow>
              {["all", ...CONDITIONS].map((c) => (
                <Chip key={c} label={c === "all" ? w("secondhand.all") : w(`secondhand.conditions.${c}`)} active={filter === c} onPress={() => setFilter(c)} />
              ))}
            </HRow>
          </View>
        }
        ListEmptyComponent={
          items === null ? (
            <T center color={C.muted} style={{ paddingVertical: 40 }}>
              {w("common.loading")}
            </T>
          ) : (
            <EmptyState icon="heart-outline" title={w("secondhand.emptyTitle")} text={w("secondhand.empty")} />
          )
        }
        renderItem={({ item: l }) => {
          const own = user?.uid === l.userId;
          const done = l.status === "given";
          return (
            <View style={st.card}>
              <View style={st.photo}>
                {l.photo ? (
                  <Image source={l.photo} style={[StyleSheet.absoluteFill, done && { opacity: 0.45 }]} contentFit="cover" />
                ) : (
                  <Icon name="shirt-outline" size={40} color={C.faint} />
                )}
                <View style={[st.cond, row === "row" ? { left: 8 } : { right: 8 }]}>
                  <T v="caption" style={{ fontFamily: F.bodySemi }}>
                    {w(`secondhand.conditions.${l.condition}`)}
                  </T>
                </View>
                {l.size && l.size !== "—" ? (
                  <View style={[st.size, row === "row" ? { right: 8 } : { left: 8 }]}>
                    <T v="caption" color={C.white} style={{ fontFamily: F.bodyBold }}>
                      {l.size}
                    </T>
                  </View>
                ) : null}
                {done ? (
                  <View style={st.given}>
                    <T v="label">{w("secondhand.given")}</T>
                  </View>
                ) : null}
              </View>
              <View style={{ padding: 10, gap: 3, flex: 1 }}>
                <T v="title" numberOfLines={1}>
                  {l.titles ? tx(l.titles, locale) : l.title}
                </T>
                <T v="caption" color={C.muted} numberOfLines={1}>
                  {l.cities ? tx(l.cities, locale) : l.city} · {fmtDate(l.createdAt, locale)}
                </T>
                <View style={{ marginTop: "auto", paddingTop: 8 }}>
                  {done ? null : own ? (
                    <T v="caption" color={C.muted}>
                      {w("secondhand.mine")}
                    </T>
                  ) : sent.has(l.id) ? (
                    <View style={{ flexDirection: row, alignItems: "center", gap: 4 }}>
                      <Icon name="checkmark-circle" size={16} />
                      <T v="caption" style={{ fontFamily: F.bodySemi }}>
                        {w("secondhand.requested")}
                      </T>
                    </View>
                  ) : (
                    <Btn small label={w("secondhand.request")} onPress={() => (user ? setAsking(l) : router.navigate("/account"))} style={{ height: 36 }} />
                  )}
                </View>
              </View>
            </View>
          );
        }}
      />

      <Press haptic onPress={give} style={[st.fab, { bottom: insets.bottom + 22, flexDirection: row }]}>
        <Icon name="add" size={22} />
        <T v="title">{w("secondhand.post")}</T>
      </Press>

      <RequestSheet
        listing={asking}
        onClose={() => setAsking(null)}
        onSend={async (message, contact) => {
          if (!asking || !user) return;
          try {
            await addDoc(collection(db, "listingRequests"), {
              listingId: asking.id,
              listingTitle: asking.title,
              ownerId: asking.userId,
              userId: user.uid,
              userName: name,
              message,
              contact,
              status: "pending",
              createdAt: Date.now(),
            });
            setSent((s) => new Set(s).add(asking.id));
            setAsking(null);
            toast(w("secondhand.requested"), "heart");
          } catch {
            toast(w("checkout.error"), "alert-circle");
          }
        }}
      />
    </View>
  );
}

function RequestSheet({ listing, onClose, onSend }: { listing: Listing | null; onClose: () => void; onSend: (message: string, contact: string) => Promise<void> }) {
  const insets = useSafeAreaInsets();
  const { w, locale, row } = useI18n();
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal visible={!!listing} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={st.grab} />
          {listing ? (
            <View style={{ flexDirection: row, gap: 12, alignItems: "center" }}>
              <View style={st.thumb}>{listing.photo ? <Image source={listing.photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
              <View style={{ flex: 1 }}>
                <T v="label" color={C.muted}>
                  {w("secondhand.request")}
                </T>
                <T v="h3" numberOfLines={2}>
                  {listing.titles ? tx(listing.titles, locale) : listing.title}
                </T>
              </View>
            </View>
          ) : null}
          <Field label={w("secondhand.message")} value={message} onChangeText={setMessage} placeholder={w("secondhand.messagePh")} multiline />
          <Field label={w("secondhand.contact")} value={contact} onChangeText={setContact} ltr placeholder="+970 / email" autoCapitalize="none" />
          <T v="caption" color={C.muted}>
            {w("secondhand.contactHint")}
          </T>
          <Btn
            label={w("secondhand.send")}
            kind="yellow"
            icon="paper-plane"
            loading={busy}
            disabled={!message.trim() || contact.trim().length < 5}
            onPress={async () => {
              setBusy(true);
              await onSend(message.trim(), contact.trim());
              setBusy(false);
              setMessage("");
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.yellow, borderRadius: R.xl, padding: 20, gap: 6 },
  stepPill: { flex: 1, backgroundColor: "rgba(255,255,255,0.65)", borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 6, alignItems: "center" },
  card: { flex: 1, maxWidth: "48.5%", backgroundColor: C.card, borderRadius: R.lg, overflow: "hidden", borderWidth: 1, borderColor: C.line },
  photo: { aspectRatio: 0.85, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  cond: { position: "absolute", top: 8, backgroundColor: "rgba(255,255,255,0.95)", borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 },
  size: { position: "absolute", top: 8, minWidth: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  given: { position: "absolute", backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 6, transform: [{ rotate: "-6deg" }] },
  fab: { position: "absolute", alignSelf: "center", alignItems: "center", gap: 8, backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 22, height: 54, elevation: 10, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, padding: PAD, paddingTop: 10, gap: 14 },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: "center" },
  thumb: { width: 60, height: 74, borderRadius: R.md, backgroundColor: C.soft, overflow: "hidden" },
});
