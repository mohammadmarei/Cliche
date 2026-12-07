"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import type { Product } from "@/lib/types";
import { QrCard } from "./QrCard";

export function Purchase({ product }: { product: Product }) {
  const t = useTranslations("product");
  const cart = useCart();
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const soldOut = product.stock <= 0;

  const add = () => {
    if (soldOut) return;
    cart.add({ slug: product.id, name: product.name, price: product.price, size, color: product.color, threads: product.threads, category: product.category, image: product.image }, qty);
    setAdded(true);
    setTimeout(() => { setAdded(false); cart.setOpen(true); }, 900);
  };

  return (
    <div>
      {product.sizes.length > 1 && (
        <>
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold">{t("size")}: <span className="font-normal text-mute">{size}</span></span>
          </div>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((s) => (
              <button key={s} type="button" onClick={() => setSize(s)} className={`relative h-11 min-w-14 rounded-full border px-5 text-sm font-medium transition ${s === size ? "border-ink text-paper" : "border-ink/20 hover:border-ink"}`}>
                {s === size && <motion.span layoutId="size-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} />}
                <span className="relative">{s}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <p className={`mt-5 flex items-center gap-2 text-sm ${soldOut ? "text-mute" : "text-ink"}`}>
        <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" /><span className="relative h-2 w-2 rounded-full bg-current" /></span>
        {soldOut ? t("soldOut") : product.stock <= 5 ? t("lowStock", { count: product.stock }) : t("inStock")}
      </p>

      <div className="mt-5 flex gap-3">
        <div className="flex items-center rounded-full border border-ink/20">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-full w-12 rounded-s-full hover:bg-chalk" aria-label="-">−</button>
          <span className="w-8 text-center tabular-nums">{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))} className="h-full w-12 rounded-e-full hover:bg-chalk" aria-label="+">+</button>
        </div>
        <button type="button" onClick={add} disabled={soldOut} className="btn flex-1 !py-4 disabled:opacity-40">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(added)} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.25 }}>
              {added ? `✓ ${t("added")}` : t("addToCart")}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </div>
  );
}

export function ProductQr({ product, locale, title }: { product: Product; locale: string; title: string }) {
  const t = useTranslations("product");
  const { isAdmin } = useAuth();
  return (
    <QrCard
      slug={product.id}
      locale={locale}
      title={title}
      showDownload={isAdmin}
      labels={{ title: t("qrTitle"), text: t("qrText"), open: t("openStory"), download: "PNG" }}
    />
  );
}
