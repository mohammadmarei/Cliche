// Account: sign in / sign up, then points, orders, pickups and giveaways — the same data as the website.
import { router } from "expo-router";
import { doc, updateDoc } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { POINTS_BLOCK, pointsWorth } from "@shared/loyalty";
import { piecesLabel } from "@/i18n/strings";
import { authErrorKey, useAuth } from "@/lib/auth";
import { fetchList, fmtDate, type Listing, type ListingRequest, mine, type Order, type Pickup } from "@/lib/community";
import { db } from "@/lib/firebase";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Card, Field, StatusChip } from "@/ui/form";
import { Btn, Icon, type IconName, Press, T, useToast } from "@/ui/kit";
import { C, F, PAD, R, TAB_SPACE } from "@/ui/theme";

export default function AccountScreen() {
  const { user, ready } = useAuth();
  const insets = useSafeAreaInsets();
  const [tick, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const loaded = useCallback(() => setRefreshing(false), []);
  if (!ready) return <View style={{ flex: 1 }} />;
  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 12) + TAB_SPACE, paddingHorizontal: PAD, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        user ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setTick((n) => n + 1);
            }}
          />
        ) : undefined
      }
    >
      {user ? <Dashboard tick={tick} onLoaded={loaded} /> : <AuthForm />}
    </ScrollView>
  );
}

