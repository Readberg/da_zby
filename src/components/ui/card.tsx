import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type CardProps = HTMLAttributes<HTMLElement> & {
  /** `accent`: black block with a yellow title, like the channel's posts. */
  variant?: "default" | "accent";
  /** Highlights the card (yellow ring) under the pointer: for cards that are links or rows. */
  interactive?: boolean;
  title?: ReactNode;
  as?: "section" | "article" | "div";
};

export function Card({
  variant = "default",
  interactive = false,
  title,
  as: Tag = "section",
  className,
  children,
  ...props
}: CardProps) {
  const accent = variant === "accent";
  return (
    <Tag
      className={cx(
        "rounded-md border p-4 sm:p-5",
        accent ? "border-accent/40 bg-black text-white" : "border-line bg-surface text-ink",
        interactive &&
          "transition-colors duration-150 hover:border-muted/60 hover:bg-surface-hover group-hover:border-muted/60 group-hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      {title && (
        <h3
          className={cx(
            "mb-3 border-b pb-2.5 text-h3 font-semibold",
            accent ? "border-white/15 text-accent" : "border-line text-ink",
          )}
        >
          {title}
        </h3>
      )}
      {children}
    </Tag>
  );
}
