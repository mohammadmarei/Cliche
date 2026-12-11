// Public order tracking: order code + the phone number or email used at checkout.
import { NextResponse } from "next/server";
import { z } from "zod";
import { collection, getDocs, query, where } from "firebase/firestore";
import { serverDb } from "@/lib/server-db";

export const runtime = "nodejs";

const Body = z.object({ code: z.string().trim().min(4).max(20), contact: z.string().trim().min(4).max(120) });
const digits = (s: string) => s.replace(/\D/g, "");

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  try {
    const db = await serverDb();
    const code = body.code.toUpperCase().replace(/^(CL)?-?/, "CL-");
    const snap = await getDocs(query(collection(db, "orders"), where("code", "==", code)));
    const c = body.contact.toLowerCase();
    const match = snap.docs.map((d) => d.data()).find((o) => {
      if (c.includes("@")) return String(o.email ?? "").toLowerCase() === c;
      const a = digits(String(o.phone ?? "")), b = digits(c);
      return b.length >= 6 && a.slice(-8) === b.slice(-8);
    });
    // Same answer for "no such order" and "wrong contact", so codes can't be probed.
    if (!match) return NextResponse.json({ error: "notFound" }, { status: 404 });
    return NextResponse.json({
      code: match.code,
      status: match.status,
      history: match.history ?? [{ status: match.status, at: match.createdAt }],
      createdAt: match.createdAt,
      name: String(match.name ?? "").split(" ")[0],
      country: match.country,
      city: match.city ?? "",
      items: (match.items ?? []).map((i: { slug: string; name: unknown; qty: number; size?: string; price: number; design?: { svg?: string } | null }) => ({
        slug: i.slug, name: i.name, qty: i.qty, size: i.size ?? "", price: i.price, custom: !!i.design,
      })),
      subtotal: match.subtotal,
      shipping: match.shipping ?? 0,
      discount: match.discount ?? 0,
      total: match.total,
      payment: match.payment ?? "cod",
      paid: !!match.paid,
      carrier: match.carrier ?? "",
      trackingNo: match.trackingNo ?? "",
    });
  } catch (e) {
    console.error("track failed", e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
