"use client";

import Image from "next/image";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/lib/cart";
import { Garment } from "@/components/tatreez/Garment";
import { formatPrice, tx } from "@/lib/i18n-text";
import { productArt } from "@/lib/product-art";
import type { Pattern, Product } from "@/lib/types";

export function ProductCard({ product, patterns, index = 0, large = false }: { product: Product; patterns?: Pattern[]; index?: number; large?: boolean }) {
  const locale = useLocale();
  const tp = useTranslations("product");
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const name = tx(product.name, locale);
  const [img1, img2] = product.images?.length ? product.images : product.image ? [product.image] : [];
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
  const quick = product.sizes.length <= 1 && product.stock > 0;

  const quickAdd = () => {
    cart.add({ slug: product.id, name: product.name, price: product.price, size: product.sizes[0] ?? "", color: product.color, threads: product.threads, category: product.category, image: product.image });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  return (
    <div className="card group flex h-full flex-col">
      <Link href={`/shop/${product.id}`} className={`relative block overflow-hidden bg-chalk ${large ? "aspect-[3/4]" : "aspect-[4/5]"}`}>
        {img1 ? (
          <>
            <Image src={img1} alt={name} fill loading={index < 4 ? "eager" : "lazy"} sizes="(min-width:1024px) 25vw, 50vw" className={`object-cover transition duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04] ${img2 ? "group-hover:opacity-0" : ""}`} />
            {img2 && <Image src={img2} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" className="scale-[1.04] object-cover opacity-0 transition duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-100 group-hover:opacity-100" />}
          </>
        ) : (
          <Garment kind={product.category} color={product.color} {...productArt(product, patterns)} title={name} className="absolute inset-0 m-auto h-[88%] w-[88%]" />
        )}
        <div className="absolute start-3 top-3 flex flex-col items-start gap-1.5">
          {off > 0 && <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-sun">−{off}%</span>}
          {product.stock > 0 && product.stock <= 5 && <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium">{tp("lowStock", { count: product.stock })}</span>}
          {product.stock <= 0 && <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-mute">{tp("soldOut")}</span>}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <Link href={`/shop/${product.id}`} className="line-clamp-2 min-h-[2.7em] text-sm font-medium leading-snug hover:underline">{name}</Link>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold">{formatPrice(product.price, locale)}</span>
            {product.compareAt ? <span className="text-xs text-mute line-through">{formatPrice(product.compareAt, locale)}</span> : null}
          </div>
          {quick ? (
            <button type="button" onClick={quickAdd} aria-label={tp("addToCart")} title={tp("addToCart")} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${added ? "bg-sun text-ink" : "bg-chalk hover:bg-sun"}`}>
              {added ? "✓" : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
              )}
            </button>
          ) : (
            <Link href={`/shop/${product.id}`} aria-label={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-chalk transition hover:bg-sun">
              <span className="text-sm rtl:-scale-x-100">→</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}