// Admin dashboard: the website's control panel reshaped for a phone. One screen, six sections picked
// from a chip row; orders open their own screen. Same Firestore data and the same operations
// (lib/admin-ops.ts), so the site and the app always agree.
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Product } from "@shared/types";
import { MAX_PIECES_PER_PICKUP, pickupPoints, pointsWorth } from "@shared/loyalty";
import { addPoints, changeOrderStatus, changePickupStatus, ORDER_NEXT, patchProduct, setListingStatus } from "@/lib/admin-ops";
import { useAuth } from "@/lib/auth";
import { fetchList, fmtDate, type Listing, type Order, type Pickup } from "@/lib/community";
import { formatPrice, tx } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Card, EmptyState, ScreenHeader, StatusChip, Stepper } from "@/ui/form";
import { HRow } from "@/ui/HRow";
import { ProductThumb } from "@/ui/shop";
import { Btn, Chip, Icon, type IconName, Press, T, useToast } from "@/ui/kit";
import { C, F, PAD, R } from "@/ui/theme";

type Section = "overview" | "orders" | "pickups" | "listings" | "products" | "users";
type UserRow = { id: string; name: string; email: string; points: number; createdAt?: number };
const SECTIONS: Section[] = ["overview", "orders", "pickups", "listings", "products", "users"];
const ICONS: Record<Section, IconName> = { overview: "grid-outline", orders: "bag-handle-outline", pickups: "refresh", listings: "heart-outline", products: "pricetags-outline", users: "people-outline" };
const ORDER_TABS = ["all", "new", "processing", "shipped", "delivered", "cancelled"];
const PICKUP_TABS = ["all", "pending", "scheduled", "collected", "rejected"];
const LISTING_TABS = ["pending", "approved", "all"];
const DAY = 864e5;

type Data = { orders: Order[]; pickups: Pickup[]; listings: Listing[]; products: Product[]; users: UserRow[] };
const EMPTY: Data = { orders: [], pickups: [], listings: [], products: [], users: [] };

async function loadAll(): Promise<Data> {
  const safe = <X,>(p: Promise<X[]>) => p.catch(() => [] as X[]);
  const [orders, pickups, listings, products, users] = await Promise.all([
    safe(fetchList<Order>("orders")),
    safe(fetchList<Pickup>("recycleRequests")),
    safe(fetchList<Listing>("listings")),
    safe(fetchList<Product>("products")),
    safe(fetchList<UserRow>("users")),
  ]);
  return { orders, pickups, listings, products, users };
}

