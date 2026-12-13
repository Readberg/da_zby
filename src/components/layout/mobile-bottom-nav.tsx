"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChatIcon, HomeIcon, ShieldIcon, TrophyIcon } from "@/components/ui/icons";
import { siteConfig } from "@/config/site";
import { useAppPathname } from "@/i18n/use-app-pathname";
import { cx } from "@/lib/cx";

type NavItemId = (typeof siteConfig.nav)[number]["id"];

const navIcons: Record<NavItemId, ReactNode> = {
  home: <HomeIcon className="h-5 w-5" />,
  predictions: <TrophyIcon className="h-5 w-5" />,
  manager: <ShieldIcon className="h-5 w-5" />,
  chat: <ChatIcon className="h-5 w-5" />,
};

export function MobileBottomNav({
  labels,
  navLabel,
}: {
  labels: Record<NavItemId, string>;
  navLabel: string;
}) {
  const pathname = useAppPathname();

  return (
    <nav
      aria-label={navLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg lg:hidden"
    >
      <ul className="mx-auto grid max-w-site grid-cols-4">
        {siteConfig.nav.map((item) => {
          const also = "also" in item ? item.also : [];
          const active =
            item.href === "/"
              ? pathname === "/"
              : [item.href, ...also].some(
                  (path) => pathname === path || pathname.startsWith(`${path}/`),
                );
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                prefetch={"prefetch" in item ? item.prefetch : undefined}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors",
                  active ? "text-accent" : "text-muted hover:text-ink",
                )}
              >
                {navIcons[item.id]}
                <span className="truncate">{labels[item.id]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
