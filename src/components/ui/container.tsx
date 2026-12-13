import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

/** Centred page column: 16 px side padding on phones, 1280 px default (1440 px when wide). */
export function Container({
  wide = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { wide?: boolean }) {
  return (
    <div
      className={cx(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        wide ? "max-w-wide" : "max-w-site",
        className,
      )}
      {...props}
    />
  );
}
