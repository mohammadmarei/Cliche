import { Ticker } from "@/components/ui/Ticker";

/** Slim looping text band between sections. */
export function Marquee({ text, reverse = false, tone = "ink" }: { text: string; reverse?: boolean; tone?: "ink" | "sun" | "paper" }) {
  const bg = {
    ink: "bg-ink text-paper/90",
    sun: "bg-sun text-ink",
    paper: "border-y border-ink/10 bg-paper text-ink/80",
  }[tone];
  const star = tone === "sun" ? "text-ink" : "text-sun";
  const items = text.split("✦").map((s) => s.trim()).filter(Boolean);
  return (
    <Ticker
      items={items}
      reverse={reverse}
      speed={55}
      className={`${bg} ${tone === "ink" ? "marquee-ink" : ""} py-2.5 sm:py-3`}
      itemClassName="px-5 text-[13px] font-medium tracking-wide sm:px-7 sm:text-sm"
      separator={
        <svg viewBox="0 0 10 10" className={`h-2 w-2 shrink-0 ${star}`} aria-hidden>
          <path d="M5 0 6 4 10 5 6 6 5 10 4 6 0 5 4 4Z" fill="currentColor" />
        </svg>
      }
    />
  );
}
