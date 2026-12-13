// The website's dashboard operations (src/lib/admin-ops.ts) on the app's Firestore instance.
// Multi-document changes (order + stock + customer points) run in transactions, so a double tap
// or two admins at once can't apply them twice.
import { deleteDoc, doc, increment, runTransaction, updateDoc } from "firebase/firestore";
import { orderPoints, pickupPoints } from "@shared/loyalty";
import type { Order, Pickup } from "./community";
import { db } from "./firebase";

/** The usual next step of an order. */
export const ORDER_NEXT: Record<string, string> = { new: "processing", processing: "shipped", shipped: "delivered" };

const isCustom = (it: Order["items"][number]) => !!(it.design as { svg?: string } | undefined)?.svg || it.slug.startsWith("custom-");

/** Move an order to a new status with its side effects (stock, points, paid on delivery, history). */
export async function changeOrderStatus(orderId: string, status: string): Promise<Partial<Order>> {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, "orders", orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("missing");
    const o = snap.data() as Order;
    if (o.status === status) return {};
    const stockItems = o.stockReserved !== undefined ? o.items.filter((it) => !isCustom(it)) : [];

    // reads first
    const productSnaps = await Promise.all(stockItems.map((it) => tx.get(doc(db, "products", it.slug))));
    const userRef = o.userId ? doc(db, "users", o.userId) : null;
    const userSnap = userRef ? await tx.get(userRef) : null;
    const before = Number(userSnap?.data()?.points ?? 0);
    let points = before;

    const patch: Partial<Order> = { status };
    const cancelling = status === "cancelled" && o.status !== "cancelled";
    const reopening = o.status === "cancelled" && status !== "cancelled";

    if (cancelling && o.stockReserved) {
      stockItems.forEach((it, i) => productSnaps[i].exists() && tx.update(productSnaps[i].ref, { stock: Number(productSnaps[i].data()!.stock ?? 0) + it.qty }));
      patch.stockReserved = false;
    }
    if (reopening && o.stockReserved === false) {
      stockItems.forEach((it, i) => productSnaps[i].exists() && tx.update(productSnaps[i].ref, { stock: Number(productSnaps[i].data()!.stock ?? 0) - it.qty }));
      patch.stockReserved = true;
    }
    if (userRef) {
      if (cancelling && o.pointsUsed > 0 && !o.pointsRefunded) { points += o.pointsUsed; patch.pointsRefunded = true; }
      if (reopening && o.pointsUsed > 0 && o.pointsRefunded) { points -= o.pointsUsed; patch.pointsRefunded = false; }
      if (cancelling && o.pointsAwarded) { points -= o.pointsAwarded; patch.pointsAwarded = 0; }
      if (status === "delivered" && !o.pointsAwarded) {
        const earned = orderPoints((o.subtotal ?? 0) - (o.discount ?? 0));
        points += earned;
        patch.pointsAwarded = earned;
      }
      if (points !== before) tx.update(userRef, { points: Math.max(0, points) });
    }
    if (status === "delivered") patch.paid = true;
    patch.history = [...(o.history ?? [{ status: o.status, at: o.createdAt }]), { status, at: Date.now() }];
    tx.update(ref, patch);
    return patch;
  });
}

/** Remove an order for good; a live order is cancelled first so its stock and points are settled. */
export async function deleteOrder(o: Pick<Order, "id" | "status">) {
  if (o.status !== "cancelled") await changeOrderStatus(o.id, "cancelled");
  await deleteDoc(doc(db, "orders", o.id));
}

export const updateOrder = (orderId: string, patch: Partial<Pick<Order, "paid" | "carrier" | "trackingNo" | "adminNote">>) =>
  updateDoc(doc(db, "orders", orderId), patch);

/** Pickup status; "collected" takes the real number of pieces and credits the points once. */
export async function changePickupStatus(p: Pickup, status: string, pieces?: number): Promise<Partial<Pickup>> {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, "recycleRequests", p.id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("missing");
    const cur = snap.data() as Pickup;
    const patch: Partial<Pickup> = { status };
    if (status === "collected" && !cur.pointsAwarded) {
      const n = Math.max(0, Math.round(pieces ?? cur.items));
      patch.collectedItems = n;
      patch.points = pickupPoints(n);
      if (cur.userId && patch.points > 0) {
        const uref = doc(db, "users", cur.userId);
        const u = await tx.get(uref);
        tx.update(uref, { points: Number(u.data()?.points ?? 0) + patch.points });
        patch.pointsAwarded = true;
      }
    }
    tx.update(ref, patch);
    return patch;
  });
}

export const setListingStatus = (id: string, status: string) => updateDoc(doc(db, "listings", id), { status });
export const patchProduct = (id: string, patch: Record<string, unknown>) => updateDoc(doc(db, "products", id), patch);
/** Points are changed with increment() so a concurrent pickup or order credit isn't lost. */
export const addPoints = (uid: string, delta: number) => updateDoc(doc(db, "users", uid), { points: increment(delta) });
