/**
 * Seamless, never-ending ticker. The track holds two identical halves and slides by
 * exactly one half (-50%), so the loop has no gap. The whole thing is laid out LTR
 * (also on Arabic pages) so the track always starts at the left edge; each item keeps
 * its own text direction via dir="auto".
 */
export function Ticker({
  items,
  className = "",
  itemClassName = "",
  separator,
  speed = 40,
  reverse = false,
}: {
  items: string[];
  className?: string;
  itemClassName?: string;
  separator?: React.ReactNode;
  speed?: number; // seconds per loop
  reverse?: boolean;
}) {
  // Repeat the items so one half is always wider than any screen.
  const half = Array.from({ length: 4 }, () => items).flat();
  const Half = ({ hidden }: { hidden?: boolean }) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden}>
      {half.map((it, i) => (
        <span key={i} className="flex shrink-0 items-center">
          <span dir="auto" className={`whitespace-nowrap ${itemClassName}`}>{it}</span>
          {separator}
        </span>
      ))}
    </div>
  );

  return (
    <div dir="ltr" className={`overflow-hidden ${className}`}>
      <div className={`flex w-max ${reverse ? "animate-marquee-rev" : "animate-marquee"}`} style={{ animationDuration: `${speed}s` }}>
        <Half />
        <Half hidden />
      </div>
    </div>
  );
}
