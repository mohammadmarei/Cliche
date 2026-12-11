// Dashboard operations that touch more than one document (order + stock + customer points),
// done in transactions so a double click or two admins can't apply them twice.
import { deleteDoc, doc, runTransaction, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { orderPoints, pickupPoints } from "./loyalty";
import type { Order, OrderEvent, Pickup } from "./community";

/** Move an order to a new status, applying its side effects:
 *  - cancelled: stock goes back, redeemed points are refunded, points earned on delivery are taken back
 *  - reopened (cancelled → new): stock is reserved and points are charged again
 *  - delivered: cash is marked collected and the customer earns points (once). */
export async function changeOrderStatus(orderId: string, status: string): Promise<Partial<Order>> {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, "orders", orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("missing");
    const o = snap.data() as Order;
    if (o.status === status) return {};
    const custom = (it: Order["items"][number]) => !!it.design?.svg || it.slug.startsWith("custom-");
    const stockItems = o.stockReserved !== undefined ? o.items.filter((it) => !custom(it)) : [];

    // reads first
    const productSnaps = await Promise.all(stockItems.map((it) => tx.get(doc(db, "products", it.slug))));
    const userRef = o.userId ? doc(db, "users", o.userId) : null;
    const userSnap = userRef ? await tx.get(userRef) : null;
    let points = Number(userSnap?.data()?.points ?? 0);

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
      if (points !== Number(userSnap?.data()?.points ?? 0)) tx.update(userRef, { points: Math.max(0, points) });
    }
    if (status === "delivered") patch.paid = true;
    const history: OrderEvent[] = [...(o.history ?? [{ status: o.status, at: o.createdAt }]), { status, at: Date.now() }];
    patch.history = history;
    tx.update(ref, patch);
    return patch;
  });
}

/** Remove an order for good. A live order is cancelled first, so its stock and points are settled. */
export async function deleteOrder(o: Pick<Order, "id" | "status">) {
  if (o.status !== "cancelled") await changeOrderStatus(o.id, "cancelled");
  await deleteDoc(doc(db, "orders", o.id));
}

export const updateOrder = (orderId: string, patch: Partial<Pick<Order, "paid" | "carrier" | "trackingNo" | "adminNote">>) =>
  updateDoc(doc(db, "orders", orderId), patch);

/** Pickup status; "collected" takes the real number of pieces received and credits points once. */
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
