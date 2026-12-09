import { cn } from "@/lib/utils";

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.replace(/\([^)]*\)/g, "").replace(/[^\p{L}\p{N}\s_]/gu, "").trim().split(/[\s_]+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  return <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary", className)}>{initials}</span>;
}
