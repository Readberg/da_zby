"use client";

import Link from "next/link";
import { useAppPathname } from "@/i18n/use-app-pathname";
import { cx } from "@/lib/cx";
import { ru } from "@/messages/ru";

const sections = [
  { href: "/admin/data", label: ru.admin.nav.data, staff: true },
  { href: "/admin/suspicious", label: ru.admin.nav.suspicious, staff: true },
  { href: "/admin/data/audit", label: ru.admin.nav.audit, staff: true },
  { href: "/admin/tournaments", label: ru.admin.nav.tournaments },
  { href: "/admin/clubs", label: ru.admin.nav.clubs },
  { href: "/admin/seasons", label: ru.admin.nav.seasons },
  { href: "/admin/users", label: ru.admin.nav.users },
];

/** Tabs of the admin sections; the current one is marked. Needs a <Suspense> boundary around it. */
export function AdminNav({ role = "admin" }: { role?: string }) {
  const pathname = useAppPathname();
  return (
    <nav
      aria-label={ru.admin.title}
      className="overflow-x-auto border-b border-line lg:overflow-visible lg:border-b-0"
    >
      <div className="flex w-max items-center gap-1 lg:w-full lg:flex-col lg:items-stretch lg:gap-0.5">
        {sections
          // Moderators only see the console; the older sections need the admin role.
          .filter((section) => role === "admin" || ("staff" in section && section.staff))
          .map((section) => {
            const active =
              section.href === "/admin/data"
                ? pathname === "/admin/data" ||
                  (pathname.startsWith("/admin/data/") && !pathname.startsWith("/admin/data/audit"))
                : pathname.startsWith(section.href);
            return (
              <Link
                key={section.href}
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative inline-flex min-h-10 items-center px-3 text-sm font-medium transition-colors duration-150 lg:min-h-9 lg:rounded-sm",
                  active
                    ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent lg:bg-surface-hover lg:text-accent lg:after:hidden"
                    : "text-muted hover:text-ink lg:hover:bg-surface-hover/60",
                )}
              >
                {section.label}
              </Link>
            );
          })}
      </div>
    </nav>
  );
}
