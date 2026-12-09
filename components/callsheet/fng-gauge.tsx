import { Skeleton } from "@/components/ui/skeleton";

// CMC Fear & Greed zones: 0-24 extreme fear, 25-44 fear, 45-55 neutral, 56-75 greed, 76-100 extreme greed.
const ZONES = [
  { from: 0, to: 25, color: "var(--down)", op: 1 },
  { from: 25, to: 45, color: "var(--down)", op: 0.55 },
  { from: 45, to: 55, color: "var(--muted-foreground)", op: 0.6 },
  { from: 55, to: 75, color: "var(--up)", op: 0.55 },
  { from: 75, to: 100, color: "var(--up)", op: 1 },
];
const CX = 100, CY = 100, RAD = 78, GAP = 0.8;
const pt = (v: number, r = RAD) => {
  const a = Math.PI * (1 - v / 100);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const arc = (a: number, b: number) => {
  const [x1, y1] = pt(a + GAP), [x2, y2] = pt(b - GAP);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RAD} ${RAD} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

/** Five-zone arc for the CMC Fear & Greed index (0–100). The live zone is lit, the rest sit back. */
export function FngGauge({ value, label }: { value: number | null; label?: string }) {
  if (value === null) return <Skeleton className="mx-auto h-28 w-52" />;
  const angle = (value / 100) * 180 - 90;
  return (
    <figure className="mx-auto w-full max-w-60" aria-label={`Fear and Greed index ${value}, ${label ?? ""}`}>
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden>
        {ZONES.map((z) => {
          const live = value >= z.from && (value < z.to || (z.to === 100 && value <= 100));
          return <path key={z.from} d={arc(z.from, z.to)} fill="none" stroke={z.color} strokeWidth="11" opacity={live ? 1 : z.op * 0.3} />;
        })}
        <g className="gauge-sweep" style={{ transform: `rotate(${angle}deg)`, transformOrigin: "100px 100px" }}>
          <circle cx="100" cy={CY - RAD} r="7.5" fill="var(--background)" stroke="var(--foreground)" strokeWidth="2.5" />
        </g>
      </svg>
      <figcaption className="-mt-14 text-center">
        <span className="font-display num block text-5xl leading-none font-medium">{value}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{label}</span>
      </figcaption>
    </figure>
  );
}