/** Totals for the overview; `today` is passed in so this stays a pure function of the data. */
function summarize(d: Data, today: number) {
  const live = d.orders.filter((o) => o.status !== "cancelled");
  const sum = (xs: Order[]) => xs.reduce((s, o) => s + (o.total ?? 0), 0);
  const month = new Date(today);
  month.setDate(1);
  const days = Array.from({ length: 14 }, (_, k) => {
    const d0 = today - (13 - k) * DAY;
    return { label: new Date(d0).getDate(), total: sum(live.filter((o) => o.createdAt >= d0 && o.createdAt < d0 + DAY)) };
  });
  return {
    revenue: sum(live),
    month: sum(live.filter((o) => o.createdAt >= month.getTime())),
    avg: live.length ? Math.round(sum(live) / live.length) : 0,
    unpaid: sum(live.filter((o) => !o.paid)),
    liability: pointsWorth(d.users.reduce((s, u) => s + Math.max(0, u.points ?? 0), 0)),
    newOrders: d.orders.filter((o) => o.status === "new").length,
    openPickups: d.pickups.filter((p) => p.status === "pending" || p.status === "scheduled").length,
    pendingListings: d.listings.filter((l) => l.status === "pending").length,
    lowStock: d.products.filter((p) => p.stock <= 5).length,
    recycled: d.pickups.filter((p) => p.status === "collected").reduce((s, p) => s + (p.collectedItems ?? p.items ?? 0), 0),
    days,
  };
}
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export default function Admin() {
  const insets = useSafeAreaInsets();
  const { w, t, locale, row } = useI18n();
  const { user, isAdmin, ready } = useAuth();
  const toast = useToast();
  const params = useLocalSearchParams<{ s?: string }>();
  const [sec, setSec] = useState<Section>(SECTIONS.includes(params.s as Section) ? (params.s as Section) : "overview");
  const [data, setData] = useState<Data>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [today] = useState(startOfToday);

  const load = useCallback(async () => {
    setBusy(true);
    const d = await loadAll();
    setData(d);
    setLoaded(true);
    setBusy(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first fetch once the admin is known
    if (isAdmin) load();
  }, [isAdmin, load]);

  // a notification can open a section of an already open dashboard
  const [lastParam, setLastParam] = useState(params.s);
  if (params.s !== lastParam) {
    setLastParam(params.s);
    if (SECTIONS.includes(params.s as Section)) setSec(params.s as Section);
  }

  const stats = useMemo(() => summarize(data, today), [data, today]);
  const saved = () => toast(w("admin.saved"), "checkmark-circle");
  const failed = () => toast(w("admin.errSave"), "alert-circle");

  const patch = <K extends keyof Data>(key: K, id: string, p: Partial<Data[K][number]>) =>
    setData((d) => ({ ...d, [key]: (d[key] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...p } : x)) }));

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!user || !isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title={w("admin.title")} />
        <EmptyState icon="lock-closed-outline" title={user ? w("admin.noAccess") : w("admin.signInFirst")} text={user ? w("admin.noAccessText") : w("admin.signInText")}>
          <Btn label={user ? w("admin.backAccount") : w("admin.signIn")} kind="yellow" onPress={() => router.replace("/account")} />
        </EmptyState>
      </View>
    );
  }

  const badge: Partial<Record<Section, number>> = { orders: stats.newOrders, pickups: stats.openPickups, listings: stats.pendingListings, products: stats.lowStock };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title={w("admin.title")}
        right={
          <Press haptic onPress={load} style={st.round} accessibilityLabel={w("admin.refresh")}>
            <Icon name="refresh" size={19} />
          </Press>
        }
      />
      <View style={{ paddingBottom: 10 }}>
        <HRow gap={8}>
          {SECTIONS.map((s) => (
            <Press key={s} haptic onPress={() => setSec(s)} style={[st.sec, { flexDirection: row }, sec === s && st.secOn]}>
              <Icon name={ICONS[s]} size={16} color={sec === s ? C.yellow : C.ink} />
              <T v="label" color={sec === s ? C.white : C.ink} style={{ fontSize: 13 }}>
                {w(`admin.nav.${s}`)}
              </T>
              {badge[s] ? (
                <View style={st.count}>
                  <T v="caption" style={{ fontSize: 10, lineHeight: 14 }}>
                    {badge[s]}
                  </T>
                </View>
              ) : null}
            </Press>
          ))}
        </HRow>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 30, gap: 12 }}
        refreshControl={<RefreshControl refreshing={busy && loaded} onRefresh={load} tintColor={C.ink} colors={[C.ink]} />}
      >
        <T v="small" color={C.muted}>
          {w(`admin.about.${sec}`)}
        </T>
        {!loaded ? (
          <T center color={C.muted} style={{ paddingVertical: 40 }}>
            {w("admin.loading")}
          </T>
        ) : sec === "overview" ? (
          <Overview data={data} stats={stats} go={setSec} />
        ) : sec === "orders" ? (
          <Orders
            orders={data.orders}
            advance={async (o, s) => {
              try {
                patch("orders", o.id, await changeOrderStatus(o.id, s));
                saved();
              } catch {
                failed();
              }
            }}
          />
        ) : sec === "pickups" ? (
          <Pickups
            pickups={data.pickups}
            setStatus={async (p, s, pieces) => {
              try {
                const res = await changePickupStatus(p, s, pieces);
                patch("pickups", p.id, res);
                toast(s === "collected" && res.pointsAwarded ? w("admin.pointsAdded", { points: res.points ?? 0 }) : w("admin.saved"), "checkmark-circle");
              } catch {
                failed();
              }
            }}
          />
        ) : sec === "listings" ? (
          <Listings
            listings={data.listings}
            setStatus={async (l, s) => {
              try {
                await setListingStatus(l.id, s);
                patch("listings", l.id, { status: s });
                saved();
              } catch {
                failed();
              }
            }}
          />
        ) : sec === "products" ? (
          <Products
            products={data.products}
            save={async (p, changes) => {
              patch("products", p.id, changes);
              try {
                await patchProduct(p.id, changes);
              } catch {
                patch("products", p.id, p); // roll back
                failed();
              }
            }}
          />
        ) : (
          <Users
            users={data.users}
            adjust={async (u, delta) => {
              const next = Math.max(0, (u.points ?? 0) + delta);
              patch("users", u.id, { points: next });
              try {
                await addPoints(u.id, next - (u.points ?? 0));
              } catch {
                patch("users", u.id, { points: u.points });
                failed();
              }
            }}
          />
        )}
        {loaded && sec === "overview" ? (
          <T v="caption" center color={C.faint} style={{ marginTop: 6 }}>
            {fmtDate(today, locale)} · {t("admin.openText")}
          </T>
        ) : null}
      </ScrollView>
    </View>
  );
}

