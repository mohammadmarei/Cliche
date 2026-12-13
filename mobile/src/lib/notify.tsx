// Notifications: Firestore listeners turn changes into an in-app inbox and, when allowed, a device alert.
// - customers: their orders, pickups, giveaways and requests changing status
// - the admin: new orders, pickup requests and giveaways waiting for review
// The first snapshot of each list is only remembered (no alerts for what already existed); after that
// every new document or status change is one notification. Alerts are local notifications raised by the
// app while it runs, so they need no push server or device token.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router } from "expo-router";
import { collection, onSnapshot, query, where, type Query } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { formatPrice } from "./format";
import { useAuth } from "./auth";
import { db } from "./firebase";
import { useI18n } from "./i18n";

export type Note = { id: string; kind: "order" | "pickup" | "listing" | "request" | "admin"; title: string; body: string; url?: string; at: number; read: boolean };

type Ctx = {
  notes: Note[];
  unread: number;
  device: boolean;
  enableDevice: () => Promise<boolean>;
  markAllRead: () => void;
  open: (n: Note) => void;
};

const NotifyCtx = createContext<Ctx | null>(null);
const MAX = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const noteId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const now = () => Date.now();

type Doc = Record<string, unknown> & { id: string };
type Watch = { scope: string; q: Query; on: (d: Doc, prev: string | undefined) => Omit<Note, "id" | "at" | "read"> | null };

