import Image from "next/image";

/** The real Cliché wordmark (yellow with black outline), background removed. */
export function Logo({ className = "h-11 w-auto", priority = false }: { className?: string; priority?: boolean }) {
  return <Image src="/brand/logo-t.png" alt="Cliché · كليشي" width={1091} height={572} priority={priority} className={className} />;
}
