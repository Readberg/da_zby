import { cx } from "@/lib/cx";

export type ProgressTone = "auto" | "neutral" | "accent" | "success" | "danger";

function barTone(tone: ProgressTone, value: number): string {
  if (tone === "accent") return "bg-accent";
  if (tone === "success") return "bg-success";
  if (tone === "danger") return "bg-danger";
  if (tone === "neutral") return "bg-muted";
  // Auto semantic tone for 0–100 condition/attribute bars: restrained, never all-yellow.
  if (value < 40) return "bg-danger";
  if (value >= 75) return "bg-success";
  return "bg-ink/70";
}

/** Unified compact progress bar with ARIA semantics and restrained color hierarchy. */
export function ProgressBar({
  label,
  value,
  max = 100,
  tone = "auto",
  compact = false,
  className,
}: {
  label: string;
  value: number;
  max?: number;
  tone?: ProgressTone;
  compact?: boolean;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? Math.round((clamped / max) * 100) : 0;

  if (compact) {
    return (
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        className={cx("h-1.5 w-14 overflow-hidden rounded-full bg-line", className)}
      >
        <div
          className={cx("h-full rounded-full", barTone(tone, pct))}
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }

  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
        <span className="truncate text-muted">{label}</span>
        <span
          className={cx(
            "font-semibold",
            tone === "auto" && pct < 40
              ? "text-danger"
              : tone === "auto" && pct >= 75
                ? "text-success-ink"
                : "text-ink",
          )}
        >
          {value}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        className="h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div
          className={cx("h-full rounded-full", barTone(tone, pct))}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
