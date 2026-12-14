import type {
  HTMLAttributes,
  ReactNode,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";
import { cx } from "@/lib/cx";

/** Base table: compact on mobile, zebra rows; scrolls horizontally only as a last resort. */
export function Table({
  caption,
  className,
  children,
  ...props
}: TableHTMLAttributes<HTMLTableElement> & { caption?: ReactNode }) {
  return (
    <div className="w-full overflow-x-auto rounded-md border border-line bg-surface">
      <table className={cx("w-full border-collapse text-sm tabular-nums", className)} {...props}>
        {caption && (
          <caption className="border-b border-line px-3 py-2 text-left text-xs text-muted">
            {caption}
          </caption>
        )}
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cx("border-b border-line bg-surface-alt/60 text-xs text-muted", className)}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cx("divide-y divide-line/70", className)} {...props} />;
}

export function TR({
  highlight,
  className,
  ...props
}: HTMLAttributes<HTMLTableRowElement> & { highlight?: boolean }) {
  return (
    <tr
      className={cx(
        "transition-colors duration-150 hover:bg-surface-hover/70",
        highlight &&
          "bg-accent/15! font-semibold [&_td:first-child]:shadow-[inset_3px_0_0_var(--color-accent)]",
        className,
      )}
      {...props}
    />
  );
}

export function TH({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cx("px-2 py-2 text-left font-medium text-muted sm:px-3 sm:py-2.5", className)}
      {...props}
    />
  );
}

export function TD({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cx("px-2 py-2 sm:px-3 sm:py-2.5", className)} {...props} />;
}
