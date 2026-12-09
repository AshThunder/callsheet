"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/callsheet/site-header";

/** Shared header for every route except Home, which renders SiteHeader itself with the live CMC status badge. */
export function GlobalHeader() {
  return usePathname() === "/" ? null : <SiteHeader />;
}
