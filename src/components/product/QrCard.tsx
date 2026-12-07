"use client";

// Unique QR per product that opens its piece page.
// Admins can download a print-ready PNG tag (QR + name + serial).
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function storyUrl(locale: string, slug: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/${locale}/story/${slug}`;
}

export async function downloadQrTag(opts: { url: string; title: string; slug: string }) {
  const W = 600, H = 780;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffe600";
  ctx.fillRect(0, 0, W, H);
  // stitched border
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 3;
  for (let x = 20; x < W - 20; x += 14) {
    for (const y of [20, H - 34]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10, y + 10); ctx.moveTo(x + 10, y); ctx.lineTo(x, y + 10); ctx.stroke();
    }
  }
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, opts.url, { width: 440, margin: 1, color: { dark: "#111111", light: "#ffe600" }, errorCorrectionLevel: "M" });
  ctx.drawImage(qr, 80, 70);
  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText("Cliché · كليشي", W / 2, 570);
  ctx.font = "22px sans-serif";
  ctx.fillText(opts.title.slice(0, 44), W / 2, 612);
  ctx.fillStyle = "#111111";
  ctx.font = "bold 18px monospace";
  ctx.fillText(`#${opts.slug.toUpperCase().slice(0, 28)}`, W / 2, 650);
  ctx.fillStyle = "#111111";
  ctx.font = "18px sans-serif";
  ctx.fillText("Scan me · امسحني", W / 2, 700);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `cliche-qr-${opts.slug}.png`;
  a.click();
}

export function QrCard({ slug, locale, title, labels, showDownload }: {
  slug: string;
  locale: string;
  title: string;
  labels: { title: string; text: string; open: string; download?: string };
  showDownload?: boolean;
}) {
  const [svg, setSvg] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    const u = storyUrl(locale, slug);
    setUrl(u);
    QRCode.toString(u, { type: "svg", margin: 0, color: { dark: "#111111", light: "#0000" } }).then(setSvg);
  }, [slug, locale]);

  return (
    <div className="relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-3xl bg-sun p-8 sm:p-10">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="eyebrow">QR · ID</p>
          <h3 className="display mt-3 text-3xl sm:text-4xl">{labels.title}</h3>
          <p className="mt-3 max-w-xs text-sm text-ink/70">{labels.text}</p>
        </div>
        <span className="font-mono text-[10px] tracking-widest" dir="ltr">#{slug.toUpperCase().slice(0, 10)}</span>
      </div>
      <div className="flex items-end justify-between gap-6">
        <div className="rounded-2xl bg-paper p-3 shadow-sm transition-transform duration-500 hover:rotate-[-3deg] hover:scale-105">
          <div className="h-32 w-32 sm:h-36 sm:w-36" dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR" />
        </div>
        <div className="flex flex-col items-end gap-3 text-sm font-semibold">
          <a href={url} className="ulink">{labels.open} ↗</a>
          {showDownload && (
            <button type="button" onClick={() => downloadQrTag({ url, title, slug })} className="ulink">
              ⤓ {labels.download ?? "PNG"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
