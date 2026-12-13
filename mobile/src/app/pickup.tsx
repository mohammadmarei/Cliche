// Home pickup request: writes a pending recycleRequests document (same as the website);
// the team adds the points to the account once the pieces are collected.
import { router } from "expo-router";
import { addDoc, collection } from "firebase/firestore";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MAX_PIECES_PER_PICKUP, pickupPoints } from "@shared/loyalty";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { km, useRecyclePoints } from "@/lib/recycle";
import { HRow } from "@/ui/HRow";
import { Card, EmptyState, Field, ScreenHeader, Stepper } from "@/ui/form";
import { Btn, Chip, Icon, Press, T } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function Pickup() {
  const insets = useSafeAreaInsets();
  const { t, w, locale, row } = useI18n();
  const { user, name: accountName } = useAuth();
  const { points } = useRecyclePoints();
  const [name, setName] = useState(accountName);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [items, setItems] = useState(3);
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");

  // Pickups run locally: suggest the cities of drop-off points within ~150 km of Ramallah.
  const cities = useMemo(() => [...new Set((points ?? []).filter((p) => km(p, { lat: 31.9, lng: 35.2 }) < 150).map((p) => p.city))], [points]);
  const days = useMemo(() => {
    const fmt = (d: Date) => {
      try {
        return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { weekday: "short", day: "numeric" }).format(d);
      } catch {
        return iso(d).slice(5);
      }
    };
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i + 1);
      return { value: iso(d), label: fmt(d) };
    });
  }, [locale]);

  const ok = name.trim().length >= 2 && /^[+\d\s()-]{6,25}$/.test(phone.trim()) && city.trim().length >= 2 && address.trim().length >= 3;

  async function submit() {
    setState("saving");
    try {
      await addDoc(collection(db, "recycleRequests"), {
        userId: user?.uid ?? null,
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        items,
        date,
        notes: notes.trim(),
        points: pickupPoints(items),
        status: "pending",
        createdAt: Date.now(),
      });
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 40 }}>
        <EmptyState icon="sync" title={w("recycle.thanks")} text={w("recycle.submitted")}>
          <View style={st.earned}>
            <T v="h2" center>
              +{pickupPoints(items)} ✦
            </T>
          </View>
          <View style={{ gap: 10, alignSelf: "stretch", paddingHorizontal: PAD, marginTop: 18 }}>
            <Btn label={t("common.done")} onPress={() => router.back()} />
            <Btn
              label={w("recycle.another")}
              kind="outline"
              onPress={() => {
                setItems(3);
                setNotes("");
                setState("idle");
              }}
            />
          </View>
        </EmptyState>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={w("recycle.requestTitle")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingVertical: PAD, paddingBottom: 140, gap: 16 }} keyboardShouldPersistTaps="handled">
          {!user ? (
            <Press onPress={() => router.navigate("/account")} style={[st.hint, { flexDirection: row }]}>
              <Icon name="sparkles" size={18} />
              <T v="small" style={{ flex: 1, fontFamily: F.bodySemi }}>
                {w("recycle.loginHint")}
              </T>
              <Icon name="chevron-forward" size={16} />
            </Press>
          ) : null}

          {/* Pieces + points */}
          <View style={[st.pieces, { marginHorizontal: PAD }]}>
            <T v="label">{w("recycle.items")}</T>
            <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between" }}>
              <Stepper value={items} onChange={setItems} max={MAX_PIECES_PER_PICKUP} />
              <View style={st.earn}>
                <Icon name="sparkles" size={15} color={C.yellow} />
                <T v="title" color={C.white}>
                  {w("recycle.earn", { points: pickupPoints(items) })}
                </T>
              </View>
            </View>
          </View>

          <Card style={{ gap: 14, marginHorizontal: PAD }}>
            <Field label={w("recycle.name")} value={name} onChangeText={setName} icon="person-outline" />
            <Field label={w("recycle.phone")} value={phone} onChangeText={setPhone} ltr keyboardType="phone-pad" placeholder="+970" icon="call-outline" />
            <Field label={w("recycle.city")} value={city} onChangeText={setCity} icon="business-outline" />
            {cities.length ? (
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: 6, marginTop: -6 }}>
                {cities.map((c) => (
                  <Chip key={c} label={c} active={c === city} onPress={() => setCity(c)} />
                ))}
              </View>
            ) : null}
            <Field label={w("recycle.address")} value={address} onChangeText={setAddress} icon="home-outline" />
          </Card>

          <View style={{ gap: 10 }}>
            <T v="label" color={C.muted} style={{ paddingHorizontal: PAD }}>
              {t("pickup.when")}
            </T>
            <HRow gap={8}>
              {[{ value: "", label: t("pickup.anyDay") }, ...days].map((d) => (
                <Chip key={d.value || "any"} label={d.label} active={date === d.value} onPress={() => setDate(d.value)} />
              ))}
            </HRow>
          </View>

          <View style={{ paddingHorizontal: PAD }}>
            <Field label={w("recycle.notes")} value={notes} onChangeText={setNotes} multiline />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {state === "error" ? (
          <T v="small" color={C.danger} center>
            {w("recycle.error")}
          </T>
        ) : null}
        <Btn label={state === "saving" ? w("recycle.sending") : w("recycle.submit")} kind="yellow" icon="sync" loading={state === "saving"} disabled={!ok} onPress={submit} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  hint: { marginHorizontal: PAD, alignItems: "center", gap: 10, backgroundColor: C.yellowSoft, borderRadius: R.lg, padding: 14 },
  pieces: { backgroundColor: C.yellow, borderRadius: R.xl, padding: 18, gap: 12 },
  earn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.ink, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 9 },
  earned: { backgroundColor: C.yellow, borderRadius: R.pill, paddingHorizontal: 26, paddingVertical: 10, marginTop: 8 },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, paddingHorizontal: PAD, paddingTop: 12, gap: 8, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, elevation: 16, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 16 },
});
