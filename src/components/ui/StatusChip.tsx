"use client";

import { useTranslations } from "next-intl";

// Black/white/yellow only: done = ink, in progress = yellow, waiting = outline, stopped = struck-through outline.
const DONE = ["delivered", "collected", "approved", "given", "accepted"];
const ACTIVE = ["processing", "shipped", "scheduled"];
const STOPPED = ["cancelled", "rejected", "declined"];

export function StatusChip({ status }: { status: string }) {
  const t = useTranslations("status");
  const tone = DONE.includes(status)
    ? "bg-ink text-paper"
    : ACTIVE.includes(status)
      ? "bg-sun text-ink"
      : STOPPED.includes(status)
        ? "border border-ink/20 text-ink/45 line-through"
        : "border border-ink/25 text-ink/75";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>
      {!STOPPED.includes(status) && <span className={`h-1.5 w-1.5 rounded-full ${DONE.includes(status) ? "bg-sun" : "bg-current"}`} />}
      {t.has(status) ? t(status) : status}
    </span>
  );
}
