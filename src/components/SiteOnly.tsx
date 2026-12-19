"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// The game supplies its own navigation and runs without the site's analytics.
export default function SiteOnly({ children }: { children: ReactNode }) {
  const path = usePathname();
  return path === "/games/world-skill-battle" ||
    path.startsWith("/games/world-skill-battle/")
    ? null
    : children;
}
