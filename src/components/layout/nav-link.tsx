"use client";

import Link from "next/link";
import { useAppPathname } from "@/i18n/use-app-pathname";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

const base =
  "relative inline-flex min-h-10 items-center px-3 text-sm font-medium transition-colors duration-150";

/** Navigation link that marks the current page. Needs a <Suspense> boundary around it. */
type NavLinkProps = {
  href: string;
  children: ReactNode;
  prefetch?: boolean;
  className?: string;
  /** Other pages of the same section: the link is marked on them too. */
  also?: readonly string[];
};

export function NavLink({ href, children, prefetch, className, also = [] }: NavLinkProps) {
  const pathname = useAppPathname();
  const active =
    href === "/"
      ? pathname === "/"
      : [href, ...also].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-current={active ? "page" : undefined}
      className={cx(
        base,
        active
          ? "text-accent after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent"
          : "text-muted hover:text-ink",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** Same link without the current-page mark: the Suspense fallback while the path is unknown. */
export function StaticNavLink({ href, children, prefetch, className }: NavLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cx(base, "text-muted hover:text-ink", className)}
    >
      {children}
    </Link>
  );
}
