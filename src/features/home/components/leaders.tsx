import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { getHomeCached } from "@/server/services/home.cached";
import { getMessages } from "@/i18n/server";

export async function LeadersList() {
  const t = getMessages();
  const { pub, leaders } = await getHomeCached();
  if (leaders.length === 0) return null;

  const query = new URLSearchParams();
  if (pub.tournament) query.set("tournament", pub.tournament.slug);
  if (pub.season) query.set("season", pub.season.id);

  return (
    <section aria-labelledby="leaders-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="leaders-title" className="text-h3 font-semibold text-ink">
          {t.home.leadersTitle}
        </h2>
        <Link
          href={`/rating?${query}`}
          className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {t.home.fullRating}
        </Link>
      </div>
      <ol className="divide-y divide-line/70 rounded-md border border-line bg-surface tabular-nums">
        {leaders.map((row) => (
          <li
            key={row.userId}
            className="flex items-center gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-surface-hover/50"
          >
            <span
              className={`w-5 text-center text-xs font-semibold ${row.place === 1 ? "text-accent" : "text-muted"}`}
            >
              {row.place ?? "—"}
            </span>
            <Avatar src={row.avatarUrl} name={row.nickname ?? "?"} size="xs" />
            {row.nickname ? (
              <Link
                href={`/u/${encodeURIComponent(row.nickname)}`}
                className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:text-accent"
              >
                {row.nickname}
              </Link>
            ) : (
              <span className="flex-1 text-sm text-muted">—</span>
            )}
            <span className="text-sm font-semibold text-ink">
              {row.points}{" "}
              <span className="text-xs font-normal text-muted">{t.home.pointsShort}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Leaders() {
  return (
    <Suspense fallback={<Skeleton className="h-44 w-full rounded-md" />}>
      <LeadersList />
    </Suspense>
  );
}