export function NotifyProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { t, w, locale } = useI18n();
  const uid = user?.uid;
  const email = user?.email ?? "";
  const [notes, setNotes] = useState<Note[]>([]);
  const [device, setDevice] = useState(false);
  const deviceRef = useRef(false);
  // the latest strings without restarting the listeners when the language changes
  const text = useRef({ t, w, locale });
  useEffect(() => {
    text.current = { t, w, locale };
  }, [t, w, locale]);

  // device permission + Android channel
  useEffect(() => {
    (async () => {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", { name: "Cliché", importance: AndroidImportance.HIGH, lightColor: "#FFE600" }).catch(() => {});
      }
      const p = await Notifications.getPermissionsAsync().catch(() => null);
      deviceRef.current = !!p?.granted;
      setDevice(!!p?.granted);
    })();
  }, []);

  const enableDevice = useCallback(async () => {
    const p = await Notifications.requestPermissionsAsync().catch(() => null);
    deviceRef.current = !!p?.granted;
    setDevice(!!p?.granted);
    return !!p?.granted;
  }, []);

  // ask once, the first time someone signs in on this phone
  useEffect(() => {
    if (!uid) return;
    AsyncStorage.getItem("cliche.notif.asked").then((asked) => {
      if (asked) return;
      AsyncStorage.setItem("cliche.notif.asked", "1").catch(() => {});
      enableDevice();
    });
  }, [uid, enableDevice]);

  // tapping an alert opens its screen
  useEffect(() => {
    const go = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === "string") setTimeout(() => router.push(url as never), 50);
    };
    Notifications.getLastNotificationResponseAsync().then(go).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, []);

  // inbox per account
  const inboxKey = uid ? `cliche.inbox.v1:${uid}` : null;
  useEffect(() => {
    if (!inboxKey) {
      setNotes([]); // eslint-disable-line react-hooks/set-state-in-effect -- signed out: empty inbox
      return;
    }
    AsyncStorage.getItem(inboxKey)
      .then((s) => setNotes(s ? (JSON.parse(s) as Note[]) : []))
      .catch(() => setNotes([]));
  }, [inboxKey]);

  const persist = useCallback(
    (next: Note[]) => {
      if (inboxKey) AsyncStorage.setItem(inboxKey, JSON.stringify(next.slice(0, MAX))).catch(() => {});
    },
    [inboxKey],
  );

  const push = useCallback(
    (n: Omit<Note, "id" | "at" | "read">) => {
      const note: Note = { ...n, id: noteId(), at: now(), read: false };
      setNotes((xs) => {
        const next = [note, ...xs].slice(0, MAX);
        persist(next);
        return next;
      });
      if (deviceRef.current) {
        Notifications.scheduleNotificationAsync({ content: { title: n.title, body: n.body, data: n.url ? { url: n.url } : {} }, trigger: null }).catch(() => {});
      }
    },
    [persist],
  );

  // listeners
  useEffect(() => {
    if (!uid) return;
    const st = (s: unknown) => text.current.w(`status.${String(s)}`);
    const watches: Watch[] = [
      {
        scope: "orders",
        q: query(collection(db, "orders"), where("userId", "==", uid)),
        on: (d, prev) =>
          prev !== undefined && prev !== d.status
            ? { kind: "order", title: text.current.t("notif.orderT", { code: String(d.code) }), body: text.current.t("notif.statusB", { status: st(d.status) }), url: `/track?code=${encodeURIComponent(String(d.code))}&contact=${encodeURIComponent(email)}` }
            : null,
      },
      {
        scope: "pickups",
        q: query(collection(db, "recycleRequests"), where("userId", "==", uid)),
        on: (d, prev) => {
          if (prev === undefined || prev === d.status) return null;
          const pts = Number(d.points ?? 0);
          const body = d.status === "collected" && pts > 0 ? text.current.t("notif.pointsB", { status: st(d.status), n: pts }) : text.current.t("notif.statusB", { status: st(d.status) });
          return { kind: "pickup", title: text.current.t("notif.pickupT"), body, url: "/account" };
        },
      },
      {
        scope: "myListings",
        q: query(collection(db, "listings"), where("userId", "==", uid)),
        on: (d, prev) =>
          prev !== undefined && prev !== d.status
            ? { kind: "listing", title: text.current.t("notif.listingT"), body: text.current.t("notif.itemB", { title: String(d.title), status: st(d.status) }), url: "/account" }
            : null,
      },
      {
        scope: "incoming",
        q: query(collection(db, "listingRequests"), where("ownerId", "==", uid)),
        on: (d, prev) =>
          prev === undefined ? { kind: "request", title: text.current.t("notif.reqT"), body: text.current.t("notif.reqB", { name: String(d.userName), title: String(d.listingTitle) }), url: "/account" } : null,
      },
      {
        scope: "outgoing",
        q: query(collection(db, "listingRequests"), where("userId", "==", uid)),
        on: (d, prev) =>
          prev !== undefined && prev !== d.status
            ? { kind: "request", title: text.current.t("notif.replyT"), body: text.current.t("notif.itemB", { title: String(d.listingTitle), status: st(d.status) }), url: "/account" }
            : null,
      },
    ];
    if (isAdmin) {
      watches.push(
        {
          scope: "adminOrders",
          q: query(collection(db, "orders"), where("status", "==", "new")),
          on: (d, prev) =>
            prev === undefined
              ? { kind: "admin", title: text.current.t("notif.newOrderT", { code: String(d.code) }), body: `${String(d.name)} · ${formatPrice(Number(d.total ?? 0), text.current.locale)}`, url: `/admin/order/${d.id}` }
              : null,
        },
        {
          scope: "adminPickups",
          q: query(collection(db, "recycleRequests"), where("status", "==", "pending")),
          on: (d, prev) =>
            prev === undefined ? { kind: "admin", title: text.current.t("notif.newPickupT"), body: text.current.t("notif.newPickupB", { name: String(d.name), city: String(d.city), n: Number(d.items ?? 0) }), url: "/admin?s=pickups" } : null,
        },
        {
          scope: "adminListings",
          q: query(collection(db, "listings"), where("status", "==", "pending")),
          on: (d, prev) => (prev === undefined ? { kind: "admin", title: text.current.t("notif.newListingT"), body: `${String(d.title)} · ${String(d.userName)}`, url: "/admin?s=listings" } : null),
        },
      );
    }

    const seenKey = `cliche.seen.v1:${uid}`;
    let seen: Record<string, Record<string, string>> | null = null;
    const queue: (() => void)[] = [];
    let alive = true;
    AsyncStorage.getItem(seenKey)
      .then((s) => (seen = s ? JSON.parse(s) : {}))
      .catch(() => (seen = {}))
      .finally(() => queue.splice(0).forEach((f) => f()));
    const save = () => seen && AsyncStorage.setItem(seenKey, JSON.stringify(seen)).catch(() => {});

    const stops = watches.map((wch) =>
      onSnapshot(
        wch.q,
        (snap) => {
          const run = () => {
            if (!alive || !seen) return;
            const prev = seen[wch.scope];
            const next: Record<string, string> = {};
            for (const docSnap of snap.docs) {
              const d = { ...docSnap.data(), id: docSnap.id } as Doc;
              const status = String(d.status ?? "");
              next[d.id] = status;
              if (prev) {
                const n = wch.on(d, prev[d.id]);
                if (n) push(n);
              }
            }
            // keep ids that left a filtered query (e.g. an order no longer "new"), so they never alert again
            seen[wch.scope] = prev ? { ...prev, ...next } : next;
            save();
          };
          if (seen) run();
          else queue.push(run);
        },
        () => {}, // permission or network errors: stay quiet, the listener retries on its own
      ),
    );
    return () => {
      alive = false;
      stops.forEach((s) => s());
    };
  }, [uid, isAdmin, email, push]);

  const markAllRead = useCallback(() => {
    setNotes((xs) => {
      const next = xs.map((n) => ({ ...n, read: true }));
      persist(next);
      return next;
    });
  }, [persist]);

  const open = useCallback(
    (n: Note) => {
      setNotes((xs) => {
        const next = xs.map((x) => (x.id === n.id ? { ...x, read: true } : x));
        persist(next);
        return next;
      });
      if (n.url) router.push(n.url as never);
    },
    [persist],
  );

  const value = useMemo<Ctx>(() => ({ notes, unread: notes.filter((n) => !n.read).length, device, enableDevice, markAllRead, open }), [notes, device, enableDevice, markAllRead, open]);
  return <NotifyCtx.Provider value={value}>{children}</NotifyCtx.Provider>;
}

export function useNotify() {
  const ctx = useContext(NotifyCtx);
  if (!ctx) throw new Error("useNotify must be used inside NotifyProvider");
  return ctx;
}
