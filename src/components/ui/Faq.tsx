/** Simple accessible FAQ list (native <details>), numbered, with a plus that turns into a minus. */
export function Faq({ title, eyebrow, items }: { title: string; eyebrow?: string; items: { q: string; a: string }[] }) {
  return (
    <section className="wrap grid gap-8 pt-20 lg:grid-cols-[1fr_1.6fr]">
      <div>
        {eyebrow && <p className="eyebrow text-mute">{eyebrow}</p>}
        <h2 className="display h-section mt-2">{title}<span className="ms-1.5 inline-block h-[0.2em] w-[0.2em] rounded-full bg-sun ring-1 ring-ink/80" aria-hidden /></h2>
      </div>
      <div className="overflow-hidden rounded-2xl border border-ink/10">
        {items.map((it, i) => (
          <details key={i} className="group border-b border-ink/10 last:border-0 [&_summary::-webkit-details-marker]:hidden" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 font-semibold transition hover:bg-chalk/60">
              <span className="text-xs text-mute" dir="ltr">0{i + 1}</span>
              <span className="flex-1">{it.q}</span>
              <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-chalk transition group-open:bg-sun">
                <span className="absolute h-px w-3 bg-ink" />
                <span className="absolute h-3 w-px bg-ink transition-transform duration-300 group-open:scale-y-0" />
              </span>
            </summary>
            <p className="px-5 pb-5 ps-[3.25rem] leading-relaxed text-ink/70">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
