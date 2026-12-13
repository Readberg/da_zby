"use client";

import Link from "next/link";
import { useAppPathname } from "@/i18n/use-app-pathname";
import { cx } from "@/lib/cx";

type Tab = { href: string; label: string };

/** The tab links; the current page is marked (that needs the path, so this part runs in the browser). */
export function PredictionsTabsNav({ tabs, label }: { tabs: Tab[]; label: string }) {
  const pathname = useAppPathname();
  return (
    <nav aria-label={label} className="overflow-x-auto border-b border-line">
      <ul className="flex w-max gap-1">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative inline-flex min-h-10 items-center px-3.5 text-sm font-medium transition-colors duration-150",
                  active
                    ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent"
                    : "text-muted hover:text-ink",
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
