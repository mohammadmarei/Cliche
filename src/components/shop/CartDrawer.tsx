"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Link } from "@/i18n/navigation";
import { useCart, type CartItem } from "@/lib/cart";
import { formatPrice, tx } from "@/lib/i18n-text";
import { Garment } from "@/components/tatreez/Garment";
import { productArt } from "@/lib/product-art";
import { Mockup } from "@/components/design/Mockup";
import { svgDataUri, type Garment as GarmentKind } from "@/lib/design-art";
import { dirOf } from "@/i18n/config";

export function CartThumb({ item }: { item: CartItem }) {
  if (item.image) return <Image src={item.image} alt="" fill sizes="96px" className="object-cover" />;
  if (item.design?.svg) {
    return <Mockup garment={item.design.garment as GarmentKind} fabric={item.design.fabric} art={svgDataUri(item.design.svg)} scale={item.design.scale} className="h-full w-full p-1" />;
  }
  const art = productArt({ id: item.slug, patternId: item.pattern, threads: item.threads ?? ["#ffe600", "#0b0b0b", "#ffffff"], color: item.color, category: item.category as never });
  return <Garment kind={item.category} color={item.color} grid={art.grid} palette={art.palette} className="h-full w-full" />;
}

const FREE_SHIPPING = 300;
const EASE = [0.16, 1, 0.3, 1] as const;

export function CartDrawer() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const cart = useCart();
  const side = dirOf(locale) === "rtl" ? -1 : 1;
  const left = Math.max(0, FREE_SHIPPING - cart.subtotal);

  return (
    <AnimatePresence>
      {cart.open && (
        <>
          <motion.div className="fixed inset-0 z-[70] bg-ink/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => cart.setOpen(false)} />
          <motion.aside
            role="dialog"
            aria-label={t("title")}
            className="fixed inset-y-0 end-0 z-[70] flex w-full max-w-[440px] flex-col bg-paper"
            initial={{ x: `${100 * side}%` }}
            animate={{ x: 0 }}
            exit={{ x: `${100 * side}%` }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
              <h2 className="display text-2xl">
                {t("title")} <sup className="text-sm text-mute">{cart.count}</sup>
              </h2>
              <button type="button" onClick={() => cart.setOpen(false)} className="eyebrow ulink" aria-label="×">
                {t("close")}
              </button>
            </div>

            {cart.items.length > 0 && (
              <div className="border-b border-ink/10 px-6 py-4">
                <p className="text-xs">{left > 0 ? t("freeShipLeft", { amount: formatPrice(left, locale) }) : t("freeShipDone")}</p>
                <div className="mt-2 h-[3px] bg-ink/10">
                  <motion.div className="h-full bg-sun" initial={false} animate={{ width: `${Math.min(100, (cart.subtotal / FREE_SHIPPING) * 100)}%` }} transition={{ duration: 0.6, ease: EASE }} />
                </div>
              </div>
            )}

            {cart.items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
                <p className="display text-4xl">{t("empty")}</p>
                <Link href="/shop" onClick={() => cart.setOpen(false)} className="btn">{t("continue")}</Link>
              </div>
            ) : (
              <>
                <ul className="flex-1 overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {cart.items.map((item) => (
                      <motion.li layout key={item.key} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className="flex gap-4 border-b border-ink/10 py-5">
                        <div className="relative h-28 w-22 shrink-0 overflow-hidden bg-chalk">
                          <CartThumb item={item} />
                        </div>
                        <div className="flex flex-1 flex-col">
                          <div className="flex justify-between gap-3">
                            <p className="text-sm font-medium leading-snug">{tx(item.name, locale)}</p>
                            <p className="text-sm font-semibold">{formatPrice(item.price * item.qty, locale)}</p>
                          </div>
                          <p className="mt-1 text-xs text-mute">
                            {item.size}
                            {item.design ? ` · ${t("custom")}` : ""}
                          </p>
                          <div className="mt-auto flex items-center justify-between">
                            <div className="flex items-center border border-ink/20">
                              <button type="button" className="h-8 w-8 hover:bg-chalk" onClick={() => cart.setQty(item.key, item.qty - 1)} aria-label="-">−</button>
                              <span className="w-7 text-center text-sm tabular-nums">{item.qty}</span>
                              <button type="button" className="h-8 w-8 hover:bg-chalk" onClick={() => cart.setQty(item.key, item.qty + 1)} aria-label="+">+</button>
                            </div>
                            <button type="button" onClick={() => cart.remove(item.key)} className="ulink text-xs text-mute">
                              {t("remove")}
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="border-t border-ink/10 p-6">
                  <div className="mb-5 flex items-baseline justify-between">
                    <span className="text-sm text-mute">{t("subtotal")}</span>
                    <span className="display text-3xl">{formatPrice(cart.subtotal, locale)}</span>
                  </div>
                  <Link href="/checkout" onClick={() => cart.setOpen(false)} className="btn w-full">
                    {t("checkout")} <span className="rtl:-scale-x-100">→</span>
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
