// Orders, pickups and giveaways: the same Firestore collections and shapes as the website (src/lib/community.ts).
// Queries use one equality filter (no orderBy) so they need no composite index; sorting happens here.
import { collection, getDocs, query, where, type QueryConstraint } from "firebase/firestore";
import { API_URL, db } from "./firebase";

export type OrderItem = { slug: string; name: unknown; price: number; qty: number; size?: string; category?: string; color?: string; design?: unknown };
export type Order = {
  id: string; code: string; userId: string | null; name: string; email: string; phone?: string; country?: string; city?: string; address?: string;
  items: OrderItem[]; subtotal: number; shipping?: number; discount: number; pointsUsed: number; total: number;
  status: string; createdAt: number; history?: { status: string; at: number }[];
  notes?: string; payment?: string; paid?: boolean; carrier?: string; trackingNo?: string; adminNote?: string;
  stockReserved?: boolean; pointsRefunded?: boolean; pointsAwarded?: number;
};
export type Pickup = {
  id: string; userId: string | null; name: string; phone: string; city: string; address: string; items: number; date?: string; notes?: string;
  status: string; points?: number; createdAt: number; collectedItems?: number; pointsAwarded?: boolean;
};
export type Listing = {
  id: string; userId: string; userName: string; title: string; description: string; size?: string; condition: string; city: string;
  photo?: string | null; status: string; createdAt: number;
  titles?: Record<string, string>; descriptions?: Record<string, string>; cities?: Record<string, string>;
};
export type ListingRequest = {
  id: string; listingId: string; listingTitle: string; userId: string; userName: string; ownerId: string; message: string; contact?: string;
  status: string; createdAt: number;
};

export const CONDITIONS = ["new", "likeNew", "good", "worn"] as const;
export const ORDER_STEPS = ["new", "processing", "shipped", "delivered"] as const;

export async function fetchList<T>(name: string, ...constraints: QueryConstraint[]): Promise<T[]> {
  const snap = await getDocs(query(collection(db, name), ...constraints));
  return snap.docs
    .map((d) => ({ ...(d.data() as T), id: d.id }))
    .sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0));
}

export const mine = (field: string, uid: string) => where(field, "==", uid);

export const fmtDate = (ms: number, locale: string) => {
  try {
    return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
};

/** POST to the website's API; returns the JSON body, or throws an Error whose message is the API's error code. */
export async function api<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("network");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(String((data as { error?: string }).error ?? "server"));
  return data as T;
}

export type Tracked = {
  code: string; status: string; history: { status: string; at: number }[]; createdAt: number; name: string; country: string; city: string;
  items: { slug: string; name: unknown; qty: number; size: string; price: number; custom: boolean }[];
  subtotal: number; shipping: number; discount: number; total: number; payment: string; paid: boolean; carrier: string; trackingNo: string;
};
