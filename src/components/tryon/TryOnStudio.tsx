"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { cutout, TRY_PIECES, TryOn, type TryError, type TryStatus } from "@/lib/tryon";

export type TryItem = { id: string; name: string; price: string };
type Mode = "idle" | "camera" | "photo";
type Shot = { url: string; file: File };

const roundBtn = "grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-sun hover:text-ink disabled:opacity-40";
const small = "!px-4 !py-2.5 !text-xs sm:!px-6 sm:!text-sm";
const Svg = ({ children, className = "h-5 w-5" }: { children: React.ReactNode; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);

/** The try-on filter: live camera or an uploaded photo, the pieces to wear, and the photo to keep. */
export function TryOnStudio({ items, initial }: { items: TryItem[]; initial: string }) {
  const t = useTranslations("tryon");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const engine = useRef<TryOn | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [status, setStatus] = useState<TryStatus>("loading");
  const [error, setError] = useState<TryError | null>(null);
  const [id, setId] = useState(initial);
  const [shot, setShot] = useState<Shot | null>(null);
  const item = items.find((p) => p.id === id)!;
  const isCap = TRY_PIECES.find((p) => p.id === id)!.kind === "cap";

  useEffect(() => {
    const e = new TryOn(video.current!, canvas.current!, setStatus);
    e.wear(initial);
    engine.current = e;
    return () => e.destroy();
  }, [initial]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  async function open(next: Mode, start: () => Promise<unknown>) {
    setError(null);
    setShot(null);
    setMode(next);
    stage.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      await start();
    } catch (e) {
      engine.current!.stop();
      setMode("idle");
      setError(e === "camera" || e === "photo" ? e : "model");
    }
  }
  const camera = () => open("camera", () => engine.current!.camera());
  const upload = (f?: File) => f && open("photo", () => engine.current!.still(f));

  async function snap() {
    const blob = await engine.current!.snap();
    if (blob) setShot({ url: URL.createObjectURL(blob), file: new File([blob], "cliche-tryon.jpg", { type: "image/jpeg" }) });
  }
  const canShare = !!shot && typeof navigator.canShare === "function" && navigator.canShare({ files: [shot.file] });

  const tip = status === "loading" ? t("loading") : status === "searching" ? t(mode === "photo" ? "noPerson" : isCap ? "findFace" : "findBody") : "";

  return (
    <section className="wrap grid gap-4 lg:grid-cols-[1fr_360px]">
      {/* Stage */}
      <div ref={stage} className="always-dark relative aspect-[3/4] scroll-mt-20 max-h-[82vh] w-full overflow-hidden rounded-3xl bg-ink text-paper lg:aspect-auto lg:h-[min(78vh,720px)]">
        <video ref={video} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />
        <canvas ref={canvas} role="img" aria-label={t("title")} className="absolute inset-0 h-full w-full" />
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />

        {mode === "idle" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            {/* viewfinder corners */}
            {["start-5 top-5 border-s-2 border-t-2 rounded-ss-2xl", "end-5 top-5 border-e-2 border-t-2 rounded-se-2xl", "start-5 bottom-5 border-s-2 border-b-2 rounded-es-2xl", "end-5 bottom-5 border-e-2 border-b-2 rounded-ee-2xl"].map((c) => (
              <span key={c} aria-hidden className={`absolute h-10 w-10 border-sun ${c}`} />
            ))}
            <div className="max-w-md">
              <Image src={cutout(id)} alt="" width={220} height={220} unoptimized className="mx-auto h-40 w-auto object-contain sm:h-52" />
              <p role={error ? "alert" : undefined} className={`mt-6 leading-relaxed ${error ? "text-sun" : "text-paper/75"}`}>{error ? t(`error.${error}`) : t("start")}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={camera} className="btn btn-sun">{t("openCamera")}</button>
                <button type="button" onClick={() => file.current!.click()} className="btn btn-outline-white">{t("upload")}</button>
              </div>
              <p className="mt-5 text-xs text-paper/50">{t("privacy")}</p>
            </div>
          </div>
        )}

        {mode !== "idle" && !shot && (
          <>
            <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3">
              <button type="button" aria-label={t("close")} className={roundBtn} onClick={() => { engine.current!.stop(); setMode("idle"); }}>
                <Svg><path d="M6 6l12 12M18 6 6 18" /></Svg>
              </button>
              <p role="status" className={`mt-1.5 rounded-full bg-black/60 px-4 py-2 text-center text-sm transition-opacity ${tip ? "" : "opacity-0"}`}>
                {status === "loading" && <span aria-hidden className="me-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-sun border-t-transparent align-[-1px]" />}
                {tip}
              </p>
              {mode === "camera" ? (
                <button type="button" aria-label={t("flip")} className={roundBtn} onClick={() => open("camera", () => engine.current!.flip())}>
                  <Svg><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" /></Svg>
                </button>
              ) : (
                <button type="button" aria-label={t("upload")} className={roundBtn} onClick={() => file.current!.click()}>
                  <Svg><path d="M12 16V5M7.5 9 12 4.5 16.5 9M5 19h14" /></Svg>
                </button>
              )}
            </div>
            <button type="button" aria-label={t("snap")} onClick={snap} disabled={status === "loading"} className="group absolute bottom-5 left-1/2 grid h-[74px] w-[74px] -translate-x-1/2 place-items-center rounded-full border-4 border-white transition disabled:opacity-40">
              <span className="h-[56px] w-[56px] rounded-full bg-white transition group-hover:bg-sun group-active:scale-90" />
            </button>
          </>
        )}

        {shot && (
          <div className="absolute inset-0 bg-ink">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise */}
            <img src={shot.url} alt={t("photoAlt")} className="h-full w-full object-contain" />
            <div className="absolute inset-x-4 bottom-4 flex flex-wrap justify-center gap-2">
              <a href={shot.url} download="cliche-tryon.jpg" className={`btn btn-sun ${small}`}>{t("save")}</a>
              {canShare && <button type="button" className={`btn btn-white ${small}`} onClick={() => navigator.share({ files: [shot.file] }).catch(() => {})}>{t("share")}</button>}
              <button type="button" className={`btn btn-white ${small}`} onClick={() => setShot(null)}>{t("retake")}</button>
            </div>
          </div>
        )}
      </div>

      {/* Pieces */}
      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-3xl border border-ink/10 bg-chalk p-5">
          <p className="eyebrow text-mute">{t("pick")}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {items.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.name}
                aria-label={p.name}
                aria-pressed={p.id === id}
                onClick={() => { setId(p.id); setShot(null); engine.current!.wear(p.id); }}
                className={`grid aspect-square place-items-center rounded-2xl border-2 bg-white p-2 transition ${p.id === id ? "border-sun ring-1 ring-ink" : "border-transparent hover:border-ink/20"}`}
              >
                <Image src={cutout(p.id)} alt="" width={120} height={120} unoptimized className="h-full max-h-20 w-full object-contain" />
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-3xl border border-ink/10 bg-chalk p-5">
          <p className="font-semibold leading-snug">{item.name}</p>
          <p className="mt-1 text-lg">{item.price}</p>
          <Link href={`/shop/${item.id}`} className="btn mt-4 w-full">{t("view")}</Link>
        </div>
        <p className="px-2 text-xs leading-relaxed text-mute">{t("note")}</p>
      </div>
    </section>
  );
}
