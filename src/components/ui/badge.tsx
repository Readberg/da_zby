import { cx } from "@/lib/cx";
import { getMessages } from "@/i18n/server";

export type PredictionResult = "exact" | "outcome" | "miss";

const styles: Record<PredictionResult, string> = {
  exact: "border border-success/35 bg-success/15 text-success-ink",
  outcome: "border border-accent/35 bg-accent/15 text-accent",
  miss: "border border-line bg-surface-alt text-muted",
};

/** Prediction result badge; always carries text so the meaning is not conveyed by colour only. */
export function ResultBadge({
  result,
  className,
}: {
  result: PredictionResult;
  className?: string;
}) {
  const t = getMessages();
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        styles[result],
        className,
      )}
    >
      {t.result[result]}
    </span>
  );
}
