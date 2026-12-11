"use client";

import { usePathname } from "next/navigation";

/** Renders its children except on the given path segments (e.g. the dashboard keeps its own chrome). */
export function HideOn({ segment, children }: { segment: string; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  return path.split("/").includes(segment) ? null : <>{children}</>;
}
