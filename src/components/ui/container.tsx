import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export type ContainerSize = "default" | "wide" | "predictions" | "profile" | "chat";

const sizeClass: Record<ContainerSize, string> = {
  default: "max-w-site",
  wide: "max-w-wide",
  predictions: "max-w-[1080px]",
  profile: "max-w-[1020px]",
  chat: "max-w-[920px]",
};

/** Centred page column with unified horizontal padding and purpose-fitted max-widths. */
export function Container({
  wide = false,
  size,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { wide?: boolean; size?: ContainerSize }) {
  const resolved: ContainerSize = size ?? (wide ? "wide" : "default");
  return (
    <div
      className={cx("mx-auto w-full px-4 sm:px-6 lg:px-8", sizeClass[resolved], className)}
      {...props}
    />
  );
}