/* ---------------- overview ---------------- */

function Overview({ data, stats, go }: { data: Data; stats: ReturnType<typeof summarize>; go: (s: Section) => void }) {
  const { w, locale, row } = useI18n();
  const price = (n: number) => formatPrice(n, locale);
  const max = Math.max(1, ...stats.days.map((d) => d.total));
  const tiles: [string, string, boolean?][] = [
    [w("admin.stat.revenue"), price(stats.revenue), true],
    [w("admin.stat.month"), price(stats.month)],
    [w("admin.stat.unpaid"), price(stats.unpaid)],
    [w("admin.stat.avg"), price(stats.avg)],
    [w("admin.stat.orders"), String(data.orders.length)],
    [w("admin.stat.recycledItems"), String(stats.recycled)],
  ];
  const todo: [Section, string, number][] = [
    ["orders", w("admin.todoOrders"), stats.newOrders],
    ["pickups", w("admin.todoPickups"), stats.openPickups],
    ["listings", w("admin.todoListings"), stats.pendingListings],
    ["products", w("admin.todoStock"), stats.lowStock],
  ];
  return (
    <>
      <View style={[st.tiles, { flexDirection: row }]}>
        {tiles.map(([label, value, dark]) => (
          <View key={label} style={[st.tile, dark && { backgroundColor: C.ink, borderColor: C.ink }]}>
            <T v="caption" color={dark ? "rgba(255,255,255,0.6)" : C.muted}>
              {label}
            </T>
            <T v="h3" color={dark ? C.yellow : C.ink} numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </T>
          </View>
        ))}
      </View>

      <Card>
        <T v="title">{w("admin.sales14")}</T>
        <View style={[st.chart, { flexDirection: row }]}>
          {stats.days.map((d, i) => (
            <View key={i} style={{ flex: 1, alignItems: "center", gap: 4 }}>
              <View style={{ flex: 1, justifyContent: "flex-end", width: "70%" }}>
                <View style={{ height: `${Math.max(3, (d.total / max) * 100)}%`, backgroundColor: d.total ? (i === 13 ? C.yellow : C.ink) : C.soft, borderRadius: 4 }} />
              </View>
              <T v="caption" color={C.faint} style={{ fontSize: 9 }}>
                {d.label}
              </T>
            </View>
          ))}
        </View>
        <T v="caption" color={C.muted}>
          {w("admin.stat.liability")}: {price(stats.liability)}
        </T>
      </Card>

      <Card style={{ padding: 0 }}>
        <T v="title" style={{ padding: 16, paddingBottom: 6 }}>
          {w("admin.todo")}
        </T>
        {todo.map(([s, label, n]) => (
          <Press key={s} onPress={() => go(s)} style={[st.todo, { flexDirection: row }]}>
            <View style={[st.todoIcon, n ? { backgroundColor: C.yellow } : null]}>
              <Icon name={ICONS[s]} size={17} />
            </View>
            <T style={{ flex: 1 }}>{label}</T>
            <T v="title" color={n ? C.ink : C.faint}>
              {n}
            </T>
            <Icon name="chevron-back" size={16} color={C.faint} style={row === "row" ? { transform: [{ scaleX: -1 }] } : undefined} />
          </Press>
        ))}
      </Card>

      <T v="title" style={{ marginTop: 4 }}>
        {w("admin.recentOrders")}
      </T>
      {data.orders.slice(0, 4).map((o) => (
        <OrderCard key={o.id} o={o} />
      ))}
      {data.orders.length > 4 ? <Btn label={w("admin.viewAll")} kind="outline" small onPress={() => go("orders")} /> : null}
    </>
  );
}

