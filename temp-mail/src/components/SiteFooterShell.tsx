"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export default function SiteFooterShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/tg")) return null;
  return <>{children}</>;
}
