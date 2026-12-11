// Client-side Firestore helpers for orders, pickups and giveaways.
// Queries use a single equality filter (no orderBy) so they need no composite index; sorting happens here.
import { collection, getDocs, query, where, type QueryConstraint } from "firebase/firestore";
import { db } from "./firebase";

export type OrderItem = { slug: string; name: unknown; price: number; qty: number; size?: string; category?: string; color?: string; design?: OrderDesign | null };
export type OrderDesign = { garment?: string; fabric?: string; svg?: string; views?: Record<string, string>; prompt?: string; title?: string; scale?: number; designId?: string };
export type OrderEvent = { status: string; at: number };
export type Order = {
  id: string; code: string; userId: string | null; name: string; email: string; phone?: string; country?: string; city?: string; address?: string;
  notes?: string; items: OrderItem[]; subtotal: number; shipping?: number; discount: number; pointsUsed: number; total: number;
  status: string; createdAt: number; history?: OrderEvent[];
  payment?: string; paid?: boolean; carrier?: string; trackingNo?: string; adminNote?: string;
  stockReserved?: boolean; pointsRefunded?: boolean; pointsAwarded?: number;
};
export type Pickup = {
  id: string; userId: string | null; name: string; phone: string; city: string; address: string; items: number; date?: string; notes?: string;
  status: string; points?: number; createdAt: number; collectedItems?: number; pointsAwarded?: boolean;
};
export type Listing = {
  id: string; userId: string; userName: string; title: string; description: string; size?: string; condition: string; city: string;
  photo?: string | null; status: string; createdAt: number;
  titles?: Record<string, string>; descriptions?: Record<string, string>; cities?: Record<string, string>; sample?: boolean;
};
export type ListingRequest = {
  id: string; listingId: string; listingTitle: string; userId: string; userName: string; ownerId: string; message: string; contact?: string;
  status: string; createdAt: number;
};

export const CONDITIONS = ["new", "likeNew", "good", "worn"] as const;

export async function fetchList<T>(name: string, ...constraints: QueryConstraint[]): Promise<T[]> {
  const snap = await getDocs(query(collection(db, name), ...constraints));
  return snap.docs
    .map((d) => ({ ...(d.data() as T), id: d.id }))
    .sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0));
}

export const mine = (field: string, uid: string) => where(field, "==", uid);

/** Downscale a photo to a small JPEG data URL (fits inside a Firestore document). */
export async function readPhoto(file: File, max = 520, quality = 0.72): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const fmtDate = (ms: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(ms));
