import type { EcoTag } from "@/lib/types";

const ICONS: Record<EcoTag, React.ReactNode> = {
  recycled: (
    <path d="M7 19H4.5a1.5 1.5 0 0 1-1.3-2.25L5 13.5M10 5.5l1.2-2a1.5 1.5 0 0 1 2.6 0l1.7 3M17 13l2 3.5a1.5 1.5 0 0 1-1.3 2.25H13M5 13.5 3 12.5M5 13.5l1.5-1.8M15.5 6.5l-2 .3M15.5 6.5l.6-2M13 18.75l1.5 1.5M13 18.75l1.5-1.5" />
  ),
  organic: <path d="M12 21V11M12 11c0-4 3-7 8-7 0 5-3 8-8 7Zm0 3c0-3-2.5-5.5-7-5.5 0 4 2.5 6 7 5.5Z" />,
  lowWater: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Zm-3 12a3 3 0 0 0 3 3M4 4l16 16" />,
  handmade: (
    <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1V4.5a1.5 1.5 0 0 1 3 0V12m0-6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 5 17l-2-3.5a1.5 1.5 0 0 1 2.5-1.6L8 14" />
  ),
  local: <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
};

export function EcoIcon({ tag, className = "h-6 w-6" }: { tag: EcoTag; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[tag]}
    </svg>
  );
}

export function EcoBadges({ tags, labels }: { tags: EcoTag[]; labels: Record<string, string> }) {
  const all: EcoTag[] = ["organic", "recycled", "lowWater", "handmade", "local"];
  return (
    <ul className="grid grid-cols-5 gap-2">
      {all.map((tag) => {
        const on = tags.includes(tag);
        return (
          <li
            key={tag}
            title={labels[tag]}
            className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center text-[11px] font-semibold leading-tight transition ${
              on ? "border-ink bg-ink text-sun" : "border-ink/10 text-ink/25"
            }`}
          >
            <EcoIcon tag={tag} />
            <span>{labels[tag]}</span>
          </li>
        );
      })}
    </ul>
  );
}
