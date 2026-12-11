// Place an order. The browser only says WHAT it wants; prices, shipping, the points
// discount and stock are all decided here, inside one Firestore transaction.
import { NextResponse } from "next/server";
import { z } from "zod";
import { collection, doc, runTransaction } from "firebase/firestore";
import { serverDb, uidFromToken } from "@/lib/server-db";
import { COUNTRIES, redeemable, shippingFee } from "@/lib/loyalty";
import { EXTRA_SIDE, GARMENTS } from "@/lib/design-art";

export const runtime = "nodejs";

const Design = z.object({
  garment: z.string().max(20),
  fabric: z.string().max(20),
  svg: z.string().max(400_000),
  views: z.record(z.string(), z.string().max(400_000)).optional(),
  prompt: z.string().max(600).optional().default(""),
  title: z.string().max(120).optional(),
  scale: z.number().optional(),
  designId: z.string().max(60).optional(),
});

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(6).max(25).regex(/^[+\d\s()-]+$/),
  country: z.string().refine((c) => COUNTRIES.includes(c)),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(5).max(300),
  notes: z.string().trim().max(400).optional().default(""),
  locale: z.string().max(5).default("ar"),
  usePoints: z.boolean().default(false),
  idToken: z.string().optional(),
  items: z
    .array(
      z.object({
        slug: z.string().max(80),
        qty: z.number().int().min(1).max(20),
        size: z.string().max(20).optional().default(""),
        name: z.record(z.string(), z.string().max(160)).optional(),
        color: z.string().max(20).optional(),
        category: z.string().max(40).optional(),
        design: Design.optional().nullable(),
      }),
    )
    .min(1)
    .max(30),
});

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => "CL-" + Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

class OrderError extends Error {
  constructor(public code: string, public detail?: string) { super(code); }
}

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  try {
    const db = await serverDb();
    const uid = await uidFromToken(body.idToken);
    const code = newCode();
    const orderRef = doc(collection(db, "orders"));

    const result = await runTransaction(db, async (tx) => {
      // 1) Price every line from the catalogue (custom pieces from the studio price list).
      const stockRefs = new Map<string, { ref: ReturnType<typeof doc>; need: number; have: number }>();
      type Line = { slug: string; name: unknown; price: number; qty: number; size: string; category: string; color: string; design: z.infer<typeof Design> | null };
      const lines: Line[] = [];
      for (const it of body.items) {
        if (it.design) {
          const garment = GARMENTS.find((g) => g.id === it.design!.garment);
          if (!garment) throw new OrderError("invalid");
          const sides = Math.max(1, Object.keys(it.design.views ?? {}).length || 1);
          const price = garment.price + (sides - 1) * EXTRA_SIDE;
          lines.push({ slug: `custom-${garment.id}`, name: it.name ?? {}, price, qty: it.qty, size: it.size, category: garment.id, color: it.design.fabric, design: it.design });
          continue;
        }
        const ref = doc(db, "products", it.slug);
        let entry = stockRefs.get(it.slug);
        if (!entry) {
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new OrderError("unavailable", it.slug);
          entry = { ref, need: 0, have: Number(snap.data().stock ?? 0) };
          stockRefs.set(it.slug, entry);
          const p = snap.data();
          if (it.size && Array.isArray(p.sizes) && p.sizes.length && !p.sizes.includes(it.size)) throw new OrderError("invalid", it.slug);
          lines.push({ slug: it.slug, name: p.name ?? {}, price: Number(p.price), qty: it.qty, size: it.size, category: p.category ?? "", color: p.color ?? "", design: null });
        } else {
          const prev: Line = lines.find((l) => l.slug === it.slug && !l.design)!;
          lines.push({ ...prev, qty: it.qty, size: it.size });
        }
        entry.need += it.qty;
      }
      for (const [slug, s] of stockRefs) if (s.need > s.have) throw new OrderError("stock", slug);

      // 2) Money.
      const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
      const shipping = shippingFee(body.country, subtotal);
      let discount = 0;
      let pointsUsed = 0;
      const userRef = uid ? doc(db, "users", uid) : null;
      let balance = 0;
      if (body.usePoints && userRef) {
        const u = await tx.get(userRef); // all reads happen before the first write
        balance = Number(u.data()?.points ?? 0);
        const r = redeemable(balance, subtotal);
        discount = r.discount;
        pointsUsed = r.pointsUsed;
      }
      const total = subtotal - discount + shipping;

      // 3) Writes: stock, points, order.
      for (const s of stockRefs.values()) tx.update(s.ref, { stock: s.have - s.need });
      if (userRef && pointsUsed > 0) tx.update(userRef, { points: balance - pointsUsed });
      const now = Date.now();
      tx.set(orderRef, {
        code,
        userId: uid,
        name: body.name,
        email: body.email.toLowerCase(),
        phone: body.phone,
        country: body.country,
        city: body.city,
        address: body.address,
        notes: body.notes,
        locale: body.locale,
        items: lines,
        subtotal,
        shipping,
        discount,
        pointsUsed,
        total,
        payment: "cod",
        paid: false,
        status: "new",
        history: [{ status: "new", at: now }],
        stockReserved: true,
        createdAt: now,
      });
      return { code, total };
    });

    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.code, slug: e.detail }, { status: 409 });
    console.error("order failed", e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
