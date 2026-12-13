import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ru } from "@/messages/ru";

const items = [
  { href: "/admin/data", title: ru.admin.nav.data, hint: ru.admin.home.dataHint },
  { href: "/admin/suspicious", title: ru.admin.nav.suspicious, hint: ru.admin.home.suspiciousHint },
  { href: "/admin/data/audit", title: ru.admin.nav.audit, hint: ru.admin.home.auditHint },
  {
    href: "/admin/tournaments",
    title: ru.admin.nav.tournaments,
    hint: ru.admin.home.tournamentsHint,
  },
  { href: "/admin/clubs", title: ru.admin.nav.clubs, hint: ru.admin.home.clubsHint },
  { href: "/admin/seasons", title: ru.admin.nav.seasons, hint: ru.admin.home.seasonsHint },
  { href: "/admin/users", title: ru.admin.nav.users, hint: ru.admin.home.usersHint },
] as const;

export default function AdminHomePage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="border-b border-line pb-3">
        <h1 className="text-h1 font-bold text-ink">{ru.admin.overview}</h1>
      </div>
      <ul className="divide-y divide-line/70 rounded-md border border-line bg-surface">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="group flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface-hover/70"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink group-hover:text-accent">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-muted">{item.hint}</p>
              </div>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
