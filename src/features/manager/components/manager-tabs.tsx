"use client";

import Link from "next/link";
import { useAppPathname } from "@/i18n/use-app-pathname";
import { cx } from "@/lib/cx";

type Tab = { href: string; label: string };

/** Manager section navigation: vertical sidebar on desktop, scrollable underline strip on mobile. */
export function ManagerTabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  const pathname = useAppPathname();
  return (
    <nav
      aria-label={label}
      className="overflow-x-auto border-b border-line lg:overflow-visible lg:border-b-0"
    >
      <ul className="flex w-max gap-1 lg:w-full lg:flex-col lg:gap-0.5">
        {tabs.map((tab) => {
          const active =
            tab.href === "/manager" ? pathname === tab.href : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative inline-flex min-h-10 items-center px-3 text-sm font-medium transition-colors duration-150 lg:min-h-9 lg:w-full lg:rounded-sm",
                  active
                    ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent lg:bg-surface-hover lg:text-accent lg:after:hidden"
                    : "text-muted hover:text-ink lg:hover:bg-surface-hover/60",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