// ---------- signed out ----------
function AuthForm() {
  const { w, row } = useI18n();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (mode === "in") await signIn(email, password);
      else await signUp(name || email.split("@")[0], email, password);
    } catch (e) {
      setError(w(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const perks: [IconName, string, string][] = [
    ["sparkles", "account.perk1Title", "account.perk1Text"],
    ["sync", "account.perk2Title", "account.perk2Text"],
    ["heart", "account.perk3Title", "account.perk3Text"],
  ];

  return (
    <>
      <View style={st.hero}>
        <T v="label" color={C.yellow}>
          {w("account.panelTitle")}
        </T>
        <T v="h1" color={C.white}>
          {mode === "in" ? w("account.welcomeBack") : w("account.join")}
        </T>
        <T color="rgba(255,255,255,0.7)">{mode === "in" ? w("account.welcomeText") : w("account.joinText")}</T>
        <View style={{ gap: 12, marginTop: 10 }}>
          {perks.map(([icon, title, text]) => (
            <View key={title} style={{ flexDirection: row, gap: 12, alignItems: "center" }}>
              <View style={st.perkIcon}>
                <Icon name={icon} size={16} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="title" color={C.white}>
                  {w(title)}
                </T>
                <T v="caption" color="rgba(255,255,255,0.6)">
                  {w(text)}
                </T>
              </View>
            </View>
          ))}
        </View>
      </View>

      <Card style={{ gap: 14 }}>
        <View style={[st.switch, { flexDirection: row }]}>
          {(["in", "up"] as const).map((m) => (
            <Press key={m} haptic onPress={() => { setMode(m); setError(""); }} style={[st.switchBtn, mode === m && st.switchOn]}>
              <T v="title" center color={mode === m ? C.white : C.ink}>
                {m === "in" ? w("account.signIn") : w("account.signUp")}
              </T>
            </Press>
          ))}
        </View>
        {mode === "up" ? <Field label={w("account.name")} value={name} onChangeText={setName} icon="person-outline" autoComplete="name" /> : null}
        <Field label={w("account.email")} value={email} onChangeText={setEmail} ltr icon="mail-outline" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <View>
          <Field label={w("account.password")} value={password} onChangeText={setPassword} ltr icon="lock-closed-outline" secureTextEntry={!show} autoCapitalize="none" />
          <Press onPress={() => setShow((s) => !s)} style={[st.eye, row === "row" ? { right: 12 } : { left: 12 }]} accessibilityLabel={show ? w("account.hide") : w("account.show")}>
            <Icon name={show ? "eye-off-outline" : "eye-outline"} size={19} color={C.muted} />
          </Press>
          {mode === "up" ? (
            <T v="caption" color={C.muted} style={{ marginTop: 6 }}>
              {w("account.passwordHint")}
            </T>
          ) : null}
        </View>
        {error ? (
          <View style={[st.err, { flexDirection: row }]}>
            <Icon name="alert-circle" size={17} color={C.danger} />
            <T v="small" color={C.danger} style={{ flex: 1 }}>
              {error}
            </T>
          </View>
        ) : null}
        <Btn
          label={busy ? w("account.wait") : mode === "in" ? w("account.signIn") : w("account.signUp")}
          loading={busy}
          disabled={!email.includes("@") || password.length < 6 || (mode === "up" && name.trim().length < 2)}
          onPress={submit}
        />
      </Card>

      <Press onPress={() => router.push("/track")} style={[st.linkRow, { flexDirection: row }]}>
        <Icon name="navigate-outline" size={20} />
        <T v="title" style={{ flex: 1 }}>
          {w("account.trackOrder")}
        </T>
        <Icon name="chevron-forward" size={18} color={C.muted} />
      </Press>
    </>
  );
}

// ---------- signed in ----------
type Data = { orders: Order[]; pickups: Pickup[]; listings: Listing[]; requests: ListingRequest[] };

function Dashboard({ tick, onLoaded }: { tick: number; onLoaded: () => void }) {
  const { t, w, locale, row } = useI18n();
  const { user, profile, name, signOut, isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const uid = user!.uid;

  const load = useCallback(async () => {
    const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
    const [orders, pickups, listings, requests] = await Promise.all([
      safe(fetchList<Order>("orders", mine("userId", uid))),
      safe(fetchList<Pickup>("recycleRequests", mine("userId", uid))),
      safe(fetchList<Listing>("listings", mine("userId", uid))),
      safe(fetchList<ListingRequest>("listingRequests", mine("ownerId", uid))),
    ]);
    setData({ orders, pickups, listings, requests });
    onLoaded();
  }, [uid, onLoaded]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on open and on pull-to-refresh
    load();
  }, [load, tick]);

  const points = profile?.points ?? 0;
  const left = POINTS_BLOCK - (points % POINTS_BLOCK);

  const quick: [IconName, string, string, () => void][] = [
    ["sync", "account.qaRecycle", "account.qaRecycleText", () => router.push("/pickup")],
    ["heart-outline", "account.qaGive", "account.qaGiveText", () => router.push("/secondhand")],
    ["qr-code-outline", "scan.title", "eco.scanText", () => router.push("/scan")],
    ["navigate-outline", "account.trackOrder", "track.subtitle", () => router.push("/track")],
  ];

  return (
    <>
      <View style={{ flexDirection: row, alignItems: "center", gap: 12 }}>
        <View style={st.avatar}>
          <T v="h2">{(name[0] ?? "C").toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="small" color={C.muted}>
            {w("account.hello")}
          </T>
          <T v="h2" numberOfLines={1}>
            {name}
          </T>
        </View>
      </View>

      {isAdmin ? (
        <Press haptic onPress={() => router.push("/admin")} style={[st.admin, { flexDirection: row }]}>
          <View style={st.adminIcon}>
            <Icon name="speedometer-outline" size={22} color={C.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="title" color={C.white}>
              {w("admin.title")}
            </T>
            <T v="caption" color="rgba(255,255,255,0.65)">
              {t("admin.openText")}
            </T>
          </View>
          <Icon name={row === "row" ? "chevron-forward" : "chevron-back"} size={18} color={C.yellow} />
        </Press>
      ) : null}

      {/* Points */}
      <View style={st.points}>
        <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <T v="label">{w("account.points")}</T>
            <T style={{ fontFamily: F.display, fontSize: 52, lineHeight: 64 }}>{points}</T>
          </View>
          <View style={st.pointsBadge}>
            <Icon name="sparkles" size={22} color={C.yellow} />
          </View>
        </View>
        <T v="title">{w("account.pointsWorth", { worth: formatPrice(pointsWorth(points), locale) })}</T>
        <View style={[st.track, { flexDirection: row }]}>
          <View style={[st.fill, { width: `${((points % POINTS_BLOCK) / POINTS_BLOCK) * 100}%` }]} />
        </View>
        <T v="caption">{w("account.pointsNext", { left })}</T>
      </View>

      {/* Quick actions */}
      <View style={{ flexDirection: row, flexWrap: "wrap", gap: 10 }}>
        {quick.map(([icon, title, text, go]) => (
          <Press key={title} haptic onPress={go} style={st.quick}>
            <View style={st.quickIcon}>
              <Icon name={icon} size={19} />
            </View>
            <T v="title" numberOfLines={1}>
              {title.startsWith("scan.") ? t("scan.title") : w(title)}
            </T>
            <T v="caption" color={C.muted} numberOfLines={2}>
              {text.startsWith("eco.") ? t("eco.scanText") : w(text)}
            </T>
          </Press>
        ))}
      </View>

      {/* Orders */}
      <Block title={w("account.orders")} icon="bag-handle-outline" count={data?.orders.length}>
        {data?.orders.map((o) => (
          <Press key={o.id} onPress={() => router.push({ pathname: "/track", params: { code: o.code, contact: o.email } })} style={[st.item, { flexDirection: row }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                <T v="title">{o.code}</T>
                <StatusChip status={o.status} />
              </View>
              <T v="caption" color={C.muted}>
                {fmtDate(o.createdAt, locale)} · {piecesLabel(o.items.reduce((n, i) => n + i.qty, 0), locale)} · {t("account.orderTap")}
              </T>
            </View>
            <T v="title" style={{ fontFamily: F.bodyBold }}>
              {formatPrice(o.total, locale)}
            </T>
            <Icon name="chevron-forward" size={16} color={C.muted} />
          </Press>
        ))}
      </Block>

      {/* Pickups */}
      <Block title={w("account.pickups")} icon="sync" count={data?.pickups.length} action={() => router.push("/pickup")}>
        {data?.pickups.map((p) => (
          <View key={p.id} style={[st.item, { flexDirection: row }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                <T v="title">{piecesLabel(p.collectedItems ?? p.items, locale)}</T>
                <StatusChip status={p.status} />
              </View>
              <T v="caption" color={C.muted}>
                {p.city} · {fmtDate(p.createdAt, locale)}
              </T>
            </View>
            <T v="title">+{p.points ?? 0} ✦</T>
          </View>
        ))}
      </Block>

      {/* My giveaways */}
      <Block title={w("account.listings")} icon="heart-outline" count={data?.listings.length} action={() => router.push("/secondhand")}>
        {data?.listings.map((l) => (
          <View key={l.id} style={[st.item, { flexDirection: row }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="title" numberOfLines={1}>
                {l.titles ? tx(l.titles, locale) : l.title}
              </T>
              <StatusChip status={l.status} />
            </View>
            {l.status === "approved" ? (
              <Btn
                small
                kind="outline"
                label={w("account.markGiven")}
                onPress={async () => {
                  await updateDoc(doc(db, "listings", l.id), { status: "given" }).catch(() => {});
                  load();
                }}
              />
            ) : null}
          </View>
        ))}
      </Block>

      {/* Requests on my giveaways */}
      {data?.requests.length ? (
        <Block title={w("account.requestsOnMine")} icon="mail-unread-outline" count={data.requests.length}>
          {data.requests.map((r) => (
            <View key={r.id} style={[st.item, { gap: 8 }]}>
              <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                <T v="title" style={{ flex: 1 }} numberOfLines={1}>
                  {r.userName} · {r.listingTitle}
                </T>
                <StatusChip status={r.status} />
              </View>
              {r.message ? <T v="small" color={C.ink2}>“{r.message}”</T> : null}
              {r.status === "accepted" && r.contact ? (
                <T v="title" selectable>
                  {r.contact}
                </T>
              ) : null}
              {r.status === "pending" ? (
                <Btn
                  small
                  kind="yellow"
                  icon="checkmark"
                  label={w("account.accept")}
                  onPress={async () => {
                    try {
                      await updateDoc(doc(db, "listingRequests", r.id), { status: "accepted" });
                      toast(w("status.accepted"));
                    } catch {
                      toast(w("checkout.error"), "alert-circle");
                    }
                    load();
                  }}
                />
              ) : null}
            </View>
          ))}
        </Block>
      ) : null}

      <Btn label={w("account.signOut")} kind="outline" icon="log-out-outline" onPress={() => signOut()} style={{ marginTop: 8 }} />
    </>
  );
}

function Block({ title, icon, count, action, children }: { title: string; icon: IconName; count?: number; action?: () => void; children: React.ReactNode }) {
  const { w, row } = useI18n();
  return (
    <Card style={{ gap: 4, padding: 14 }}>
      <View style={{ flexDirection: row, alignItems: "center", gap: 10, marginBottom: 6 }}>
        <Icon name={icon} size={19} />
        <T v="h3" style={{ flex: 1 }}>
          {title}
        </T>
        {count ? (
          <View style={st.count}>
            <T v="caption">{count}</T>
          </View>
        ) : null}
        {action ? (
          <Press haptic onPress={action} style={st.add}>
            <Icon name="add" size={18} />
          </Press>
        ) : null}
      </View>
      {count === undefined ? (
        <T v="small" color={C.faint}>
          {w("common.loading")}
        </T>
      ) : count === 0 ? (
        <T v="small" color={C.muted}>
          {w("account.none")}
        </T>
      ) : (
        children
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  admin: { alignItems: "center", gap: 12, backgroundColor: C.ink, borderRadius: R.lg, padding: 14 },
  adminIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: C.ink, borderRadius: R.xl, padding: 22, gap: 6 },
  perkIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  switch: { backgroundColor: C.soft, borderRadius: R.pill, padding: 4 },
  switchBtn: { flex: 1, height: 42, borderRadius: R.pill, alignItems: "center", justifyContent: "center" },
  switchOn: { backgroundColor: C.ink },
  eye: { position: "absolute", top: 36, padding: 4 },
  err: { alignItems: "center", gap: 8, backgroundColor: "#FBEAEA", borderRadius: R.md, padding: 10 },
  linkRow: { alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.lg, padding: 16, borderWidth: 1, borderColor: C.line },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  points: { backgroundColor: C.yellow, borderRadius: R.xl, padding: 20, gap: 6 },
  pointsBadge: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  track: { height: 8, borderRadius: 4, backgroundColor: "rgba(0,0,0,0.12)", overflow: "hidden", marginTop: 4 },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.ink },
  quick: { width: "48.5%", backgroundColor: C.card, borderRadius: R.lg, padding: 14, gap: 4, borderWidth: 1, borderColor: C.line, minHeight: 118 },
  quickIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  item: { alignItems: "center", gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line },
  count: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: C.soft, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  add: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
});