/* ---------------- orders ---------------- */

function OrderCard({ o, onNext }: { o: Order; onNext?: () => void }) {
  const { w, locale, row } = useI18n();
  const pieces = o.items.reduce((s, it) => s + it.qty, 0);
  const custom = o.items.some((it) => !!(it.design as { svg?: string } | undefined)?.svg || it.slug.startsWith("custom-"));
  const next = ORDER_NEXT[o.status];
  return (
    <Press onPress={() => router.push(`/admin/order/${o.id}`)} style={st.card}>
      <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
        <T v="title" style={{ flex: 1, fontFamily: F.heading }} selectable>
          #{o.code}
        </T>
        <StatusChip status={o.status} />
      </View>
      <T v="small" color={C.muted} numberOfLines={1}>
        {o.name} · {o.city || o.country} · {fmtDate(o.createdAt, locale)}
      </T>
      <View style={{ flexDirection: row, alignItems: "center", gap: 8, marginTop: 4 }}>
        <T v="title">{formatPrice(o.total, locale)}</T>
        <T v="caption" color={C.muted}>
          · {w("admin.piecesCount")}: {pieces}
        </T>
        {custom ? (
          <View style={st.tag}>
            <T v="caption">✦ {w("admin.custom")}</T>
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <View style={[st.tag, !o.paid && st.tagDashed]}>
          <T v="caption" color={o.paid ? C.ink : C.muted}>
            {o.paid ? w("admin.paid") : w("admin.unpaid")}
          </T>
        </View>
      </View>
      {onNext && next ? <Btn label={w(`admin.next.${next}`)} small icon="arrow-forward-circle-outline" onPress={onNext} style={{ marginTop: 8 }} /> : null}
    </Press>
  );
}

function Orders({ orders, advance }: { orders: Order[]; advance: (o: Order, status: string) => Promise<void> }) {
  const { w } = useI18n();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = orders.filter((o) => (tab === "all" || o.status === tab) && (!needle || [o.code, o.name, o.email, o.phone, o.city].some((f) => String(f ?? "").toLowerCase().includes(needle))));
  return (
    <>
      <Search value={q} onChange={setQ} placeholder={w("admin.searchOrders")} />
      <Tabs tabs={ORDER_TABS} value={tab} onChange={setTab} label={(id) => (id === "all" ? w("admin.all") : w(`admin.flow.${id}`))} count={(id) => (id === "all" ? orders.length : orders.filter((o) => o.status === id).length)} />
      {shown.length ? shown.map((o) => <OrderCard key={o.id} o={o} onNext={() => advance(o, ORDER_NEXT[o.status])} />) : <Empty />}
    </>
  );
}

/* ---------------- pickups ---------------- */

function PickupCard({ p, setStatus }: { p: Pickup; setStatus: (p: Pickup, s: string, pieces?: number) => Promise<void> }) {
  const { w, t, locale, row } = useI18n();
  const [pieces, setPieces] = useState(p.items);
  const [busy, setBusy] = useState(false);
  const run = async (s: string, n?: number) => {
    setBusy(true);
    await setStatus(p, s, n);
    setBusy(false);
  };
  const reject = () =>
    Alert.alert(w("admin.reject"), w("admin.rejectConfirm"), [
      { text: w("admin.cancel"), style: "cancel" },
      { text: w("admin.reject"), style: "destructive", onPress: () => run("rejected") },
    ]);
  return (
    <View style={st.card}>
      <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
        <T v="title" style={{ flex: 1 }}>
          {p.name}
        </T>
        <StatusChip status={p.status} />
      </View>
      <T v="small" color={C.muted}>
        {p.city} · {p.address}
      </T>
      <T v="small" color={C.muted}>
        {w("admin.piecesCount")}: {p.items} · {w("admin.preferredDate")}: {p.date || w("admin.anyTime")} · {fmtDate(p.createdAt, locale)}
      </T>
      {p.notes ? (
        <T v="small" style={st.note}>
          “{p.notes}”
        </T>
      ) : null}
      {!p.userId ? (
        <T v="caption" color={C.muted}>
          {w("admin.guest")}
        </T>
      ) : null}
      {p.status === "collected" ? (
        <T v="small" style={{ fontFamily: F.bodySemi }}>
          {w("admin.collectedCount")}: {p.collectedItems ?? p.items}
          {p.pointsAwarded && p.points ? ` · ${w("admin.pointsGiven", { points: p.points })}` : ""}
        </T>
      ) : null}

      <View style={{ flexDirection: row, gap: 8, marginTop: 6, flexWrap: "wrap", alignItems: "center" }}>
        {p.phone ? <Btn small kind="outline" icon="call-outline" label={w("admin.call")} onPress={() => Linking.openURL(`tel:${p.phone}`)} /> : null}
        {p.status === "pending" ? (
          <>
            <Btn small icon="calendar-outline" label={w("admin.pnext.scheduled")} loading={busy} onPress={() => run("scheduled")} />
            <Btn small kind="light" label={w("admin.reject")} onPress={reject} />
          </>
        ) : null}
      </View>
      {p.status === "scheduled" ? (
        <View style={st.collect}>
          <View style={{ flexDirection: row, alignItems: "center", gap: 10 }}>
            <T v="label" style={{ flex: 1 }}>
              {w("admin.collectedCount")}
            </T>
            <Stepper small value={pieces} onChange={setPieces} min={0} max={MAX_PIECES_PER_PICKUP} />
          </View>
          <T v="caption" color={C.muted}>
            {p.userId ? w("admin.pointsToGive", { points: pickupPoints(pieces) }) : w("admin.guest")}
          </T>
          <View style={{ flexDirection: row, gap: 8 }}>
            <Btn small kind="yellow" icon="checkmark-circle-outline" label={w("admin.pnext.collected")} loading={busy} onPress={() => run("collected", pieces)} style={{ flex: 1 }} />
            <Btn small kind="light" label={w("admin.reject")} onPress={reject} />
          </View>
        </View>
      ) : null}
      {p.status === "rejected" ? <Btn small kind="outline" label={t("common.retry")} onPress={() => run("pending")} /> : null}
    </View>
  );
}

function Pickups({ pickups, setStatus }: { pickups: Pickup[]; setStatus: (p: Pickup, s: string, pieces?: number) => Promise<void> }) {
  const { w } = useI18n();
  const [tab, setTab] = useState("all");
  const shown = pickups.filter((p) => tab === "all" || p.status === tab);
  return (
    <>
      <Tabs tabs={PICKUP_TABS} value={tab} onChange={setTab} label={(id) => (id === "all" ? w("admin.all") : w(`admin.pflow.${id}`))} count={(id) => (id === "all" ? pickups.length : pickups.filter((p) => p.status === id).length)} />
      {shown.length ? shown.map((p) => <PickupCard key={`${p.id}-${p.status}`} p={p} setStatus={setStatus} />) : <Empty />}
    </>
  );
}

/* ---------------- listings ---------------- */

function Listings({ listings, setStatus }: { listings: Listing[]; setStatus: (l: Listing, s: string) => Promise<void> }) {
  const { w, locale, row } = useI18n();
  const [tab, setTab] = useState("pending");
  const shown = listings.filter((l) => tab === "all" || l.status === tab);
  return (
    <>
      <Tabs tabs={LISTING_TABS} value={tab} onChange={setTab} label={(id) => (id === "all" ? w("admin.all") : w(`status.${id}`))} count={(id) => (id === "all" ? listings.length : listings.filter((l) => l.status === id).length)} />
      {shown.length ? (
        shown.map((l) => (
          <View key={l.id} style={[st.card, { flexDirection: row, gap: 12 }]}>
            <View style={st.photo}>{l.photo ? <Image source={l.photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="image-outline" size={22} color={C.faint} />}</View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: row, alignItems: "center", gap: 6 }}>
                <T v="title" style={{ flex: 1 }} numberOfLines={1}>
                  {l.titles?.[locale] || l.title}
                </T>
                <StatusChip status={l.status} />
              </View>
              <T v="small" color={C.muted} numberOfLines={2}>
                {l.descriptions?.[locale] || l.description}
              </T>
              <T v="caption" color={C.muted}>
                {l.userName} · {l.cities?.[locale] || l.city} · {w(`secondhand.conditions.${l.condition}`)}
                {l.size ? ` · ${l.size}` : ""}
              </T>
              {l.status === "pending" ? (
                <View style={{ flexDirection: row, gap: 8, marginTop: 6 }}>
                  <Btn small icon="checkmark" label={w("admin.approve")} onPress={() => setStatus(l, "approved")} style={{ flex: 1 }} />
                  <Btn small kind="light" label={w("admin.reject")} onPress={() => setStatus(l, "rejected")} />
                </View>
              ) : null}
            </View>
          </View>
        ))
      ) : (
        <Empty />
      )}
    </>
  );
}

/* ---------------- products ---------------- */

function Products({ products, save }: { products: Product[]; save: (p: Product, changes: Partial<Product>) => Promise<void> }) {
  const { w, locale, row } = useI18n();
  const [q, setQ] = useState("");
  const [low, setLow] = useState(false);
  const needle = q.trim().toLowerCase();
  const shown = products
    .filter((p) => (!low || p.stock <= 5) && (!needle || `${tx(p.name, locale)} ${tx(p.name, "en")} ${p.id}`.toLowerCase().includes(needle)))
    .sort((a, b) => a.stock - b.stock);
  return (
    <>
      <Search value={q} onChange={setQ} placeholder={w("admin.search")} />
      <View style={{ flexDirection: row }}>
        <Chip icon="alert-circle-outline" label={`${w("admin.lowStock")} (${products.filter((p) => p.stock <= 5).length})`} active={low} onPress={() => setLow((v) => !v)} />
      </View>
      {shown.length ? (
        shown.map((p) => (
          <View key={p.id} style={[st.card, { flexDirection: row, gap: 12, alignItems: "center" }]}>
            <View style={st.thumb}>
              <ProductThumb p={p} size={64} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="title" numberOfLines={1}>
                {tx(p.name, locale)}
              </T>
              <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                <T v="small">{formatPrice(p.price, locale)}</T>
                {p.stock <= 0 ? (
                  <View style={[st.tag, { backgroundColor: C.ink }]}>
                    <T v="caption" color={C.yellow}>
                      {w("admin.outOfStock")}
                    </T>
                  </View>
                ) : p.stock <= 5 ? (
                  <View style={[st.tag, { backgroundColor: C.yellow }]}>
                    <T v="caption">{w("admin.lowStock")}</T>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: row, alignItems: "center", gap: 8 }}>
                <Stepper small value={p.stock} min={0} max={999} onChange={(n) => save(p, { stock: n })} />
                <View style={{ flex: 1 }} />
                <Press haptic onPress={() => save(p, { featured: !p.featured })} style={[st.star, p.featured && { backgroundColor: C.yellow, borderColor: C.ink }]} accessibilityLabel={w("admin.featured")}>
                  <Icon name={p.featured ? "star" : "star-outline"} size={16} />
                </Press>
              </View>
            </View>
          </View>
        ))
      ) : (
        <Empty />
      )}
    </>
  );
}

/* ---------------- users ---------------- */

function Users({ users, adjust }: { users: UserRow[]; adjust: (u: UserRow, delta: number) => Promise<void> }) {
  const { w, locale, row } = useI18n();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = users.filter((u) => !needle || `${u.name} ${u.email}`.toLowerCase().includes(needle)).sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
  return (
    <>
      <Search value={q} onChange={setQ} placeholder={w("admin.searchUsers")} />
      {shown.length ? (
        shown.map((u) => (
          <View key={u.id} style={[st.card, { flexDirection: row, alignItems: "center", gap: 12 }]}>
            <View style={st.avatar}>
              <T v="title">{(u.name || u.email || "?").trim().charAt(0).toUpperCase()}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T v="title" numberOfLines={1}>
                {u.name || "—"}
              </T>
              <T v="caption" color={C.muted} numberOfLines={1}>
                {u.email}
                {u.createdAt ? ` · ${fmtDate(u.createdAt, locale)}` : ""}
              </T>
            </View>
            <View style={{ alignItems: "center", gap: 4 }}>
              <T v="title">{u.points ?? 0}</T>
              <View style={{ flexDirection: "row", gap: 4 }}>
                <Press haptic onPress={() => adjust(u, -10)} style={st.mini}>
                  <T v="caption">−10</T>
                </Press>
                <Press haptic onPress={() => adjust(u, 10)} style={[st.mini, { backgroundColor: C.yellow }]}>
                  <T v="caption">+10</T>
                </Press>
              </View>
            </View>
          </View>
        ))
      ) : (
        <Empty />
      )}
    </>
  );
}

/* ---------------- small pieces ---------------- */

function Tabs({ tabs, value, onChange, label, count }: { tabs: string[]; value: string; onChange: (v: string) => void; label: (id: string) => string; count: (id: string) => number }) {
  return (
    <View style={{ marginHorizontal: -PAD }}>
      <HRow gap={6}>
        {tabs.map((id) => (
          <Chip key={id} label={`${label(id)} ${count(id)}`} active={value === id} onPress={() => onChange(id)} />
        ))}
      </HRow>
    </View>
  );
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { row, align } = useI18n();
  return (
    <View style={[st.search, { flexDirection: row }]}>
      <Icon name="search" size={17} color={C.muted} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.faint} style={[st.searchInput, { textAlign: align }]} />
      {value ? (
        <Press onPress={() => onChange("")}>
          <Icon name="close-circle" size={18} color={C.faint} />
        </Press>
      ) : null}
    </View>
  );
}

