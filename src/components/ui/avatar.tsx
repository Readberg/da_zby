import Image from "next/image";
import { cx } from "@/lib/cx";

const sizes = { xs: 24, sm: 32, md: 48, lg: 72 } as const;

/** Round user photo; falls back to a neutral initial badge when no image is set. */
export function Avatar({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const px = sizes[size];
  const box = cx("shrink-0 overflow-hidden rounded-full ring-1 ring-line", className);

  if (src) {
    return (
      <Image
        src={src}
        alt=""
        width={px}
        height={px}
        className={cx(box, "object-cover")}
        style={{ width: px, height: px }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cx(
        box,
        "flex items-center justify-center bg-surface-hover font-sans font-semibold uppercase text-muted",
      )}
      style={{ width: px, height: px, fontSize: Math.max(11, Math.round(px * 0.42)) }}
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}
