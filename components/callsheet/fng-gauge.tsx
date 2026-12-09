import { Skeleton } from "@/components/ui/skeleton";

/** Semicircle gauge for the CMC Fear & Greed index (0–100). */
export function FngGauge({ value, label }: { value: number | null; label?: string }) {
  if (value === null) return <Skeleton className="mx-auto h-28 w-52" />;
  const angle = (value / 100) * 180 - 90;
  return (
    <figure className="mx-auto w-full max-w-60" aria-label={`Fear and Greed index ${value}, ${label ?? ""}`}>
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="fng" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="var(--down)" />
            <stop offset="50%" stopColor="var(--warn)" />
            <stop offset="100%" stopColor="var(--up)" />
          </linearGradient>
        </defs>
        <path d="M 16 100 A 84 84 0 0 1 184 100" fill="none" stroke="var(--muted)" strokeWidth="14" strokeLinecap="round" />
        <path d="M 16 100 A 84 84 0 0 1 184 100" fill="none" stroke="url(#fng)" strokeWidth="14" strokeLinecap="round" opacity="0.9" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "100px 100px", transition: "transform 600ms ease-out" }}>
          <line x1="100" y1="100" x2="100" y2="30" stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="6" fill="var(--foreground)" />
      </svg>
      <figcaption className="-mt-1 text-center">
        <span className="num text-3xl font-semibold">{value}</span>
        <span className="ml-2 text-sm text-muted-foreground">{label}</span>
      </figcaption>
    </figure>
  );
}
