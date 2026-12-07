import { Reveal } from "./Reveal";
import { AnimatedLogo } from "./AnimatedLogo";

/** Page title block used across the site: eyebrow chip, big display title with the yellow dot, subtitle. */
export function PageHeader({ title, subtitle, eyebrow, aside }: { title: string; subtitle?: string; eyebrow?: string; aside?: React.ReactNode; emoji?: string; tone?: string }) {
  return (
    <section className="wrap pb-8 pt-10 sm:pt-14">
      <Reveal className="relative flex flex-wrap items-end justify-between gap-6 overflow-hidden rounded-3xl bg-chalk px-6 py-10 sm:px-10 sm:py-14">
        {/* soft yellow glow, decoration only */}
        <span aria-hidden className={`pointer-events-none absolute -end-16 -top-20 h-64 w-64 rounded-full bg-sun/40 blur-3xl ${aside ? "" : "md:hidden"}`} />
        {/* animated Cliché logo on the empty side */}
        {!aside && <AnimatedLogo className="absolute end-12 top-1/2 hidden h-28 -translate-y-1/2 md:block lg:end-20 lg:h-36" />}
        <div className="relative">
          {eyebrow && (
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-ink/70 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-sun ring-1 ring-ink" />
              {eyebrow}
            </p>
          )}
          <h1 className="display h-page">
            {title}
            <span aria-hidden className="ms-1.5 inline-block h-[0.18em] w-[0.18em] rounded-full bg-sun ring-1 ring-ink/80" />
          </h1>
          {subtitle && <p className="mt-4 max-w-xl text-lg text-ink/60">{subtitle}</p>}
        </div>
        {aside && <div className="relative">{aside}</div>}
      </Reveal>
    </section>
  );
}