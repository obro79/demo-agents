import type { Outcome } from "@/lib/demo-data";

type StatusPillProps = {
  outcome: Outcome;
  children: React.ReactNode;
};

export function StatusPill({ outcome, children }: StatusPillProps) {
  const text = outcome === "pass" ? "text-[hsl(var(--success))]" : "text-[hsl(var(--destructive))]";
  const dot = outcome === "pass" ? "status-dot-pass" : "status-dot-fail";

  return (
    <span className={`mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-normal ${text}`}>
      <span className={dot} />
      {children}
    </span>
  );
}