function Empty() {
  const { w } = useI18n();
  return (
    <T center color={C.muted} style={{ paddingVertical: 36 }}>
      {w("admin.empty")}
    </T>
  );
}

const st = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  sec: { alignItems: "center", gap: 7, height: 40, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  secOn: { backgroundColor: C.ink, borderColor: C.ink },
  count: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" },
  tiles: { flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", flexGrow: 1, backgroundColor: C.card, borderRadius: R.md, padding: 14, gap: 4, borderWidth: 1, borderColor: C.line },
  chart: { height: 120, gap: 3, marginVertical: 12 },
  todo: { alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line },
  todoIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, gap: 4, borderWidth: 1, borderColor: C.line },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill, backgroundColor: C.soft },
  tagDashed: { backgroundColor: "transparent", borderWidth: 1, borderStyle: "dashed", borderColor: C.faint },
  note: { backgroundColor: C.soft, borderRadius: R.sm, padding: 10, marginTop: 4 },
  collect: { marginTop: 8, padding: 12, gap: 8, borderRadius: R.md, backgroundColor: C.yellowSoft },
  photo: { width: 78, height: 92, borderRadius: R.sm, backgroundColor: C.soft, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  thumb: { width: 64, height: 64, borderRadius: R.sm, backgroundColor: C.soft, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  star: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  mini: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.soft },
  search: { alignItems: "center", gap: 8, height: 48, paddingHorizontal: 14, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  searchInput: { flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink, paddingVertical: 0 },
});
