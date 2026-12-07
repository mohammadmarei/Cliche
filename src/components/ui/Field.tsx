export const inputClass =
  "w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base outline-none transition placeholder:text-ink/30 focus:border-ink focus:ring-4 focus:ring-sun/60";

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-ink/70">{label}</span>
      {children}
    </label>
  );
}
