"use client";

// One order on its own page: the production sheet the team works from.
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { fetchList, type Order } from "@/lib/community";
import type { Product } from "@/lib/types";
import { OrderActions, OrderBody, OrderHead } from "./Details";

export function OrderSheet({ id }: { id: string }) {
  const t = useTranslations("admin");
  const { user, isAdmin, ready } = useAuth();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [products, setProducts] = useState<Product[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    getDoc(doc(db, "orders", id))
      .then((s) => setOrder(s.exists() ? ({ id: s.id, ...s.data() } as Order) : null))
      .catch(() => setOrder(null));
    fetchList<Product>("products").then(setProducts).catch(() => {});
  }, [id, isAdmin]);

  const setStatus = async (status: string) => {
    if (!order) return;
    await updateDoc(doc(db, "orders", order.id), { status });
    setOrder({ ...order, status });
    setToast(t("saved"));
    setTimeout(() => setToast(null), 2200);
  };

  if (!ready || (isAdmin && order === undefined))
    return <div className="wrap grid min-h-[60vh] place-items-center text-mute">…</div>;
  if (!user || !isAdmin)
    return (
      <div className="wrap grid min-h-[60vh] place-items-center text-center">
        <div>
          <p className="display text-3xl">{t("noAccess")}</p>
          <Link href="/account" className="btn mt-6">{user ? t("backAccount") : t("signIn")}</Link>
        </div>
      </div>
    );
  if (!order)
    return (
      <div className="wrap grid min-h-[60vh] place-items-center text-center">
        <div>
          <p className="display text-3xl">{t("orderMissing")}</p>
          <Link href="/admin" className="btn mt-6">{t("backDashboard")}</Link>
        </div>
      </div>
    );

  return (
    <div className="wrap py-8 md:py-12 print:py-0">
      <Link href="/admin" className="text-sm font-semibold text-mute transition hover:text-ink print:hidden">
        <span className="inline-block rtl:-scale-x-100">←</span> {t("backDashboard")}
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
        <div><OrderHead o={order} /></div>
        <div className="flex flex-wrap items-center gap-2 print:hidden"><OrderActions o={order} onStatus={setStatus} /></div>
      </div>
      <div className="mt-6"><OrderBody o={order} products={products} /></div>
      {toast && <div className="fixed bottom-6 start-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper rtl:translate-x-1/2">{toast}</div>}
    </div>
  );
}
